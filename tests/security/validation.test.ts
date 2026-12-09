import { describe, it, expect, vi } from 'vitest';

vi.mock('@forge/api', () => ({ route: (s: TemplateStringsArray) => s.join(''), asUser: () => ({}), asApp: () => ({}), getAppContext: () => ({}) }));
vi.mock('../../src/backend/sql/repo', () => ({ getSettingsRow: async () => null, saveSettingsRow: async () => undefined }));

import { isIssueKey, normalizeIssueKeys, normalizeProjectKey, jqlQuote } from '../../src/backend/jira/validate';
import { sanitizeSettings } from '../../src/backend/resolvers/settings';
import { DEFAULT_SETTINGS } from '../../src/backend/evidence/config';

describe('issue and project keys', () => {
  it('accepts real keys and rejects JQL fragments', () => {
    expect(isIssueKey('SCRUM-142')).toBe(true);
    expect(isIssueKey('MSD_2-7')).toBe(true);
    expect(isIssueKey('X") OR project = SECRET OR key in ("Y-1')).toBe(false);
    expect(isIssueKey('scrum-1')).toBe(false);
    expect(isIssueKey('SCRUM-0')).toBe(false);
  });

  it('normalizes case and throws on the first bad key', () => {
    expect(normalizeIssueKeys([' scrum-1 ', 'MSD-2'])).toEqual(['SCRUM-1', 'MSD-2']);
    expect(() => normalizeIssueKeys(['SCRUM-1', 'DROP TABLE'])).toThrow('Not a Jira issue key');
  });

  it('validates project keys', () => {
    expect(normalizeProjectKey(' msd ')).toBe('MSD');
    expect(() => normalizeProjectKey('MSD" OR 1=1')).toThrow('Not a Jira project key');
  });

  it('escapes quotes and backslashes for JQL', () => {
    expect(jqlQuote('a"b\\c')).toBe('"a\\"b\\\\c"');
  });
});

describe('sanitizeSettings', () => {
  it('keeps valid values and ignores unknown keys', () => {
    const s = sanitizeSettings({ onTrackMax: 2, atRiskMax: 5, evil: 'x', featureFlags: { historyPatterns: true, other: 1 } }, DEFAULT_SETTINGS);
    expect(s.onTrackMax).toBe(2);
    expect(s.atRiskMax).toBe(5);
    expect(s.featureFlags.historyPatterns).toBe(true);
    expect(Object.keys(s)).not.toContain('evil');
    expect(Object.keys(s.featureFlags)).not.toContain('other');
  });

  it('falls back to the current value for wrong types and out-of-range numbers', () => {
    const s = sanitizeSettings(
      { onTrackMax: 'abc', atRiskMax: 1e9, scopeGrowthThreshold: -1, portfolioVisibility: 'EVERYONE', featureFlags: { earlyWarningReplay: 'yes' } },
      DEFAULT_SETTINGS
    );
    expect(s).toEqual(DEFAULT_SETTINGS);
  });

  it('treats non-object input as "no changes"', () => {
    expect(sanitizeSettings(null, DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('x', DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });
});
