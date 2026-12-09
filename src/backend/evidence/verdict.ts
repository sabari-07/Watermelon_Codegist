import { GoalSnapshot, StatusLevel } from './types';

/**
 * What Watermelon concludes about a goal's latest status claim.
 *
 * - WATERMELON: the evidence is worse than the claim.
 * - BACKED: the evidence agrees with the claim.
 * - PESSIMISTIC: the evidence is better than the claim (helpful, not a fault).
 * - UNBACKED: the goal claims a status but has no linked Jira work, so nothing
 *   supports the claim. On most sites this is the most common finding.
 * - NO_UPDATES: no status has been claimed yet.
 * - COMPUTING: evidence for the current claim isn't ready yet.
 */
export type Verdict = 'WATERMELON' | 'BACKED' | 'PESSIMISTIC' | 'UNBACKED' | 'NO_UPDATES' | 'COMPUTING';

/** A claim older than this is stale: it no longer describes the current work. */
export const STALE_CLAIM_DAYS = 35;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ClaimContext {
  hasUpdates?: boolean;
  claimedState: StatusLevel;
  latestUpdateAt?: string;
}

export function verdictFor(goal: ClaimContext, snapshot: GoalSnapshot | undefined | null): Verdict {
  if (goal.hasUpdates === false) return 'NO_UPDATES';
  if (!snapshot || snapshot.claimedState !== goal.claimedState) return 'COMPUTING';
  if ((snapshot.signalsJson?.length ?? 0) === 0) return 'UNBACKED';
  if (snapshot.gap > 0) return 'WATERMELON';
  if (snapshot.gap < 0) return 'PESSIMISTIC';
  return 'BACKED';
}

/** Whole days since the latest update, when it is older than STALE_CLAIM_DAYS. */
export function staleDays(latestUpdateAt: string | undefined, now = Date.now()): number | null {
  if (!latestUpdateAt) return null;
  const days = Math.floor((now - Date.parse(latestUpdateAt)) / DAY_MS);
  return days > STALE_CLAIM_DAYS ? days : null;
}
