# Watermelon: plan for Codegeist 2026

Working name: **Watermelon**. The listing name is checked in step 0.4, because an AI company already uses "Watermelon".
Tagline (literal, for Marketplace search): *"Check Atlassian Goals and Projects status updates against the real Jira work."*

| | |
|---|---|
| Category | Apps for Business Teams (leaders, PMOs, program and project owners). Judges may move it to Software Teams; it works there too |
| Bonus prizes entered | Rovo agents, Atlassian MCP, Teamwork Graph, Marketplace. **Rules: a submission can win only one Bonus Prize.** Primary bet: **Teamwork Graph** (Forge can only read Goals through the graph; the app uses 4 curated queries, chaining user → goals → updates and work item → goals). Enter all four but invest the most in the TWG write-up. |
| Deadline | Tue 22 Dec 2026, 12:00 PT (Wed 23 Dec, 01:30 IST). **Our internal deadline is Mon 21 Dec, 20:00 IST** |
| Judging starts | 5 Jan 2027. The `app.rovo` manifest metadata becomes mandatory the same day, so we ship with it from day one |

---

## 1. Problem and evidence

Atlassian Goals and Projects ask owners to post regular updates with a status of On track, At risk or Off track. Owners often post "On track" while the work underneath is slipping. Project managers call this **watermelon reporting**: green outside, red inside. Leaders find out at quarter end, when the only option left is to move the date.

| Evidence | Source |
|---|---|
| 70% of employees said they have reported a goal as healthier than they knew it was. The source is a vendor survey, so cite it with that caveat | [OKRs Tool, State of Goal Management 2026](https://www.okrstool.com/blog/watermelon-okrs) |
| Users ask for goal progress to update from linked Jira work | [Atlassian Community](https://community.atlassian.com/forums/Jira-questions/Goals-metric-Progress-Update-based-on-work-item-status-done/qaq-p/3092564) |
| Atlassian's own RFC for Forge extensibility of Goals & Projects names "read a project and its linked Jira work to calculate a delivery confidence score" as an example use case | [RFC-153](https://community.developer.atlassian.com/t/rfc-153-forge-extensibility-for-goals-projects/103468) |
| Goals and Projects are free platform apps included with every plan, so every Atlassian customer is a potential user | [Atlassian support](https://support.atlassian.com/platform-experiences/docs/goals-and-projects-capabilities-in-strategy-collection/) |
| Forge apps can't get the direct Goals API scopes, so the Teamwork Graph is the only way in | [Developer community](https://community.developer.atlassian.com/t/readtownsquare-permssion-scope-for-a-forge-app/99548), [ECO-1420](https://jira.atlassian.com/browse/ECO-1420) |
| Competition: Devpost searches (30 Nov) found no 2026 entry that checks Goals or Projects status claims. Nearest entries: P85 (forecasting), LaunchProof, Sprint Risk Copilot | Devpost search |
| Atlassian feature that overlaps: Rovo drafts goal and project updates from recent activity (beta since Oct 2026). **The key difference: Rovo Draft helps you *write* an update. Watermelon *audits* the update against the evidence — across every goal, over time, including history. These are complementary, not competing.** | [Atlassian support](https://support.atlassian.com/platform-experiences/docs/create-project-updates-with-rovo/) |

**Users**
1. **Goal and project owners** (product managers, engineering managers, marketing leads) get a private check before they post: "here's what the evidence says."
2. **Leaders and PMOs** get a portfolio view that shows where claim and evidence disagree, and what to ask in review.
3. **AI agents.** Rovo and any MCP client (Claude, Cursor, Copilot) can ask "which goals are at risk but say they're on track?"

**One-line pitch:** *Atlassian Goals tell you what people say. Watermelon shows you what the work says, before the quarter ends.*

---

## 2. Product scope

### 2.1 Core flows (P0, must work on the judges' site)

**Flow A: owner pre-check**
1. The owner opens a goal in Watermelon, or asks Rovo: "Check my update for goal ONB-1".
2. Watermelon shows the **latest claimed status** (from the graph) next to the **evidence status** (computed), with every reason linked to its Jira source.
3. The owner gets a suggested honest wording and a choice of next steps:
   - open Goals to post the update;
   - create a follow-up Jira task;
   - add a review note to the epic.

**Flow B: leader portfolio review**
1. The portfolio page lists every goal and project the user owns, contributes to or watches.
2. Each row shows the claim, the evidence and the gap. Watermelons (claim better than evidence by at least one level) are sorted first.
3. A detail drawer shows the reasons, the update-hygiene history, suggested questions for the leader and suggested actions.

**Flow C: AI agents**
1. In Rovo chat, the Watermelon agent answers "Which goals are watermelons this week?" and "Why is ONB-1 at risk?", citing sources.
2. Through MCP, the same tools work from Claude or Cursor.

**Flow D: judge demo (setup to "aha" in about 4 minutes)**
1. Install the app, then open the Watermelon page. Accept the one-time "Allow access" consent prompt, which graph calls running as the user need. A setup checklist appears.
2. "Load demo data" creates a realistic program: 3 epics and about 40 work items in a project the judge chooses, plus a small second project ("Platform team") that owns the blocking item.
3. The judge creates one goal in Atlassian Goals (on-screen steps, about 60 seconds) and posts the update "On track".
4. Back in Watermelon, the judge **pastes the goal URL** and clicks **"Link demo epics to this goal"**. This writes to the app's own link table, so there's no hunt for the Goals field. The claimed status is still read from the graph.
5. "Simulate one week" applies realistic changes after the update: 9 items added, 2 bugs reopened, 1 epic due date moved by 10 days, 1 blocker on the Platform team's item.
6. The portfolio now shows the goal as a watermelon: "Claimed On track, evidence At risk", with linked reasons and the weighted score breakdown.
7. If the graph hasn't picked up the new goal yet, the page shows "Waiting for Teamwork Graph (usually N s)" and retries automatically. If the graph stays empty, **Jira-only mode** still computes evidence from the linked epics and says that the claimed status is unavailable.

**Flow E: the signature moment, an early-warning replay**
On any goal that has update history, including goals the customer already had before installing:
- **One timeline, two lines.** The claimed status from each update, and the evidence status rebuilt from the Jira changelog *as of the same dates*.
- **One big number.** For example, "The work turned At risk **19 days** before the update did."
- **A watermelon pill.** The rind shows the claimed color and the flesh shows the evidence color. A green rind with red flesh is the image judges should remember.

This proves the engine works on real history and not only on the scripted demo path. The video opens and closes on it.

### 2.2 Feature priorities

| ID | Feature | Priority |
|---|---|---|
| F1 | Evidence engine (signals S1–S6 below), deterministic and unit-tested | P0 |
| F2 | Portfolio page (`jira:globalPage`) with claim, evidence, gap and sorting | P0 |
| F3 | Goal detail view: reasons with links, suggested questions, suggested actions | P0 |
| F4 | Owner pre-check, with a suggested update text built from a template | P0 |
| F5 | Goal ↔ work linking: reads the native Goals field through the graph, plus an in-app fallback link (the native field can't be written through REST, see JRACLOUD-97866) | P0 |
| F6 | Setup checklist, demo data loader, "simulate one week", reset | P0 |
| F7 | Rovo agent with actions and a reusable skill | P0 |
| F8 | `rovo:mcp` module exposing the same actions, plus `app.rovo` metadata | P0 |
| F9 | Clear states for: no data, graph unavailable (Jira-only mode), graph lag (auto-retry), missing scope, Rovo disabled, non-admin user | P0 |
| F10 | **Two mismatch types.** *Contradicted at posting*: the evidence already disagreed when the owner posted. *Drift*: the claim was true then, and the work changed afterwards. Uses the engine's `asOf` evaluation | P0 |
| F11 | **Early-warning replay** (Flow E): two-line timeline, days-of-early-warning number, watermelon pill | **P0** — the video opens and closes on this. Without it the presentation loses its anchor and the Innovation score drops. Scheduled 12–13 Dec with no slip allowed. |
| F12 | Update-hygiene patterns from goal update history (S9) | P1 |
| F13 | Dependency risk from other teams' projects (S10) | P1 |
| F14 | Action: create a follow-up Jira task (asks for confirmation; CREATE action) | P1 |

**Cut from the hackathon build (after Codegeist):** dashboard gadget, epic issue panel, delivery activity from pull requests and deployments (S8), key-person signal (S7), weekly digest, and Forge LLM wording polish. Reason: 21 days, and every extra module or scope is something judges and Marketplace reviewers can find broken.

**P0 scope (F1–F11):** F11 (early-warning replay) is now P0 because the video strategy depends on it. F12–F14 remain P1 and may be cut if the replay slips.

Also out of scope:
- **Writing to Goals.** Forge can't do it yet; RFC-153 may add it.
- **Confluence modules.** They would force a paid listing (section 7).
- **Connectors.** An app can't both read the graph through the API and provide a connector.

---

## 3. Evidence model

**Design rules**
- Evidence is computed by **deterministic rules**, not by an LLM. AI only explains and rewords. Every reason has a source link and a timestamp.
- The engine is a pure function `evaluate(goal, work, changelog, asOf)`. It rebuilds each work item's state at any past date from the changelog. That one design gives three features:
  - **"Contradicted at posting":** `asOf` = the time the update was posted.
  - **"Drift":** `asOf` = now, counting only changes made after the update.
  - **The early-warning replay:** `asOf` = each day along the timeline.
- Low data means low confidence. The app shows "Not enough evidence" rather than guessing.
- Thresholds are public. The detail view shows the weighted breakdown (for example, "S1 +3, S3 +2, S6 +3 = 8, so Off track"), and Settings links to the full rules.

| ID | Signal | Data source | Default rule | Weight |
|---|---|---|---|---|
| S1 | Progress vs. time: share of linked items Done (or story points) vs. share of goal time elapsed. **Start date:** the goal's start date if it has one, otherwise the goal's creation date, otherwise the earliest start date among linked epics | Jira REST (search) + goal dates from the graph | Gap > 25 points triggers +3 | 3 |
| S2 | Stalled work: in-progress items with no status change for **at least 3 working days and at least 10 calendar days**. This never fires in the first 3 working days after an update, so a fresh update isn't penalized | Jira changelog | ≥ 20% of in-progress items stalled | 2 |
| S3 | Scope growth since the update | Jira issues created or added to linked epics after `update.createdAt` | ≥ 15% growth | 2 |
| S4 | Blockers: unresolved "is blocked by" links, or Flagged items | Jira links + Flagged field | Any blocker on a critical-path epic | 2 |
| S5 | Reopened: items moved from Done back to open since the update | Jira changelog | ≥ 1 reopened bug | 1 |
| S6 | Slipped dates: epic due date or fix-version release date moved later since the update | Jira changelog, versions | Any slip ≥ 5 working days | 3 |
| S7 | Key person moved: the top assignee left the owning team, or was reassigned | Graph: user → teams, team members | Cut (after Codegeist) | 1 |
| S8 | Delivery activity: no pull request or deployment activity on in-progress items for 14 days | Graph: work item → external pull requests and deployments | Cut (after Codegeist) | 1 |
| S9 | Update hygiene: missed updates, due date changed while status stayed the same, direct jump from On track to Off track, score unchanged for 4 or more updates | Graph: goal → goal updates (`missedUpdate`, `newDueDate*`, `newState`, `newScore`) | P1 | Shown separately as "history patterns", not counted in the score |
| S10 | Dependency risk: a contributing project's latest update is At risk or Off track | Graph: project contributes to goal, project → updates | P1 | 2 |

**Evidence status** = the weighted sum of triggered signals. A sum of 0–3 is On track, 4–6 is At risk, and 7 or more is Off track. The thresholds live in `evidence/config.ts` and can be changed per site in Settings. S7 and S8 are listed for completeness but aren't in the hackathon build.
**Gap** = evidence level minus claimed level. A gap of 1 or more marks a **watermelon**. A negative gap means the claim is pessimistic, which is shown as a "Pessimistic claim" badge (helpful, not punitive).
**Confidence** = High, Medium or Low, based on linked item count (< 5 items is Low) and on which data sources answered.

---

## 4. Architecture

### 4.1 Platform decisions

| Decision | Choice | Reason |
|---|---|---|
| Apps the app is built for | **Jira only** (no `compatibility` block) | Apps declared for more than one Atlassian app can only be listed as paid apps. A free Jira-only listing is simplest for the Marketplace bonus ([app compatibility](https://developer.atlassian.com/platform/forge/app-compatibility/)) |
| UI | UI Kit (native rendering) | Looks native, has accessible components, gives a Design score boost, and no CSP issues |
| Storage | Forge SQL (snapshots, links, reviews) + KVS (settings, demo state) | We need relational queries for the portfolio |
| AI | Rovo agent for chat. No Forge LLM calls in the hackathon build | Codegeist provides no Forge LLM credits. Rules work without AI |
| Egress | **None** | Data stays in Atlassian. This is a strong privacy point in the listing |
| Graph access | `asUser()` only, from resolvers and Rovo actions | Platform constraint: Forge apps can't call the graph as the app |
| Background work | Async events (Forge queue) for evidence computation | Avoids the 25 s limit on synchronous resolvers |

### 4.2 Modules (manifest outline)

```yaml
app:
  id: ari:cloud:ecosystem::app/<id>
  runtime:
    name: nodejs22.x
  rovo:
    tag: wmelon                      # max 8 chars
    description: Checks Atlassian Goals and Projects status updates against the linked Jira work and explains the gaps.
    keywords: [goal-status, project-status, delivery-risk, okr, portfolio-review]

modules:
  jira:globalPage:        # Portfolio, Goal detail, Settings, Setup (pages/sections)
    - key: wm-portfolio
  rovo:agent:
    - key: wm-agent
      name: Watermelon
      skills: [goal-status-review]
      actions: [wm-list-mismatches, wm-explain-goal, wm-check-update, wm-suggest-actions, wm-portfolio-brief, wm-create-follow-up]
  rovo:skill:
    - key: goal-status-review
      source: { dir: skills/goal-status-review }
      dependencies: { tools: [wm-list-mismatches, wm-explain-goal, wm-check-update, wm-suggest-actions] }
  rovo:mcp:
    - key: wm-mcp
      name: Watermelon
      tools: [wm-list-mismatches, wm-explain-goal, wm-check-update, wm-suggest-actions, wm-portfolio-brief]
  action: [...]           # see section 5
  consumer:               # async evidence computation
    - key: wm-evidence-consumer
  function: [...]
```

Module schemas checked against the Forge docs on 30 Nov: [`rovo:skill`](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-skill/) uses `source.dir` and `dependencies.tools`; `rovo:agent` uses `skills:`; [`rovo:mcp`](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) lists action keys in `tools`, with at most 50 tools and one module per app; and `app.rovo` (`tag` up to 8 chars, `description`, `keywords`) is required from 5 Jan 2027 for apps with `rovo:skill` or `rovo:mcp`. Skill names must be 55 characters or fewer.

### 4.3 Scopes (least privilege; each needs a one-line justification for the Marketplace form)

| Scope | Why |
|---|---|
| `read:jira-work` | Read linked work items, changelogs, links, versions |
| `write:jira-work` | Demo data loader, follow-up tasks, epic review notes (always triggered by the user) |
| `read:jira-user` | Show assignee and owner names |
| `storage:app` | Forge SQL and KVS |
| `read:graph:goal:atlassian`, `read:graph:goal-update:atlassian` | Goals, claimed status, update history |
| `read:graph:project:atlassian`, `read:graph:project-update:atlassian` | Projects contributing to goals, and their updates |
| `read:graph:issue:jira`, `read:graph:project:jira` | Work item nodes in traversals from goals |
| `read:graph:user:atlassian`, `read:graph:team:atlassian` | Owners and owning teams (used to route follow-ups) |

No external pull-request or deployment scopes: reviewers flag scopes the app doesn't use. **Scopes are locked on 10 Dec**, because changing scopes after the listing goes in means a major version and new admin consent.

A missing graph scope returns **empty results with no error** ([scopes](https://developer.atlassian.com/platform/teamwork-graph/scopes/)). That means an empty site and a missing scope look the same. The health check therefore tests each hop against a known object: first the current user, then the goal the judge pasted in setup. It only reports "scope missing" when a known object comes back empty.

### 4.4 Teamwork Graph queries

| Query | Type | Purpose |
|---|---|---|
| `atlassianUserGoalsAndProjects(userId, roles)` | Curated | Portfolio list for the current user (owner, contributor, watcher) |
| `atlassianGoalUpdates(goalId)` | Curated | Claimed status and update history (S9) |
| `jiraWorkItemGoals(id)` | Curated | Work item → goal (link discovery and checks) |
| `atlassianGoalByAri(id)` | Curated | Goal by ARI (direct goal lookups from Rovo, MCP and URLs) |

Built as `watermelon_*` operations (the gateway requires `company_operation` names). Raw `cypherQuery` is unavailable to new apps and persisted Cypher needs TWG Labs registration, so goal → work links come from JQL on Jira's Goals field (`cf[...] is not EMPTY`), `jiraWorkItemGoals` on recent epics, and the in-app link table as a fallback. The persisted Cypher and team queries in the original plan were dropped (scopes `read:graph:project-update` and `read:graph:team` removed).

Limits: curated queries return at most 25 results per page, so we paginate with `after`.

### 4.5 Data flow

```
User opens Portfolio (resolver, asUser)
  -> graph: goals and projects for the user (paginated)
  -> for each goal: graph: latest update + linked work keys (+ fallback links from SQL)
  -> push job to queue (goal ARI, work keys, update timestamp)
Queue consumer (asApp, Jira REST only)
  -> search + changelog for linked work since update.createdAt
  -> evidence engine (pure function) -> signals, status, confidence
  -> store snapshot in Forge SQL
UI polls the snapshot (or "Computing..." shimmer) -> renders claim vs evidence
Rovo action / MCP tool (asUser)
  -> same pipeline; returns cached snapshot if < 15 min old, else recomputes
```

**Authorization:** every resolver or consumer that uses `asApp()` checks, inside the same handler, that the requesting user can browse the project. This follows the Marketplace security scanner (FSRT) advice.

### 4.6 Forge SQL schema (first version)

```sql
CREATE TABLE goal_snapshot (
  goal_ari VARCHAR(255) PRIMARY KEY,
  claimed_state VARCHAR(16), claimed_at DATETIME,
  evidence_state VARCHAR(16), gap INT, confidence VARCHAR(8),
  signals_json JSON, computed_at DATETIME
);
CREATE TABLE goal_link (               -- fallback links when the native Goals field is empty
  goal_ari VARCHAR(255), issue_key VARCHAR(64), created_by VARCHAR(128), created_at DATETIME,
  PRIMARY KEY (goal_ari, issue_key)
);
CREATE TABLE review_note (
  id VARCHAR(36) PRIMARY KEY, goal_ari VARCHAR(255), author VARCHAR(128),
  note TEXT, created_at DATETIME
);
CREATE TABLE demo_state (
  id INT PRIMARY KEY, project_key VARCHAR(32), stage VARCHAR(32), created_issue_keys JSON
);
```

---

## 5. Rovo agent, skill and MCP

### 5.1 Actions (shared by the agent, the skill and MCP)

| Key | Verb | Inputs | Returns |
|---|---|---|---|
| `wm-list-mismatches` | GET | `scope` (mine or all visible), `minGap` (default 1) | Goals and projects where the claim is better than the evidence, sorted by gap |
| `wm-explain-goal` | GET | `goal` (key, name or URL) | Claim, evidence, confidence, each signal with source links, history patterns |
| `wm-check-update` | GET | `goal`, `proposedStatus` | Whether the evidence supports the proposed status, plus suggested wording |
| `wm-suggest-actions` | GET | `goal` | Two or three concrete actions (cut scope, raise a dependency with team X, move the date), with an owner for each |
| `wm-portfolio-brief` | GET | `scope` | A leadership brief: counts, top 5 watermelons, top risks, questions to ask |
| `wm-create-follow-up` | CREATE | `goal`, `action`, `assignee?` | Creates a Jira task linked to the epic. Rovo asks for confirmation first |

Every action returns structured JSON plus a `sources[]` array, so agents can cite.

### 5.2 Agent

- **Name:** Watermelon. **Description:** "Finds goals and projects whose status updates don't match the work, and explains why."
- **Prompt rules:**
  - cite every claim with a link from `sources[]`;
  - never call a person dishonest; describe the gap between claim and evidence;
  - prefer "questions to ask" over verdicts;
  - when confidence is Low, say so.
- **Conversation starters:** "Which goals are watermelons this week?", "Check my update for <goal> before I post it", "Brief me for Monday's portfolio review", "What would get <goal> back on track?"

### 5.3 Skill: `skills/goal-status-review/SKILL.md`

A step-by-step method: list mismatches → explain the top ones → suggest actions → offer a follow-up. Any Rovo agent on the site can use it, including customers' own Studio agents, which is the "reusable skill" angle for the bonus.

### 5.4 MCP

- `rovo:mcp` exposes 5 read tools. The CREATE action stays agent-only, which keeps external clients read-only.
- In the external MCP endpoint, `https://mcp.atlassian.com/forge/<appId>`, a site admin turns tools on under **Atlassian Administration → Apps → Sites → Connected apps**. The judge guide shows this with screenshots.
- **Open-source companion:** `public-skill/watermelon-weekly-review/SKILL.md` (MIT) is an Agent Skills file people can drop into Claude Code, Cursor or Copilot. It tells the agent how to run a weekly status review with the Watermelon MCP tools. The rules mention skill.md files explicitly for this bonus.
- Demo in the video: from Claude, "Prepare my portfolio review", which calls `wm-portfolio-brief` and then `wm-explain-goal`.

---

## 6. UX and screens

| Screen | Contents | States to design |
|---|---|---|
| Setup checklist (first run) | 1. Graph health check 2. Load demo data or pick real goals 3. Link work to goals 4. Open Portfolio | Graph scopes missing, non-admin, demo already loaded |
| Portfolio | Table: goal or project, owner, claim, evidence, gap, confidence, last update age. Filters: mine, watermelons only, team | Empty ("No goals you own or follow yet. Create one in Goals"), computing, graph unavailable (Jira-only evidence still shown) |
| Goal detail | Claim vs evidence header, signal list (each with a "why" and a source link), history patterns (P1), questions to ask, actions | Low confidence, no linked work (link picker), pessimistic claim |
| Owner pre-check | Choose the status you plan to post → match or mismatch, suggested text, "Open in Goals" | Same as above |
| Settings | Thresholds, stalled-days value, visibility (portfolio visible to everyone, or to owners and admins only), feature flags | Admin-only controls are labeled as admin-only |
| Early-warning replay (on Goal detail, P1) | Timeline of claimed vs. evidence status, the days-of-early-warning number, the watermelon pill | Fewer than 2 updates ("Replay needs at least 2 updates"), changelog too short |

**Design rules**
- Colors are never the only signal; each state also has a text label and an icon.
- No control without a working function (Marketplace review lesson).
- Wording stays neutral ("claim" and "evidence", never "lie").
- Visibility respects Jira permissions: users only see goals and work they can see. This follows from the as-user graph calls and per-project checks.

---

## 7. Marketplace plan

| Step | Detail | When |
|---|---|---|
| Partner account + verification | Create a Marketplace partner profile and complete business and identity verification. **Start on day 1**, because reviews wait for it | 1 Dec |
| Policies | Privacy policy (no egress; data stored in Forge; what's stored and for how long), terms, a support page with a shared support email, support hours and response time in IST | 9 Dec |
| Privacy & Security tab | Data handling answers plus a justification for every scope (text kept in `docs/scopes.md`) | 10 Dec |
| Listing | Free, Jira Cloud, production environment. Plain tagline, 5 screenshots, 1 short video, categories and keywords filled in a single save, then reloaded to check they stuck. Claim the **Runs on Atlassian** badge if eligible (no egress, Forge storage only); check whether Rovo modules affect eligibility | 10 Dec |
| Submit for approval | Save the **review ticket link**; that is all the bonus needs. Approval usually takes 10–15 business days ([guidelines](https://developer.atlassian.com/platform/marketplace/app-approval-guidelines/)) | **11 Dec latest** |
| Reviewer access | A video of the main flow and a pre-seeded test site | 11 Dec |
| Re-test | Run the main flow again on submission day and before judging | 11 Dec, 21 Dec |

---

## 8. Quality and testing

- **Unit tests** (Vitest) for the evidence engine: each signal, thresholds, gap and confidence, plus golden fixtures for the demo scenario.
- **Contract tests** for graph response parsing: empty, partial, paginated, error-but-200.
- **Manual test matrix**: two fresh developer sites × {admin, non-admin} × {Rovo on, Rovo off} × {graph scopes granted, one revoked}.
- **Performance target**: portfolio of 20 goals computes in under 20 seconds; cached view in under 2 seconds.
- **Security pass**: authorization checks inside each `asApp()` handler, input validation on action inputs, no secrets, no egress.
- **Accessibility**: keyboard navigation and labels via UI Kit components; text plus icon for status.

---

## 9. Submission package

### 9.1 `docs/JUDGES.md` (also pasted into the Devpost testing instructions)
1. Install link → Jira site (2 min).
2. Open **Apps → Watermelon** → click **Allow access** (one-time consent so the app can read Goals as you).
3. **Load demo data**: pick or create a team-managed project. The app creates 3 epics and about 40 items, plus a small "Platform team" project (≈60 s).
4. **Goals** (app switcher → Goals) → **Create goal** "Launch self-serve onboarding" with a target date 3 weeks from today → **Post update: On track** (≈90 s; screenshots for every click, including first-run onboarding in Goals).
5. Copy the goal URL → back in Watermelon → **Paste goal URL** → **Link demo epics to this goal** (≈20 s).
6. **Simulate one week** (≈30 s).
7. Portfolio → the goal shows **Claimed On track · Evidence At risk** with linked reasons and the score breakdown. Open it, then try the owner pre-check.
8. Rovo chat → Watermelon agent → "Which goals are watermelons this week?"
9. Optional MCP: an admin enables tools under Atlassian Administration → Apps → Sites → your site → Connected apps → Watermelon. Then add `https://mcp.atlassian.com/forge/<appId>` to Claude or Cursor and ask "Brief me for portfolio review". The video shows this step for anyone who skips it.
10. If you see "Waiting for Teamwork Graph", wait for the retry. If anything stays empty, open Setup → Health check, which names the missing data source. Jira-only mode still works.
11. To see the early-warning replay on real history, open the "Reviewer site" credentials in the testing notes, if the rules allow sharing a pre-seeded site.

### 9.2 Video script (target 4:15)

| Time | Scene |
|---|---|
| 0:00–0:30 | **Open on the replay.** A real goal on our site: the green rind with red flesh, and "The work turned At risk 19 days before the update did." Then the problem in one line: green outside, red inside. A user quote on screen (the survey stat only as a small caption) |
| 0:30–0:45 | **The one-line differentiator, spoken clearly:** "Rovo Draft helps you write a goal update. Watermelon checks whether the update is true." Then: who it's for. Then: Forge can only read Goals through the Teamwork Graph — that's why this app exists. |
| 0:45–1:50 | Portfolio → open a watermelon. "Contradicted at posting" vs. "Drift", reasons that click through to Jira, the score breakdown |
| 1:50–2:30 | Owner pre-check → mismatch → honest wording → create a follow-up task for the Platform team |
| 2:30–3:15 | Rovo chat ("Brief me for Monday's review") and then the same question from Claude via MCP, side by side, with the open-source skill.md in view |
| 3:15–3:50 | Fresh-site proof: the judge flow in fast-forward (install → demo data → goal → simulate week → watermelon) |
| 3:50–4:10 | Close: back on the replay. "Know what the work says before the quarter ends." Install link; Marketplace review ticket on screen |

Five scenes instead of eight, so each part has time to land.

Record on our own site, which by then has 3 weeks of real goal history (see schedule). No copyrighted music. Use English captions.

### 9.3 Devpost write-up sections

**Opening line (must appear first, verbatim or close to it):** *"Rovo Draft helps you write a goal update. Watermelon checks whether the update is true — across every goal, over time, before the quarter ends."* This is the sharpest answer to the "Rovo already does this" objection and must be impossible to miss.

Inspiration · What it does · How we built it (modules, graph queries, rules engine) · Challenges (graph calls only as user, silent empty results when a scope is missing, Goals field not writable through REST) · What we learned · What's next (RFC-153 goal page panels and write-back) · **Bonus write-ups** (see strategy below) · Testing instructions (JUDGES.md).

**Bonus write-up strategy (rules allow only one Bonus Prize win):**
- **Teamwork Graph (primary — invest most here):** Name every query (`atlassianUserGoalsAndProjects`, `atlassianGoalUpdates`, `atlassianGoalByAri`, `jiraWorkItemGoals`). Explain why the graph is essential, not optional: Forge cannot read Goals any other way (ECO-1420, no `readtownsquare` scope). Show the multi-hop traversal (user → goals → updates; work item → goals) and pagination. Explain honestly why persisted Cypher was not used (TWG Labs registration) and that the graph link lag was measured at ≤101 s (`docs/graph-lag.md`).
- **Rovo agents (secondary):** Name `rovo:agent`, `rovo:skill`, `rovo:action` modules. Highlight the reusable skill that *any* Rovo Studio agent on the site can invoke — that is the differentiator for this bonus.
- **Atlassian MCP (tertiary):** Name `rovo:mcp`. Mention the open-source `public-skill/watermelon-weekly-review/SKILL.md` (MIT) that works from Claude Code, Cursor, or Copilot.
- **Marketplace (quaternary):** Provide the review ticket link; one sentence is enough.

---

## 10. Schedule (today is Mon 30 Nov 2026)

| Date | Work | Exit criterion |
|---|---|---|
| **Tue 1 Dec** | Step 0 go/no-go checks (section 11), including graph lag (0.7) and goal start date (0.8). Forge app created. Partner verification started. Our own demo site created; first real goal updates posted, with a goal that will slip (this starts the history for the replay) | Checks 0.1–0.3 and 0.7 pass, or we switch to Backroom |
| Wed 2 Dec | Graph client + persisted queries registered. Jira evidence collector + changelog state reconstruction. Send 10 interview requests | Raw data for 1 goal printed in a tunnel log |
| **Thu 3 Dec** | **[TODAY] BLOCKER: Run check 0.7 (graph lag) if not done. Record the result in `docs/graph-lag.md`. Do not start the evidence engine until the result is known — it determines whether the demo uses graph-first or Jira-only mode.** Evidence engine S1–S6 with `asOf`, plus unit tests. Watch the Assignable Agents Build Session recording (assess `rovo:agentConnector` as a 1-day add for the Rovo bonus). | Check 0.7 result recorded. Tests green on fixtures, including "fresh update" cases. |
| Fri 4 Dec | Queue consumer, SQL snapshots, Portfolio page v1 | Portfolio shows real claim vs evidence |
| Sat 5 Dec | Goal detail with score breakdown, "contradicted at posting" vs. "drift", owner pre-check, paste-goal-URL + link fallback | Flow A works end to end |
| Sun 6 Dec | Demo data loader (2 projects), simulate week, reset, setup checklist, graph-lag retry, Jira-only mode. **Interviews done (5)**; ask one PMO to try it on their own site. **P0 frozen** | Flow D works on a 2nd fresh site in ≤ 5 min |
| Mon 7 Dec | Rovo actions + agent + skill | Flow C works in Rovo chat |
| Tue 8 Dec | `rovo:mcp` + `app.rovo` + admin enable + Claude test. Post goal update #2 on our site with a due-date change | Claude calls tools |
| Wed 9 Dec | Security pass, error and empty states, privacy and support pages | No-scope and Rovo-off paths look intentional |
| Thu 10 Dec | **Scopes locked.** Production deploy, distribution link, listing content, Privacy & Security tab | Install from link works on site 3 |
| **Fri 11 Dec** | **Submit Marketplace listing**, save the review ticket link | Ticket link saved in `docs/submission.md` |
| Sat 12 – Sun 13 Dec | **Early-warning replay** (F11) | Replay correct on our site's real history |
| Mon 14 Dec | History patterns (S9), dependency risk (S10), follow-up task | Each P1 behind its own flag; can be turned off |
| Tue 15 Dec | Post goal update #3 on our site. Polish UI, copy, accessibility | Design review checklist done |
| Wed 16 Dec | Performance + caching, health check improvements | 20 goals < 20 s |
| Thu 17 Dec | Full test matrix on 2 clean sites with a non-admin user. JUDGES.md final | Matrix all green |
| Fri 18 – Sat 19 Dec | Record and edit the video. User quotes added | Video ≤ 4:30, captions |
| Sun 20 Dec | Devpost write-up, bonus write-ups, screenshots, public-skill repo | Draft saved on Devpost |
| **Mon 21 Dec** | **Submit on Devpost.** Re-test install link | Submitted |
| Tue 22 Dec | Buffer only (deadline 01:30 IST Wed) | |

**User research (by 6 Dec, not "throughout") — this is the single biggest lever for the Potential Impact score (6 without quotes → 8 with):**

The goal is **1 real quote minimum**, not 5 polished interviews. One sentence like *"it would have flagged 3 of our 8 goals last quarter"* outweighs every vendor survey stat.

Outreach channels (start today, 3 Dec):
- Post in the [Atlassian Community Goals forum](https://community.atlassian.com/forums/Jira-questions/Goals-metric-Progress-Update-based-on-work-item-status-done/qaq-p/3092564): "Do you use Atlassian Goals? I'm building a tool that flags when status updates don't match the work. 15-min call or just a reaction?"
- DM 10 PMs/EMs/PMO leads on LinkedIn who mention Atlassian or Jira in their title.
- Post in relevant Slack communities (Rands Leadership, Mind the Product, Atlassian User Groups).

Ask one PMO to run Watermelon on their own site (by 6 Dec). Their reaction, even one sentence, is the evidence a judge cannot discount.

**Team split, if 2–3 people:**
- A: graph + evidence engine + tests.
- B: UI + demo loader + Marketplace.
- C: Rovo, MCP, video and write-up.

If solo, F11 (the replay) is P0 — keep it. Drop F12–F14.

---

## 11. Step 0 go/no-go checks (1 Dec, on a developer site)

| # | Check | If it fails |
|---|---|---|
| 0.1 | `requestTeamworkGraph` (as user) returns a goal and its updates via `atlassianGoalUpdates` and `atlassianUserGoalsAndProjects` | Switch to Backroom (plan B) |
| 0.2 | Goal → linked work items is reachable through the graph (curated `jiraWorkItemGoals` from the work item side, or a persisted Cypher query from the goal side) | Use the in-app link table as the only source of links; the native field is still read when available |
| 0.3 | **8 Dec: PASS on the Forge demo site. wm-list-mismatches read 17 goals from Teamwork Graph inside a Rovo action and returned the correct watermelon. Transient TWG errors (rate limit, permission checks unavailable) are retried.** Graph calls work inside a Rovo action invocation (known flaky report: [thread](https://community.developer.atlassian.com/t/requestteamworkgraph-works-from-a-ui-resolver-but-returns-user-is-not-permitted-to-query-this-organization-inside-a-rovo-action/104086)) | Actions serve the cached snapshot from SQL. Resolvers refresh the cache |
| 0.4 | Name check: Marketplace and trademark search for "Watermelon" | Fallback names: "Ground Truth for Goals", "Status Check for Goals" |
| 0.5 | **8 Dec: the free developer site (`sabarisabari`) has no Rovo (`jira_isRovoLLMEnabled: false`). Use the Forge demo site `one-atlas-fmrh.atlassian.net` (`forge site provision`; enterprise Jira + Rovo, expires 8 Mar 2027). App installed there. Goals ? Jira integration is off on both sites (`INTEGRATION_DISABLED`), so links come from the app's link table.** Rovo enabled on the dev site; `rovo:mcp` deploys; external MCP connects. **8 Dec: external MCP PASS from claude.ai (custom connector, OAuth with CIMD) to `https://mcp.atlassian.com/forge/4eb777e7-9239-406c-9d24-be4689245300`; wm-explain-goal returned the same evidence as Rovo.** | MCP shown in Rovo Studio only, with a note in the write-up |
| 0.6 | Goals app available on the dev site (free platform app) | Ask in the developer community; use a second site |
| 0.7 | **Graph lag — DONE 6 Dec: PASS. Goal ≤ 8.5 s, update ≤ 9 s. Work-item link (8 Dec, linked in the Jira issue view on the Forge demo site) ≤ 101 s. See `docs/graph-lag.md`.** Create a goal, post an update, link work, then time how long until the graph returns all three. This determines the entire demo strategy. | Under 30 s: fine. 30 s–5 min: "Waiting for Teamwork Graph (usually N s)" retry state must look intentional; record the measured time in JUDGES.md. Over 5 min or never: Jira-only mode becomes the primary fresh-site demo path and the video must show this clearly. Do not build another line of code until this is measured. |
| 0.8 | Do goals have a start date (`startedAt`) that users can set, or only a target date? | Use the S1 start-date fallbacks (goal created date, then earliest epic start) |
| 0.9 | **8 Dec: the field exists (`customfield_10227`, type `goals`) but is on no screen by default; added it to `MSD: Kanban Default Issue Screen` on the demo site. Reading works (null when empty). Writing via REST returns 204 but is silently ignored; link in the Jira UI or Goals instead.** Can the Jira Goals field be **read** through REST (writing is known not to work)? | If readable, use it as another source for work ↔ goal links |
| 0.10 | Does installing from the distribution link work on a site with Rovo turned off? | If install fails, state "Rovo required" in JUDGES.md |

---

## 12. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Judges think "Rovo already drafts updates" or "Atlassian will build this" (RFC-153) | Medium | High | The replay and the "contradicted at posting" label show something Draft with Rovo doesn't do: audit past claims across a portfolio. Framing: "We shipped the use case Atlassian named in RFC-153, today, with what Forge allows." |
| Signals misfire and judges lose trust | Medium | High | S2 waits 3 working days, S1 has start-date fallbacks, the score breakdown is visible, and fixtures cover "fresh update" and "pessimistic claim" |
| Graph Preview returns empty results, or flaky results in actions | Medium | High | Health check, cached snapshots, Jira-only fallback evidence, clear states |
| Judge setup friction (creating a goal by hand) | Medium | Medium | Exact steps with screenshots; a 90 s sub-flow; everything else is one click |
| Feels like surveillance of managers | Medium | Medium | Owner pre-check first, neutral wording, visibility setting, pessimistic-claim badge |
| History features can't show on a fresh site | High | Low | Show them in the video with our 3 weeks of real history; the core "since last update" signals work on fresh sites |
| Marketplace review delays | Medium | Low | The bonus only needs the review ticket; submit by 11 Dec |
| Name clash | Medium | Low | Step 0.4 |
| Scope creep | High | High | P0 frozen on 6 Dec; F11 (replay) is now P0 and must ship by 13 Dec; F12–F14 are the only allowed cuts after the freeze |
| **Early-warning replay slips past 13 Dec** | Medium | **High** | Replay is now P0. If it slips, the video loses its opening and closing anchor and Innovation drops to 7. Mitigation: start replay on 12 Dec with no other P1 work in parallel; it uses data already collected for the evidence engine. |
| **No real user quotes by submission** | Medium | **High** | Potential Impact stays at 6/10 without at least one real quote. Mitigation: start outreach today (3 Dec) across 3 channels; need a reply by 10 Dec at the latest to include in the video (recorded 18–19 Dec). |

---

## 13. Repository layout

```
manifest.yml
src/
  backend/
    resolvers/        portfolio.ts, goal.ts, setup.ts, settings.ts
    actions/          listMismatches.ts, explainGoal.ts, checkUpdate.ts, suggestActions.ts, portfolioBrief.ts, createFollowUp.ts
    consumers/        evidenceConsumer.ts
    evidence/         signals/*.ts, engine.ts, config.ts      (pure, unit-tested)
    twg/              client.ts, queries.ts, parse.ts
    jira/             search.ts, changelog.ts, links.ts
    demo/             seed.ts, simulateWeek.ts, reset.ts
    sql/              migrations/*.sql, repo.ts
    auth/             canBrowseProject.ts
  frontend/           portfolio/, goal/ (incl. replay), setup/, settings/
skills/goal-status-review/SKILL.md
public-skill/watermelon-weekly-review/SKILL.md   (MIT, for Claude/Cursor/Copilot)
docs/JUDGES.md, PRIVACY.md, SUPPORT.md, scopes.md, submission.md
tests/evidence/*.test.ts, tests/twg/*.test.ts
```

---

## 14. Definition of done (submission day)

- [ ] Install link works on a clean site; Flow D reaches the watermelon result in ≤ 5 minutes following JUDGES.md
- [ ] Flows A, B and C work for admin and non-admin users
- [ ] Rovo-off, missing-scope, and no-data states are intentional and explained
- [ ] `rovo:agent`, `rovo:skill`, `rovo:mcp` (+ `app.rovo`) deployed in production
- [ ] External MCP tested from Claude or Cursor; public skill.md published
- [ ] Marketplace review ticket link saved
- [ ] Video ≤ 4:30, public on YouTube, captions, no copyrighted music
- [ ] Devpost: category, 4 bonus write-ups (Teamwork Graph write-up is the primary — most detailed), testing instructions, architecture image. Opening line of write-up is the Rovo-vs-Watermelon differentiator.
- [ ] Evidence engine tests green; no `asApp()` handler without an inline authorization check
- [ ] Early-warning replay works on our site's real history and appears in the first and last 30 s of the video
- [ ] At least 2 real user quotes in the video or the write-up

---

## 15. Judge evaluation

Two independent judge reviews have been run against this plan. Scores below reflect the second review (after all 5 gap fixes). "Target" is achievable if each fix is executed; it is not a guarantee.

| Criterion | v1 (original) | v2 (gap fixes) | Target if fully executed | What drives the target |
|---|---|---|---|---|
| Technological implementation | 7 | 8 | 9 | Replay proves the `asOf` engine on real history, not just demo fixtures; four chained curated graph queries plus measured graph lag show platform depth |
| Design | 7 | 8 | 8 | Graph-lag retry + Jira-only mode make failure states look intentional; paste-goal-URL removes the main friction point |
| Potential impact | 6 | 7 | 8 | At least 1 real user quote ("it flagged N of our M goals") — without it, stays at 7 |
| Innovation | 6 | 7–8 | 8–9 | "Contradicted at posting" vs. "drift" + replay + the Rovo-vs-Watermelon line spoken in the first 20 s of the video |
| Presentation | 7 | 8 | 9 | Opens and closes on the replay; differentiator line is the first thing said; fresh-site proof scene closes the "is this real?" question |

**Placement estimate.** v1 was top 10–15% of Business Teams. v2 with full execution is a **1st place contender**, contingent on three things: (1) check 0.7 passes or Jira-only mode is seamless, (2) replay ships by 13 Dec, (3) at least one real user quote in the video or write-up.

**Best bonus chance.** Teamwork Graph — primary bet. Rules allow only one Bonus Prize win per submission. The app chains 4 curated graph queries, and Goals are unreadable in Forge any other way. Rovo is likely the most crowded bonus; Teamwork Graph stays the primary bet, but its write-up must be specific.

**Remaining risks a judge could still hit**
1. Graph lag on a fresh judge site makes "Waiting for Teamwork Graph" look broken, not intentional. Measure check 0.7 today; tune the retry UI before 10 Dec.
2. The judge skips the manual goal creation step. Mitigation: exact screenshots in JUDGES.md; fresh-site proof scene in the video; consider a reviewer site if rules allow.
3. No real user quotes by submission day. Impact drops back to 6/10. Start outreach today.
4. Replay slips past 13 Dec. Presentation and Innovation both drop. F11 is now P0 — treat it as such.
5. Scope creep after 6 Dec. F11 is the only feature allowed in after the P0 freeze; F12–F14 are the only allowed cuts.
