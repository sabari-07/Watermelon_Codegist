import { describe, it, expect } from 'vitest';
import { extractGoalKey, findGoal } from '../../src/backend/twg/parse';

const GOALS = [
  { ari: 'ari:cloud:townsquare:site:goal/7e9f', key: 'BQKCMEJI-1', name: 'Improve Onboarding Completion Rate' },
  { ari: 'ari:cloud:townsquare:site:goal/09b6', key: 'BQKCMEJI-2', name: 'Ship Faster Mobile App' },
];
const URL = 'https://home.atlassian.com/o/3dd666fe-4782-4c10-9b83-ae7b8c5a6abc/s/acd440d7-512b-4fa9-8816-df9bae637d7b/goal/BQKCMEJI-2';

describe('extractGoalKey', () => {
  it('reads the key from a Goals URL, with or without a trailing path or query', () => {
    expect(extractGoalKey(URL)).toBe('BQKCMEJI-2');
    expect(extractGoalKey(`${URL}/updates?x=1`)).toBe('BQKCMEJI-2');
  });
  it('accepts a bare key in any case', () => {
    expect(extractGoalKey('onb-1')).toBe('ONB-1');
  });
  it('returns null for names', () => {
    expect(extractGoalKey('Ship Faster Mobile App')).toBeNull();
  });
});

describe('findGoal', () => {
  it('finds by pasted Goals URL', () => expect(findGoal(URL, GOALS)?.key).toBe('BQKCMEJI-2'));
  it('finds by ARI', () => expect(findGoal('ari:cloud:townsquare:site:goal/7e9f', GOALS)?.key).toBe('BQKCMEJI-1'));
  it('finds by key', () => expect(findGoal('bqkcmeji-1', GOALS)?.key).toBe('BQKCMEJI-1'));
  it('finds by partial name', () => expect(findGoal('mobile app', GOALS)?.key).toBe('BQKCMEJI-2'));
  it('returns null for an unknown ARI instead of guessing by name', () =>
    expect(findGoal('ari:cloud:townsquare:site:goal/nope', GOALS)).toBeNull());
  it('returns null for blank input', () => expect(findGoal('  ', GOALS)).toBeNull());
});
