# Judge Testing Guide — Watermelon

Step-by-step walkthrough for Codegeist 2026 judges. The full demo takes about 5 minutes.

---

## Prerequisites

- An Atlassian Cloud site with **Rovo turned on** for the agent steps (step 8). Free developer sites don't include Rovo; a Forge demo site (`forge site provision`) does.
- A **Jira Software project** with Epic, Story and Task issue types, whose screens include **Due date**. The slipped-date signal needs it; the app warns you if it's missing. On the Forge demo site, `MSD` works.
- Access to **Atlassian Goals** (app switcher → Goals).

---

## Step 1: Install the app

1. Open the install link from the Devpost submission page.
2. Pick your site and approve the requested scopes.

---

## Step 2: Open the app

1. In Jira, go to **Apps → Watermelon**.
2. The Portfolio page lists the goals you can see. If it's empty, click **Setup**.

---

## Step 3: Run the demo — order matters

The evidence compares the work *after* the goal's latest update with the work *at* that update, so the update must be posted between loading and simulating.

1. **Setup → Step 1** checks that Watermelon can read your goals.
2. **Setup → Step 2:** enter your project key and click **Load demo data**. It creates 3 epics, 17 stories and 1 platform task (real Jira issues, all prefixed `[WM Demo]`). It takes 15–20 seconds.
3. **In Atlassian Goals:** open (or create) a goal, click **Update**, choose **On track**, and **Post**. Reload the goal and check the update shows today's date.
4. **Setup → Step 3:** paste the goal's URL or type its key (for example `ONB-1`) and click **Link demo epics to this goal**.
5. **Setup → Step 4:** click **Simulate one week**. This adds 9 stories to epic 1, reopens 2 Done stories, moves epic 2's due date 10 days later, and flags one story as an impediment. The goal is recomputed straight away.

---

## Step 4: See the watermelon

Open the Portfolio (wait about 30 seconds, then **Refresh**). The goal shows **Claimed: On track** next to **Evidence: Off track** and a red **Severe** pill.

Expected score: S3 scope growth +2, S4 blockers +2, S5 reopened work +1, S6 slipped date +3 = **8, Off track**. Right after linking (before simulating) the same goal scores 2, On track: only the seeded blocker counts.

Goals with no linked work show **Not enough evidence** rather than a guess.

---

## Step 5: Explore the evidence

Click the goal row:

- **Evidence detail** lists each signal that fired, its points, and links to the Jira issues behind it.
- **Mismatch type** says whether the claim was already contradicted when it was posted, or the work drifted afterwards.

---

## Step 6: Owner pre-check

Switch to **Owner pre-check**, choose "On track" and click **Check it**. The app shows that the evidence doesn't support it and suggests honest wording.

---

## Step 7: Early-warning replay

Switch to **Early-warning replay**. It rebuilds the evidence day by day from Jira history and shows how many days the work said "at risk" or "off track" before an update admitted it, or that the gap is still open. To see it catch up, post an **At risk** or **Off track** update after the simulation and reopen the tab.

---

## Step 8: Rovo agent

Open **Chat** in Jira's top bar → **Agents** → **Watermelon**, and try:

- "Which goals are watermelons this week?"
- "Explain goal ONB-1" (use your goal's key)
- "Check my On track update for ONB-1 before I post it"
- "Brief me for Monday's portfolio review"

Every answer cites the goal and the Jira issues it used. The agent only reports on goals you can see.

---

## Step 9: Reset

**Setup → Reset demo** deletes the demo issues and their goal links. If it says some are left, click it again.

---

## Notes

- Epics linked to a goal in Jira's **Goals** field are picked up from Teamwork Graph automatically, within about 2 minutes. Setup step 3 is the instant alternative.
- Goals and goal updates reach Teamwork Graph within about 10 seconds (measured, see `graph-lag.md`).
- Scopes and their reasons are in [scopes.md](scopes.md). All API access goes through `@forge/api`; the app makes no outbound calls and no data leaves your site.
