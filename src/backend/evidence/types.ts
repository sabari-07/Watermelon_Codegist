export type StatusLevel = 'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type MismatchType = 'CONTRADICTED_AT_POSTING' | 'DRIFT' | null;

export interface SignalResult {
  id: string; // 'S1' through 'S6'
  triggered: boolean;
  weight: number;
  score: number; // weight if triggered, 0 otherwise
  reason: string;
  sourceLinks: string[];
}

export interface EvidenceResult {
  status: StatusLevel;
  score: number;
  confidence: ConfidenceLevel;
  signals: SignalResult[];
  asOf: string; // ISO timestamp
}

export interface GoalUpdate {
  id: string;
  state: StatusLevel;
  createdAt: string; // ISO
  createdBy: string; // accountId
  score?: number;
  newDueDate?: string;
}

export interface GoalNode {
  ari: string;
  name: string;
  state: StatusLevel;
  startDate?: string;
  targetDate?: string;
  createdAt: string;
  latestUpdate?: GoalUpdate;
  updates?: GoalUpdate[];
}

export interface JiraIssue {
  key: string;
  id: string;
  summary: string;
  status: {
    name: string;
    category: 'TODO' | 'IN_PROGRESS' | 'DONE';
  };
  issuetype: string;
  priority: string;
  dueDate?: string;
  storyPoints?: number;
  assignee?: string;
  flagged?: boolean;
  created: string;
  updated: string;
  epicKey?: string;
}

export interface ChangelogEntry {
  created: string; // ISO timestamp
  author: string; // accountId
  items: Array<{
    field: string;
    fieldtype: string;
    from: string | null;
    fromString: string | null;
    to: string | null;
    toString: string | null;
  }>;
}

export interface IssueWithChangelog {
  issue: JiraIssue;
  changelog: ChangelogEntry[];
}

export interface IssueLink {
  type: string;
  direction: 'inward' | 'outward';
  linkedIssueKey: string;
}

export interface GoalSnapshot {
  goalAri: string;
  claimedState: StatusLevel;
  claimedAt: string;
  evidenceState: StatusLevel;
  gap: number; // positive = watermelon (claim > evidence), negative = pessimistic
  confidence: ConfidenceLevel;
  signalsJson: SignalResult[];
  computedAt: string;
  mismatchType: MismatchType;
}

export interface EvidenceJobPayload {
  goalAri: string;
  workKeys: string[]; // Jira issue keys linked to this goal
  updateTimestamp: string; // ISO - when the last goal update was posted
  // Account that triggered the job (for logs and audit).
  requestedBy: string;
  // Jira projects the requesting user can browse, checked by the resolver as
  // that user. The consumer runs as the app (queues have no user context) and
  // must only read work items in these projects.
  authorizedProjects: string[];
  // Goal and updates read from Teamwork Graph by the resolver, as the user.
  goal: GoalNode;
}

export interface SiteSettings {
  onTrackMax: number; // score 0..this = ON_TRACK (default 3)
  atRiskMax: number; // score (prev+1)..this = AT_RISK (default 6)
  stalledWorkingDays: number; // S2 threshold (default 3)
  stalledCalendarDays: number; // S2 threshold (default 10)
  scopeGrowthThreshold: number; // S3 threshold (default 0.15)
  progressGapThreshold: number; // S1 threshold (default 0.25)
  portfolioVisibility: 'ALL' | 'OWNERS_AND_ADMINS';
  featureFlags: {
    earlyWarningReplay: boolean;
    historyPatterns: boolean;
    dependencyRisk: boolean;
  };
}

export interface GoalLinkRow {
  goalAri: string;
  issueKey: string;
  createdBy: string;
  createdAt: string;
}

export interface DemoState {
  projectKey: string;
  stage: 'seeded' | 'simulated' | 'reset';
  createdIssueKeys: string[];
}

export interface TimelinePoint {
  date: string; // ISO date (YYYY-MM-DD)
  claimedState?: StatusLevel; // present only on update dates
  claimInForce?: StatusLevel; // the latest claim on or before this date
  evidenceState: StatusLevel;
  evidenceScore: number;
}
