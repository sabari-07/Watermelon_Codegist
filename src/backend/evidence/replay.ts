import { GoalUpdate, StatusLevel, TimelinePoint } from './types';
import { statusToLevel } from './engine';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Longest timeline the replay computes (one evaluation per day). */
export const MAX_REPLAY_DAYS = 120;

export interface EarlyWarning {
  /** First day the evidence was worse than the claim in force that day. */
  alertDate: string;
  /** Evidence status on the alert day. */
  alertState: StatusLevel;
  /** Day an update first matched or admitted that status, if one did. */
  caughtUpDate?: string;
  /** Days from alert to catch-up, or to today if the claim never caught up. */
  days: number;
  /** True while the latest claim is still better than the evidence. */
  ongoing: boolean;
}

/** UTC calendar days from `from` (YYYY-MM-DD) to `to`, inclusive, capped. */
export function utcDays(from: string, to: string, max = MAX_REPLAY_DAYS): string[] {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  const days: string[] = [];
  for (let t = Math.max(start, end - (max - 1) * DAY_MS); t <= end; t += DAY_MS) {
    days.push(new Date(t).toISOString().slice(0, 10));
  }
  return days;
}

/**
 * One point per day from the first update to today. `evaluateAt` returns the
 * evidence at the end of that day, measured against the update in force then.
 * Each point carries the claim in force that day; `claimedState` is set only
 * on days an update was posted (for the chart's dots).
 */
export function buildTimeline(
  updates: GoalUpdate[],
  today: string,
  evaluateAt: (asOf: string, updateInForce: GoalUpdate) => { status: StatusLevel; score: number }
): TimelinePoint[] {
  const chronological = [...updates].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (chronological.length === 0) return [];

  const postedOn = new Map<string, GoalUpdate>();
  for (const u of chronological) postedOn.set(u.createdAt.slice(0, 10), u); // last update of the day wins

  return utcDays(chronological[0].createdAt.slice(0, 10), today).map((day) => {
    const asOf = `${day}T23:59:59.999Z`;
    const inForce = [...chronological].reverse().find((u) => u.createdAt <= asOf) ?? chronological[0];
    const result = evaluateAt(asOf, inForce);
    const point: TimelinePoint = {
      date: day,
      claimInForce: inForce.state,
      evidenceState: result.status,
      evidenceScore: result.score,
    };
    const posted = postedOn.get(day);
    if (posted) point.claimedState = posted.state;
    return point;
  });
}

/**
 * How early the evidence warned before the status said so.
 *
 * Looks at the most recent stretch of days where the evidence was worse than
 * the claim in force. If an update during or right after that stretch raised
 * the claim to at least the alert status, the warning ran from the alert day
 * to that update. If the stretch runs to today, the warning is ongoing.
 * Stretches that ended because the work recovered (no update admitted it)
 * aren't warnings and are skipped. Returns null when there's nothing to show.
 */
export function computeEarlyWarning(timeline: TimelinePoint[]): EarlyWarning | null {
  const gapOn = (p: TimelinePoint) => statusToLevel(p.evidenceState) > statusToLevel(p.claimInForce!);

  for (let end = timeline.length - 1; end >= 0; end--) {
    if (!gapOn(timeline[end])) continue;

    let start = end;
    while (start > 0 && gapOn(timeline[start - 1])) start--;
    const alert = timeline[start];
    const alertLevel = statusToLevel(alert.evidenceState);

    if (end === timeline.length - 1) {
      return { alertDate: alert.date, alertState: alert.evidenceState, days: daysBetween(alert.date, timeline[end].date), ongoing: true };
    }

    // The stretch ended the next day: was it because an update admitted it?
    const next = timeline[end + 1];
    if (next.claimedState && statusToLevel(next.claimedState) >= alertLevel) {
      return {
        alertDate: alert.date,
        alertState: alert.evidenceState,
        caughtUpDate: next.date,
        days: daysBetween(alert.date, next.date),
        ongoing: false,
      };
    }
    end = start; // recovered without an update; look at earlier stretches
  }
  return null;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}
