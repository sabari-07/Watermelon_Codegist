import { createIssue, createIssueDetailed, transitionIssue } from '../jira/search';
import { addIssueLink } from '../jira/links';
import { saveDemoState } from '../sql/repo';

const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r.toISOString().split('T')[0]; };

interface DemoStory { summary: string; done: boolean; points: number; dueInDays?: number }

interface DemoEpic { summary: string; dueInDays: number; stories: DemoStory[] }

const EPICS: DemoEpic[] = [
  {
    // The main epic, mostly done
    summary: 'Epic: Self-serve onboarding flow',
    dueInDays: 14,
    stories: [
      { summary: 'Sign-up form with email validation', done: true, points: 3, dueInDays: -5 },
      { summary: 'Email verification flow', done: true, points: 2, dueInDays: -5 },
      { summary: 'Onboarding wizard step 1 — workspace setup', done: true, points: 5, dueInDays: -5 },
      { summary: 'Onboarding wizard step 2 — invite teammates', done: true, points: 3, dueInDays: -5 },
      { summary: 'Onboarding wizard step 3 — first project', done: false, points: 5, dueInDays: 10 },
      { summary: 'Onboarding completion metrics dashboard', done: false, points: 3, dueInDays: 10 },
      { summary: 'A/B test: wizard vs. blank slate', done: false, points: 8, dueInDays: 10 },
    ],
  },
  {
    // Behind schedule
    summary: 'Epic: API rate limiting',
    dueInDays: 7,
    stories: [
      { summary: 'Design rate limit algorithm', done: true, points: 2 },
      { summary: 'Implement token bucket in API gateway', done: false, points: 8 },
      { summary: 'Add rate limit headers to responses', done: false, points: 3 },
      { summary: 'Write load tests for rate limiting', done: false, points: 5 },
      { summary: 'Document rate limits in API reference', done: false, points: 2 },
      { summary: 'Ops runbook for rate limit alerts', done: false, points: 2 },
    ],
  },
  {
    // Blocked by the platform team
    summary: 'Epic: Infrastructure scaling',
    dueInDays: 10,
    stories: [
      { summary: 'Capacity planning for Q1 growth', done: true, points: 3 },
      { summary: 'Kubernetes node autoscaling config', done: false, points: 5 },
      { summary: 'Database connection pooling', done: false, points: 5 },
      { summary: 'CDN configuration for static assets', done: false, points: 3 },
    ],
  },
];

/**
 * Creates 3 epics with stories and one cross-team blocker in `projectKey`.
 *
 * Stories of an epic are created in parallel so the whole seed fits in the
 * 25 s resolver limit. Every created key is saved even if a later step fails,
 * so "Reset demo" can always clean up.
 */
export async function seedDemoData(projectKey: string): Promise<{ epicKeys: string[]; allKeys: string[]; warnings: string[] }> {
  const today = new Date();
  const allKeys: string[] = [];
  const epicKeys: string[] = [];
  const skippedOnEpics = new Set<string>();
  // Epics first: the Setup page links the first 3 saved keys to the goal, and
  // simulateWeek treats them as epic 1, 2 and 3.
  const ordered = () => [...epicKeys, ...allKeys.filter((k) => !epicKeys.includes(k))];

  try {
    const storyKeysByEpic: string[][] = [];

    for (const epic of EPICS) {
      const { key: epicKey, skipped } = await createIssueDetailed({
        projectKey,
        summary: `[WM Demo] ${epic.summary}`,
        issuetype: 'Epic',
        dueDate: addDays(today, epic.dueInDays),
      });
      skipped.forEach((s) => skippedOnEpics.add(s));
      epicKeys.push(epicKey);
      allKeys.push(epicKey);

      const results = await Promise.allSettled(
        epic.stories.map(async (s) => {
          const key = await createIssue({
            projectKey,
            summary: `[WM Demo] ${s.summary}`,
            issuetype: 'Story',
            epicKey,
            storyPoints: s.points,
            dueDate: s.dueInDays !== undefined ? addDays(today, s.dueInDays) : undefined,
          });
          allKeys.push(key);
          return key;
        })
      );
      const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed) throw failed.reason;
      const storyKeys = results.map((r) => (r as PromiseFulfilledResult<string>).value);
      storyKeysByEpic.push(storyKeys);

      // Transitions one at a time: parallel transitions in the same project
      // made Jira return 500 on 6 Dec (SCRUM-18).
      for (const [i, s] of epic.stories.entries()) {
        if (s.done) await transitionIssue(storyKeys[i], 'done');
      }
    }

    const blockerKey = await createIssue({
      projectKey,
      summary: '[WM Demo] Platform: Provision dedicated DB cluster',
      issuetype: 'Task',
      priority: 'High',
    });
    allKeys.push(blockerKey);

    // The platform task blocks Epic 3's first open story.
    await addIssueLink(blockerKey, storyKeysByEpic[2][1], 'Blocks');

    await saveDemoState(projectKey, 'seeded', ordered());
    const warnings = skippedOnEpics.has('due date')
      ? [`Due date is not on the Epic screens in ${projectKey}, so the slipped-date signal (S6) won't fire. For the full demo, use a project whose screens include Due date.`]
      : [];
    return { epicKeys, allKeys: ordered(), warnings };
  } catch (err: any) {
    if (allKeys.length > 0) await saveDemoState(projectKey, 'failed', ordered());
    throw new Error(`${err?.message ?? err}. Created ${allKeys.length} issues before the error; use "Reset demo" to remove them.`);
  }
}
