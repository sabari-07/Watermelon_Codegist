# Support — Watermelon

## Getting help

If something doesn't work:

1. **Check the Setup page.** Open the app and click **Setup**. Step 1 shows whether Watermelon can read your goals from Teamwork Graph.
2. **Read the message in the app.** Errors from Setup, Settings and the owner pre-check are shown on screen with the reason.
3. **Open a GitHub issue** (link on the Marketplace listing). Include:
   - your Atlassian Cloud site URL (never credentials),
   - the step where it failed,
   - the exact message shown.

## Known limitations

- **Goals need a status update.** A goal with no update has no claim to check and shows "No updates yet".
- **Goals need linked Jira work.** Without it the app shows "Not enough evidence". Watermelon picks up epics linked to a goal in Jira's **Goals** field within about 2 minutes (the field may need adding to the project's screen first). For an instant link, or where the field isn't available, use **Setup → step 3**.
- **Due dates must be on the project's screens** for the slipped-date signal. "Load demo data" warns you if they aren't.
- **Teamwork Graph delay.** New goals and updates appeared in Watermelon within about 10 seconds in our tests. Evidence is cached for 15 minutes; Setup actions recompute it immediately.
- **The Rovo agent needs Rovo** turned on for your site. The portfolio, goal detail and pre-check work without it.
- **Settings are admin-only.** Only Jira administrators can change thresholds and feature flags.

## Demo reset

If the demo data gets into an unexpected state, go to **Setup → Reset demo**. It deletes the `[WM Demo]` issues and their goal links. If it says some issues are left, click it again; it's safe to run repeatedly.

## Privacy

See [PRIVACY.md](PRIVACY.md) for data handling details.
