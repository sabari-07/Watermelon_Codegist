# Scope justifications — Watermelon

These are all the scopes in `manifest.yml`, with one line each for the Marketplace security form. Watermelon reads data to compute evidence; it writes to Jira only when a user explicitly asks (demo tools in Setup, or a confirmed follow-up task from the Rovo agent).

Data is stored in Forge SQL (enabled by the `sql` module, so no storage scope is needed) and never leaves the Atlassian platform: the app makes no outbound network calls.

| Scope | Why Watermelon needs it | Where |
|---|---|---|
| `read:jira-work` | Read linked epics and their child issues, with changelogs, issue links, due dates, story points and flags, to compute the evidence signals. Also reads field and screen metadata so it only sets fields a project allows. | `jira/search.ts`, `jira/changelog.ts`, `jira/links.ts`, `jira/fields.ts` |
| `write:jira-work` | Only on explicit user action: create, transition, link and delete the `[WM Demo]` issues from Setup, and create a follow-up task when a user confirms it in Rovo (`CREATE` action). | `demo/*.ts`, `actions/createFollowUp.ts` |
| `read:jira-user` | Identify the current user (`/myself`) and check their permissions (`/mypermissions`): Browse access before evidence is computed, and Jira admin before settings can be saved. | `jira/search.ts`, `auth/canBrowseProject.ts`, `resolvers/settings.ts` |
| `read:graph:goal:atlassian` | Read the goals a user owns or follows, with their dates (`atlassianUserGoalsAndProjects`, `atlassianGoalByAri`). | `twg/client.ts` |
| `read:graph:goal-update:atlassian` | Read goal status updates (`atlassianGoalUpdates`): each update's status is the claim Watermelon checks. | `twg/client.ts` |
| `read:graph:project:atlassian` | `atlassianUserGoalsAndProjects` returns Atlassian projects alongside goals; without this scope they're silently dropped. | `twg/client.ts` |
| `read:graph:issue:jira` | Find goals linked to a Jira work item (`jiraWorkItemGoals`), starting from the user's recent epics. | `twg/client.ts` |
| `read:graph:project:jira` | The work item → goal traversal can pass through the work item's Jira space; kept so that traversal isn't silently emptied. | `twg/client.ts` |
| `read:graph:user:atlassian` | Read goal owners and update authors (`owner`, `creator`), used for the "goals you own" scope. | `twg/client.ts` |

## Access model

- Every Teamwork Graph and resolver call runs **as the user** (`asUser()`), so users only see goals and issues they can already open.
- The one exception is the evidence queue consumer, which has no user context and reads Jira **as the app**. It only reads issues in projects the requesting user was confirmed to browse (checked as that user before the job is queued).
- Rovo actions and MCP tools only report on goals the calling user can see, whatever the inputs say.

## Removed on 8 Dec 2026

`storage:app` (Forge SQL doesn't need it, and no key-value storage is used), `read:graph:project-update:atlassian` (the dependency-risk signal isn't built) and `read:graph:team:atlassian` (the key-person signal was cut).
