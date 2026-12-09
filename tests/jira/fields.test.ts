import { describe, it, expect, vi, beforeEach } from 'vitest';

const requestJira = vi.fn();
let installation = 'ari:site-A';
vi.mock('@forge/api', () => ({
  getAppContext: () => ({ installationAri: installation }),
  asUser: () => ({ requestJira }),
  asApp: () => ({ requestJira }),
  route: (s: TemplateStringsArray, ...v: unknown[]) => s.reduce((a, p, i) => a + p + (i < v.length ? String(v[i]) : ''), ''),
}));

import { getFieldIds, readStoryPoints, readFlagged, issueFieldList } from '../../src/backend/jira/fields';

// Field list as returned by the Forge demo site on 8 Dec 2026.
const DEMO_SITE_FIELDS = [
  { id: 'customfield_10031', name: 'Story Points', schema: { custom: 'com.atlassian.jira.plugin.system.customfieldtypes:float' } },
  { id: 'customfield_10021', name: 'Flagged', schema: { custom: 'com.atlassian.jira.plugin.system.customfieldtypes:multicheckboxes' } },
  { id: 'customfield_10016', name: 'Story point estimate', schema: { custom: 'com.pyxis.greenhopper.jira:jsw-story-points' } },
  { id: 'duedate', name: 'Due date', schema: {} },
  { id: 'customfield_10227', name: 'Goals', schema: { custom: 'com.atlassian.jira.plugin.system.customfieldtypes:goals' } },
  { id: 'customfield_10332', name: 'Goal', schema: { custom: 'com.atlassian.jira.plugin.system.customfieldtypes:multicheckboxes' } },
];

beforeEach(() => {
  requestJira.mockReset();
});

describe('getFieldIds', () => {
  it('finds both story-point fields and the Flagged field by name, not by fixed ID', async () => {
    installation = 'ari:site-A';
    requestJira.mockResolvedValue({ ok: true, json: async () => DEMO_SITE_FIELDS });
    const ids = await getFieldIds();
    expect(ids.storyPoints).toEqual(['customfield_10016', 'customfield_10031']);
    expect(ids.flagged).toBe('customfield_10021');
    // The native Goals field by type, not the look-alike "Goal" checkbox field.
    expect(ids.goals).toBe('customfield_10227');
    expect(issueFieldList(ids)).toEqual(expect.arrayContaining(['customfield_10016', 'customfield_10031', 'customfield_10021', 'duedate']));
  });

  it('caches per installation, so one site never gets another site\'s IDs', async () => {
    installation = 'ari:site-B';
    requestJira.mockResolvedValue({ ok: true, json: async () => [{ id: 'customfield_20000', name: 'Story Points' }] });
    const b = await getFieldIds();
    expect(b.storyPoints).toEqual(['customfield_20000']);
    expect(b.flagged).toBeNull();

    installation = 'ari:site-A';
    const a = await getFieldIds(); // cached from the first test
    expect(a.storyPoints).toEqual(['customfield_10016', 'customfield_10031']);
    expect(requestJira).toHaveBeenCalledTimes(1);
  });
});

describe('readers', () => {
  const ids = { storyPoints: ['customfield_10016', 'customfield_10031'], flagged: 'customfield_10021', goals: null };

  it('reads story points from whichever candidate field has a number', () => {
    expect(readStoryPoints({ customfield_10016: null, customfield_10031: 5 }, ids)).toBe(5);
    expect(readStoryPoints({ customfield_10016: 3, customfield_10031: 5 }, ids)).toBe(3);
    expect(readStoryPoints({}, ids)).toBeUndefined();
  });

  it('reads Flagged only when the site has the field', () => {
    expect(readFlagged({ customfield_10021: [{ value: 'Impediment' }] }, ids)).toBe(true);
    expect(readFlagged({ customfield_10021: null }, ids)).toBe(false);
    expect(readFlagged({ customfield_10021: [{ value: 'Impediment' }] }, { ...ids, flagged: null })).toBe(false);
  });
});
