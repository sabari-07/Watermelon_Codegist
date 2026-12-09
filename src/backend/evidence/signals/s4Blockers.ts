import { IssueWithChangelog, IssueLink, SignalResult } from '../types';
import { SIGNAL_WEIGHTS } from '../config';
import { issueStatusAtDate } from '../../jira/changelog';

interface S4Params {
  issues: IssueWithChangelog[];
  links: Map<string, IssueLink[]>; // issueKey -> links
  asOf: string; // ISO timestamp
}

export function evaluateS4(params: S4Params): SignalResult {
  const { issues, links, asOf } = params;

  const asOfDate = new Date(asOf);
  const epicKeys = new Set(
    issues.filter(({ issue }) => issue.issuetype.toLowerCase() === 'epic').map(({ issue }) => issue.key)
  );

  // Find epics (or issues without a parent epic — treat top-level items as "critical path")
  const criticalPathKeys = new Set(
    issues
      .filter(({ issue }) => {
        // Critical path = linked epics, top-level items, and the work inside
        // a linked epic (its children). A blocked story blocks its epic.
        const isEpic = issue.issuetype.toLowerCase() === 'epic';
        const isTopLevel = !issue.epicKey;
        const inLinkedEpic = !!issue.epicKey && epicKeys.has(issue.epicKey);
        return (isEpic || isTopLevel || inLinkedEpic) && new Date(issue.created) <= asOfDate;
      })
      .map(({ issue }) => issue.key)
  );

  if (criticalPathKeys.size === 0) {
    // Fall back to all items if no epics found
    issues.forEach(({ issue }) => {
      if (new Date(issue.created) <= asOfDate) criticalPathKeys.add(issue.key);
    });
  }

  const blockedItems: string[] = [];

  for (const { issue, changelog } of issues) {
    if (!criticalPathKeys.has(issue.key)) continue;
    if (new Date(issue.created) > asOfDate) continue;

    const statusAtAsOf = issueStatusAtDate(changelog, asOf) ?? issue.status.category;
    if (statusAtAsOf === 'DONE') continue; // Completed items can't be blocked

    // Check flagged (at asOf, reconstructed from changelog)
    if (isFlaggedAtDate(changelog, asOf, !!issue.flagged)) {
      blockedItems.push(issue.key);
      continue;
    }

    // Check "is blocked by" links
    const issueLinks = links.get(issue.key) ?? [];
    const hasOpenBlocker = issueLinks.some(
      (link) =>
        link.type.toLowerCase().includes('blocked') &&
        link.direction === 'inward'
    );
    if (hasOpenBlocker) {
      blockedItems.push(issue.key);
    }
  }

  const triggered = blockedItems.length > 0;

  return {
    id: 'S4',
    triggered,
    weight: SIGNAL_WEIGHTS.S4,
    score: triggered ? SIGNAL_WEIGHTS.S4 : 0,
    reason: triggered
      ? `${blockedItems.length} critical-path item${blockedItems.length > 1 ? 's' : ''} blocked or flagged: ${blockedItems.slice(0, 3).join(', ')}${blockedItems.length > 3 ? ' …' : ''}.`
      : 'No blockers or flagged items on critical-path work.',
    sourceLinks: triggered ? blockedItems.slice(0, 5).map((k) => `jira:issue:${k}`) : [],
  };
}

/**
 * Flagged state at `asOf`, rebuilt from the changelog. The current value is
 * only used when the changelog never mentions the flag (flagged at creation,
 * or never flagged), so a flag added today doesn't leak into past dates.
 */
function isFlaggedAtDate(changelog: IssueWithChangelog['changelog'], asOf: string, flaggedNow: boolean): boolean {
  const flagEntries = changelog.filter((e) => e.items.some((i) => i.field.toLowerCase() === 'flagged'));
  if (flagEntries.length === 0) return flaggedNow;
  const asOfDate = new Date(asOf);
  let flagged = false;
  for (const entry of flagEntries) {
    if (new Date(entry.created) > asOfDate) break;
    for (const item of entry.items) {
      if (item.field.toLowerCase() === 'flagged') {
        flagged = item.to !== null && item.to !== '';
      }
    }
  }
  return flagged;
}
