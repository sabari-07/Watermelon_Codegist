import { describe, it, expect, vi, beforeEach } from 'vitest';

// Every TWG call goes through asUser().requestTeamworkGraph(query, variables).
const requestTeamworkGraph = vi.fn();
let invocationId = 'inv-1';
vi.mock('@forge/api', () => ({
  getAppContext: () => ({ invocationId }),
  asUser: () => ({ requestTeamworkGraph }),
  asApp: () => ({}),
  route: (s: TemplateStringsArray) => s.join(''),
}));

const searchRecentEpics = vi.fn();
const searchGoalFieldLinks = vi.fn();
vi.mock('../../src/backend/jira/search', () => ({
  searchRecentEpics: (...a: unknown[]) => searchRecentEpics(...a),
  searchGoalFieldLinks: (...a: unknown[]) => searchGoalFieldLinks(...a),
}));

import {
  userAri,
  cloudIdFromGoalAri,
  normalizeState,
  getGoalUpdates,
  getUserGoalsAndProjects,
  getGoalLinkedWorkItems,
  getGoalFull,
} from '../../src/backend/twg/client';

const CLOUD = 'acd440d7-512b-4fa9-8816-df9bae637d7b';
const GOAL_A = `ari:cloud:townsquare:${CLOUD}:goal/aaaa`;
const GOAL_B = `ari:cloud:townsquare:${CLOUD}:goal/bbbb`;

function ok(data: unknown) {
  return { ok: true, status: 200, text: async () => JSON.stringify({ data }) };
}

function update(id: string, createdAt: string, newState: string, extra: Record<string, unknown> = {}) {
  return { node: { id, createdAt, newState, newScore: 0, missedUpdate: false, creator: { accountId: 'u1' }, ...extra } };
}

/** Routes a mocked TWG call by the field name in the query text. */
function routeBy(handlers: Record<string, (vars: any) => unknown>) {
  requestTeamworkGraph.mockImplementation(async (query: string, vars: any) => {
    const field = Object.keys(handlers).find((f) => query.includes(`${f}(`));
    if (!field) throw new Error(`unexpected query: ${query.slice(0, 80)}`);
    return ok(handlers[field](vars));
  });
}

beforeEach(() => {
  requestTeamworkGraph.mockReset();
  searchRecentEpics.mockReset();
  searchGoalFieldLinks.mockReset();
  searchGoalFieldLinks.mockResolvedValue(null); // site without a Goals field
  invocationId = `inv-${Math.random()}`;
});

describe('ARI helpers', () => {
  it('builds a user ARI from an account ID and leaves an ARI alone', () => {
    expect(userAri('712020:abc')).toBe('ari:cloud:identity::user/712020:abc');
    expect(userAri('ari:cloud:identity::user/712020:abc')).toBe('ari:cloud:identity::user/712020:abc');
  });

  it('reads the cloud ID from a townsquare goal ARI', () => {
    expect(cloudIdFromGoalAri(GOAL_A)).toBe(CLOUD);
    expect(cloudIdFromGoalAri('not-an-ari')).toBeNull();
  });
});

describe('query operation names', () => {
  it('match the gateway rule company_operation (company >= 3, operation >= 4, <= 100)', async () => {
    const queries = await import('../../src/backend/twg/queries');
    const texts = Object.values(queries as Record<string, unknown>).filter((v): v is string => typeof v === 'string');
    expect(texts.length).toBeGreaterThan(0);
    for (const q of texts) {
      const name = q.match(/query\s+(\w+)/)?.[1] ?? '';
      expect(name, q.slice(0, 60)).toMatch(/^[A-Za-z0-9]{3,}_[A-Za-z0-9]{4,}$/);
      expect(name.length).toBeLessThanOrEqual(100);
    }
  });
});

describe('normalizeState', () => {
  it('maps GoalState enum values', () => {
    expect(normalizeState('AT_RISK')).toBe('AT_RISK');
    expect(normalizeState('OFF_TRACK')).toBe('OFF_TRACK');
    expect(normalizeState('off_track')).toBe('OFF_TRACK');
    expect(normalizeState('ON_TRACK')).toBe('ON_TRACK');
    expect(normalizeState('DONE')).toBe('ON_TRACK');
    expect(normalizeState(undefined)).toBe('ON_TRACK');
  });
});

describe('getGoalUpdates', () => {
  it('parses edges, drops missed updates, and sorts newest first', async () => {
    routeBy({
      atlassianGoalUpdates: () => ({
        atlassianGoalUpdates: {
          edges: [
            update('u1', '2026-12-01T10:00:00Z', 'ON_TRACK'),
            update('u2', '2026-12-05T10:00:00Z', 'AT_RISK', { newDueDateEndedAt: '2026-12-31T00:00:00Z' }),
            update('u3', '2026-12-03T10:00:00Z', 'ON_TRACK', { missedUpdate: true }),
          ],
          pageInfo: { hasNextPage: false, endCursor: null },
        },
      }),
    });

    const updates = await getGoalUpdates(GOAL_A);
    expect(updates.map((u) => u.id)).toEqual(['u2', 'u1']);
    expect(updates[0]).toMatchObject({ state: 'AT_RISK', createdBy: 'u1', newDueDate: '2026-12-31T00:00:00Z' });
    expect(requestTeamworkGraph.mock.calls[0][1]).toMatchObject({ goalId: GOAL_A, first: 25 });
  });

  it('retries when Teamwork Graph reports a rate limit inside a 200 response', async () => {
    vi.useFakeTimers();
    const limited = { ok: true, status: 200, text: async () => JSON.stringify({ data: { atlassianGoalUpdates: { edges: [null] } }, errors: [{ message: '429 TOO_MANY_REQUESTS "Too many requests"' }] }) };
    requestTeamworkGraph
      .mockResolvedValueOnce(limited)
      .mockResolvedValueOnce(ok({ atlassianGoalUpdates: { edges: [update('u1', '2026-12-05T10:00:00Z', 'ON_TRACK')], pageInfo: { hasNextPage: false } } }));
    const pending = getGoalUpdates(GOAL_A);
    await vi.runAllTimersAsync();
    expect((await pending).map((u) => u.id)).toEqual(['u1']);
    expect(requestTeamworkGraph).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it.each([
    'Rate limit exceeded for this request. Please reduce your request rate and try again.',
    'Permission checks are temporarily unavailable. Please retry after a short delay.',
  ])('retries on the transient error "%s"', async (message) => {
    vi.useFakeTimers();
    requestTeamworkGraph
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => JSON.stringify({ data: null, errors: [{ message }] }) })
      .mockResolvedValueOnce(ok({ atlassianGoalUpdates: { edges: [update('u1', '2026-12-05T10:00:00Z', 'ON_TRACK')], pageInfo: { hasNextPage: false } } }));
    const pending = getGoalUpdates(GOAL_A);
    await vi.runAllTimersAsync();
    expect((await pending).map((u) => u.id)).toEqual(['u1']);
    vi.useRealTimers();
  });

  it('does not retry a normal response whose IDs happen to contain 429', async () => {
    routeBy({
      atlassianGoalUpdates: () => ({
        atlassianGoalUpdates: { edges: [update('ari:goal-update/4290-429', '2026-12-05T10:00:00Z', 'ON_TRACK')], pageInfo: { hasNextPage: false } },
      }),
    });
    await getGoalUpdates(GOAL_A);
    expect(requestTeamworkGraph).toHaveBeenCalledTimes(1);
  });

  it('throws with the GraphQL error when no data comes back', async () => {
    requestTeamworkGraph.mockResolvedValue({ ok: true, status: 200, text: async () => JSON.stringify({ errors: [{ message: 'boom' }], data: null }) });
    await expect(getGoalUpdates(GOAL_A)).rejects.toThrow('boom');
  });
});

describe('getUserGoalsAndProjects', () => {
  it('passes a user ARI, dedupes roles, skips archived, and takes goal state from the latest update', async () => {
    routeBy({
      atlassianUserGoalsAndProjects: () => ({
        atlassianUserGoalsAndProjects: {
          edges: [
            { node: { __typename: 'AtlassianGoal', id: GOAL_A, key: 'G-1', name: 'Goal A', createdAt: '2026-12-01T00:00:00Z', dueDateEndedAt: '2026-12-31T00:00:00Z' } },
            { node: { __typename: 'AtlassianGoal', id: GOAL_A, key: 'G-1', name: 'Goal A', createdAt: '2026-12-01T00:00:00Z' } },
            { node: { __typename: 'AtlassianGoal', id: GOAL_B, name: 'Old', archived: true } },
            { node: { __typename: 'AtlassianProject', id: 'ari:proj/1', name: 'Proj', state: 'OFF_TRACK', createdAt: '2026-12-01T00:00:00Z' } },
          ],
          pageInfo: { hasNextPage: false, endCursor: null },
        },
      }),
      atlassianGoalUpdates: () => ({
        atlassianGoalUpdates: { edges: [update('u1', '2026-12-05T00:00:00Z', 'AT_RISK')], pageInfo: { hasNextPage: false } },
      }),
    });

    const refs = await getUserGoalsAndProjects('712020:me');
    expect(requestTeamworkGraph.mock.calls[0][1]).toMatchObject({ userId: 'ari:cloud:identity::user/712020:me', first: 25 });
    expect(refs).toHaveLength(2);
    expect(refs[0]).toMatchObject({ ari: GOAL_A, type: 'goal', state: 'AT_RISK', targetDate: '2026-12-31T00:00:00Z' });
    expect(refs[1]).toMatchObject({ type: 'project', state: 'OFF_TRACK' });
  });
});

describe('getGoalLinkedWorkItems via the Goals field', () => {
  it('uses the site-wide Goals field search and merges graph results without duplicates', async () => {
    searchGoalFieldLinks.mockResolvedValue(new Map([[GOAL_A, ['MSD-27', 'MSD-3']]]));
    searchRecentEpics.mockResolvedValue([{ key: 'MSD-27', id: '42' }]);
    routeBy({ jiraWorkItemGoals: () => ({ jiraWorkItemGoals: { edges: [{ node: { id: GOAL_A } }] } }) });

    expect(await getGoalLinkedWorkItems(GOAL_A)).toEqual(['MSD-27', 'MSD-3']);
  });

  it('never reuses one invocation\'s links in another (results depend on the user)', async () => {
    searchGoalFieldLinks.mockResolvedValue(new Map([[GOAL_A, ['MSD-1']]]));
    searchRecentEpics.mockResolvedValue([]);
    await getGoalLinkedWorkItems(GOAL_A);
    invocationId = 'another-user-request';
    searchGoalFieldLinks.mockResolvedValue(new Map());
    expect(await getGoalLinkedWorkItems(GOAL_A)).toEqual([]);
    expect(searchGoalFieldLinks).toHaveBeenCalledTimes(2);
  });

  it('still works from the graph when the field search fails', async () => {
    searchGoalFieldLinks.mockRejectedValue(new Error('400'));
    searchRecentEpics.mockResolvedValue([{ key: 'SCRUM-5', id: '10004' }]);
    routeBy({ jiraWorkItemGoals: () => ({ jiraWorkItemGoals: { edges: [{ node: { id: GOAL_A } }] } }) });
    expect(await getGoalLinkedWorkItems(GOAL_A)).toEqual(['SCRUM-5']);
  });
});

describe('getGoalLinkedWorkItems', () => {
  it('discovers links from the work item side and caches one pass for all goals', async () => {
    searchRecentEpics.mockResolvedValue([{ key: 'SCRUM-5', id: '10004' }, { key: 'SCRUM-6', id: '10005' }]);
    routeBy({
      jiraWorkItemGoals: (vars) => ({
        jiraWorkItemGoals: {
          edges: vars.id.endsWith('/10004') ? [{ node: { id: GOAL_A } }] : [{ node: { id: GOAL_B } }],
        },
      }),
    });

    expect(await getGoalLinkedWorkItems(GOAL_A)).toEqual(['SCRUM-5']);
    expect(await getGoalLinkedWorkItems(GOAL_B)).toEqual(['SCRUM-6']);
    expect(searchRecentEpics).toHaveBeenCalledTimes(1);
    expect(requestTeamworkGraph.mock.calls.map((c) => c[1].id)).toEqual([
      `ari:cloud:jira:${CLOUD}:issue/10004`,
      `ari:cloud:jira:${CLOUD}:issue/10005`,
    ]);
  });
});

describe('getGoalFull', () => {
  it('combines the goal node with its updates', async () => {
    routeBy({
      atlassianGoalByAri: () => ({
        atlassianGoalByAri: { edges: [{ node: { id: GOAL_A, name: 'Goal A', createdAt: '2026-11-20T00:00:00Z', startedAt: '2026-11-21T00:00:00Z', dueDateEndedAt: '2026-12-31T00:00:00Z' } }] },
      }),
      atlassianGoalUpdates: () => ({
        atlassianGoalUpdates: { edges: [update('u1', '2026-12-05T00:00:00Z', 'ON_TRACK')], pageInfo: { hasNextPage: false } },
      }),
    });

    const goal = await getGoalFull(GOAL_A);
    expect(goal).toMatchObject({
      ari: GOAL_A,
      name: 'Goal A',
      state: 'ON_TRACK',
      startDate: '2026-11-21T00:00:00Z',
      targetDate: '2026-12-31T00:00:00Z',
      createdAt: '2026-11-20T00:00:00Z',
    });
    expect(goal?.latestUpdate?.id).toBe('u1');
  });
});
