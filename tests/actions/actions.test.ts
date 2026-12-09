import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GoalSnapshot, SignalResult } from '../../src/backend/evidence/types';

// ── Mocks ─────────────────────────────────────────────────────────────────────

const state = {
  goals: [] as any[],
  snapshots: [] as GoalSnapshot[],
  queued: [] as string[],
};

vi.mock('@forge/api', () => ({ route: (s: TemplateStringsArray) => s.join(''), asUser: () => ({}), asApp: () => ({}) }));
vi.mock('../../src/backend/jira/request', () => ({
  siteCacheKey: () => 'test-site',
  jira: () => ({
    requestJira: async () => ({ ok: true, json: async () => ({ baseUrl: 'https://example.atlassian.net/' }) }),
  }),
}));
vi.mock('../../src/backend/jira/search', () => ({
  getCurrentUser: async () => ({ accountId: 'me', displayName: 'Me' }),
}));
vi.mock('../../src/backend/sql/repo', () => ({
  runMigrations: async () => undefined,
  getAllSnapshots: async () => state.snapshots,
  getSnapshot: async (ari: string) => state.snapshots.find((s) => s.goalAri === ari) ?? null,
}));
vi.mock('../../src/backend/twg/client', () => ({
  getUserGoalsAndProjects: async () => state.goals,
  getGoalUpdates: async () => [{ id: 'u1' }],
}));
vi.mock('../../src/backend/evidence/queue', () => ({
  queueEvidenceJob: async (ari: string) => {
    state.queued.push(ari);
    return true;
  },
  isStale: (computedAt: string) => Date.now() - new Date(computedAt).getTime() > 15 * 60 * 1000,
}));

import { resolveGoal, toSourceUrls } from '../../src/backend/actions/common';
import { handler as listMismatches } from '../../src/backend/actions/listMismatches';
import { handler as explainGoal } from '../../src/backend/actions/explainGoal';
import { handler as checkUpdate } from '../../src/backend/actions/checkUpdate';
import { handler as portfolioBrief } from '../../src/backend/actions/portfolioBrief';

// ── Fixtures ──────────────────────────────────────────────────────────────────

const NOW = new Date().toISOString();

function goal(key: string, name: string, ownerId = 'me', st = 'ON_TRACK') {
  return { ari: `ari:goal/${key}`, key, name, type: 'goal', ownerId, state: st, url: `https://home.atlassian.com/goal/${key}`, createdAt: NOW };
}

function signal(id: string, score: number, links: string[] = []): SignalResult {
  return { id, triggered: score > 0, weight: score, score, reason: `${id} reason.`, sourceLinks: links };
}

function snap(key: string, evidence: GoalSnapshot['evidenceState'], gap: number, signals: SignalResult[], extra: Partial<GoalSnapshot> = {}): GoalSnapshot {
  return {
    goalAri: `ari:goal/${key}`,
    claimedState: 'ON_TRACK',
    claimedAt: NOW,
    evidenceState: evidence,
    gap,
    confidence: 'HIGH',
    signalsJson: signals,
    computedAt: NOW,
    mismatchType: gap > 0 ? 'DRIFT' : null,
    ...extra,
  };
}

beforeEach(() => {
  state.goals = [
    goal('ONB-1', 'Improve Onboarding Completion Rate'),
    goal('MOB-2', 'Ship Faster Mobile App'),
    goal('OPS-3', 'Reduce incident load', 'someone-else'),
  ];
  state.snapshots = [
    snap('ONB-1', 'OFF_TRACK', 2, [signal('S3', 2, ['jira:issue:SCRUM-1']), signal('S6', 3, ['jira:issue:SCRUM-2']), signal('S1', 0)]),
    snap('MOB-2', 'ON_TRACK', 0, []), // no linked work
    snap('OPS-3', 'AT_RISK', 1, [signal('S4', 2)]),
    // A goal the user cannot see: must never be reported.
    snap('SECRET-9', 'OFF_TRACK', 2, [signal('S6', 3)]),
  ];
  state.queued = [];
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('resolveGoal', () => {
  it('finds a goal by key, as in the agent conversation starters', () => {
    const r = resolveGoal('goal onb-1'.replace('goal ', ''), state.goals as any);
    expect('goal' in r && r.goal.key).toBe('ONB-1');
  });

  it('refuses an ARI for a goal the user cannot see', () => {
    const r = resolveGoal('ari:goal/SECRET-9', state.goals as any);
    expect('error' in r).toBe(true);
  });

  it('lists the available goals with keys when nothing matches', () => {
    const r = resolveGoal('nonexistent', state.goals as any);
    expect('error' in r && r.availableGoals).toContain('ONB-1: Improve Onboarding Completion Rate');
  });
});

describe('toSourceUrls', () => {
  it('turns jira:issue refs into browse URLs and de-duplicates', async () => {
    expect(await toSourceUrls(['jira:issue:SCRUM-1', 'jira:issue:SCRUM-1', 'https://x'])).toEqual([
      'https://example.atlassian.net/browse/SCRUM-1',
      'https://x',
    ]);
  });
});

describe('listMismatches', () => {
  it('scope "mine" only covers goals the user owns, and never goals they cannot see', async () => {
    const r: any = await listMismatches({}, {});
    expect(r.mismatches.map((m: any) => m.goalKey)).toEqual(['ONB-1']);
    expect(r.unbackedClaims.map((u: any) => u.goalName)).toEqual(['Ship Faster Mobile App']);
    expect(r.unbackedClaims[0]).toMatchObject({ goalKey: 'MOB-2', claimedState: 'On track' });
  });

  it('scope "all" adds goals the user can see but does not own, still not hidden ones', async () => {
    const r: any = await listMismatches({ scope: 'all' }, {});
    expect(r.mismatches.map((m: any) => m.goalKey)).toEqual(['ONB-1', 'OPS-3']);
    expect(JSON.stringify(r)).not.toContain('SECRET-9');
  });

  it('cites the goal and browse URLs', async () => {
    const r: any = await listMismatches({}, {});
    expect(r.mismatches[0].sources).toEqual([
      'https://home.atlassian.com/goal/ONB-1',
      'https://example.atlassian.net/browse/SCRUM-1',
      'https://example.atlassian.net/browse/SCRUM-2',
    ]);
  });
});

describe('explainGoal', () => {
  it('returns the score breakdown for a goal looked up by key', async () => {
    const r: any = await explainGoal({ goal: 'ONB-1' }, {});
    expect(r.evidenceState).toBe('Off track');
    expect(r.scoreBreakdown).toBe('S3 +2, S6 +3 = 5');
    expect(r.signalsNotTriggered).toEqual(['S1: S1 reason.']);
  });

  it('says there is not enough evidence instead of calling the claim accurate', async () => {
    const r: any = await explainGoal({ goal: 'MOB-2' }, {});
    expect(r.status).toBe('no-evidence');
    expect(r.gapLabel).toBeUndefined();
  });

  it('queues a recompute and reports computing when the claim changed since the snapshot', async () => {
    state.goals[0].state = 'AT_RISK';
    const r: any = await explainGoal({ goal: 'ONB-1' }, {});
    expect(r.status).toBe('computing');
    expect(state.queued).toEqual(['ari:goal/ONB-1']);
  });
});

describe('stale claims', () => {
  it('lists goals whose latest update is older than 35 days', async () => {
    state.goals[0].latestUpdateAt = new Date(Date.now() - 50 * 86400000).toISOString();
    state.goals[1].latestUpdateAt = new Date(Date.now() - 3 * 86400000).toISOString();
    const r: any = await listMismatches({}, {});
    expect(r.staleClaims.map((s: any) => [s.goalKey, s.daysSinceUpdate])).toEqual([['ONB-1', 50]]);
  });
});

describe('goals with no status updates', () => {
  it('are reported as "no updates yet" instead of computing forever', async () => {
    state.goals.push({ ...goal('NEW-4', 'Brand new goal'), hasUpdates: false });
    const explained: any = await explainGoal({ goal: 'NEW-4' }, {});
    expect(explained.status).toBe('no-updates');
    const listed: any = await listMismatches({}, {});
    expect(listed.noUpdatesYet).toEqual(['Brand new goal']);
    expect(listed.stillComputing).toEqual([]);
    expect(state.queued).not.toContain('ari:goal/NEW-4');
  });
});

describe('checkUpdate', () => {
  it('flags a proposed On track that the evidence does not support', async () => {
    const r: any = await checkUpdate({ goal: 'ONB-1', proposedStatus: 'on track' }, {});
    expect(r.supported).toBe(false);
    expect(r.gap).toBe(2);
    expect(r.suggestedWording).toMatch(/^Off track\./);
  });

  it('accepts colour words for status', async () => {
    const r: any = await checkUpdate({ goal: 'ONB-1', proposedStatus: 'red' }, {});
    expect(r.supported).toBe(true);
  });

  it('rejects an unknown status before any lookup', async () => {
    const r: any = await checkUpdate({ goal: 'ONB-1', proposedStatus: 'great' }, {});
    expect(r.error).toContain('Unknown status');
  });
});

describe('portfolioBrief', () => {
  it('counts, asks questions without verdict words, and excludes hidden goals', async () => {
    const r: any = await portfolioBrief({ scope: 'all' }, {});
    expect(r.summary).toMatchObject({ checked: 2, watermelons: 2, severeWatermelons: 1, unbackedClaims: 1 });
    // Two watermelons plus one question about the unbacked On track claim.
    expect(r.questionsToAsk).toHaveLength(3);
    expect(r.questionsToAsk[2]).toContain('no Jira work is linked');
    expect(r.questionsToAsk.join(' ')).not.toMatch(/\b(lie|lying|wrong|dishonest)\b/i);
    expect(JSON.stringify(r)).not.toContain('SECRET-9');
  });
});
