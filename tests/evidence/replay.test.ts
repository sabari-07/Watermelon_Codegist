import { describe, it, expect } from 'vitest';
import { buildTimeline, computeEarlyWarning, utcDays } from '../../src/backend/evidence/replay';
import type { GoalUpdate, StatusLevel, TimelinePoint } from '../../src/backend/evidence/types';

const upd = (id: string, createdAt: string, state: StatusLevel): GoalUpdate => ({ id, createdAt, state, createdBy: 'u' });

/** Timeline from compact strings: claim in force and evidence per day ("O" on, "A" at risk, "F" off). */
function tl(claims: string, evidence: string, updateDays: number[] = [0]): TimelinePoint[] {
  const map: Record<string, StatusLevel> = { O: 'ON_TRACK', A: 'AT_RISK', F: 'OFF_TRACK' };
  return [...evidence].map((e, i) => ({
    date: `2026-11-${String(i + 1).padStart(2, '0')}`,
    claimInForce: map[claims[i]],
    claimedState: updateDays.includes(i) ? map[claims[i]] : undefined,
    evidenceState: map[e],
    evidenceScore: 0,
  }));
}

describe('utcDays', () => {
  it('lists UTC days inclusively and caps the length', () => {
    expect(utcDays('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(utcDays('2026-01-01', '2026-12-31', 10)).toHaveLength(10);
  });
});

describe('buildTimeline', () => {
  it('measures each day against the update in force that day', () => {
    const updates = [upd('u2', '2026-11-03T15:00:00Z', 'AT_RISK'), upd('u1', '2026-11-01T09:00:00Z', 'ON_TRACK')];
    const seen: string[] = [];
    const timeline = buildTimeline(updates, '2026-11-04', (asOf, inForce) => {
      seen.push(`${asOf.slice(0, 10)}:${inForce.id}`);
      return { status: 'ON_TRACK', score: 0 };
    });
    expect(seen).toEqual(['2026-11-01:u1', '2026-11-02:u1', '2026-11-03:u2', '2026-11-04:u2']);
    expect(timeline.map((p) => p.claimInForce)).toEqual(['ON_TRACK', 'ON_TRACK', 'AT_RISK', 'AT_RISK']);
    expect(timeline.map((p) => p.claimedState)).toEqual(['ON_TRACK', undefined, 'AT_RISK', undefined]);
  });

  it('returns nothing without updates', () => {
    expect(buildTimeline([], '2026-11-04', () => ({ status: 'ON_TRACK', score: 0 }))).toEqual([]);
  });
});

describe('computeEarlyWarning', () => {
  it('measures from the alert day to the update that admitted it', () => {
    // Evidence turns At risk on day 3 (index 2); the claim catches up on day 7 (index 6).
    const w = computeEarlyWarning(tl('OOOOOOAA', 'OOAAAAAA', [0, 6]));
    expect(w).toEqual({ alertDate: '2026-11-03', alertState: 'AT_RISK', caughtUpDate: '2026-11-07', days: 4, ongoing: false });
  });

  it('reports an ongoing warning when the claim never caught up', () => {
    const w = computeEarlyWarning(tl('OOOOO', 'OOFFF'));
    expect(w).toMatchObject({ alertDate: '2026-11-03', alertState: 'OFF_TRACK', days: 2, ongoing: true });
  });

  it('ignores a dip that recovered without any update admitting it', () => {
    expect(computeEarlyWarning(tl('OOOOO', 'OAAOO'))).toBeNull();
  });

  it('does not count an update that only partly admits the problem', () => {
    // Evidence Off track from day 2; the update on day 4 says At risk, still better than Off track.
    const w = computeEarlyWarning(tl('OOOAA', 'OFFFF', [0, 3]));
    expect(w).toMatchObject({ alertDate: '2026-11-02', alertState: 'OFF_TRACK', ongoing: true });
  });

  it('treats a pessimistic claim as no warning', () => {
    expect(computeEarlyWarning(tl('FFFF', 'OOAA'))).toBeNull();
  });
});
