import { route } from '@forge/api';
import { getDemoState, clearDemoState, saveDemoState, deleteGoalLinksForIssues } from '../sql/repo';
import { jira } from '../jira/request';

// Parallel deletes per batch, and a time budget that stays under the 25 s
// resolver limit. One-at-a-time deletes timed out at ~28 issues on 8 Dec.
const BATCH_SIZE = 10;
const TIME_BUDGET_MS = 18_000;

export async function resetDemo(): Promise<{ deleted: number; remaining: number; message: string }> {
  const state = await getDemoState();
  if (!state) {
    return { deleted: 0, remaining: 0, message: 'No demo data to reset.' };
  }

  const started = Date.now();
  const pending = [...state.createdIssueKeys];
  const failed: string[] = [];
  let deleted = 0;

  while (pending.length > 0 && Date.now() - started < TIME_BUDGET_MS) {
    const batch = pending.splice(0, BATCH_SIZE);
    const results = await Promise.all(batch.map(deleteIssue));
    results.forEach((r, i) => {
      if (r === 'deleted') deleted++;
      else if (r === 'failed') failed.push(batch[i]);
      // 'gone' (already deleted) needs nothing
    });
  }

  const remaining = [...pending, ...failed];

  // Drop goal links to the issues that are now gone, so goals don't point at
  // deleted work.
  const gone = state.createdIssueKeys.filter((k) => !remaining.includes(k));
  await deleteGoalLinksForIssues(gone);
  if (remaining.length === 0) {
    await clearDemoState();
    return { deleted, remaining: 0, message: `Deleted ${deleted} demo issues.` };
  }

  // Keep what's left so the next click continues where this one stopped.
  await saveDemoState(state.projectKey, 'resetting', remaining);
  return {
    deleted,
    remaining: remaining.length,
    message: `Deleted ${deleted} demo issues; ${remaining.length} left. Click "Reset demo" again to finish.`,
  };
}

async function deleteIssue(key: string): Promise<'deleted' | 'gone' | 'failed'> {
  try {
    const resp = await jira('user').requestJira(route`/rest/api/3/issue/${key}?deleteSubtasks=true`, {
      method: 'DELETE',
    });
    if (resp.ok) return 'deleted';
    if (resp.status === 404) return 'gone';
    console.warn(`reset: delete ${key} failed: ${resp.status} ${(await resp.text()).slice(0, 200)}`);
    return 'failed';
  } catch (err: any) {
    console.warn(`reset: delete ${key} threw: ${err?.message}`);
    return 'failed';
  }
}
