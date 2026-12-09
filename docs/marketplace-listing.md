# Marketplace listing — paste-ready text

Every field below is within Atlassian's limits (checked by script). Copy each one into the matching field.

## 1. App details

**App name** (max 60)
Watermelon: Goal Status Audit

**Tagline** (max 130)
Catch Atlassian Goals that say "On track" while the Jira work says otherwise, with evidence linked to every warning

**Summary** (max 250)
Watermelon checks each goal's status update against the Jira work behind it. It flags watermelons (green outside, red inside), unbacked claims and stale updates, and shows the Jira issues behind every warning.

**Category:** Project management · secondary: Reporting
**Keywords:** goals, OKR, status report, project health, portfolio, risk, Rovo, Teamwork Graph
**Pricing:** Free
**Hosting:** Cloud · Runs on Atlassian

## 2. Highlights (exactly 3)

### Highlight 1
- **Title** (max 50): See which goal updates the work backs
- **Summary** (max 220): Every goal you own or follow, its claimed status next to the evidence from Jira, and a verdict: watermelon, unbacked claim, stale claim or backed. Sort, filter and search across the portfolio.
- **Image** (1840 × 900, min 920 × 450): `docs/assets/listing/highlight-1.png`
- **Image caption** (max 220): Goal status audit: each goal's claimed status next to the Jira evidence, with counts of watermelons, unbacked claims, stale claims and backed goals

### Highlight 2
- **Title** (max 50): Every warning links to the Jira issues behind it
- **Summary** (max 220): Six fixed rules read the Jira change history: progress against time, stalled work, scope growth, blockers, reopened work and slipped dates. Each warning shows its points and the issues that triggered it.
- **Image** (1840 × 900, min 920 × 450): `docs/assets/listing/highlight-2.png`
- **Image caption** (max 220): Each warning signal shows its points and the Jira issues that triggered it, here slipped dates, scope growth and blockers

### Highlight 3
- **Title** (max 50): Know how early the work warned you
- **Summary** (max 220): The early-warning replay rebuilds the evidence day by day and shows how many days the work said At risk or Off track before a status update admitted it.
- **Image** (1840 × 900, min 920 × 450): `docs/assets/listing/highlight-3.png`
- **Image caption** (max 220): Early-warning replay: the claim stayed On track while the Jira evidence turned At risk on 3 Dec, then Off track. The status has trailed the work for 6 days

## 3. Screenshots (1840 × 900, each with a caption)

| File | Caption (max 220) | Alt text |
|---|---|---|
| `docs/assets/listing/screenshot-1-audit.png` | Goal status audit: claim vs. evidence for every goal, with counts of watermelons, unbacked claims, stale claims and backed goals. | Watermelon goal audit page with four count cards and a goal table. |
| `docs/assets/listing/screenshot-2-evidence.png` | Goal detail: the claim, the evidence and the verdict side by side, with each warning signal and the Jira issues behind it. | Goal detail page for "Increase sales conversion rate" showing a Severe watermelon verdict and score 8. |
| `docs/assets/listing/screenshot-3-replay.png` | Early-warning replay: the evidence rebuilt day by day from Jira history, showing how long the status trailed the work. | Replay chart with a shaded gap where the evidence was worse than the claim. |
| `docs/assets/listing/screenshot-4-precheck.png` | Owner pre-check: before posting an update, see whether the Jira work supports the status you plan to post. | Owner pre-check with On track, At risk and Off track choices and a Check it button. |
| `docs/assets/listing/screenshot-5-demo.png` | A guided 5-minute demo loads realistic Jira work, so you can see a watermelon caught on your own site. | Five-step demo setup with project and goal dropdowns. |
| *(your capture)* Rovo Chat | Ask the Watermelon agent in Rovo Chat which goals are watermelons this week. Answers cite the goal and the Jira issues used. | Rovo Chat answer from the Watermelon agent listing a severe watermelon goal. |

**Logo** (144 × 144): `docs/assets/logo.png` · **Alt text:** Watermelon logo, a slanted watermelon slice.

## 4. More details (long description)

**A goal update is a claim. Watermelon checks it.**

Teams post "On track" while scope grows, epics slip and work gets blocked. Leaders find out at quarter end, when the only option left is to move the date.

**What you get**
- **Spot watermelons early.** Goals whose status is better than the Jira work supports are flagged, with whether the claim was already contradicted when posted or the work drifted afterwards.
- **Find claims with nothing behind them.** Goals that report a status with no linked Jira work are listed as unbacked; updates older than 35 days are marked stale.
- **Check before you post.** Owners see whether the work supports the status they plan to post, with suggested wording.
- **Walk into reviews with questions, not guesses.** The Rovo agent and skill brief you on the portfolio and suggest what to ask, without blaming anyone.
- **Use it from any AI client.** The same checks are available as MCP tools for Claude and other clients.

**Explainable by design**
Evidence comes from six fixed rules over the Jira change history, not from an AI model, so the same data always gives the same result. Every warning shows its points and links to its sources. Admins can tune the thresholds.

**How it works**
Watermelon reads goals and status updates from Teamwork Graph, finds the epics linked to each goal through Jira's Goals field, and checks them and every issue under them.

**Getting started**
Open Watermelon from the Jira Apps menu. Goals with linked work are checked automatically; the guided demo shows a full example in five minutes.

## 5. Links

| Field | Value |
|---|---|
| Documentation | https://github.com/sabari-07/Watermelon_Codegist/blob/main/docs/JUDGES.md |
| Privacy policy | https://github.com/sabari-07/Watermelon_Codegist/blob/main/docs/PRIVACY.md |
| End user terms | https://github.com/sabari-07/Watermelon_Codegist/blob/main/docs/TERMS.md |
| Support URL | https://github.com/sabari-07/Watermelon_Codegist/blob/main/docs/SUPPORT.md |
| Issue tracker | https://github.com/sabari-07/Watermelon_Codegist/issues |
| Support email | your email |
| Support response time | Initial response within 2 business days |

## 6. Privacy & Security tab

| Question | Answer |
|---|---|
| Where is data stored? | In Forge hosted storage (Forge SQL) inside the customer's Atlassian installation. Nothing is stored outside Atlassian. |
| Does the app send data outside Atlassian? | No. No egress is declared in the manifest; all API access goes through @forge/api. |
| What data is stored? | Computed evidence per goal (statuses, scores, signal reasons, issue keys), goal ↔ issue links added in the app, demo issue keys, admin settings. |
| Personal data | Atlassian account IDs only (goal owners, update authors, the user who added a link). No names, emails or content. |
| Retention / deletion | Kept until uninstall; uninstalling deletes all app data. Demo data is removed with "Reset demo". |
| Data residency | Inherited from Forge hosted storage. |
| Encryption | Handled by the Forge platform (encrypted in transit and at rest). |
| Logging | Forge logs may contain goal names, issue keys and account IDs; never issue content or credentials. |
| Access model | Runs as the signed-in user; only shows goals and issues that user can already see. Settings can only be changed by Jira admins. |
| Content security | Only `unsafe-inline` styles, required by Atlaskit (Atlassian Design System) components. |
| Scopes | Paste the table from `docs/scopes.md`. |
| Third-party services / sub-processors | None. |
| Compliance certifications | None (individual developer); relies on Atlassian platform controls. |
