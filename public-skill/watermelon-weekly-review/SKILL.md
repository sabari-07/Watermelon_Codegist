# Watermelon Weekly Review (Public Skill)

**License: MIT**

A reusable Rovo skill / Claude skill for auditing goal updates in Atlassian Goals. Works with Claude, Cursor, and GitHub Copilot Chat via MCP.

## What it does
Every Monday, or on demand, review all goals in your Atlassian site and flag any where the claimed status ("On track") is contradicted by the linked Jira evidence.

## Installation (Rovo)
Add to your Rovo configuration:
```yaml
skills:
  - name: watermelon-weekly-review
    description: Audit goal updates — flag watermelon reporting (green claim, red evidence)
    module: watermelon:skill/weeklyReview
```

## Installation (MCP)
The Watermelon app exposes an MCP server. Add to your `.mcp.json`:
```json
{
  "mcpServers": {
    "watermelon": {
      "command": "forge",
      "args": ["mcp", "start", "--app", "<your-app-id>"]
    }
  }
}
```

Then prompt your AI assistant:
```
Use the watermelon MCP server to review all goals this week and list any mismatches.
```

## Prompt template (Claude / Cursor / Copilot)
```
You are helping me review my Atlassian Goals portfolio.

For each goal:
1. Read the latest update (claimed status)
2. Check the linked Jira issues via the watermelon:listMismatches action
3. Report any goals where claimed ≠ evidence, ordered by gap severity
4. For severe watermelons, suggest a corrected status and draft update wording

Format: table with columns: Goal | Claimed | Evidence | Gap | Key signals | Suggested action
```

## Signals checked
| Signal | Weight | Description |
|--------|--------|-------------|
| S1 | 3 | Progress gap — % done vs time elapsed |
| S2 | 2 | Stalled work — no status changes in N working days |
| S3 | 2 | Scope growth — story count grew > threshold since update |
| S4 | 2 | Blocked critical path — flagged impediments or blocker links |
| S5 | 1 | Quality regression — Done issues reopened |
| S6 | 3 | Slipped dates — due dates moved out > 5 working days |

## Contributing
Issues and PRs welcome. The evidence engine is a pure function in `backend/evidence/engine.ts` — no Forge dependency, testable with Vitest.
