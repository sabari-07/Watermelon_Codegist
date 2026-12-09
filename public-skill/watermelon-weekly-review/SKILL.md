---
name: watermelon-weekly-review
description: Weekly audit of Atlassian Goals status updates with the Watermelon MCP tools. Finds goals claimed On track while the linked Jira work says otherwise (watermelons), claims with no linked work, and stale updates, and prepares questions for a portfolio review.
---
# Watermelon Weekly Review

License: MIT (see `LICENSE` in this folder). Works with Claude, Cursor, GitHub Copilot or any client that supports remote MCP servers.

## What it does

A goal's status update is a claim. Once a week, or on demand, this skill uses the Watermelon tools to check every goal's claim against the Jira work linked to it, and produces a short review: which goals are watermelons (green outside, red inside), which claims have nothing behind them, which updates are stale, and what to ask the owners.

## Setup

1. Install the Watermelon Forge app on your Jira site.
2. A site admin allows the app's MCP tools for the site in Atlassian Administration.
3. Add the remote MCP server to your client and sign in with your Atlassian account when prompted:

   ```
   https://mcp.atlassian.com/forge/4eb777e7-9239-406c-9d24-be4689245300
   ```

   - **Claude (claude.ai):** Settings → Connectors → Add custom connector → paste the URL.
   - **Cursor / VS Code:** add it as a remote (HTTP) MCP server in your MCP settings, for example:

     ```json
     { "mcpServers": { "watermelon": { "url": "https://mcp.atlassian.com/forge/4eb777e7-9239-406c-9d24-be4689245300" } } }
     ```

4. Copy this folder into your client's skills folder (for Claude Code: `~/.claude/skills/watermelon-weekly-review/`), or paste the method below into your prompt.

## Tools

| Tool | Use it to |
|---|---|
| `wm-list-mismatches` | List watermelons, unbacked claims and stale claims. `scope`: `mine` (default) or `all` |
| `wm-explain-goal` | Explain one goal's verdict: score breakdown, signals and Jira sources. `goal`: key, Goals URL or part of the name |
| `wm-check-update` | Check whether the work supports a status before posting it. `goal`, `proposedStatus` |
| `wm-suggest-actions` | Concrete next steps for a goal with a gap |
| `wm-portfolio-brief` | Leadership brief: counts, top risks and questions to ask |

The tools run as you and only report on goals and Jira work you can already see.

## Method

1. Call `wm-portfolio-brief` (scope `all` for a portfolio review, `mine` for your own goals).
2. Call `wm-list-mismatches` with the same scope.
3. For each **severe** watermelon, and at most five goals in total, call `wm-explain-goal` and then `wm-suggest-actions`.
4. Write the review:

   | Goal | Claimed | Evidence | Verdict | Key signals | Suggested question |
   |---|---|---|---|---|---|

   Then list unbacked and stale claims separately, one line each.
5. End with three questions for the review meeting.

## Rules

- Cite every goal and Jira issue with the links the tools return.
- Describe the gap between claim and evidence. Never call a person dishonest or a status a lie.
- Say plainly when confidence is Low or a claim is unbacked, instead of guessing.
- Don't post or change anything. For a follow-up task, use the Watermelon agent in Rovo, which asks for confirmation.

## Signals (fixed rules, not AI)

| Signal | Fires when | Points |
|---|---|---|
| S1 Progress vs time | Share of work done trails share of time elapsed by more than 25 points | 3 |
| S2 Stalled work | 20% or more of in-progress items haven't moved for 3 working days and 10 calendar days | 2 |
| S3 Scope growth | Items added since the update exceed 15% | 2 |
| S4 Blockers | A linked epic, or an item in one, is flagged or blocked | 2 |
| S5 Reopened work | An item moved out of Done after the update | 1 |
| S6 Slipped dates | An epic due date moved 5 or more working days later after the update | 3 |

Score 0–3 is On track, 4–6 At risk, 7 or more Off track. Site admins can change the thresholds.

## Source

The evidence engine is a pure TypeScript function in `src/backend/evidence/engine.ts` of https://github.com/sabari-07/Watermelon_Codegist, tested with Vitest.
