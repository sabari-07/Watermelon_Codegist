import { statusLabel } from '../twg/parse';
import { goalSource, toSourceUrls } from './common';
import { loadPortfolio, triggeredSources } from './portfolio';

export async function handler(payload: { scope?: string }, context: any) {
  const view = await loadPortfolio(payload?.scope);
  const entries = view.entries;

  const watermelons = entries.filter((e) => e.snapshot.gap >= 1).sort((a, b) => b.snapshot.gap - a.snapshot.gap);
  const severe = watermelons.filter((e) => e.snapshot.gap >= 2);
  const pessimistic = entries.filter((e) => e.snapshot.gap < 0);
  const accurate = entries.filter((e) => e.snapshot.gap === 0);

  const topWatermelons = await Promise.all(
    watermelons.slice(0, 5).map(async ({ goal, snapshot: s }) => ({
      goalKey: goal.key,
      goalName: goal.name,
      claimedState: statusLabel(s.claimedState),
      evidenceState: statusLabel(s.evidenceState),
      mismatchType: s.mismatchType,
      reasons: s.signalsJson.filter((sig) => sig.triggered).map((sig) => sig.reason),
      sources: [...goalSource(goal), ...(await toSourceUrls(triggeredSources(s), 3))],
    }))
  );

  // Questions, not verdicts: describe the gap between claim and evidence.
  const questionsToAsk = watermelons.slice(0, 3).map(({ goal, snapshot: s }) => {
    const top = s.signalsJson.filter((sig) => sig.triggered).sort((a, b) => b.score - a.score)[0];
    return top
      ? `"${goal.name}" is reported ${statusLabel(s.claimedState)}, but ${lowerFirst(top.reason)} What is the plan for this, and does the status still hold?`
      : `"${goal.name}" is reported ${statusLabel(s.claimedState)} while the evidence shows ${statusLabel(s.evidenceState)}. What changed since the last update?`;
  });

  // Unbacked claims get a question too: what work supports the status?
  const unbackedQuestions = view.unbacked
    .filter((u) => u.claimedState === 'On track')
    .slice(0, Math.max(0, 3 - questionsToAsk.length))
    .map((u) => `"${u.goalName}" is reported On track, but no Jira work is linked to it. Which work backs that status?`);
  questionsToAsk.push(...unbackedQuestions);

  const total = entries.length;
  return {
    scope: view.scope === 'mine' ? 'Goals you own' : 'All goals you can see',
    summary: {
      checked: total,
      watermelons: watermelons.length,
      severeWatermelons: severe.length,
      accurate: accurate.length,
      pessimistic: pessimistic.length,
      stillComputing: view.computing.length,
      unbackedClaims: view.unbacked.length,
      staleClaims: view.stale.length,
      noUpdatesYet: view.noUpdates.length,
    },
    headline: total === 0
      ? view.unbacked.length
        ? `None of the ${view.unbacked.length} goals with a status has linked Jira work, so every one of those claims is unbacked.`
        : 'No goals with a status update and linked work to check yet.'
      : watermelons.length === 0
        ? `All ${total} checked goal${total === 1 ? '' : 's'} match their evidence.`
        : `${watermelons.length} of ${total} checked goal${total === 1 ? '' : 's'} show${watermelons.length === 1 ? 's' : ''} a gap between claim and evidence.`,
    topWatermelons,
    questionsToAsk,
    stillComputing: view.computing,
    unbackedClaims: view.unbacked,
    staleClaims: view.stale,
    sources: [...new Set(topWatermelons.flatMap((w) => w.sources))].slice(0, 20),
  };
}

function lowerFirst(s: string): string {
  return s ? s[0].toLowerCase() + s.slice(1) : s;
}
