import { Queue } from '@forge/events';
import { claimEvidenceJob, getGoalLinks } from '../sql/repo';
import { getGoalFull, getGoalLinkedWorkItems } from '../twg/client';
import { browsableProjects, projectKeyFromIssueKey } from '../auth/canBrowseProject';
import { EVIDENCE_QUEUE_KEY, JOB_REQUEUE_INTERVAL_MS, SNAPSHOT_TTL_MS } from './config';
import { EvidenceJobPayload } from './types';

const evidenceQueue = new Queue({ key: EVIDENCE_QUEUE_KEY });

/**
 * Reads the goal from Teamwork Graph as the current user and queues an evidence
 * job. The consumer has no user context, so everything it needs from the graph
 * travels in the payload. Must be called where a user is present (resolvers,
 * Rovo actions).
 *
 * Returns false when the goal has no updates yet, or when a job for it was
 * queued recently (unless `force`, for user actions that must recompute now).
 */
export async function queueEvidenceJob(
  goalAri: string,
  accountId: string,
  { extraKeys = [] as string[], force = false } = {}
): Promise<boolean> {
  if (!(await claimEvidenceJob(goalAri, JOB_REQUEUE_INTERVAL_MS, force))) return false;

  const [goal, twgKeys, sqlLinks] = await Promise.all([
    getGoalFull(goalAri),
    getGoalLinkedWorkItems(goalAri),
    getGoalLinks(goalAri),
  ]);
  if (!goal?.latestUpdate) return false;

  const workKeys = [...new Set([...twgKeys, ...sqlLinks.map((l) => l.issueKey), ...extraKeys])];
  const payload: EvidenceJobPayload = {
    goalAri,
    workKeys,
    updateTimestamp: goal.latestUpdate.createdAt,
    requestedBy: accountId,
    // Checked here, as the user; the consumer can't check it as the app.
    authorizedProjects: await browsableProjects(workKeys.map(projectKeyFromIssueKey)),
    goal,
  };
  await evidenceQueue.push({ body: payload as unknown as Record<string, unknown> });
  return true;
}

export function isStale(computedAt: string | null | undefined): boolean {
  if (!computedAt) return true;
  return Date.now() - new Date(computedAt).getTime() > SNAPSHOT_TTL_MS;
}
