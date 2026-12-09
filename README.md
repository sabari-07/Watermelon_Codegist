# Watermelon_Codegist

**Watermelon: Goal Status Audit** is an Atlassian Forge app for Jira, built for Codegeist 2026. It checks each Atlassian Goals status update against the Jira work linked to the goal, and shows where "On track" is green outside, red inside.

![Goal status audit](docs/assets/listing/screenshot-1-audit.png)

## What it does

- **Goal audit:** every goal's claimed status next to the evidence from Jira, with a verdict: Watermelon, Unbacked claim, Stale claim, Backed or Pessimistic.
- **Evidence:** six fixed rules over the Jira change history (progress vs time, stalled work, scope growth, blockers, reopened work, slipped dates). Every warning links to the issues behind it.
- **Early-warning replay:** the evidence rebuilt day by day, showing how long the status trailed the work.
- **Owner pre-check:** check a status before posting it.
- **Rovo agent and skill, and MCP tools** for Claude, Cursor and other AI clients.
- **Guided 5-minute demo** that loads realistic Jira work and removes it with one click.

![Early-warning replay](docs/assets/listing/screenshot-3-replay.png)

## How it works

Goals and status updates come from **Teamwork Graph** (the only way a Forge app can read Atlassian Goals). Linked epics come from Jira's Goals field. The evidence engine is a pure TypeScript function over the Jira change history, run in a Forge queue consumer, with results cached in Forge SQL. Everything runs as the signed-in user, on Atlassian, with no outbound calls.

## Docs

| | |
|---|---|
| Judge testing guide | [docs/JUDGES.md](docs/JUDGES.md) |
| Privacy | [docs/PRIVACY.md](docs/PRIVACY.md) |
| Support | [docs/SUPPORT.md](docs/SUPPORT.md) |
| Terms | [docs/TERMS.md](docs/TERMS.md) |
| Scopes and reasons | [docs/scopes.md](docs/scopes.md) |
| Teamwork Graph lag measurements | [docs/graph-lag.md](docs/graph-lag.md) |
| Open-source MCP skill (MIT) | [public-skill/watermelon-weekly-review](public-skill/watermelon-weekly-review) |

## Development

```
npm install
cd frontend && npm install && npm run build && cd ..
npx vitest run          # 120 tests
forge deploy -e development
forge install --site <your-site>.atlassian.net --product jira -e development
```

Requires the Forge CLI and Node.js 22.
