import { getAppContext, route } from '@forge/api';
import { jira, siteCacheKey } from '../jira/request';
import { getCurrentUser } from '../jira/search';
import { getSnapshot, runMigrations } from '../sql/repo';
import { getUserGoalsAndProjects, TwgGoalRef } from '../twg/client';
import { findGoal, statusLabel } from '../twg/parse';
import { queueEvidenceJob, isStale } from '../evidence/queue';
import { GoalSnapshot } from '../evidence/types';

/**
 * Shared setup for Rovo actions: the calling user and the goals they can see.
 *
 * Every action only ever reports on these goals. The snapshot table is
 * site-wide, so filtering by the user's visible goals is what keeps one user
 * from reading evidence about goals they can't open in Atlassian Goals.
 */
export async function loadUserGoals(): Promise<{ accountId: string; goals: TwgGoalRef[] }> {
  await runMigrations();
  const me = await getCurrentUser();
  const goals = (await getUserGoalsAndProjects(me.accountId)).filter((g) => g.type === 'goal');
  console.log(`rovo action ${actionName()}: ${goals.length} visible goals`);
  return { accountId: me.accountId, goals };
}

function actionName(): string {
  try {
    return getAppContext().moduleKey;
  } catch {
    return 'unknown';
  }
}

export type GoalLookup = { goal: TwgGoalRef } | { error: string; availableGoals: string[] };

/** Resolves a goal key, URL, ARI or name to one of the user's visible goals. */
export function resolveGoal(input: string | undefined, goals: TwgGoalRef[]): GoalLookup {
  const goal = input ? findGoal(input, goals) : null;
  if (goal) return { goal };
  return {
    error: input
      ? `No goal you can see matches "${input}". Use the goal key (for example ONB-1), its URL, or part of its name.`
      : 'A goal is required: use its key (for example ONB-1), its URL, or part of its name.',
    availableGoals: goals.map((g) => (g.key ? `${g.key}: ${g.name}` : g.name)),
  };
}

export type SnapshotState =
  | { status: 'ready'; snapshot: GoalSnapshot }
  | { status: 'computing'; message: string }
  | { status: 'no-evidence'; message: string }
  | { status: 'no-updates'; message: string };

/**
 * The goal's evidence snapshot, recomputing in the background when it's
 * missing, older than the TTL, or computed for an older claim.
 */
export async function snapshotFor(goal: TwgGoalRef, accountId: string): Promise<SnapshotState> {
  if (goal.hasUpdates === false) {
    return {
      status: 'no-updates',
      message: `"${goal.name}" has no status updates yet, so there is no claim to check. Post an update in Atlassian Goals first.`,
    };
  }
  const snapshot = await getSnapshot(goal.ari);
  const claimChanged = !!snapshot && snapshot.claimedState !== goal.state;

  if (!snapshot || claimChanged || isStale(snapshot.computedAt)) {
    try {
      await queueEvidenceJob(goal.ari, accountId);
    } catch (err: any) {
      console.warn(`action: could not queue evidence for ${goal.ari}: ${err?.message}`);
    }
  }

  if (!snapshot || claimChanged) {
    return {
      status: 'computing',
      message: `Evidence for "${goal.name}" is being computed. Ask again in about 30 seconds.`,
    };
  }
  if ((snapshot.signalsJson?.length ?? 0) === 0) {
    return {
      status: 'no-evidence',
      message: `"${goal.name}" claims ${statusLabel(goal.state)}, but no Jira work is linked to it, so nothing backs the claim (an unbacked claim). Link the goal's epics in Jira's Goals field, or in Watermelon's Setup page (step 3).`,
    };
  }
  return { status: 'ready', snapshot };
}

const baseUrlCache = new Map<string, string>();

/** The site's base URL, e.g. https://example.atlassian.net. */
export async function siteBaseUrl(): Promise<string | null> {
  const cached = baseUrlCache.get(siteCacheKey());
  if (cached) return cached;
  try {
    const resp = await jira('user').requestJira(route`/rest/api/3/serverInfo`, {
      headers: { 'Accept': 'application/json' },
    });
    if (resp.ok) {
      const url = ((await resp.json()) as any).baseUrl?.replace(/\/$/, '');
      if (url) {
        baseUrlCache.set(siteCacheKey(), url);
        return url;
      }
    }
  } catch {
    // fall back to the raw references
  }
  return null;
}

/**
 * Turns the engine's `jira:issue:KEY` references into browse URLs the agent
 * can cite, de-duplicated and capped. Unknown formats pass through unchanged.
 */
export async function toSourceUrls(links: string[], max = 20): Promise<string[]> {
  const base = await siteBaseUrl();
  const urls = links.map((l) => {
    const key = l.match(/^jira:issue:(.+)$/)?.[1];
    return key && base ? `${base}/browse/${key}` : l;
  });
  return [...new Set(urls)].slice(0, max);
}

/** Link to the goal itself in Atlassian Goals, when known. */
export function goalSource(goal: TwgGoalRef): string[] {
  return goal.url ? [goal.url] : [];
}
