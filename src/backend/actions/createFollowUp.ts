import { getGoalLinks } from '../sql/repo';
import { getGoalLinkedWorkItems } from '../twg/client';
import { createIssue, searchIssuesByKeys } from '../jira/search';
import { assertCanBrowseProject, projectKeyFromIssueKey } from '../auth/canBrowseProject';
import { goalSource, loadUserGoals, resolveGoal, toSourceUrls } from './common';

const MAX_ACTION_LENGTH = 240;

export async function handler(payload: { goal: string; action: string; assignee?: string }, context: any) {
  const action = payload?.action?.trim();
  if (!action) return { error: 'Describe the follow-up task in "action".' };

  const { goals } = await loadUserGoals();
  const lookup = resolveGoal(payload?.goal, goals);
  if ('error' in lookup) return lookup;
  const { goal } = lookup;

  const linkedKeys = [
    ...new Set([...(await getGoalLinkedWorkItems(goal.ari)), ...(await getGoalLinks(goal.ari)).map((l) => l.issueKey)]),
  ];
  if (linkedKeys.length === 0) {
    return { error: `"${goal.name}" has no linked Jira work, so there is no project to create the task in. Link the goal's epics first.` };
  }

  // Parent the task under a linked epic the user can see (Rovo runs as them,
  // so Jira only returns issues they can browse).
  const linked = await searchIssuesByKeys(linkedKeys);
  const epic = linked.find((i) => i.issuetype.toLowerCase() === 'epic');
  const target = epic ?? linked[0];
  if (!target) return { error: 'None of the linked work items are visible to you.' };

  const projectKey = projectKeyFromIssueKey(target.key);
  await assertCanBrowseProject(projectKey);

  const summary = `[Watermelon follow-up] ${action}`.slice(0, MAX_ACTION_LENGTH);
  const newKey = await createIssue({
    projectKey,
    summary,
    issuetype: 'Task',
    description: `Follow-up from a Watermelon review of the goal "${goal.name}".\n\nAction: ${action}`,
    assignee: payload.assignee?.trim() || undefined,
    epicKey: epic?.key,
  });

  return {
    created: true,
    issueKey: newKey,
    summary,
    projectKey,
    parentEpic: epic?.key ?? null,
    goalName: goal.name,
    sources: [...(await toSourceUrls([`jira:issue:${newKey}`])), ...goalSource(goal)],
  };
}
