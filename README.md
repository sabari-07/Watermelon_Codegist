# Watermelon_Codegist

**Watermelon: Goal Status Audit** is an Atlassian Forge app for Jira, built for Codegeist 2026. It checks each Atlassian Goals status update against the Jira work linked to the goal, and shows where "On track" is green outside, red inside.

## Install

**[Install Watermelon on your Jira site](https://developer.atlassian.com/console/install/4eb777e7-9239-406c-9d24-be4689245300?signature=AYABeD4FoxI7uBvvvXKsc9dpUDcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB3HadLqxYiIMfCGp6%2F%2Fed2QAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDKKx6FhSqxOnb9%2FvyAIBEIA7TmEcMs1DoK%2BOZHgr7d7FI4TEU7jODZA6Pr7kDhS34fZ381CYOqTXRC99%2FdFfEtDx6uwjv6uJl7rOvMYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHXU7HytocmvZHYSAM3iovyAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMTy9yY1o%2BKZaDPAfkAgEQgDvXGICy3OVFrwK0rO0HKWz3oUa6N9UUvJXGX%2F3cPRJghRDfU2caMaGTErVizJ1%2F68s%2FnsmLvQMdOUmEOAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEASvhLn2%2Bnl5DuYpevUThhGYAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAylHfSADY8ytSxwzHICARCAO1oaluZmS9l2p1X1o9qli5%2FLdMLJIW3PowOeUreqlOslYK8UkB8hNtH79i73LonJeztVXoF%2BYXihE3HRAgAAAAAMAAAQAAAAAAAAAAAAAAAAABKn1KpmidyxElNwABuiD6L%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJZ9uFmCmsb2IhWXR8up5GrQehIKSP2ogV5Q7QijpgpmRafni9Pz7PlngP5NQMHRKa6ihKe%2BeG%2BcWX5HTBnlwp3rbs%3D&product=jira)**: pick your site, choose Jira and approve the scopes. Then open **Apps → Watermelon** and follow the [judge testing guide](docs/JUDGES.md).

Demo video: https://youtu.be/_IcA8HHXob8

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
