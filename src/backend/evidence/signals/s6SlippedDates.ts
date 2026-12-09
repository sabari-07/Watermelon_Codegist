import { IssueWithChangelog, SignalResult } from '../types';
import { SIGNAL_WEIGHTS } from '../config';
import { issueDueDateAtDate } from '../../jira/changelog';
import { workingDaysBetween } from '../../jira/dateUtils';

interface S6Params {
  issues: IssueWithChangelog[];
  updateCreatedAt: string; // ISO - baseline point for due-date comparison
  asOf: string; // ISO timestamp
  minSlipWorkingDays: number; // default 5
}

export function evaluateS6(params: S6Params): SignalResult {
  const { issues, updateCreatedAt, asOf, minSlipWorkingDays } = params;

  const asOfDate = new Date(asOf);

  // Look at epics and fix-version items only
  const candidates = issues.filter(({ issue }) => {
    const isEpic = issue.issuetype.toLowerCase() === 'epic';
    const hasDate = !!issue.dueDate;
    return isEpic && hasDate && new Date(issue.created) <= asOfDate;
  });

  if (candidates.length === 0) {
    return notTriggered('No epics with due dates to check for slippage.');
  }

  const slippedItems: Array<{ key: string; slipDays: number; from: string; to: string }> = [];

  for (const { issue, changelog } of candidates) {
    // If no recorded due-date before the update, look at the fromString of the
    // first duedate transition after the update (it encodes the pre-change value).
    const dueDateAtUpdate =
      issueDueDateAtDate(changelog, updateCreatedAt) ??
      (() => {
        const afterEntry = changelog.find((e) => {
          if (new Date(e.created) <= new Date(updateCreatedAt)) return false;
          if (new Date(e.created) > asOfDate) return false;
          return e.items.some((i) => i.field.toLowerCase() === 'duedate' && i.fromString);
        });
        if (!afterEntry) return null;
        const item = afterEntry.items.find((i) => i.field.toLowerCase() === 'duedate' && i.fromString);
        return item?.fromString ?? null;
      })();

    const dueDateAtAsOf = issueDueDateAtDate(changelog, asOf) ?? issue.dueDate;

    if (!dueDateAtUpdate || !dueDateAtAsOf) continue;
    if (dueDateAtUpdate === dueDateAtAsOf) continue;

    const slip = workingDaysBetween(dueDateAtUpdate, dueDateAtAsOf);
    if (slip >= minSlipWorkingDays) {
      slippedItems.push({ key: issue.key, slipDays: slip, from: dueDateAtUpdate, to: dueDateAtAsOf });
    }
  }

  const triggered = slippedItems.length > 0;

  const sourceLinks = slippedItems.map(({ key }) => `jira:issue:${key}`);
  const summary = slippedItems
    .slice(0, 2)
    .map(({ key, slipDays }) => `${key} slipped ${slipDays} working days`)
    .join('; ');

  return {
    id: 'S6',
    triggered,
    weight: SIGNAL_WEIGHTS.S6,
    score: triggered ? SIGNAL_WEIGHTS.S6 : 0,
    reason: triggered
      ? `Epic due date slippage detected: ${summary}${slippedItems.length > 2 ? ` and ${slippedItems.length - 2} more` : ''}.`
      : `No epic due dates slipped by ${minSlipWorkingDays}+ working days since the last update.`,
    sourceLinks: triggered ? sourceLinks.slice(0, 5) : [],
  };
}

function notTriggered(reason: string): SignalResult {
  return { id: 'S6', triggered: false, weight: SIGNAL_WEIGHTS.S6, score: 0, reason, sourceLinks: [] };
}
