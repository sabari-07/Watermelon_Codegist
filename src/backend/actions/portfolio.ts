import { getAllSnapshots } from '../sql/repo';
import { queueEvidenceJob, isStale } from '../evidence/queue';
import { GoalSnapshot } from '../evidence/types';
import { TwgGoalRef } from '../twg/client';
import { loadUserGoals } from './common';
import { staleDays } from '../evidence/verdict';
import { statusLabel } from '../twg/parse';

/** A goal whose claim nothing backs, or whose claim is old. */
export interface ClaimNote {
  goalKey?: string;
  goalName: string;
  claimedState: string;
  lastUpdate?: string;
  daysSinceUpdate?: number;
  goalUrl?: string;
}

function note(goal: TwgGoalRef): ClaimNote {
  const days = goal.latestUpdateAt ? Math.floor((Date.now() - Date.parse(goal.latestUpdateAt)) / 86400000) : undefined;
  return {
    goalKey: goal.key,
    goalName: goal.name,
    claimedState: statusLabel(goal.state),
    lastUpdate: goal.latestUpdateAt?.slice(0, 10),
    daysSinceUpdate: days,
    goalUrl: goal.url,
  };
}

// Portfolio actions refresh at most this many stale goals per call, so one
// question can't fan out into dozens of Teamwork Graph calls.
const MAX_REFRESH_PER_CALL = 5;

export interface PortfolioEntry {
  goal: TwgGoalRef;
  snapshot: GoalSnapshot;
}

export interface PortfolioView {
  scope: 'mine' | 'all';
  /** Goals with evidence (at least one signal evaluated). */
  entries: PortfolioEntry[];
  /** Goals still being computed (no snapshot, or one for an older claim). */
  computing: string[];
  /** Unbacked claims: a status is claimed, but no Jira work is linked. */
  unbacked: ClaimNote[];
  /** Stale claims: the latest update is older than STALE_CLAIM_DAYS. */
  stale: ClaimNote[];
  /** Goals that have never had a status update, so there is no claim to check. */
  noUpdates: string[];
}

/**
 * Snapshots for the goals the user can see. `mine` = goals they own,
 * `all` = every goal they can see (owned, contributing, watched, viewed).
 * Goals the user can't see are never included, whatever the scope.
 */
export async function loadPortfolio(scopeInput?: string): Promise<PortfolioView> {
  const scope = scopeInput?.toLowerCase() === 'all' ? 'all' : 'mine';
  const { accountId, goals } = await loadUserGoals();
  const inScope = scope === 'all' ? goals : goals.filter((g) => g.ownerId === accountId);

  const snapshots = new Map((await getAllSnapshots()).map((s) => [s.goalAri, s]));
  const view: PortfolioView = { scope, entries: [], computing: [], unbacked: [], stale: [], noUpdates: [] };
  let refreshed = 0;

  for (const goal of inScope) {
    if (goal.hasUpdates === false) {
      view.noUpdates.push(goal.name);
      continue;
    }
    if (staleDays(goal.latestUpdateAt) !== null) view.stale.push(note(goal));
    const snap = snapshots.get(goal.ari);
    const claimChanged = !!snap && snap.claimedState !== goal.state;
    if ((!snap || claimChanged || isStale(snap.computedAt)) && refreshed < MAX_REFRESH_PER_CALL) {
      refreshed++;
      await queueEvidenceJob(goal.ari, accountId).catch((err: any) =>
        console.warn(`portfolio action: could not queue ${goal.ari}: ${err?.message}`)
      );
    }
    if (!snap || claimChanged) view.computing.push(goal.name);
    else if ((snap.signalsJson?.length ?? 0) === 0) view.unbacked.push(note(goal));
    else view.entries.push({ goal, snapshot: snap });
  }
  return view;
}

export function triggeredSources(snapshot: GoalSnapshot): string[] {
  return snapshot.signalsJson.filter((s) => s.triggered).flatMap((s) => s.sourceLinks);
}
