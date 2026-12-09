# Check 0.7: Teamwork Graph lag

**Result: PASS.** Goals and goal updates reach Teamwork Graph within about 10 seconds; a work item linked to a goal in Jira shows up within 2 minutes. The demo can use graph-first mode.

Measured on Sun 6 Dec 2026 on `sabarisabari.atlassian.net`, development environment, app `4eb777e7-…`.

## Method

1. A goal, then an update, were created through the Goals GraphQL API (`goals_create`, `goals_createUpdate`) with exact timestamps recorded.
2. The open Watermelon page polls the `getPortfolio` resolver once a minute. That resolver reads `atlassianUserGoalsAndProjects` and `atlassianGoalUpdates` from Teamwork Graph as the user and logs the goal count.
3. Lag is the gap between the write and the first poll that saw it, so each figure is an upper bound.

## Measurements

| Step | Written (UTC) | First seen by the app (UTC) | Lag |
|---|---|---|---|
| Goal created (`BQKCMEJI-3`, "[WM lag test 0.7]") | 16:12:28.3 | 16:12:36.8 (3 goals instead of 2) | ≤ 8.5 s |
| Goal update posted | 16:13:27.8 | 16:13:36.8 (job queued; consumer read the update at 16:13:39) | ≤ 9 s |
| Goal archived | 16:14:41.1 | 16:15:36.7 (back to 2 goals) | ≤ 56 s (poll interval; the previous poll was before the write) |

The test goal was archived afterwards.

## Work item links (measured 8 Dec on the Forge demo site)

Linking from the Goals page fails with `INTEGRATION_DISABLED` when the "Atlassian Home for Jira Cloud" integration is off ([ATLAS-334](https://jira.atlassian.com/browse/ATLAS-334)), and Jira's REST API accepts but ignores writes to the Goals field. Linking in the Jira UI works:

1. The native **Goals** field (`customfield_10227`) was added to `MSD: Kanban Default Issue Screen`; it is on no screen by default.
2. Epic MSD-27 was linked to goal DVBJAYKN-27 ("Increase sales conversion rate") in the Jira issue view.

| Step | Time (UTC) | Lag |
|---|---|---|
| Link saved in Jira (MSD-27 `updated`) | 20:13:17.9 | |
| Goals API lists MSD-27 under the goal's `workItems` | by 20:14:22 (first check) | ≤ 65 s |
| Watermelon's Teamwork Graph discovery (`jiraWorkItemGoals`) finds the link | 20:14:58.8 | **≤ 101 s** |

The discovery figure is an upper bound: it is the first portfolio poll after the save (polls run every 2 minutes).

**Result for the demo:** goals and updates appear in under 10 s, work links in under 2 minutes. Both are inside the plan's "30 s–5 min" band for links, so the judge steps should say "wait up to 2 minutes after linking in Jira", and Setup step 3 stays as the instant fallback.

## Side findings

- Goals derives the status from the score when an update has no explicit score: `status: "on_track"` without `score` was recorded as `at_risk` (score 50). The judge steps should say to pick the status in the UI, which sets both.
- Teamwork Graph rejects API tokens (`API tokens are not supported for TWG endpoint`), so graph reads can only be tested inside the app.
