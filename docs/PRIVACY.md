# Privacy Policy — Watermelon

**Last updated: 8 December 2026**

## Summary

Watermelon is an Atlassian Forge app. It runs entirely on the Atlassian platform and makes no outbound network calls. No data leaves your Atlassian site.

---

## Data read

Watermelon reads, as the signed-in user:

- **Atlassian Goals** (through Teamwork Graph): goal names, keys, owners, dates, and status updates with their dates and authors.
- **Jira issues**: keys, summaries, statuses, issue types, story points, due dates, flags, parent epics and change history.
- **Issue links**: "is blocked by" relationships.

## Data stored

Watermelon stores the following in Forge SQL, inside your installation:

| Table | Contents | Kept |
|---|---|---|
| `goal_snapshot` | The computed evidence per goal: claimed and evidence status, score, signals with their reasons and issue keys | Until uninstall; recomputed every 15 minutes while in use |
| `goal_link` | Links between goals and Jira issues added in Watermelon's Setup page, with the adding user's account ID | Until removed by demo reset or uninstall |
| `evidence_job` | When an evidence job was last queued per goal (deduplication) | Until uninstall |
| `demo_state` | Keys of issues created by "Load demo data" | Until "Reset demo" |
| `watermelon_settings` | Thresholds and feature flags set by a Jira admin | Until uninstall |
| `review_note` | Reserved; not written by this version | — |

## Logs

For troubleshooting, the app writes Forge logs that can include goal names, Jira issue keys and Atlassian account IDs. Forge logs are visible only to the app's developers and are retained according to [Atlassian's Forge logging policy](https://developer.atlassian.com/platform/forge/view-and-manage-app-logs/). Logs never include issue descriptions, comments or credentials.

## Data not stored or transmitted

- No data is sent to any third-party service or outside the Atlassian platform.
- No AI model outside Atlassian processes your data. Rovo and MCP clients only receive the results of the tools a user invokes, under that user's permissions.
- Credentials used by the developer script `scripts/checkGraphLag.mjs` stay on the developer's machine and are never deployed.

## Forge storage

Data in Forge SQL is:

- scoped to one app installation (never shared between sites),
- subject to [Atlassian's platform data handling policies](https://developer.atlassian.com/platform/forge/data-handling/),
- deleted when the app is uninstalled.

## Permissions (scopes)

See [scopes.md](scopes.md) for each scope and why it's needed.

## Contact

For questions about data handling, open an issue on the project's GitHub repository (linked from the Marketplace listing).
