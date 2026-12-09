import { statusLabel, gapLabel, confidenceLabel } from '../twg/parse';
import { goalSource, toSourceUrls } from './common';
import { loadPortfolio, triggeredSources } from './portfolio';

export async function handler(payload: { scope?: string; minGap?: number }, context: any) {
  const minGap = Number(payload?.minGap ?? 1) || 1;
  const view = await loadPortfolio(payload?.scope);

  const mismatches = await Promise.all(
    view.entries
      .filter(({ snapshot }) => snapshot.gap >= minGap)
      .sort((a, b) => b.snapshot.gap - a.snapshot.gap)
      .map(async ({ goal, snapshot: s }) => ({
        goalKey: goal.key,
        goalName: goal.name,
        claimedState: statusLabel(s.claimedState),
        evidenceState: statusLabel(s.evidenceState),
        gap: s.gap,
        gapLabel: gapLabel(s.gap),
        mismatchType: s.mismatchType,
        confidence: confidenceLabel(s.confidence),
        computedAt: s.computedAt,
        reasons: s.signalsJson.filter((sig) => sig.triggered).map((sig) => sig.reason),
        sources: [...goalSource(goal), ...(await toSourceUrls(triggeredSources(s), 5))],
      }))
  );

  return {
    scope: view.scope === 'mine' ? 'Goals you own' : 'All goals you can see',
    count: mismatches.length,
    checked: view.entries.length,
    mismatches,
    stillComputing: view.computing,
    unbackedClaims: view.unbacked,
    staleClaims: view.stale,
    noUpdatesYet: view.noUpdates,
    note: view.computing.length
      ? `${view.computing.length} goal(s) are still being computed; ask again in about 30 seconds for a complete list.`
      : undefined,
    sources: [...new Set(mismatches.flatMap((m) => m.sources))].slice(0, 20),
  };
}
