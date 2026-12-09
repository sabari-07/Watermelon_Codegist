import { EvidenceJobPayload, MismatchType } from '../evidence/types';
import { evaluate, computeGap, statusToLevel } from '../evidence/engine';
import { fetchIssuesWithChangelogs } from '../jira/changelog';
import { fetchLinksForIssues } from '../jira/links';
import { upsertSnapshot, getGoalLinks } from '../sql/repo';
import { projectKeyFromIssueKey } from '../auth/canBrowseProject';
import { expandWithChildren } from '../jira/search';
import { getSettings } from '../resolvers/settings';

export async function handler(event: any): Promise<void> {
  const payload: EvidenceJobPayload = event.body ?? event.payload ?? event;
  const { goalAri, updateTimestamp, requestedBy, goal: goalNode } = payload;

  if (!goalAri || !updateTimestamp || !requestedBy || !goalNode || !Array.isArray(payload.authorizedProjects)) {
    console.warn('evidence job skipped: incomplete payload', JSON.stringify({ goalAri, updateTimestamp, requestedBy, hasGoal: !!goalNode }));
    return;
  }

  const settings = await getSettings();

  // Work keys come from the resolver (TWG links + app link table). Re-read the
  // app link table in case links were added after the job was queued.
  const sqlLinks = await getGoalLinks(goalAri);
  const candidateKeys = [...new Set([...(payload.workKeys ?? []), ...sqlLinks.map((l) => l.issueKey)])];

  // Authorization: this consumer reads Jira as the app, so only keep work in
  // projects the resolver confirmed the requesting user can browse.
  const allowedProjects = new Set(payload.authorizedProjects);
  const skipped = [...new Set(candidateKeys.map(projectKeyFromIssueKey))].filter((p) => !allowedProjects.has(p));
  if (skipped.length) console.warn(`evidence job: ${requestedBy} cannot browse ${skipped.join(', ')}; skipping those work items`);
  const linkedKeys = candidateKeys.filter((k) => allowedProjects.has(projectKeyFromIssueKey(k)));
  // Add children of linked epics; again only in authorized projects.
  const allKeys = (await expandWithChildren(linkedKeys, 'app'))
    .filter((k) => allowedProjects.has(projectKeyFromIssueKey(k)));
  const claimedState = goalNode.latestUpdate?.state ?? 'ON_TRACK';

  if (allKeys.length === 0) {
    console.log(`evidence: "${goalNode.name}" claimed ${claimedState}, no linked work (candidates: ${candidateKeys.length})`);
    // Store a low-confidence snapshot with no signals
    await upsertSnapshot({
      goalAri,
      claimedState,
      claimedAt: updateTimestamp,
      evidenceState: 'ON_TRACK',
      gap: 0,
      confidence: 'LOW',
      signalsJson: [],
      computedAt: new Date().toISOString(),
      mismatchType: null,
    });
    return;
  }

  // Fetch all issues with changelogs
  const issues = await fetchIssuesWithChangelogs(allKeys, 'app');
  const links = await fetchLinksForIssues(allKeys, 'app');

  const now = new Date().toISOString();

  // Evaluate evidence at time of posting ("contradicted at posting")
  const atPosting = evaluate({
    goal: goalNode,
    issues,
    links,
    updateCreatedAt: updateTimestamp,
    asOf: updateTimestamp,
    settings,
  });

  // Evaluate evidence now ("drift")
  const atNow = evaluate({
    goal: goalNode,
    issues,
    links,
    updateCreatedAt: updateTimestamp,
    asOf: now,
    settings,
  });

  // The worse of the two is the authoritative evidence state
  const evidenceResult = statusToLevel(atNow.status) >= statusToLevel(atPosting.status) ? atNow : atPosting;
  const gap = computeGap(claimedState, evidenceResult.status);

  // Determine mismatch type
  let mismatchType: MismatchType = null;
  if (gap > 0) {
    const gapAtPosting = computeGap(claimedState, atPosting.status);
    mismatchType = gapAtPosting > 0 ? 'CONTRADICTED_AT_POSTING' : 'DRIFT';
  }

  console.log(`evidence: "${goalNode.name}" claimed ${claimedState}, evidence ${evidenceResult.status} (score ${evidenceResult.score}, gap ${gap}, ${evidenceResult.confidence}) from ${allKeys.length} items [${allKeys.join(', ')}]; fired: ${evidenceResult.signals.filter((s) => s.triggered).map((s) => s.id).join(',') || 'none'}`);

  await upsertSnapshot({
    goalAri,
    claimedState,
    claimedAt: updateTimestamp,
    evidenceState: evidenceResult.status,
    gap,
    confidence: evidenceResult.confidence,
    signalsJson: evidenceResult.signals,
    computedAt: now,
    mismatchType,
  });
}
