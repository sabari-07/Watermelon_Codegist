import { getGoalUpdates } from '../twg/client';
import { statusLabel, gapLabel, confidenceLabel } from '../twg/parse';
import { goalSource, loadUserGoals, resolveGoal, snapshotFor, toSourceUrls } from './common';

export async function handler(payload: { goal: string }, context: any) {
  const { accountId, goals } = await loadUserGoals();
  const lookup = resolveGoal(payload?.goal, goals);
  if ('error' in lookup) return lookup;
  const { goal } = lookup;

  const state = await snapshotFor(goal, accountId);
  if (state.status !== 'ready') {
    return { goalKey: goal.key, goalName: goal.name, status: state.status, message: state.message, sources: goalSource(goal) };
  }
  const s = state.snapshot;

  const triggered = s.signalsJson.filter((sig) => sig.triggered);
  const updates = await getGoalUpdates(goal.ari);

  const signals = await Promise.all(
    triggered.map(async (sig) => ({
      id: sig.id,
      reason: sig.reason,
      points: sig.score,
      sources: await toSourceUrls(sig.sourceLinks, 5),
    }))
  );

  const totalScore = s.signalsJson.reduce((sum, sig) => sum + sig.score, 0);
  return {
    goalKey: goal.key,
    goalName: goal.name,
    claimedState: statusLabel(s.claimedState),
    claimedAt: s.claimedAt,
    evidenceState: statusLabel(s.evidenceState),
    gap: s.gap,
    gapLabel: gapLabel(s.gap),
    mismatchType: s.mismatchType,
    mismatchExplained:
      s.mismatchType === 'CONTRADICTED_AT_POSTING'
        ? 'The evidence already pointed lower when the update was posted.'
        : s.mismatchType === 'DRIFT'
          ? 'The update matched the evidence when it was posted; the work has drifted since.'
          : undefined,
    confidence: confidenceLabel(s.confidence),
    computedAt: s.computedAt,
    signals,
    scoreBreakdown: `${triggered.map((sig) => `${sig.id} +${sig.score}`).join(', ') || 'no signals'} = ${totalScore}`,
    totalScore,
    signalsNotTriggered: s.signalsJson.filter((sig) => !sig.triggered).map((sig) => `${sig.id}: ${sig.reason}`),
    updateCount: updates.length,
    sources: [...goalSource(goal), ...new Set(signals.flatMap((sig) => sig.sources))].slice(0, 20),
  };
}
