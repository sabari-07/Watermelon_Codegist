import { IssueWithChangelog, SignalResult } from '../types';
import { SIGNAL_WEIGHTS } from '../config';

interface S3Params {
  issues: IssueWithChangelog[];
  updateCreatedAt: string; // ISO - baseline point
  asOf: string; // ISO timestamp
  scopeGrowthThreshold: number;
}

export function evaluateS3(params: S3Params): SignalResult {
  const { issues, updateCreatedAt, asOf, scopeGrowthThreshold } = params;

  const updateDate = new Date(updateCreatedAt);
  const asOfDate = new Date(asOf);

  const itemsAtUpdate = issues.filter(({ issue }) => new Date(issue.created) <= updateDate);
  const itemsAtAsOf = issues.filter(({ issue }) => new Date(issue.created) <= asOfDate);

  if (itemsAtUpdate.length === 0) {
    return notTriggered('No work items existed at the time of the update — cannot measure scope growth.');
  }

  const added = itemsAtAsOf.length - itemsAtUpdate.length;
  const growthRatio = added / itemsAtUpdate.length;
  const triggered = growthRatio >= scopeGrowthThreshold;

  const newItems = issues.filter(({ issue }) => {
    const created = new Date(issue.created);
    return created > updateDate && created <= asOfDate;
  });

  const sourceLinks = newItems.map(({ issue }) => `jira:issue:${issue.key}`);

  return {
    id: 'S3',
    triggered,
    weight: SIGNAL_WEIGHTS.S3,
    score: triggered ? SIGNAL_WEIGHTS.S3 : 0,
    reason: triggered
      ? `Scope grew by ${added} items (${Math.round(growthRatio * 100)}%) since the last update — above the ${Math.round(scopeGrowthThreshold * 100)}% threshold.`
      : `${added} items added since last update (${Math.round(growthRatio * 100)}%) — within the ${Math.round(scopeGrowthThreshold * 100)}% threshold.`,
    sourceLinks: triggered ? sourceLinks.slice(0, 5) : [],
  };
}

function notTriggered(reason: string): SignalResult {
  return { id: 'S3', triggered: false, weight: SIGNAL_WEIGHTS.S3, score: 0, reason, sourceLinks: [] };
}
