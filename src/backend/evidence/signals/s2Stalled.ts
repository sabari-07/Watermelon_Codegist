import { IssueWithChangelog, SignalResult } from '../types';
import { SIGNAL_WEIGHTS } from '../config';
import { issueStatusAtDate, lastStatusChangeDate } from '../../jira/changelog';
import { workingDaysBetween, calendarDaysBetween } from '../../jira/dateUtils';

interface S2Params {
  issues: IssueWithChangelog[];
  asOf: string; // ISO timestamp
  updateCreatedAt: string; // ISO - never fires within 3 working days of a fresh update
  stalledWorkingDays: number;
  stalledCalendarDays: number;
}

export function evaluateS2(params: S2Params): SignalResult {
  const { issues, asOf, updateCreatedAt, stalledWorkingDays, stalledCalendarDays } = params;

  // Never fire within the grace period after an update
  if (workingDaysBetween(updateCreatedAt, asOf) < stalledWorkingDays) {
    return notTriggered('Within the grace period after the last update — stalled signal suppressed.');
  }

  const asOfDate = new Date(asOf);

  const inProgress = issues.filter(({ issue, changelog }) => {
    const statusCategory = issueStatusAtDate(changelog, asOf) ?? issue.status.category;
    return statusCategory === 'IN_PROGRESS' && new Date(issue.created) <= asOfDate;
  });

  if (inProgress.length === 0) {
    return notTriggered('No in-progress items to check for stalling.');
  }

  const stalledIssues = inProgress.filter(({ issue, changelog }) => {
    const lastChange = lastStatusChangeDate(changelog, asOf);
    if (!lastChange) return false;
    const wDays = workingDaysBetween(lastChange, asOf);
    const cDays = calendarDaysBetween(lastChange, asOf);
    return wDays >= stalledWorkingDays && cDays >= stalledCalendarDays;
  });

  const stalledRatio = stalledIssues.length / inProgress.length;
  const triggered = stalledRatio >= 0.2;

  const sourceLinks = stalledIssues.map(({ issue }) => `jira:issue:${issue.key}`);

  return {
    id: 'S2',
    triggered,
    weight: SIGNAL_WEIGHTS.S2,
    score: triggered ? SIGNAL_WEIGHTS.S2 : 0,
    reason: triggered
      ? `${stalledIssues.length} of ${inProgress.length} in-progress items (${Math.round(stalledRatio * 100)}%) have had no status change for ${stalledWorkingDays}+ working days.`
      : `${stalledIssues.length} of ${inProgress.length} in-progress items are stalled — below the 20% threshold.`,
    sourceLinks: triggered ? sourceLinks.slice(0, 5) : [],
  };
}

function notTriggered(reason: string): SignalResult {
  return { id: 'S2', triggered: false, weight: SIGNAL_WEIGHTS.S2, score: 0, reason, sourceLinks: [] };
}
