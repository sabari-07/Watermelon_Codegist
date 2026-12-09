import Resolver from '@forge/resolver';
import { runMigrations, getAllSnapshots, getSnapshot, getWatermelonSnapshots, addGoalLink, getGoalLinks, getDemoState } from '../sql/repo';
import { getUserGoalsAndProjects, getGoalUpdates, getGoalLinkedWorkItems, getGoalFull } from '../twg/client';
import { getCurrentUser, expandWithChildren, listDemoProjects } from '../jira/search';
import { normalizeIssueKeys, normalizeProjectKey } from '../jira/validate';
import { getSettings, saveSettings, isJiraAdmin } from './settings';
import { evaluate, computeGap } from '../evidence/engine';
import { fetchIssuesWithChangelogs } from '../jira/changelog';
import { fetchLinksForIssues } from '../jira/links';
import { statusLabel, gapLabel, confidenceLabel, findGoal } from '../twg/parse';
import { queueEvidenceJob, isStale } from '../evidence/queue';
import { verdictFor, staleDays } from '../evidence/verdict';
import { siteBaseUrl } from '../actions/common';
import { seedDemoData } from '../demo/seed';
import { simulateWeek } from '../demo/simulateWeek';
import { resetDemo } from '../demo/reset';
import { handler as checkUpdateHandler } from '../actions/checkUpdate';
import { GoalSnapshot, StatusLevel, TimelinePoint } from '../evidence/types';
import { isoDateString } from '../jira/dateUtils';
import { buildTimeline, computeEarlyWarning } from '../evidence/replay';

const resolver = new Resolver();

// ── Bootstrap ─────────────────────────────────────────────────────────────────

resolver.define('bootstrap', async ({ context }) => {
  await runMigrations();
  return { ok: true };
});

// ── Portfolio ─────────────────────────────────────────────────────────────────

resolver.define('getPortfolio', async ({ context }) => {
  await runMigrations();

  const me = await getCurrentUser();
  const goals = await getUserGoalsAndProjects(me.accountId);

  const snapshots = await getAllSnapshots();
  const snapshotMap = new Map(snapshots.map((s) => [s.goalAri, s]));

  const refresh: string[] = [];
  const rows = goals.map((goal) => {
    const snap = snapshotMap.get(goal.ari);
    const isGoal = goal.type === 'goal';
    const verdict = isGoal ? verdictFor({ hasUpdates: goal.hasUpdates, claimedState: goal.state }, snap) : null;
    const noEvidence = verdict === 'UNBACKED';
    // Refresh in the background when the result is missing, old, or for an
    // older claim; keep showing the last result unless it's for an old claim.
    if (isGoal && goal.hasUpdates !== false && (!snap || isStale(snap.computedAt) || snap.claimedState !== goal.state)) {
      refresh.push(goal.ari);
    }
    return {
      verdict,
      latestUpdateAt: goal.latestUpdateAt ?? null,
      staleDays: isGoal ? staleDays(goal.latestUpdateAt) : null,
      url: goal.url ?? null,
      key: goal.key ?? null,
      ari: goal.ari,
      name: goal.name,
      type: goal.type,
      // The live status from Goals wins over the cached one, so a new update
      // shows immediately while its evidence is recomputed.
      claimedState: goal.type === 'goal' ? goal.state : (snap?.claimedState ?? goal.state),
      // No signals were evaluated (no linked work): say so instead of
      // reporting the claim as "Accurate".
      noEvidence,
      evidenceState: noEvidence ? null : (snap?.evidenceState ?? null),
      gap: noEvidence ? null : (snap?.gap ?? null),
      confidence: noEvidence ? null : (snap?.confidence ?? null),
      mismatchType: noEvidence ? null : (snap?.mismatchType ?? null),
      computedAt: snap?.computedAt ?? null,
      claimedAt: snap?.claimedAt ?? null,
      // A goal with no status update has no claim to check yet.
      noUpdates: goal.type === 'goal' && goal.hasUpdates === false,
      computing: verdict === 'COMPUTING',
    };
  });

  console.log(`getPortfolio: ${rows.length} rows (${rows.filter((r) => r.type === 'goal').length} goals, ${refresh.length} to refresh, ${snapshots.length} snapshots)`);

  for (const ari of refresh) await queueEvidenceJob(ari, me.accountId);

  return { rows, currentUserId: me.accountId };
});

// ── Goal Detail ───────────────────────────────────────────────────────────────

resolver.define('getGoalDetail', async ({ payload, context }) => {
  const { goalAri } = payload as { goalAri: string };
  if (!goalAri || typeof goalAri !== 'string') throw new Error('goalAri is required');

  await runMigrations();

  // The snapshot table is site-wide. Only answer for goals this user can see;
  // the Teamwork Graph read runs as the user and comes back empty otherwise.
  const goalNode = await getGoalFull(goalAri);
  if (!goalNode) throw new Error('Goal not found, or you do not have access to it.');

  const me = await getCurrentUser();
  const [snapshot, twgWorkKeys, sqlLinks, settings, baseUrl, myGoals] = await Promise.all([
    getSnapshot(goalAri),
    getGoalLinkedWorkItems(goalAri),
    getGoalLinks(goalAri),
    getSettings(),
    siteBaseUrl(),
    getUserGoalsAndProjects(me.accountId),
  ]);
  const ref = myGoals.find((g) => g.ari === goalAri);
  const updates = goalNode.updates ?? [];
  const claimedState = updates[0]?.state ?? goalNode.state;
  const verdict = verdictFor({ hasUpdates: updates.length > 0, claimedState }, snapshot);

  const linkedKeys = [...new Set([...twgWorkKeys, ...sqlLinks.map((l) => l.issueKey)])];
  // Where each link came from, so the UI can say "linked in Jira" vs "linked in Watermelon".
  const linkSources = Object.fromEntries(
    linkedKeys.map((k) => [k, twgWorkKeys.includes(k) ? 'jira' : 'watermelon'])
  );

  const totalScore = snapshot?.signalsJson?.reduce((sum, s) => sum + (s.score ?? 0), 0) ?? 0;

  return {
    goal: {
      ari: goalAri,
      name: ref?.name ?? goalNode.name,
      key: ref?.key ?? null,
      url: ref?.url ?? null,
      claimedState,
      latestUpdateAt: updates[0]?.createdAt ?? null,
      staleDays: staleDays(updates[0]?.createdAt),
      targetDate: goalNode.targetDate ?? null,
    },
    verdict,
    snapshot: snapshot && verdict !== 'COMPUTING'
      ? {
          ...snapshot,
          claimedLabel: statusLabel(snapshot.claimedState),
          evidenceLabel: statusLabel(snapshot.evidenceState),
          gapLabel: gapLabel(snapshot.gap),
          confidenceLabel: confidenceLabel(snapshot.confidence),
          totalScore,
        }
      : null,
    thresholds: { onTrackMax: settings.onTrackMax, atRiskMax: settings.atRiskMax },
    updates,
    linkedKeys,
    linkSources,
    baseUrl,
    replayEnabled: settings.featureFlags.earlyWarningReplay,
  };
});

// ── Link fallback: paste goal URL + link demo epics ───────────────────────────

resolver.define('linkWorkToGoal', async ({ payload, context }) => {
  // `goalAri` may be an ARI, a pasted Goals URL, a goal key or a name.
  const { goalAri: goalInput, issueKeys: rawKeys } = payload as { goalAri: string; issueKeys: unknown[] };
  if (!goalInput || typeof goalInput !== 'string' || !Array.isArray(rawKeys) || !rawKeys.length) {
    throw new Error('goalAri and issueKeys required');
  }
  if (rawKeys.length > 50) throw new Error('Link at most 50 work items at a time.');
  const issueKeys = normalizeIssueKeys(rawKeys);

  const me = await getCurrentUser();
  const goal = findGoal(goalInput, (await getUserGoalsAndProjects(me.accountId)).filter((g) => g.type === 'goal'));
  if (!goal) throw new Error(`Goal not found: "${goalInput}". Paste the goal's URL from Atlassian Goals, or its key (e.g. ONB-1).`);
  const goalAri = goal.ari;
  const now = new Date().toISOString();

  for (const key of issueKeys) {
    await addGoalLink({ goalAri, issueKey: key, createdBy: me.accountId, createdAt: now });
  }

  // Trigger evidence recompute
  await queueEvidenceJob(goalAri, me.accountId, { extraKeys: issueKeys, force: true });

  return { linked: issueKeys.length, goalName: goal.name };
});

// ── Early-warning replay ──────────────────────────────────────────────────────

resolver.define('getEarlyWarningReplay', async ({ payload, context }) => {
  const { goalAri } = payload as { goalAri: string };
  if (!goalAri || typeof goalAri !== 'string') throw new Error('goalAri is required');

  const settings = await getSettings();
  if (!settings.featureFlags.earlyWarningReplay) {
    return { available: false, reason: 'Early-warning replay is turned off in Settings.' };
  }

  // Runs as the user: an empty result means the goal is gone or not visible to them.
  const goalNode = await getGoalFull(goalAri);
  if (!goalNode?.updates?.length) {
    return { available: false, reason: 'The replay needs at least one status update on this goal.' };
  }

  const [twgWorkKeys, sqlLinks] = await Promise.all([getGoalLinkedWorkItems(goalAri), getGoalLinks(goalAri)]);
  const linkedKeys = [...new Set([...twgWorkKeys, ...sqlLinks.map((l) => l.issueKey)])];
  if (linkedKeys.length === 0) {
    return { available: false, reason: 'Link Jira work to this goal to see the replay.' };
  }
  const workKeys = await expandWithChildren(linkedKeys);
  const [issues, links] = await Promise.all([fetchIssuesWithChangelogs(workKeys), fetchLinksForIssues(workKeys)]);

  const timeline = buildTimeline(goalNode.updates, isoDateString(new Date()), (asOf, inForce) => {
    const r = evaluate({ goal: goalNode, issues, links, updateCreatedAt: inForce.createdAt, asOf, settings });
    return { status: r.status, score: r.score };
  });
  const warning = computeEarlyWarning(timeline);

  return {
    available: true,
    timeline,
    earlyWarningDays: warning?.days ?? 0,
    warning,
    latestClaimedState: goalNode.updates[0].state,
    updateCount: goalNode.updates.length,
  };
});

// ── Setup & Health Check ──────────────────────────────────────────────────────

resolver.define('getSetupStatus', async ({ context }) => {
  await runMigrations();
  const me = await getCurrentUser();

  // Health check: can Watermelon read this user's goals from Teamwork Graph?
  let twgAvailable = false;
  let twgMessage = '';
  let goals: Array<{ ari: string; key: string | null; name: string; claimedState: string; hasUpdates: boolean; url: string | null }> = [];
  try {
    const refs = (await getUserGoalsAndProjects(me.accountId)).filter((g) => g.type === 'goal');
    twgAvailable = true;
    twgMessage = `Watermelon can read ${refs.length} goal${refs.length === 1 ? '' : 's'} for your account from Teamwork Graph.`;
    goals = refs.map((g) => ({ ari: g.ari, key: g.key ?? null, name: g.name, claimedState: g.state, hasUpdates: g.hasUpdates !== false, url: g.url ?? null }));
  } catch (err: any) {
    twgMessage = err.message ?? 'Unknown Teamwork Graph error';
  }

  const [demoState, projects] = await Promise.all([getDemoState(), listDemoProjects().catch(() => [])]);

  return {
    userId: me.accountId,
    twgAvailable,
    twgMessage,
    demoState,
    goals,
    projects,
  };
});

// ── Demo ──────────────────────────────────────────────────────────────────────

resolver.define('loadDemoData', async ({ payload, context }) => {
  const { projectKey } = payload as { projectKey: unknown };
  return seedDemoData(normalizeProjectKey(projectKey));
});

resolver.define('simulateWeek', async ({ context }) => {
  const result = await simulateWeek();

  // Recompute now instead of waiting for the snapshot TTL, so the watermelon
  // shows up right after the simulation.
  const me = await getCurrentUser();
  const goals = (await getUserGoalsAndProjects(me.accountId)).filter((g) => g.type === 'goal');
  for (const goal of goals) {
    if ((await getGoalLinks(goal.ari)).length > 0 && (await queueEvidenceJob(goal.ari, me.accountId, { force: true }))) {
      result.changes.push(`Recomputing evidence for "${goal.name}"…`);
    }
  }
  return result;
});

resolver.define('resetDemo', async ({ context }) => {
  return resetDemo();
});

// ── Owner pre-check (UI invoke wrapper) ──────────────────────────────────────

resolver.define('checkUpdate', async ({ payload, context }) => {
  return checkUpdateHandler(payload as { goal: string; proposedStatus: string }, context);
});

// ── Settings ──────────────────────────────────────────────────────────────────

resolver.define('getSettings', async ({ context }) => {
  const [settings, canEdit] = await Promise.all([getSettings(), isJiraAdmin()]);
  return { ...settings, canEdit };
});

resolver.define('saveSettings', async ({ payload, context }) => {
  return saveSettings(payload);
});

// ── Helpers ───────────────────────────────────────────────────────────────────

export const handler = resolver.getDefinitions();
