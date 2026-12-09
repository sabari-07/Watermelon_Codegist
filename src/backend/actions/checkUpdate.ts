import { statusLabel } from '../twg/parse';
import { StatusLevel } from '../evidence/types';
import { statusToLevel } from '../evidence/engine';
import { goalSource, loadUserGoals, resolveGoal, snapshotFor, toSourceUrls } from './common';

const STATUS_ALIASES: Record<string, StatusLevel> = {
  'on track': 'ON_TRACK',
  'ontrack': 'ON_TRACK',
  'on_track': 'ON_TRACK',
  'green': 'ON_TRACK',
  'at risk': 'AT_RISK',
  'atrisk': 'AT_RISK',
  'at_risk': 'AT_RISK',
  'amber': 'AT_RISK',
  'yellow': 'AT_RISK',
  'off track': 'OFF_TRACK',
  'offtrack': 'OFF_TRACK',
  'off_track': 'OFF_TRACK',
  'red': 'OFF_TRACK',
};

export async function handler(payload: { goal: string; proposedStatus: string }, context: any) {
  const proposed = STATUS_ALIASES[(payload?.proposedStatus ?? '').trim().toLowerCase().replace(/-/g, ' ')];
  if (!proposed) {
    return { error: `Unknown status "${payload?.proposedStatus ?? ''}". Use On track, At risk, or Off track.` };
  }

  const { accountId, goals } = await loadUserGoals();
  const lookup = resolveGoal(payload?.goal, goals);
  if ('error' in lookup) return lookup;
  const { goal } = lookup;

  const state = await snapshotFor(goal, accountId);
  if (state.status !== 'ready') {
    return { goalKey: goal.key, goalName: goal.name, status: state.status, message: state.message, sources: goalSource(goal) };
  }
  const s = state.snapshot;

  // Positive = the proposed status is better than the evidence supports.
  const gap = statusToLevel(s.evidenceState) - statusToLevel(proposed);
  const supported = gap <= 0;
  const triggered = s.signalsJson.filter((sig) => sig.triggered).sort((a, b) => b.score - a.score);
  const reasons = triggered.map((sig) => sig.reason);

  const suggestedWording = supported
    ? `${statusLabel(proposed)}. ${reasons.length ? `Watching: ${reasons[0]}` : 'Linked work is progressing as planned.'}`
    : `${statusLabel(s.evidenceState)}. ${reasons.slice(0, 3).join(' ')}`;

  return {
    goalKey: goal.key,
    goalName: goal.name,
    proposedStatus: statusLabel(proposed),
    evidenceStatus: statusLabel(s.evidenceState),
    supported,
    gap,
    message: supported
      ? gap < 0
        ? `The evidence supports "${statusLabel(s.evidenceState)}", which is better than the proposed "${statusLabel(proposed)}". The proposed status is cautious.`
        : `The evidence supports "${statusLabel(proposed)}" for ${goal.name}.`
      : `The proposed "${statusLabel(proposed)}" is ${gap} level${gap > 1 ? 's' : ''} better than the evidence, which points to "${statusLabel(s.evidenceState)}".`,
    suggestedWording,
    reasons,
    computedAt: s.computedAt,
    sources: [...goalSource(goal), ...(await toSourceUrls(triggered.flatMap((sig) => sig.sourceLinks)))],
  };
}
