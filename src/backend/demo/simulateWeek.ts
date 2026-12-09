import { getDemoState, saveDemoState } from '../sql/repo';
import { createIssue, updateIssueField, transitionIssue, searchIssuesByKeys } from '../jira/search';
import { addIssueLink } from '../jira/links';
import { editScreenFields, getFieldIds } from '../jira/fields';

export async function simulateWeek(): Promise<{ changes: string[] }> {
  const state = await getDemoState();
  if (!state || state.stage !== 'seeded') {
    return { changes: ['Demo data must be loaded before simulating a week. Run "Load demo data" first.'] };
  }

  const { projectKey, createdIssueKeys } = state;
  const changes: string[] = [];

  // Find the demo issues
  // JQL results come back in Jira's order; restore the seed order (epics first).
  const order = new Map(createdIssueKeys.map((k, i) => [k, i]));
  const issues = (await searchIssuesByKeys(createdIssueKeys))
    .sort((a, b) => (order.get(a.key) ?? 1e9) - (order.get(b.key) ?? 1e9));
  const epics = issues.filter((i) => i.issuetype.toLowerCase() === 'epic');
  const stories = issues.filter((i) => i.issuetype.toLowerCase() === 'story');
  const inProgressStories = stories.filter((i) => i.status.category === 'IN_PROGRESS' || i.status.category === 'TODO');

  // 1. Add 9 new scope items to Epic 1
  const epic1 = epics[0];
  if (epic1) {
    const newItems = [
      'User profile photo upload',
      'Dark mode preference',
      'Notification preferences onboarding step',
      'Mobile responsive check for wizard',
      'Analytics event tracking',
      'Onboarding skip/resume flow',
      'Referral code entry at signup',
      'GDPR consent checkbox',
      'Accessibility audit of wizard',
    ];
    // In parallel, so the whole simulation fits in the 25 s resolver limit.
    const results = await Promise.allSettled(
      newItems.map((summary) =>
        createIssue({
          projectKey,
          summary: `[WM Demo] ${summary}`,
          issuetype: 'Story',
          epicKey: epic1.key,
          storyPoints: 2,
        }).then((key) => ({ key, summary }))
      )
    );
    for (const r of results) {
      if (r.status === 'fulfilled') {
        createdIssueKeys.push(r.value.key);
        changes.push(`Added scope: ${r.value.key} "${r.value.summary}"`);
      } else {
        changes.push(`? Could not add a scope item: ${r.reason?.message ?? r.reason}`);
      }
    }
  }

  // 2. Reopen 2 bugs (move Done → In Progress)
  const doneStories = stories.filter((i) => i.status.category === 'DONE').slice(0, 2);
  for (const issue of doneStories) {
    try {
      await transitionIssue(issue.key, 'in progress');
      changes.push(`Reopened: ${issue.key} moved back to In Progress`);
    } catch (err: any) {
      changes.push(`? Could not reopen ${issue.key}: ${err?.message}`);
    }
  }

  // 3. Slip Epic 2's due date by 10 days
  const epic2 = epics[1];
  if (epic2) {
    const current = epic2.dueDate ? new Date(epic2.dueDate) : new Date();
    current.setDate(current.getDate() + 10);
    const newDue = current.toISOString().split('T')[0];
    if (!(await editScreenFields(epic2.key)).has('duedate')) {
      changes.push(`? Skipped the due-date slip: Due date is not on ${epic2.key}'s edit screen in ${projectKey}, so the slipped-date signal (S6) can't fire. Use a project whose screens include Due date.`);
    } else {
      await updateIssueField(epic2.key, { duedate: newDue });
      changes.push(`Slipped due date: ${epic2.key} moved to ${newDue} (+10 days)`);
    }
  }

  // 4. Add a blocker flag to one in-progress story
  const { flagged } = await getFieldIds();
  if (inProgressStories.length > 0 && flagged) {
    try {
      await updateIssueField(inProgressStories[0].key, { [flagged]: [{ value: 'Impediment' }] });
      changes.push(`Flagged as impediment: ${inProgressStories[0].key}`);
    } catch (err: any) {
      changes.push(`? Could not flag ${inProgressStories[0].key}: ${err?.message}`);
    }
  }

  await saveDemoState(projectKey, 'simulated', createdIssueKeys);

  return { changes };
}
