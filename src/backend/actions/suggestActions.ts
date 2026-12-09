import { statusLabel } from '../twg/parse';
import { SignalResult } from '../evidence/types';
import { goalSource, loadUserGoals, resolveGoal, snapshotFor, toSourceUrls } from './common';

const PLAYBOOK: Record<string, { id: string; description: string; owner: string; urgency: 'High' | 'Medium' }> = {
  S1: {
    id: 'cut-scope-or-move-date',
    description: 'Work is behind the goal timeline. Decide whether to cut scope or move the target date, and say so in the next update.',
    owner: 'Goal owner and engineering lead',
    urgency: 'High',
  },
  S2: {
    id: 'unblock-stalled-work',
    description: 'In-progress items have not moved for over a week. Hold a short sync to find what is stuck and reassign if needed.',
    owner: 'Engineering manager',
    urgency: 'High',
  },
  S3: {
    id: 'review-scope-additions',
    description: 'Scope grew since the last update. Review the added items and agree which ones the goal really needs.',
    owner: 'Product manager',
    urgency: 'Medium',
  },
  S4: {
    id: 'resolve-blockers',
    description: 'Work on the critical path is blocked or flagged. Escalate to the team that owns the blocking item and agree a date.',
    owner: 'Goal owner',
    urgency: 'High',
  },
  S5: {
    id: 'investigate-regressions',
    description: 'Work was reopened after the last update. Find the cause before reporting the goal On track again.',
    owner: 'Engineering lead',
    urgency: 'Medium',
  },
  S6: {
    id: 'address-date-slippage',
    description: 'Epic due dates moved later. Update the goal target date, or decide what to cut to keep the original one.',
    owner: 'Program manager',
    urgency: 'High',
  },
};

export async function handler(payload: { goal: string }, context: any) {
  const { accountId, goals } = await loadUserGoals();
  const lookup = resolveGoal(payload?.goal, goals);
  if ('error' in lookup) return lookup;
  const { goal } = lookup;

  const state = await snapshotFor(goal, accountId);
  if (state.status !== 'ready') {
    return { goalKey: goal.key, goalName: goal.name, status: state.status, message: state.message, actions: [], sources: goalSource(goal) };
  }
  const s = state.snapshot;

  if (s.gap <= 0) {
    return {
      goalKey: goal.key,
      goalName: goal.name,
      message: `The evidence for ${goal.name} matches its "${statusLabel(s.claimedState)}" status; no corrective actions are needed now.`,
      actions: [],
      sources: goalSource(goal),
    };
  }

  // Highest-impact signals first.
  const triggered: SignalResult[] = s.signalsJson.filter((sig) => sig.triggered).sort((a, b) => b.score - a.score);
  const actions = await Promise.all(
    triggered
      .filter((sig) => PLAYBOOK[sig.id])
      .map(async (sig) => ({
        ...PLAYBOOK[sig.id],
        because: sig.reason,
        sources: await toSourceUrls(sig.sourceLinks, 5),
      }))
  );

  return {
    goalKey: goal.key,
    goalName: goal.name,
    claimedState: statusLabel(s.claimedState),
    evidenceState: statusLabel(s.evidenceState),
    actions,
    sources: [...goalSource(goal), ...new Set(actions.flatMap((a) => a.sources))].slice(0, 20),
  };
}
