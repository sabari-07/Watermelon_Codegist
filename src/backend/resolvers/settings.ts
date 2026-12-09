import { route } from '@forge/api';
import { SiteSettings } from '../evidence/types';
import { DEFAULT_SETTINGS } from '../evidence/config';
import { getSettingsRow, saveSettingsRow } from '../sql/repo';
import { jira } from '../jira/request';

export async function getSettings(): Promise<SiteSettings> {
  const json = await getSettingsRow();
  if (!json) return { ...DEFAULT_SETTINGS };
  try {
    return sanitizeSettings(JSON.parse(json), { ...DEFAULT_SETTINGS });
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** True when the current user is a Jira administrator. */
export async function isJiraAdmin(): Promise<boolean> {
  const resp = await jira('user').requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`, {
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) return false;
  return !!((await resp.json()) as any)?.permissions?.ADMINISTER?.havePermission;
}

/**
 * Settings are site-wide and change every user's results, so only Jira admins
 * may save them, and only known keys with sane values are kept.
 */
export async function saveSettings(input: unknown): Promise<SiteSettings> {
  if (!(await isJiraAdmin())) {
    throw new Error('Only Jira administrators can change Watermelon settings.');
  }
  const current = await getSettings();
  const updated = sanitizeSettings(input, current);
  if (updated.atRiskMax <= updated.onTrackMax) {
    throw new Error('The At risk threshold must be higher than the On track threshold.');
  }
  await saveSettingsRow(JSON.stringify(updated));
  return updated;
}

/** Copies valid fields from `input` over `base`; anything else is ignored. */
export function sanitizeSettings(input: unknown, base: SiteSettings): SiteSettings {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const num = (key: keyof SiteSettings, min: number, max: number): number => {
    const v = src[key];
    return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : (base[key] as number);
  };
  const flagsIn = (src.featureFlags && typeof src.featureFlags === 'object' ? src.featureFlags : {}) as Record<string, unknown>;
  const flag = (key: keyof SiteSettings['featureFlags']) =>
    typeof flagsIn[key] === 'boolean' ? (flagsIn[key] as boolean) : base.featureFlags[key];

  return {
    onTrackMax: num('onTrackMax', 0, 20),
    atRiskMax: num('atRiskMax', 1, 30),
    stalledWorkingDays: num('stalledWorkingDays', 1, 30),
    stalledCalendarDays: num('stalledCalendarDays', 1, 90),
    scopeGrowthThreshold: num('scopeGrowthThreshold', 0.01, 5),
    progressGapThreshold: num('progressGapThreshold', 0.01, 1),
    portfolioVisibility: src.portfolioVisibility === 'OWNERS_AND_ADMINS' || src.portfolioVisibility === 'ALL'
      ? src.portfolioVisibility
      : base.portfolioVisibility,
    featureFlags: {
      earlyWarningReplay: flag('earlyWarningReplay'),
      historyPatterns: flag('historyPatterns'),
      dependencyRisk: flag('dependencyRisk'),
    },
  };
}
