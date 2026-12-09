import { describe, it, expect } from 'vitest';
import { verdictFor, staleDays } from '../../src/backend/evidence/verdict';
import type { GoalSnapshot } from '../../src/backend/evidence/types';

const snap = (gap: number, signals = 1, claimedState: GoalSnapshot['claimedState'] = 'ON_TRACK'): GoalSnapshot => ({
  goalAri: 'g',
  claimedState,
  claimedAt: '2026-12-01T00:00:00Z',
  evidenceState: 'ON_TRACK',
  gap,
  confidence: 'HIGH',
  signalsJson: Array.from({ length: signals }, (_, i) => ({ id: `S${i + 1}`, triggered: false, weight: 1, score: 0, reason: '', sourceLinks: [] })),
  computedAt: '2026-12-01T00:00:00Z',
  mismatchType: null,
});

describe('verdictFor', () => {
  const goal = { hasUpdates: true, claimedState: 'ON_TRACK' as const };

  it('names each outcome', () => {
    expect(verdictFor(goal, snap(2))).toBe('WATERMELON');
    expect(verdictFor(goal, snap(0))).toBe('BACKED');
    expect(verdictFor(goal, snap(-1))).toBe('PESSIMISTIC');
    expect(verdictFor(goal, snap(0, 0))).toBe('UNBACKED');
  });

  it('says "no updates" before anything else, and "computing" for a missing or outdated result', () => {
    expect(verdictFor({ hasUpdates: false, claimedState: 'ON_TRACK' }, snap(2))).toBe('NO_UPDATES');
    expect(verdictFor(goal, null)).toBe('COMPUTING');
    expect(verdictFor(goal, snap(2, 1, 'AT_RISK'))).toBe('COMPUTING'); // snapshot is for an older claim
  });
});

describe('staleDays', () => {
  const now = Date.parse('2026-12-09T12:00:00Z');
  it('returns the age only past 35 days', () => {
    expect(staleDays('2026-11-30T12:00:00Z', now)).toBeNull();
    expect(staleDays('2026-10-01T12:00:00Z', now)).toBe(69);
    expect(staleDays(undefined, now)).toBeNull();
  });
});
