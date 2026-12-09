import { IssueWithChangelog, SignalResult } from '../types';
import { SIGNAL_WEIGHTS } from '../config';
import { issueStatusAtDate } from '../../jira/changelog';

interface S5Params {
  issues: IssueWithChangelog[];
  updateCreatedAt: string; // ISO - look for transitions AFTER this point
  asOf: string; // ISO timestamp
}

export function evaluateS5(params: S5Params): SignalResult {
  const { issues, updateCreatedAt, asOf } = params;

  const updateDate = new Date(updateCreatedAt);
  const asOfDate = new Date(asOf);

  const reopenedItems: string[] = [];

  for (const { issue, changelog } of issues) {
    // Any work item except epics (an epic's status follows its children).
    // Was Bug-only, but team-managed projects often have no Bug type.
    if (issue.issuetype.toLowerCase() === 'epic') continue;
    if (new Date(issue.created) > asOfDate) continue;

    // Did it transition away from Done after the update and before asOf?
    // The fromString on the transition tells us it was Done — no need for a prior Done transition.
    const wasReopened = changelog.some((entry) => {
      const entryDate = new Date(entry.created);
      if (entryDate <= updateDate || entryDate > asOfDate) return false;
      return entry.items.some(
        (item) =>
          item.field.toLowerCase() === 'status' &&
          item.fromString?.toLowerCase().includes('done') &&
          item.toString?.toLowerCase() !== 'done' // moved OUT of done
      );
    });

    if (wasReopened) {
      reopenedItems.push(issue.key);
    }
  }

  const triggered = reopenedItems.length >= 1;

  return {
    id: 'S5',
    triggered,
    weight: SIGNAL_WEIGHTS.S5,
    score: triggered ? SIGNAL_WEIGHTS.S5 : 0,
    reason: triggered
      ? `${reopenedItems.length} item${reopenedItems.length > 1 ? 's' : ''} reopened since the last update: ${reopenedItems.slice(0, 3).join(', ')}${reopenedItems.length > 3 ? ' …' : ''}.`
      : 'No work items were reopened since the last update.',
    sourceLinks: triggered ? reopenedItems.slice(0, 5).map((k) => `jira:issue:${k}`) : [],
  };
}
