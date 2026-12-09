import { EvidenceResult, IssueWithChangelog, GoalNode, IssueLink, StatusLevel, ConfidenceLevel, SiteSettings } from './types';
import { DEFAULT_SETTINGS } from './config';
import { evaluateS1 } from './signals/s1Progress';
import { evaluateS2 } from './signals/s2Stalled';
import { evaluateS3 } from './signals/s3ScopeGrowth';
import { evaluateS4 } from './signals/s4Blockers';
import { evaluateS5 } from './signals/s5Reopened';
import { evaluateS6 } from './signals/s6SlippedDates';

export interface EvaluateInput {
  goal: GoalNode;
  issues: IssueWithChangelog[];
  links: Map<string, IssueLink[]>;
  updateCreatedAt: string; // ISO - when the last status update was posted
  asOf: string; // ISO - point in time to evaluate at
  settings?: Partial<SiteSettings>;
}

/**
 * Pure function. Evaluates goal evidence at a specific point in time.
 * Deterministic: same inputs always produce same outputs.
 * No side effects, no I/O.
 */
export function evaluate(input: EvaluateInput): EvidenceResult {
  const { goal, issues, links, updateCreatedAt, asOf, settings } = input;
  const cfg: SiteSettings = { ...DEFAULT_SETTINGS, ...settings };

  // Determine goal time range for S1
  const startDate = goal.startDate ?? goal.createdAt;
  const targetDate = goal.targetDate;

  const signals = [
    evaluateS1({
      issues,
      goalStartDate: startDate,
      goalTargetDate: targetDate ?? addYearToDate(startDate),
      asOf,
      progressGapThreshold: cfg.progressGapThreshold,
      updateCreatedAt,
    }),
    evaluateS2({
      issues,
      asOf,
      updateCreatedAt,
      stalledWorkingDays: cfg.stalledWorkingDays,
      stalledCalendarDays: cfg.stalledCalendarDays,
    }),
    evaluateS3({
      issues,
      updateCreatedAt,
      asOf,
      scopeGrowthThreshold: cfg.scopeGrowthThreshold,
    }),
    evaluateS4({
      issues,
      links,
      asOf,
    }),
    evaluateS5({
      issues,
      updateCreatedAt,
      asOf,
    }),
    evaluateS6({
      issues,
      updateCreatedAt,
      asOf,
      minSlipWorkingDays: 5,
    }),
  ];

  const score = signals.reduce((sum, s) => sum + s.score, 0);
  const status = scoreToStatus(score, cfg);
  const confidence = computeConfidence(issues, asOf);

  return { status, score, confidence, signals, asOf };
}

export function scoreToStatus(score: number, settings: Pick<SiteSettings, 'onTrackMax' | 'atRiskMax'>): StatusLevel {
  if (score <= settings.onTrackMax) return 'ON_TRACK';
  if (score <= settings.atRiskMax) return 'AT_RISK';
  return 'OFF_TRACK';
}

export function statusToLevel(status: StatusLevel): number {
  if (status === 'ON_TRACK') return 0;
  if (status === 'AT_RISK') return 1;
  return 2;
}

export function computeGap(claimed: StatusLevel, evidence: StatusLevel): number {
  return statusToLevel(evidence) - statusToLevel(claimed);
}

function computeConfidence(issues: IssueWithChangelog[], asOf: string): ConfidenceLevel {
  const asOfDate = new Date(asOf);
  const count = issues.filter(({ issue }) => new Date(issue.created) <= asOfDate).length;
  if (count >= 10) return 'HIGH';
  if (count >= 5) return 'MEDIUM';
  return 'LOW';
}

function addYearToDate(isoDate: string): string {
  const d = new Date(isoDate);
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString();
}
