import { asUser, getAppContext } from '@forge/api';
import {
  GET_USER_GOALS_AND_PROJECTS,
  GET_GOAL_UPDATES,
  GET_GOAL_BY_ARI,
  GET_WORK_ITEM_GOALS,
  TWG_PAGE_SIZE,
} from './queries';
import { GoalNode, GoalUpdate, StatusLevel } from '../evidence/types';
import { searchGoalFieldLinks, searchRecentEpics } from '../jira/search';

export interface TwgGoalRef {
  ari: string;
  key?: string;
  name: string;
  url?: string;
  type: 'goal' | 'project';
  ownerId?: string;
  state: StatusLevel;
  /** Goals only: whether the goal has at least one status update. */
  hasUpdates?: boolean;
  /** Goals only: when the latest status update was posted. */
  latestUpdateAt?: string;
  startDate?: string;
  targetDate?: string;
  createdAt: string;
}

// Safety cap on pagination loops (25 per page).
const MAX_PAGES = 8;
// How many recent epics to check when discovering goal -> work links.
const LINK_DISCOVERY_EPICS = 25;
const LINK_CACHE_TTL_MS = 60_000;

// ── Low-level call ───────────────────────────────────────────────────────────

const MAX_ATTEMPTS = 3;
const RETRY_BASE_MS = 800;

async function twg<T = any>(label: string, query: string, variables: Record<string, unknown>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const response = await asUser().requestTeamworkGraph(query, variables);
    const text = await response.text();
    // Rate limiting shows up as HTTP 429, or as a 200 whose errors say 429
    // (per-node failures inside a curated query).
    let errorText = '';
    try {
      errorText = (JSON.parse(text).errors ?? []).map((e: any) => e?.message ?? '').join(' ');
    } catch {
      // not JSON; rely on the status code
    }
    // Transient failures seen on 8 Dec: "429 TOO_MANY_REQUESTS", "Rate limit
    // exceeded for this request", "Permission checks are temporarily unavailable".
    const rateLimited = response.status === 429 || response.status === 503
      || /\b429\b|TOO_MANY_REQUESTS|rate limit|temporarily unavailable|retry after/i.test(errorText);
    if (rateLimited && attempt < MAX_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, RETRY_BASE_MS * 2 ** (attempt - 1)));
      continue;
    }
    if (!response.ok) {
      throw new Error(`TWG ${label} failed: ${response.status} ${text.slice(0, 500)}`);
    }
    const json = JSON.parse(text);
    if (json.errors?.length) {
      const msg = json.errors.map((e: any) => e.message).join('; ');
      // Partial data is still useful; only fail when nothing came back.
      if (!json.data) throw new Error(`TWG ${label} error: ${msg}`);
      console.warn(`TWG ${label} partial errors: ${msg.slice(0, 300)}`);
    }
    return json.data as T;
  }
}

export function userAri(accountId: string): string {
  return accountId.startsWith('ari:') ? accountId : `ari:cloud:identity::user/${accountId}`;
}

/** Goal ARIs look like ari:cloud:townsquare:<cloudId>:goal/<uuid>. */
export function cloudIdFromGoalAri(goalAri: string): string | null {
  const m = goalAri.match(/^ari:cloud:townsquare:([^:]+):/);
  return m ? m[1] : null;
}

function issueAri(cloudId: string, issueId: string): string {
  return `ari:cloud:jira:${cloudId}:issue/${issueId}`;
}

// ── Goals and projects for a user ─────────────────────────────────────────────

export async function getUserGoalsAndProjects(accountId: string): Promise<TwgGoalRef[]> {
  const refs: TwgGoalRef[] = [];
  let after: string | null = null;
  let pages = 0;

  do {
    const data: any = await twg('getUserGoalsAndProjects', GET_USER_GOALS_AND_PROJECTS, {
      userId: userAri(accountId),
      first: TWG_PAGE_SIZE,
      after,
    });
    const conn = data?.atlassianUserGoalsAndProjects;
    for (const edge of conn?.edges ?? []) {
      const node = edge?.node;
      if (!node?.id || node.archived) continue;
      const isGoal = node.__typename === 'AtlassianGoal';
      refs.push({
        ari: node.id,
        key: node.key ?? undefined,
        name: node.name ?? node.key ?? node.id,
        url: node.url ?? undefined,
        type: isGoal ? 'goal' : 'project',
        ownerId: node.owner?.accountId ?? undefined,
        // Goals carry no state field; it comes from the latest update below.
        state: normalizeState(isGoal ? undefined : node.state),
        startDate: node.startedAt ?? undefined,
        targetDate: node.dueDateEndedAt ?? undefined,
        createdAt: node.createdAt ?? new Date(0).toISOString(),
      });
    }
    after = conn?.pageInfo?.hasNextPage ? conn.pageInfo.endCursor : null;
  } while (after && ++pages < MAX_PAGES);

  // The same goal can appear once per role (owns, watches, viewed...).
  // Keep the first occurrence of each.
  const seen = new Set<string>();
  const unique = refs.filter((r) => !seen.has(r.ari) && seen.add(r.ari));

  // A goal's current status is the state of its latest update.
  await Promise.all(
    unique
      .filter((r) => r.type === 'goal')
      .map(async (r) => {
        const updates = await getGoalUpdates(r.ari);
        r.hasUpdates = updates.length > 0;
        if (updates[0]) {
          r.state = updates[0].state;
          r.latestUpdateAt = updates[0].createdAt;
        }
      })
  );

  return unique;
}

// ── Goal updates ──────────────────────────────────────────────────────────────

/** Updates for a goal, newest first. Missed-update markers are dropped. */
export async function getGoalUpdates(goalAri: string): Promise<GoalUpdate[]> {
  const updates: GoalUpdate[] = [];
  let after: string | null = null;
  let pages = 0;

  do {
    const data: any = await twg('getGoalUpdates', GET_GOAL_UPDATES, {
      goalId: goalAri,
      first: TWG_PAGE_SIZE,
      after,
    });
    const conn = data?.atlassianGoalUpdates;
    for (const edge of conn?.edges ?? []) {
      const n = edge?.node;
      if (!n?.id || n.missedUpdate || !n.newState || !n.createdAt) continue;
      updates.push({
        id: n.id,
        state: normalizeState(n.newState),
        createdAt: n.createdAt,
        createdBy: n.creator?.accountId ?? '',
        score: n.newScore ?? undefined,
        newDueDate: n.newDueDateEndedAt ?? undefined,
      });
    }
    after = conn?.pageInfo?.hasNextPage ? conn.pageInfo.endCursor : null;
  } while (after && ++pages < MAX_PAGES);

  return updates.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

// ── Goal -> linked Jira work items ────────────────────────────────────────────

// One discovery pass serves every goal in the same invocation. The results
// depend on the calling user's permissions, so the cache is keyed by the
// invocation and never reused for another request (or another user).
let linkCache: { key: string; at: number; byGoal: Map<string, string[]> } | null = null;

function invocationKey(cloudId: string): string {
  try {
    return `${cloudId}/${getAppContext().invocationId}`;
  } catch {
    return `${cloudId}/${Date.now()}`; // no context (tests): don't share
  }
}

/**
 * Jira work item keys linked to a goal.
 *
 * Primary source: Jira's native Goals field, searched site-wide with JQL.
 * Secondary: Teamwork Graph `jiraWorkItemGoals` on the user's recent epics,
 * for links the field search can't see. Links stored in the app's own table
 * are merged in by callers.
 */
export async function getGoalLinkedWorkItems(goalAri: string): Promise<string[]> {
  const cloudId = cloudIdFromGoalAri(goalAri);
  if (!cloudId) return [];

  const key = invocationKey(cloudId);
  if (!linkCache || linkCache.key !== key || Date.now() - linkCache.at > LINK_CACHE_TTL_MS) {
    linkCache = { key, at: Date.now(), byGoal: await discoverGoalLinks(cloudId) };
  }
  return linkCache.byGoal.get(goalAri) ?? [];
}

async function discoverGoalLinks(cloudId: string): Promise<Map<string, string[]>> {
  const byGoal = new Map<string, string[]>();
  const add = (goalId: string, issueKey: string) => {
    const keys = byGoal.get(goalId) ?? [];
    if (!keys.includes(issueKey)) byGoal.set(goalId, [...keys, issueKey]);
  };

  let fromField = 0;
  try {
    const fieldLinks = await searchGoalFieldLinks();
    for (const [goalId, keys] of fieldLinks ?? []) {
      keys.forEach((k) => add(goalId, k));
      fromField += keys.length;
    }
  } catch (err: any) {
    console.warn(`Goal link discovery: Goals field search failed: ${err?.message}`);
  }

  let epics;
  try {
    epics = await searchRecentEpics(LINK_DISCOVERY_EPICS);
  } catch (err: any) {
    console.warn(`Goal link discovery: epic search failed: ${err?.message}`);
    return byGoal;
  }

  await Promise.all(
    epics.map(async (epic) => {
      try {
        const data: any = await twg('getWorkItemGoals', GET_WORK_ITEM_GOALS, { id: issueAri(cloudId, epic.id) });
        for (const edge of data?.jiraWorkItemGoals?.edges ?? []) {
          const goalId = edge?.node?.id;
          if (!goalId) continue;
          add(goalId, epic.key);
        }
      } catch (err: any) {
        console.warn(`Goal link discovery: ${epic.key} failed: ${err?.message}`);
      }
    })
  );
  console.log(`Goal link discovery: ${fromField} links from the Goals field, ${epics.length} recent epics checked in Teamwork Graph; ${byGoal.size} goals linked`);
  return byGoal;
}

// ── Full goal node for the evidence engine ────────────────────────────────────

export async function getGoalFull(goalAri: string): Promise<GoalNode | null> {
  const [goalData, updates] = await Promise.all([
    twg<any>('getGoalByAri', GET_GOAL_BY_ARI, { id: goalAri }),
    getGoalUpdates(goalAri),
  ]);
  const goal = goalData?.atlassianGoalByAri?.edges?.[0]?.node;
  const latestUpdate = updates[0];
  if (!goal && !latestUpdate) return null;

  return {
    ari: goalAri,
    name: goal?.name ?? goalAri,
    state: latestUpdate?.state ?? 'ON_TRACK',
    startDate: goal?.startedAt ?? undefined,
    targetDate: latestUpdate?.newDueDate ?? goal?.dueDateEndedAt ?? undefined,
    createdAt: goal?.createdAt ?? updates[updates.length - 1]?.createdAt ?? new Date().toISOString(),
    latestUpdate,
    updates,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export function normalizeState(raw: string | undefined | null): StatusLevel {
  if (!raw) return 'ON_TRACK';
  const upper = raw.toUpperCase().replace(/[\s-]/g, '_');
  if (upper === 'AT_RISK' || upper === 'ATRISK') return 'AT_RISK';
  if (upper === 'OFF_TRACK' || upper === 'OFFTRACK') return 'OFF_TRACK';
  // ON_TRACK, DONE, PENDING, PAUSED... are not a "worse than claimed" signal.
  return 'ON_TRACK';
}
