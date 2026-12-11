# Devpost submission — paste-ready text

Each section matches a field on the Devpost "Enter a Submission" form. Fields marked **TODO** are filled in after the video is recorded or the review ticket arrives.

---

## Project name

Watermelon: Goal Status Audit

## Elevator pitch (max 200 characters)

Atlassian Goals tell you what people say. Watermelon checks each goal update against the Jira work behind it and shows where "On track" is green outside, red inside.

## Video (YouTube, public, under 5 minutes)

https://youtu.be/_IcA8HHXob8

## Built with

forge, typescript, react, atlaskit, teamwork-graph, graphql, jira-rest-api, forge-sql, rovo, mcp, vitest

## Try it out (links)

- Install link: see `docs/submission.md` (the long `developer.atlassian.com/console/install/...` link)
- Source and docs: https://github.com/sabari-07/Watermelon_Codegist
- Judge testing guide: https://github.com/sabari-07/Watermelon_Codegist/blob/main/docs/JUDGES.md

---

## About the project

> **Rovo Draft helps you write a goal update. Watermelon checks whether the update is true, across every goal, over time, before the quarter ends.**

### Inspiration

Atlassian Goals asks owners to post a status every week or two: On track, At risk or Off track. That status is a claim, and nothing checks it. Owners post "On track" while scope grows, epics slip and work sits blocked, often because the slip is gradual and nobody wants to be first to turn a goal red. Project managers call this a *watermelon*: green outside, red inside.

Leaders usually find out at the end of the quarter, when the only option left is to move the date. The data that would have warned them was already in Jira: the change history shows every added story, moved due date and reopened ticket. It just never meets the goal update.

Watermelon puts the two side by side.

### What it does

Watermelon reads each goal and its status updates from Teamwork Graph, finds the Jira epics linked to the goal, and checks them and every issue under them against the claim. Each goal gets one verdict:

| Verdict | Meaning |
|---|---|
| **Watermelon** | The work is worse than the claim. *Severe* when it is two levels worse (On track claimed, Off track evidence). |
| **Unbacked claim** | A status is posted but no Jira work is linked, so nothing supports it. |
| **Stale claim** | The latest update is more than 35 days old. |
| **Backed** | The evidence supports the claim. |
| **Pessimistic** | The work is better than the claim. Not a fault, but worth knowing. |

Unbacked and stale claims are findings, not empty states. A goal with no linked work and a green status is exactly what a portfolio review should ask about.

**Goal audit (portfolio).** Every goal the user owns or can see, its claimed status next to the evidence status, the verdict and a confidence level. Counts at the top: watermelons, unbacked, stale, backed.

**Evidence detail.** Six fixed rules over the Jira change history, each with points and links to the issues that triggered it:

| Signal | Fires when | Points |
|---|---|---|
| S1 Progress vs time | Share of work done trails share of time elapsed by more than 25 points | 3 |
| S2 Stalled work | 20% or more of in-progress items haven't moved for 3 working days and 10 calendar days | 2 |
| S3 Scope growth | Items added since the update exceed 15% | 2 |
| S4 Blockers | A linked epic, or an item in one, is flagged or blocked | 2 |
| S5 Reopened work | An item moved out of Done after the update | 1 |
| S6 Slipped dates | An epic due date moved 5 or more working days later after the update | 3 |

A score of 0–3 is On track, 4–6 At risk, 7 or more Off track. Jira admins can tune the thresholds on the **Scoring rules** page. The verdict also says whether the claim was **already contradicted when it was posted**, or whether the work **drifted** after it. These lead to different conversations.

**Early-warning replay.** Watermelon rebuilds the evidence day by day from the Jira change history and draws it against the claimed status. It shows how many days the work said At risk or Off track before a status update admitted it, or how long the gap has been open. In our demo, the work turned At risk on 3 Dec while the goal still claimed On track six days later.

**Owner pre-check.** Before posting, an owner picks the status they plan to post and Watermelon says whether the work supports it, with suggested wording to copy. Nothing is posted from the app.

**Rovo agent and skill.** In Rovo Chat, the Watermelon agent answers "Which goals are watermelons this week?", "Explain goal DVBJAYKN-27", "Check my On track update before I post it" and "Brief me for Monday's portfolio review". Every answer cites the goal and the Jira issues it used. The agent can also create a follow-up Jira task linked to the goal's epic, after the user confirms.

**MCP tools.** The same checks are exposed through the Atlassian MCP server, so Claude, Cursor or any MCP client can run the portfolio audit.

**Guided demo.** A five-step Demo page loads 21 realistic Jira issues, links them to a goal, simulates a week of slippage and catches the watermelon, all on the judge's own site. One click removes everything it created.

### How we built it

- **Forge app on Jira** (`jira:globalPage`) with a React front end built on **Atlaskit** (Atlassian Design System), so it looks native in Jira in light and dark themes.
- **Teamwork Graph** is the only way a Forge app can read Atlassian Goals. Four curated queries, all run as the signed-in user: `atlassianUserGoalsAndProjects` (user → goals), `atlassianGoalUpdates` (goal → status updates, paginated), `atlassianGoalByAri` (one goal) and `jiraWorkItemGoals` (work item → goals).
- **Goal → work links** come from three sources, merged: a JQL search on Jira's native Goals field across the site, `jiraWorkItemGoals` on recent epics, and an in-app link table as a fallback.
- **Evidence engine:** a pure TypeScript function with no Forge dependency. It takes the issues, their changelogs and the claim time, and returns signals, a score and a verdict. It takes an `asOf` date, which is what makes the day-by-day replay possible. 120 Vitest tests cover the rules, the verdicts and the replay.
- **Jira REST API** (`/search/jql`, changelog, issue links, flags) for the work and its history. Epic children are expanded with `parent in (...)`.
- **Async queue consumer** computes evidence per goal in the background, with a job table that de-duplicates requests and retries on rate limits. Results are cached in **Forge SQL**.
- **Rovo:** `rovo:agent`, six `action` modules and a `rovo:skill` that other Rovo agents on the site can use. **MCP:** a `rovo:mcp` module exposing five of the actions.
- **Security:** every read runs as the user, so people only see goals and issues they already have access to. The background consumer receives the list of projects the user is allowed to browse, worked out as the user. Settings are admin-only and validated. No egress: the app makes no outbound calls and no data leaves the Atlassian site.

### Challenges we ran into

- **Reading Goals at all.** There is no Goals REST scope for Forge apps. We moved everything to Teamwork Graph, and learned that raw Cypher is unavailable to new apps and persisted queries need TWG Labs registration. We built on the curated queries instead and walk from the work-item side to find links.
- **Silent empty results.** A missing graph scope returns an empty list rather than an error. We added a setup check that names the missing data source.
- **Linking goals to work.** Linking from the Goals page failed with `INTEGRATION_DISABLED` on our site, and Jira's REST API accepts but ignores writes to the Goals field. Linking in the Jira issue view works, so we read the native field with JQL and kept an in-app link as the instant path for the demo.
- **Graph lag.** We measured it before building on it: a new goal reached the graph in ≤8.5 s, an update in ≤9 s, and a Jira-side work link in ≤101 s.
- **No user context in queue consumers.** Background jobs can't act as the user, and checking another user's permissions as the app needs admin rights. The fix was to compute the allowed project list as the user in the resolver and pass it to the job.
- **Free developer sites have no Rovo.** We moved the demo to a Forge demo site to test the agent end to end.

### Accomplishments that we're proud of

- The evidence is **explainable and deterministic**: fixed rules over Jira history, not an AI model. The same data always gives the same verdict, and every point links to an issue.
- The **early-warning replay** turns "we should have known" into a number of days.
- One engine serves four surfaces: the Jira page, Rovo Chat, other Rovo agents through the skill, and any MCP client.
- A judge can go from install to a caught watermelon in about five minutes on their own site.

### What we learned

- Teamwork Graph is the front door for Goals data on Forge, and it is fast enough to build on: seconds for goals and updates, under two minutes for links.
- People don't want to be called out. The agent's prompt describes gaps between claim and evidence and suggests questions to ask, instead of calling a status wrong or a person dishonest.
- An empty result can be a finding. "No linked work" next to a green status is the most useful thing to show a leader.

### What's next for Watermelon

- A panel on the goal page itself when Forge extensibility for Goals & Projects (RFC-153) ships, so the evidence sits next to the Update button.
- The same checks for Atlassian Projects updates.
- Delivery signals from pull requests and deployments, and a weekly digest for goal owners.
- Approval on the Atlassian Marketplace as a free app.

---

## Category

**Apps for Business Teams.** Goal owners and leaders in any function (marketing, sales, operations, product) use Atlassian Goals to report progress. Watermelon gives them the context to act before the quarter ends.

## How the project meets the main technology requirement

Watermelon is a Forge app (manifest, `nodejs22.x` runtime, Forge SQL, async events) that integrates with:

- **Jira:** a global page, the Jira REST API for issues, changelogs, links and flags, and JQL on the native Goals field.
- **Teamwork Graph:** four curated GraphQL queries read goals, status updates and goal ↔ work links as the user.
- **Rovo:** a `rovo:agent`, six `action` modules, a `rovo:skill`, and a `rovo:mcp` server.

All API access goes through `@forge/api`, and it runs on Atlassian.

---

## Bonus prizes

Enter all four. Only one bonus can be won; the Teamwork Graph write-up is the strongest.

### Best apps with Teamwork Graph integration

Watermelon could not exist without Teamwork Graph. Forge apps have no Goals REST scope, so the graph is the only way to read Atlassian Goals and their status updates.

**What the app reads from the graph** (all as the signed-in user, so permissions are respected):

| Query | Hop | Used for |
|---|---|---|
| `atlassianUserGoalsAndProjects` | user → goals | The portfolio: every goal the user owns or follows, paginated |
| `atlassianGoalUpdates` | goal → status updates | The claim: status, date and author of each update, the full history for the replay |
| `atlassianGoalByAri` | goal | Goal details for the Rovo and MCP tools when a user names one goal |
| `jiraWorkItemGoals` | Jira work item → goals | Which goals an epic is linked to, from the work-item side |

The app chains these hops (user → goals → updates, and work item → goals) and joins them with Jira's change history. The graph supplies the claim, Jira supplies the evidence, and Watermelon compares them.

**Choices we made and why:**
- Raw Cypher is unavailable to new apps and persisted queries need TWG Labs registration, so we used curated queries. Goal → work links are resolved from the work-item side with `jiraWorkItemGoals`, plus JQL on Jira's native Goals field.
- We measured graph lag before depending on it: new goals ≤8.5 s, new updates ≤9 s, a Jira-side link ≤101 s ([docs/graph-lag.md](https://github.com/sabari-07/Watermelon_Codegist/blob/main/docs/graph-lag.md)). That is fast enough to re-check a goal within two minutes of an update.
- Scopes are least privilege: six `read:graph:*` scopes, and we removed the project-update and team scopes when we stopped using them.

### Best Agents — Rovo

- **`rovo:agent`** "Watermelon" with conversation starters and a prompt that cites sources and never blames people.
- **Six `action` modules:** list mismatches, explain a goal, check a proposed update, suggest actions, portfolio brief, and create a follow-up task (CREATE, confirmed by the user before it runs).
- **A reusable `rovo:skill`** ("Goal Status Review") that bundles four of the actions with the method and rules, so *any* Rovo agent on the site, including ones built in Rovo Studio, can audit goal status as a tool.
- Answers come from the deterministic evidence engine, not from the model's reading of goal text, so the agent's numbers match the Jira page exactly.

### Best app with Atlassian MCP

- A **`rovo:mcp`** module exposes five tools (`wm-list-mismatches`, `wm-explain-goal`, `wm-check-update`, `wm-suggest-actions`, `wm-portfolio-brief`) through the Atlassian MCP server at `https://mcp.atlassian.com/forge/4eb777e7-9239-406c-9d24-be4689245300`, with OAuth sign-in.
- Tested from claude.ai: "Which goals are watermelons this week?" returned the same verdicts and Jira sources as the app.
- An **open-source `SKILL.md`** (MIT) in [`public-skill/watermelon-weekly-review`](https://github.com/sabari-07/Watermelon_Codegist/tree/main/public-skill/watermelon-weekly-review) gives Claude, Cursor or Copilot a ready weekly-review routine on top of the tools.

### Best Marketplace published app

Submitted for listing on the Atlassian Marketplace as a free Forge app, "Watermelon: Goal Status Audit" (version 2.5.0, submitted 9 Dec 2026).

Marketplace review ticket: ECOHELP-195357, http://go.atlassian.com/marketplace-support/ECOHELP-195357

---

## Testing instructions

Paste the contents of [docs/JUDGES.md](https://github.com/sabari-07/Watermelon_Codegist/blob/main/docs/JUDGES.md), or link to it. Summary:

1. Install with the install link (Jira). Use a site with Rovo turned on for the agent steps, for example a Forge demo site.
2. In Jira, open **Apps → Watermelon → Demo** and follow the five steps (about 5 minutes).
3. Open the goal: verdict **Severe watermelon**, evidence score 8, signals with Jira links, owner pre-check and early-warning replay.
4. Rovo Chat → Agents → **Watermelon** → "Which goals are watermelons this week?"
5. **Demo → Reset demo** removes everything the demo created.
