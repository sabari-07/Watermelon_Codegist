# Marketplace listing — paste-ready text

Copy each field into the listing form. If a field is shorter than the text, keep the first sentence.

## Basics

- **App name:** Watermelon
- **Tagline (summary):** Checks every Atlassian Goals status update against the Jira work behind it.
- **Category:** Project management (secondary: Reporting)
- **Pricing:** Free
- **Hosting:** Cloud (Forge, Runs on Atlassian)
- **Compatible with:** Jira Cloud (uses Atlassian Goals through Teamwork Graph)

## Description

A goal update is a claim. Teams post "On track" while scope grows, epics slip and work gets blocked: green outside, red inside. Leaders find out at quarter end.

Watermelon checks each goal's latest status update against the Jira work linked to it. It rebuilds the work's state from the Jira change history and scores six fixed signals: progress against time, stalled work, scope growth, blockers, reopened work and slipped dates. Every goal gets a verdict:

- **Watermelon:** the work is worse than the claim. Watermelon also says whether the claim was already contradicted when it was posted, or the work drifted afterwards.
- **Unbacked claim:** a status is claimed, but no Jira work is linked to support it.
- **Stale claim:** the latest update is more than 35 days old.
- **Backed:** the work supports the claim.

What you get:

- **Goal status audit:** every goal you own or follow, claim next to evidence, sortable and filterable.
- **Evidence you can check:** each warning lists the Jira issues behind it, one click away.
- **Owner pre-check:** before posting an update, see whether the work supports the status you plan to post, with suggested wording.
- **Early-warning replay:** the evidence rebuilt day by day, showing how many days the work warned before the status changed.
- **Rovo agent and skill:** ask "Which goals are watermelons this week?" or "Brief me for Monday's portfolio review" in Rovo Chat.
- **MCP tools:** the same checks from Claude or any MCP-compatible client.

Evidence comes from fixed rules, not an AI model, so results are repeatable and explainable. Everything runs on Atlassian: no data leaves your site.

## Highlights (3)

1. **Claim vs. evidence, for every goal.** See which goals say On track while the Jira work says At risk or Off track, and which claims have nothing backing them. *(Screenshot: Goal audit page.)*
2. **Every warning has a source.** Scope growth, blockers, reopened work and slipped dates, each linked to the Jira issues behind it. *(Screenshot: goal detail, Evidence tab.)*
3. **Ask Rovo before the review.** The Watermelon agent lists watermelons, explains a goal and suggests questions to ask, without blaming anyone. *(Screenshot: Rovo Chat answer.)*

## Privacy & Security tab

- **Does the app store or send data outside Atlassian?** No. Runs on Atlassian (Forge). No egress is declared in the manifest.
- **Data stored:** computed evidence per goal, goal ↔ issue links added in the app, demo issue keys, admin settings. Forge SQL, scoped to the installation, deleted on uninstall. Details: PRIVACY.md.
- **Personal data:** Atlassian account IDs only (goal owners, update authors, the user who added a link). No names or emails are stored.
- **Logging:** Forge logs can contain goal names, issue keys and account IDs; never issue content or credentials.
- **Content security:** `unsafe-inline` styles only, required by Atlaskit (Atlassian Design System) components.
- **Scopes and reasons:** paste the table from `docs/scopes.md`.
- **Remote hosts:** none.

## Links (need public URLs)

- **Privacy policy:** public URL of `PRIVACY.md`
- **Documentation:** public URL of `JUDGES.md` (or `SUPPORT.md`)
- **Support:** public URL of `SUPPORT.md`, plus a support email you will answer

## Images

| Image | Spec | What to capture |
|---|---|---|
| Logo | 144 × 144 PNG | `docs/assets/logo.png` |
| Screenshot 1 | 1280 × 800 or larger | Goal audit page with "Increase sales conversion rate" as Severe watermelon and the count cards |
| Screenshot 2 | same | Goal detail, Evidence tab (signals with issue keys) |
| Screenshot 3 | same | Early-warning replay tab |
| Screenshot 4 | same | Rovo Chat: Watermelon agent's answer |
