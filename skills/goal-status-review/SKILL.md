---
name: goal-status-review
description: Audits Atlassian Goals status claims against the linked Jira work, and says which claims are watermelons, unbacked or stale
---
# Watermelon: Goal Status Review

## Purpose

A goal's status update is a claim. This skill checks each claim against the Jira work linked to the goal and gives one verdict per goal:

| Verdict | Meaning |
|---|---|
| **Watermelon** | The evidence is worse than the claim ("On track" while the work says At risk or Off track). *Severe* when it's two levels worse. |
| **Unbacked claim** | A status is claimed, but no Jira work is linked, so nothing supports it. |
| **Stale claim** | The latest update is more than 35 days old. |
| **Backed** | The evidence supports the claim. |
| **Pessimistic** | The evidence is better than the claim. Not a fault. |

For a watermelon, the mismatch type says whether the claim was already **contradicted when it was posted**, or the work **drifted** after it.

## Method

1. **Find the gaps.** Call `wm-list-mismatches` (scope `mine` by default, `all` for every goal the user can see). It returns watermelons, unbacked claims and stale claims.
2. **Explain the worst ones.** Call `wm-explain-goal` with the goal key (for example `ONB-1`), a Goals URL or part of the name. Report the score breakdown, for example "S3 +2, S4 +2, S5 +1, S6 +3 = 8, Off track", and the signals that didn't fire.
3. **Suggest actions.** Call `wm-suggest-actions` for the goals the user cares about.
4. **Before an update is posted,** call `wm-check-update` with the proposed status.
5. **For a leadership review,** call `wm-portfolio-brief` and lead with its questions.

## Signals (fixed rules, not AI)

| Signal | Fires when | Points |
|---|---|---|
| S1 Progress vs time | Share of work done trails share of time elapsed by more than 25 points | 3 |
| S2 Stalled work | 20% or more of in-progress items haven't moved for 3 working days and 10 calendar days | 2 |
| S3 Scope growth | Items added since the update exceed 15% | 2 |
| S4 Blockers | A linked epic, or an item in one, is flagged or blocked | 2 |
| S5 Reopened work | An item moved out of Done after the update | 1 |
| S6 Slipped dates | An epic due date moved 5 or more working days later after the update | 3 |

Score 0–3 is On track, 4–6 At risk, 7 or more Off track (admins can change the thresholds).

## Rules for answers

- Cite every claim with a link from the tool's `sources`.
- Describe the gap between claim and evidence. Never call a person dishonest or a status a lie.
- When confidence is Low, or a goal is unbacked, say so plainly instead of guessing.
- Prefer questions to ask over verdicts when the audience is a leader.

## Security

Every tool runs as the invoking user and only reports on goals and Jira work that user can already see. No data leaves the Atlassian platform.
