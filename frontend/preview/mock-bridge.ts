// Local preview only: stands in for @forge/bridge with data shaped like the
// Forge demo site, so the UI can be screenshotted without Jira.
// Not part of the Forge build (vite.config.ts doesn't alias it).

const now = Date.now();
const iso = (daysAgo: number) => new Date(now - daysAgo * 86400000).toISOString();
const day = (daysAgo: number) => iso(daysAgo).slice(0, 10);

const GOAL = 'ari:cloud:townsquare:site:goal/27';
const goalRow = (key: string, name: string, verdict: string, extra: Record<string, unknown> = {}) => ({
  ari: `ari:goal/${key}`, key, name, type: 'goal', verdict, claimedState: 'ON_TRACK', evidenceState: null, gap: null,
  mismatchType: null, confidence: null, computedAt: iso(0), latestUpdateAt: iso(2), staleDays: null, computing: false, ...extra,
});

const portfolio = {
  rows: [
    { ...goalRow('DVBJAYKN-27', 'Increase sales conversion rate', 'WATERMELON'), ari: GOAL, evidenceState: 'OFF_TRACK', gap: 2, confidence: 'HIGH', mismatchType: 'DRIFT', latestUpdateAt: iso(1) },
    goalRow('DVBJAYKN-24', 'Enhance Automation and AI Capabilities', 'UNBACKED'),
    goalRow('DVBJAYKN-25', 'Improve AI Model Accuracy', 'UNBACKED', { claimedState: 'AT_RISK', latestUpdateAt: iso(48), staleDays: 48 }),
    goalRow('DVBJAYKN-26', 'Increase Automation Coverage', 'UNBACKED'),
    goalRow('DVBJAYKN-20', 'Capitalize on Emerging Technology Trends', 'BACKED', { evidenceState: 'ON_TRACK', gap: 0, confidence: 'MEDIUM' }),
    goalRow('DVBJAYKN-17', 'Mobile experience usage boost to 50% of global users', 'PESSIMISTIC', { claimedState: 'OFF_TRACK', evidenceState: 'AT_RISK', gap: -1, confidence: 'HIGH' }),
    goalRow('DVBJAYKN-30', 'Enter 3 new international markets by Q3', 'NO_UPDATES', { latestUpdateAt: null }),
    goalRow('DVBJAYKN-31', 'Increase the average transaction value by 15%', 'NO_UPDATES', { latestUpdateAt: null }),
  ],
  currentUserId: 'me',
};

const sig = (id: string, score: number, reason: string, links: string[] = []) => ({ id, triggered: score > 0, weight: score, score, reason, sourceLinks: links });

const goalDetail = {
  goal: { ari: GOAL, name: 'Increase sales conversion rate', key: 'DVBJAYKN-27', url: 'https://home.atlassian.com/goal/DVBJAYKN-27', claimedState: 'ON_TRACK', latestUpdateAt: iso(1), staleDays: null, targetDate: '2027-03-31' },
  verdict: 'WATERMELON',
  snapshot: {
    claimedState: 'ON_TRACK', evidenceState: 'OFF_TRACK', gap: 2, mismatchType: 'DRIFT', confidence: 'HIGH',
    confidenceLabel: 'High confidence', computedAt: iso(0), claimedAt: iso(1), totalScore: 8,
    signalsJson: [
      sig('S6', 3, 'Epic MSD-27 slipped by 8 working days since the update.', ['jira:issue:MSD-27']),
      sig('S3', 2, 'Scope grew by 9 items (45%) since the last update, above the 15% threshold.', ['jira:issue:MSD-44', 'jira:issue:MSD-45', 'jira:issue:MSD-46', 'jira:issue:MSD-47', 'jira:issue:MSD-48']),
      sig('S4', 2, '2 critical-path items blocked or flagged: MSD-35, MSD-20.', ['jira:issue:MSD-35', 'jira:issue:MSD-20']),
      sig('S5', 1, '2 items reopened since the last update: MSD-23, MSD-22.', ['jira:issue:MSD-23', 'jira:issue:MSD-22']),
      sig('S1', 0, 'Progress 14% vs. 2% of time elapsed: on pace.'),
      sig('S2', 0, 'Not checked yet: the update is less than 3 working days old.'),
    ],
  },
  thresholds: { onTrackMax: 3, atRiskMax: 6 },
  updates: [
    { id: 'u2', state: 'ON_TRACK', createdAt: iso(1) },
    { id: 'u1', state: 'ON_TRACK', createdAt: iso(9) },
  ],
  linkedKeys: ['MSD-27', 'MSD-19', 'MSD-34'],
  linkSources: { 'MSD-27': 'jira', 'MSD-19': 'watermelon', 'MSD-34': 'watermelon' },
  baseUrl: 'https://one-atlas-fmrh.atlassian.net',
  replayEnabled: true,
};

const levels = ['ON_TRACK', 'ON_TRACK', 'ON_TRACK', 'AT_RISK', 'AT_RISK', 'OFF_TRACK', 'OFF_TRACK', 'OFF_TRACK', 'OFF_TRACK', 'OFF_TRACK'];
const replay = {
  available: true,
  latestClaimedState: 'ON_TRACK',
  warning: { alertDate: day(6), alertState: 'AT_RISK', days: 6, ongoing: true },
  timeline: levels.map((e, i) => ({
    date: day(9 - i), claimInForce: 'ON_TRACK', evidenceState: e, evidenceScore: i,
    ...(i === 0 || i === 8 ? { claimedState: 'ON_TRACK' } : {}),
  })),
};

const setup = {
  userId: 'me', twgAvailable: true, twgMessage: 'Watermelon can read 17 goals for your account from Teamwork Graph.',
  demoState: { projectKey: 'MSD', stage: 'seeded', createdIssueKeys: ['MSD-142', 'MSD-150', 'MSD-157', ...Array.from({ length: 18 }, (_, i) => `MSD-${143 + i}`)] },
  goals: [
    { ari: GOAL, key: 'DVBJAYKN-27', name: 'Increase sales conversion rate', claimedState: 'ON_TRACK', hasUpdates: true, url: 'https://home.atlassian.com/goal/27' },
    { ari: 'ari:goal/24', key: 'DVBJAYKN-24', name: 'Enhance Automation and AI Capabilities', claimedState: 'ON_TRACK', hasUpdates: true, url: null },
  ],
  projects: [
    { key: 'MSD', name: 'Marketing Software Development', hasDueDate: true },
    { key: 'PLAT', name: 'Platform Development', hasDueDate: false },
  ],
};

const settings = {
  onTrackMax: 3, atRiskMax: 6, stalledWorkingDays: 3, stalledCalendarDays: 10, scopeGrowthThreshold: 0.15, progressGapThreshold: 0.25,
  portfolioVisibility: 'ALL', featureFlags: { earlyWarningReplay: true, historyPatterns: false, dependencyRisk: false }, canEdit: true,
};

const fixtures: Record<string, unknown> = {
  bootstrap: { ok: true },
  getPortfolio: portfolio,
  getGoalDetail: goalDetail,
  getEarlyWarningReplay: replay,
  getSetupStatus: setup,
  getSettings: settings,
  checkUpdate: {
    goalName: 'Increase sales conversion rate', proposedStatus: 'On track', evidenceStatus: 'Off track', supported: false, gap: 2,
    message: 'The proposed "On track" is 2 levels better than the evidence, which points to "Off track".',
    suggestedWording: 'Off track. Epic MSD-27 slipped by 8 working days since the update. Scope grew by 9 items (45%) since the last update.',
  },
};

export const invoke = async (key: string) => {
  await new Promise((r) => setTimeout(r, 50));
  return fixtures[key] as any;
};

export const view = {
  theme: {
    // Same token CSS that Jira provides through view.theme.enable().
    enable: async () => {
      // @ts-ignore deep import, preview only
      const { setGlobalTheme } = await import('@atlaskit/tokens/dist/esm/set-global-theme');
      const dark = new URLSearchParams(location.search).get('theme') === 'dark';
      await setGlobalTheme({ colorMode: dark ? 'dark' : 'light' });
    },
  },
};
export const router = { open: async () => undefined };
export const rovo = { open: async () => undefined };
