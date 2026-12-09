import { describe, it, expect, vi, beforeEach } from 'vitest';

const requestJira = vi.fn();
vi.mock('@forge/api', () => ({
  getAppContext: () => ({ installationAri: 'ari:test' }),
  asUser: () => ({ requestJira }),
  asApp: () => ({ requestJira }),
  route: (s: TemplateStringsArray, ...v: unknown[]) => s.reduce((a, p, i) => a + p + (i < v.length ? String(v[i]) : ''), ''),
}));

import { fetchIssuesWithChangelogs } from '../../src/backend/jira/changelog';

function issue(key: string) {
  return {
    key,
    id: key,
    fields: {
      summary: key,
      status: { name: 'To Do', statusCategory: { key: 'new' } },
      issuetype: { name: 'Story' },
      created: '2026-12-01T00:00:00.000Z',
      updated: '2026-12-01T00:00:00.000Z',
    },
    changelog: { histories: [] },
  };
}

beforeEach(() => {
  requestJira.mockReset();
});

describe('fetchIssuesWithChangelogs', () => {
  it('skips issues that were deleted (404) and keeps the rest', async () => {
    requestJira.mockImplementation(async (path: string) =>
      path === '/rest/api/3/field'
        ? { ok: true, status: 200, json: async () => [] }
        : path.includes('/issue/GONE-1')
        ? { ok: false, status: 404, json: async () => ({}) }
        : { ok: true, status: 200, json: async () => issue(path.match(/issue\/([^?]+)/)![1]) }
    );
    const result = await fetchIssuesWithChangelogs(['A-1', 'GONE-1', 'A-2'], 'app');
    expect(result.map((r) => r.issue.key)).toEqual(['A-1', 'A-2']);
  });

  it('still fails on other errors', async () => {
    requestJira.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    await expect(fetchIssuesWithChangelogs(['A-1'])).rejects.toThrow('500');
  });
});
