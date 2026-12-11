# Judge Testing Guide — Watermelon

Step-by-step walkthrough for Codegeist 2026 judges. The full demo takes about 5 minutes.

---

## Prerequisites

- An Atlassian Cloud site with **Rovo turned on** for the agent steps (step 6). Free developer sites don't include Rovo; a Forge demo site (`forge site provision`) does.
- A **Jira project** with Epic and Story issue types whose screens include **Due date**. The slipped-date signal needs it, and the Demo page marks projects that don't have it. On a Forge demo site, `MSD` works.
- Access to **Atlassian Goals** (app switcher → Goals) and at least one goal. Any existing goal works, or create one.

---

## Step 1: Install the app

1. Open the [install link](https://developer.atlassian.com/console/install/4eb777e7-9239-406c-9d24-be4689245300?signature=AYABeD4FoxI7uBvvvXKsc9dpUDcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB3HadLqxYiIMfCGp6%2F%2Fed2QAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDKKx6FhSqxOnb9%2FvyAIBEIA7TmEcMs1DoK%2BOZHgr7d7FI4TEU7jODZA6Pr7kDhS34fZ381CYOqTXRC99%2FdFfEtDx6uwjv6uJl7rOvMYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHXU7HytocmvZHYSAM3iovyAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMTy9yY1o%2BKZaDPAfkAgEQgDvXGICy3OVFrwK0rO0HKWz3oUa6N9UUvJXGX%2F3cPRJghRDfU2caMaGTErVizJ1%2F68s%2FnsmLvQMdOUmEOAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEASvhLn2%2Bnl5DuYpevUThhGYAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAylHfSADY8ytSxwzHICARCAO1oaluZmS9l2p1X1o9qli5%2FLdMLJIW3PowOeUreqlOslYK8UkB8hNtH79i73LonJeztVXoF%2BYXihE3HRAgAAAAAMAAAQAAAAAAAAAAAAAAAAABKn1KpmidyxElNwABuiD6L%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJZ9uFmCmsb2IhWXR8up5GrQehIKSP2ogV5Q7QijpgpmRafni9Pz7PlngP5NQMHRKa6ihKe%2BeG%2BcWX5HTBnlwp3rbs%3D&product=jira) (also on the Devpost submission page).
2. Pick your site, choose **Jira**, and approve the requested scopes.

## Step 2: Open the app

In Jira, go to **Apps → Watermelon**. The app has three pages in its top bar: **Goal audit**, **Demo** and **Scoring rules** (admins only).

The Goal audit page lists the goals you can see. Goals with no linked Jira work show as **Unbacked claim**, and goals whose latest update is over 35 days old show as **Stale claim**. Both are findings, not errors.

## Step 3: Run the demo (order matters)

Open **Demo**. Each step turns green when done, and the Activity panel on the right shows what happened.

1. **Connect to your goals** checks automatically that Watermelon can read your goals from Teamwork Graph.
2. **Load demo work into a Jira project:** pick a project and click **Load demo work**. It creates 21 real Jira issues prefixed `[WM Demo]`: 3 epics, their stories and one blocking task. It takes 15–20 seconds.
3. **Post an "On track" update on a goal:** choose a goal in the dropdown and click **Open goal**. In Atlassian Goals, click **Update**, choose **On track** and **Post**. Do this *after* step 2, because Watermelon compares the work after the update with the work at the update.
4. **Link the demo epics to that goal:** click the **Link** button (it shows the three epic keys, for example **Link MSD-142, MSD-150, MSD-157**). This is the instant version of adding the epics to Jira's Goals field.
5. **Simulate one week of work:** click **Simulate one week**. It adds 9 stories, reopens 2 finished ones, moves an epic's due date 10 days later and flags a story as blocked. Then click **See the result**.

## Step 4: See the watermelon

The goal page shows **The claim: On track**, **The evidence: Off track** and the verdict **Severe watermelon**, with evidence score 8 on the scale. If the evidence is still computing, wait about 30 seconds and refresh.

Expected score: S3 scope growth +2, S4 blockers +2, S5 reopened work +1, S6 slipped dates +3 = **8, Off track**.

Explore the tabs:

- **Evidence:** each signal that fired, its points, and links to the Jira issues behind it. The verdict line says whether the claim was already contradicted when posted, or the work drifted afterwards.
- **Owner pre-check:** choose **On track** and click **Check it**. The app shows that the work doesn't support it and suggests wording to copy. Nothing is posted.
- **Early-warning replay:** the evidence rebuilt day by day from Jira history against the claimed status, and how many days the status has trailed the work. To see the gap close, post an **Off track** update in Goals and reopen the tab.
- **Linked work:** the epics and issues counted.

Back on **Goal audit**, the goal is at the top with a red **Severe watermelon** verdict.

## Step 5: Scoring rules (Jira admins)

**Scoring rules** shows the six signals and lets an admin change the thresholds. After saving, evidence is recomputed with the new rules over the next few minutes.

## Step 6: Rovo agent

Click **Ask Rovo** in the app, or open **Chat** in Jira's top bar → **Agents** → **Watermelon**, and try:

- "Which goals are watermelons this week?"
- "Explain goal DVBJAYKN-27" (use your goal's key)
- "Check my On track update for DVBJAYKN-27 before I post it"
- "Brief me for Monday's portfolio review"

Every answer cites the goal and the Jira issues it used. The agent only reports on goals you can see. It can also create a follow-up task, and asks you to confirm first.

## Step 7 (optional): MCP

1. A site admin allows the app's MCP tools for the site (Atlassian Administration → Apps → your site → connected apps → Watermelon).
2. In Claude (claude.ai → Settings → Connectors → Add custom connector), add `https://mcp.atlassian.com/forge/4eb777e7-9239-406c-9d24-be4689245300` and sign in with your Atlassian account.
3. Ask "Use Watermelon to list the goals whose status is better than the work supports."

## Step 8: Reset

**Demo → Reset demo… → Delete 21 issues** removes the demo issues and their goal links. Your other work isn't touched. If it says some are left, click it again.

---

## Notes

- Outside the demo, epics linked to a goal in Jira's **Goals** field are picked up automatically, within about 2 minutes. Goals and status updates reach Teamwork Graph within about 10 seconds (measured, see [graph-lag.md](graph-lag.md)).
- The evidence comes from fixed rules over the Jira change history, not from an AI model, so the same data always gives the same result.
- Scopes and their reasons are in [scopes.md](scopes.md). All API access goes through `@forge/api`; the app makes no outbound calls and no data leaves your site.
- Support: [SUPPORT.md](SUPPORT.md) · Privacy: [PRIVACY.md](PRIVACY.md)
