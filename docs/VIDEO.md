# Demo video: script and recording guide

Target length: **4:15**, and never over 5:00 (judges may stop at five minutes). About 600 spoken words at a calm pace.

Judges score Presentation on three questions: does the video show the app working end to end, does it say what problem it solves, for whom and why it matters, and is it easy to follow. Every scene below answers one of them.

---

## Before you record

**Tools (free)**
- **Screen recording:** Clipchamp (built into Windows 11: Start → Clipchamp → Record → Screen) or OBS Studio.
- **Editing:** Clipchamp. Join the clips, cut pauses, speed up waiting, add captions (Clipchamp → Captions → auto-generate, then fix any wrong words).
- **Microphone:** any headset mic. Record in a quiet room. Do one 10-second test and listen back.
- **Music:** none. The rules forbid copyrighted music, and narration is clearer without it.

**Browser setup**
- Chrome or Edge, full screen (F11), **1920×1080**, page zoom **110%** so text is readable on YouTube.
- Hide the bookmarks bar (Ctrl+Shift+B). Turn on Windows **Do not disturb** so no notifications pop up.
- Use the demo site `one-atlas-fmrh.atlassian.net`, light theme.
- Open these tabs in this order before you start:
  1. Watermelon **Goal audit** (Jira → Apps → Watermelon)
  2. The goal **DVBJAYKN-27 "Increase sales conversion rate"** in Watermelon (Early-warning replay tab)
  3. The same goal in **Atlassian Goals** (so you can show the "On track" update)
  4. Epic **MSD-27** in Jira
  5. **Rovo Chat** with the Watermelon agent selected
  6. **claude.ai** with the Watermelon connector turned on

**Check the data first.** The goal must show **Severe watermelon, score 8** on the Goal audit page. The replay number ("N days") grows each day the gap stays open, so read it out as it is on the day you record.

**Order of recording.** Record scenes 1–6 on the current data. Record scene 7 (the fresh demo run) **last**, because it resets the demo and posts a new update, which changes the data the other scenes use.

**Record each scene as its own clip.** A mistake then costs one scene, not the whole video. Pause two seconds before and after speaking so the cuts are clean.

---

## The script

Spoken lines are in quotes. *Italic* lines are what to do on screen.

### Scene 1 — The hook (0:00–0:25)

*Open on the Early-warning replay tab of "Increase sales conversion rate". The big red "N days" number and the chart are on screen. Move the mouse slowly along the dashed red line.*

> "This goal has said **On track** for N days. The Jira work behind it has said **At risk** since the third of December, and **Off track** since the fifth. Nobody lied. The status just stopped matching the work, and nothing checked it."
>
> "Project managers call this a watermelon: green outside, red inside."

### Scene 2 — The problem, and who it's for (0:25–0:55)

*Switch to the goal in Atlassian Goals. Point at the latest "On track" update.*

> "In Atlassian Goals, owners post a status every week or two: On track, At risk or Off track. That status is a claim. Leaders plan around it, and usually find out it was wrong at the end of the quarter, when the only option left is to move the date."
>
> "Rovo Draft helps you *write* a goal update. **Watermelon checks whether the update is true**, across every goal, over time, using the Jira change history. It's for goal owners who want to check before they post, and for leaders and PMOs who run portfolio reviews."

### Scene 3 — The goal audit (0:55–1:30)

*Switch to the Watermelon Goal audit page. Point at the four count cards, then the table.*

> "This is Watermelon, running in Jira on Forge. It reads every goal and status update I can see from **Teamwork Graph**, finds the Jira epics linked to each goal, and gives each goal a verdict."
>
> "One severe watermelon: claimed On track, evidence Off track. Three **unbacked claims**: goals with a green status and no Jira work linked at all, so nothing supports them. And a **stale claim**, where the last update is weeks old (read the number on screen). These aren't empty states. They're exactly what a portfolio review should ask about."

*Click the "Increase sales conversion rate" row.*

### Scene 4 — The evidence (1:30–2:20)

*The goal page opens. Point at The claim, The evidence, Verdict, then the score bar.*

> "The claim says On track. The evidence says Off track, with high confidence. The evidence score is 8."
>
> "The score comes from six fixed rules over the Jira change history, not from an AI model, so the same data always gives the same answer, and every point links to its source."

*Scroll down to the warning signals. Point at each one.*

> "The epic's due date slipped by 8 working days: plus three. Scope grew 45 percent since the update: plus two. Two items on the critical path are blocked: plus two. Work that was done has been reopened: plus one."

*Click the **MSD-27** issue key. The Jira issue opens. Point at the due date or its history, then come back.*

> "Every warning goes straight to the Jira issue behind it."
>
> "The verdict also says the claim drifted: it was true when posted, and the work slipped afterwards. That's a different conversation from a claim that was wrong on day one."

### Scene 5 — Early warning and the owner pre-check (2:20–3:00)

*Click the Early-warning replay tab.*

> "The early-warning replay rebuilds the evidence day by day from Jira history. The blue line is what was claimed, the red dashed line is what the work said, and the shaded area is the gap. Here, the work warned N days before anyone changed the status."

*Click the Owner pre-check tab. Choose **On track**, click **Check it**, and point at the result and the suggested wording.*

> "Owners can check before they post. I plan to post On track again. Watermelon says the work doesn't support it, and suggests wording I can copy. Nothing is posted from here. It's a private check."

### Scene 6 — Rovo and MCP (3:00–3:40)

*Switch to Rovo Chat with the Watermelon agent. Type "Which goals are watermelons this week?" and wait for the answer. Speed up the waiting in editing.*

> "The same checks work in Rovo. The Watermelon agent answers from the same engine, so its numbers match the app exactly, and it cites the goal and the Jira issues it used. A reusable Rovo skill lets any other agent on the site run these checks too."

*Switch to claude.ai. Ask "Use Watermelon to brief me for Monday's portfolio review." Show the answer.*

> "And through the Atlassian MCP server, the same tools work in Claude, Cursor or any MCP client, with an open-source skill file for a weekly review."

### Scene 7 — Try it on your own site (3:40–4:05)

*Fast-forward this scene in editing (about 4× speed for the waiting). Open Demo → Reset demo… → Delete. Then: Load demo work → open the goal in Goals and post On track → Link → Simulate one week → See the result.*

> "Judges can run all of this on their own site in about five minutes. The Demo page loads 21 realistic Jira issues, links them to a goal, simulates a week of slippage, and catches the watermelon. One click removes everything it created."

### Scene 8 — Close (4:05–4:15)

*Back on the Early-warning replay. Hold on the red "N days" number.*

> "Atlassian Goals tell you what people say. Watermelon shows you what the work says, before the quarter ends."

*Last 3 seconds, a title card (make it in Clipchamp with the Text tool):*

```
Watermelon: Goal Status Audit
Forge app for Jira · Teamwork Graph · Rovo · MCP
github.com/sabari-07/Watermelon_Codegist
```

---

## Upload to YouTube

1. youtube.com → **Create → Upload video** → choose the exported MP4 (1080p).
2. **Title:** `Watermelon: Goal Status Audit — Codegeist 2026`
3. **Description:**
   ```
   Watermelon checks each Atlassian Goals status update against the Jira work behind it, and shows where "On track" is green outside, red inside. Built on Forge with Teamwork Graph, Rovo and the Atlassian MCP server for Codegeist 2026.

   Source and docs: https://github.com/sabari-07/Watermelon_Codegist
   ```
4. **Audience:** "No, it's not made for kids".
5. Add the captions file if Clipchamp didn't burn them in (Subtitles → Upload file).
6. **Visibility: Public.** The rules require a public video. Unlisted or private videos don't count.
7. Copy the link and paste it into Devpost and `docs/DEVPOST.md`.

## Final checks before upload

- [ ] Length under 5:00 (aim for 4:15)
- [ ] Shows the app working end to end (scene 7)
- [ ] Says the problem, who it's for and why it matters (scenes 1–2)
- [ ] No music, no third-party logos besides Atlassian's own product UI
- [ ] No passwords, emails or private data visible (check the Atlassian avatar menu and browser tabs)
- [ ] Text readable at 1080p
- [ ] Captions checked for wrong words ("Rovo", "Forge", "Teamwork Graph", "watermelon")
