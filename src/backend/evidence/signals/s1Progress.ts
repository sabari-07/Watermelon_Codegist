import { IssueWithChangelog, SignalResult } from '../types';
import { SIGNAL_WEIGHTS } from '../config';
import { issueStatusAtDate, issueDueDateAtDate } from '../../jira/changelog';

interface S1Params {
  issues: IssueWithChangelog[];
  goalStartDate: string; // ISO date
  goalTargetDate: string; // ISO date
  asOf: string; // ISO timestamp
  progressGapThreshold: number;
  updateCreatedAt: string; // ISO - only count items that existed at update time (for drift mode)
}

export function evaluateS1(params: S1Params): SignalResult {
  const { issues, goalStartDate, goalTargetDate, asOf, progressGapThreshold, updateCreatedAt } = params;

  const asOfDate = new Date(asOf);
  const startDate = new Date(goalStartDate);
  const targetDate = new Date(goalTargetDate);

  if (targetDate <= startDate) {
    return notTriggered('Goal target date is not after start date — cannot compute progress ratio.');
  }

  // Only count items that existed at or before asOf
  const relevantIssues = issues.filter(({ issue }) => new Date(issue.created) <= asOfDate);

  if (relevantIssues.length === 0) {
    return notTriggered('No linked work items to assess progress.');
  }

  // Reconstruct status at asOf from changelog
  let totalPoints = 0;
  let donePoints = 0;
  const sourceLinks: string[] = [];

  for (const { issue, changelog } of relevantIssues) {
    const statusAtAsOf = issueStatusAtDate(changelog, asOf) ?? issue.status.category;
    const weight = issue.storyPoints ?? 1;
    totalPoints += weight;
    if (statusAtAsOf === 'DONE') {
      donePoints += weight;
    }
    sourceLinks.push(issueJiraLink(issue.key));
  }

  const progressRatio = donePoints / totalPoints;

  const totalMs = targetDate.getTime() - startDate.getTime();
  const elapsedMs = Math.min(asOfDate.getTime() - startDate.getTime(), totalMs);
  const timeRatio = Math.max(0, elapsedMs / totalMs);

  const gap = progressRatio - timeRatio;
  const triggered = gap < -progressGapThreshold;

  const pct = (n: number) => `${Math.round(n * 100)}%`;

  return {
    id: 'S1',
    triggered,
    weight: SIGNAL_WEIGHTS.S1,
    score: triggered ? SIGNAL_WEIGHTS.S1 : 0,
    reason: triggered
      ? `Progress ${pct(progressRatio)} vs. ${pct(timeRatio)} of time elapsed — ${pct(Math.abs(gap))} behind schedule.`
      : `Progress ${pct(progressRatio)} is within ${pct(progressGapThreshold)} of time elapsed (${pct(timeRatio)}).`,
    sourceLinks: triggered ? sourceLinks.slice(0, 5) : [],
  };
}

function notTriggered(reason: string): SignalResult {
  return { id: 'S1', triggered: false, weight: SIGNAL_WEIGHTS.S1, score: 0, reason, sourceLinks: [] };
}

function issueJiraLink(key: string): string {
  return `jira:issue:${key}`;
}
