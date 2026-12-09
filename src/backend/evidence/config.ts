import { SiteSettings } from './types';

export const DEFAULT_SETTINGS: SiteSettings = {
  onTrackMax: 3,
  atRiskMax: 6,
  stalledWorkingDays: 3,
  stalledCalendarDays: 10,
  scopeGrowthThreshold: 0.15,
  progressGapThreshold: 0.25,
  portfolioVisibility: 'ALL',
  featureFlags: {
    earlyWarningReplay: true,
    historyPatterns: false,
    dependencyRisk: false,
  },
};

export const SIGNAL_WEIGHTS: Record<string, number> = {
  S1: 3,
  S2: 2,
  S3: 2,
  S4: 2,
  S5: 1,
  S6: 3,
};

export const SNAPSHOT_TTL_MS = 15 * 60 * 1000; // 15 minutes
// Polls don't re-queue a goal whose job was queued less than this long ago.
export const JOB_REQUEUE_INTERVAL_MS = 2 * 60 * 1000;

export const LOW_CONFIDENCE_ITEM_THRESHOLD = 5;

export const EVIDENCE_QUEUE_KEY = 'evidence-queue';

export const KVS_KEYS = {
  SETTINGS: 'site-settings',
  DEMO_STATE: 'demo-state',
  PERSISTED_QUERY_REGISTERED: 'twg-queries-registered',
} as const;
