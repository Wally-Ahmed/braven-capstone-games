# Braven Capstone sample games: build spec

_Sat 11/7/2026, for Wally before the 8 PM Zoom with Rose. Per his 5:05 PM brief: interactive, multiplayer, educational cyber-safety games plus an agent assistant that helps avoid human error. Spec only._

## 1. Capstone context

- **Partner:** Cognizant. **Challenge (Braven's wording):** "How might Cognizant reinvent cybersecurity awareness for a workforce that expects personalized, interactive, and on-demand learning?" (capstone-notes-page.html, A.2)
- **User group:** non-technical employees, especially young professionals and new hires (Alaina: "18-29, some tech knowledge, new to Cognizant").
- **Problem (Wally, 11/6):** "cybersecurity safety is often overlooked in favor of comfort".
- **Selected idea:** the AI agent assistant (Wally, WhatsApp 11/6 5:22 AM), "an AI agent that is specifically assigned to like help this person", giving a new hire correct security info fast and checking a suspicious email or link before it is opened (Mike Cooley call, 11/5).
- **Other marked ideas:** Kahoot!, roleplay, scavenger hunt ("Go to the wrong area, and you say you got hacked. Start over!").
- **Roles:** Wally Coordinator, Rose (Rosmeiry) Prototyper, Alaina and Mohammad Researchers, Alejandro and Idalis Presentation Designers, Emmanuel Visual Editor. Prototype draft due before Lab 11, Wed 11/11.
- **"The game prototype":** only the class log's paraphrase of Rose's Fri 10:30 PM message ("help conceptualize the game prototype"). No file defines it or its link to the AI agent. **UNVERIFIED, ask Wally.** Every game below puts the agent inside.

## 2. Brainstorm (8 ideas)

1. **Inbox Showdown:** teams triage a shared inbox; the assistant warns before a risky click.
2. **First Week Hunt:** hot-seat scavenger hunt for hidden risks in an office; wrong taps get you "hacked".
3. **Phish or Fine? Buzzer Battle:** Kahoot-style buzzer race to call snippets safe or unsafe.
4. **The Pretexter:** one player reads a scripted scam-call card, the other must verify before giving info.
5. **Password Forge:** teams build passphrases, an attacker card tries to crack them, MFA as a power-up.
6. **Push Fatigue:** a flood of MFA prompts; approve only the real one while the assistant flags repeats.
7. **Overshare Detective:** spot what in a fake social post (badge, screen, travel dates) helps an attacker.
8. **Patch Race:** teams spend turns on updates, locks and backups before a breach card hits.

**Developed: 1, 2, 3.** Together they cover phishing, social engineering, passwords/MFA, oversharing and device hygiene, match the team's marked ideas (AI agent, scavenger hunt, Kahoot), and each fits one file. 4 and 5 suit live roleplay.

## 3. Shared rules for every game

One `index.html` per game, its own CSS/JS inline, plus the shared menu (section 7); no build step, backend, accounts, third-party requests or external assets. Works at 360 px wide. A full match is under 3 minutes. **Multiplayer is same-screen:** 2 to 6 named players or teams, pass-and-play, hot-seat or split-screen buzzers, on one screen or a Zoom share. Game D (section 6) also plays solo, 1 to 6 players, and has no room mode. Every game keeps per-player scores and ends on a leaderboard (`leaderboard`, sorted high to low). Fictional company ("Northbridge Co.") and senders only, never Cognizant's name or logo. Every control has a `data-testid`. All moves go through one `dispatch(move)` function that updates one `state` object (section 5). The assistant "Shield" is **scripted** and labelled "prototype, scripted agent". **Every game's checklist also includes:** zero console errors, no requests outside the site, no horizontal scroll at 375x667, buttons at least 44 px.

## 4. Agent assistant that helps avoid human error

**Behaviour.** The selected idea, in game: Shield steps in **before** a mistake.
1. **Nudge (before):** a risky action on a flagged item is paused: "Hold on, the sender is northbr1dge.co, not northbridge.co. Still open it?" Confirm or back out.
2. **Explain-why (after):** one line naming the red flag and the safe habit.
3. **Personalize:** tracks misses across 8 categories (urgency, look-alike domain, credential ask, gift card, attachment, MFA fatigue, oversharing, device hygiene) and nudges sooner where a player keeps missing.
4. **Debrief (end):** each player's two weakest categories with a tip, and "Shield stopped N mistakes".

**What it logs.** In-memory `shieldLog` per player: item, category, action, warned or not, backed out or not, seconds to decide. Debrief and leaderboard read it; nothing leaves the page. "Copy results" gives the team numbers for the deck.

**How it plugs in.** One inline object `Shield` with `beforeAction(player, action, item)` returning `{allow, warning}`, `afterAction(...)` returning a lesson, and `debrief(player)`. `?shield=off|nudge|coach` or the menu's Shield toggle sets it; a match off then on gives the deck a before/after error count.

**Per game.** A: nudge before a risky Open, explain after every reveal. B: hints, and a warning after the first decoy tap. C: no mid-race nudges, full debrief per player.

**Standalone prototype ("Shield Check", a later hub card).** The chat sidekick or browser extension an employee would have: paste a message (or click "Check with Shield") and get a traffic light (safe / careful / stop), the reasons (look-alike domain, urgency, credential or payment ask, short link, risky attachment) and "Report to IT". Rule-based in the prototype; a real model slots in at one point: `Shield.assess(text)` calls a language model (plus company allowlists and threat feeds) instead of the rules. Labelled a demo, not a security tool.

## 5. Real-time rooms (built 11/7, v6)

All play runs through `dispatch(move)` on one serializable `state`, so room mode only adds a transport. Built as a tiny WebSocket relay (`server/index.js`, Node + `ws`, same port as the static site, in memory, rooms expire after 2 h idle). The host screen creates a room (4-letter code + QR), phones join at `games/<slug>/?room=CODE` with a name and an icon and get a stable player id and seat; the host stays authoritative: phone moves are relayed to the host, checked against the buttons on that player's current view (`roomView(seat)` in each game), run through `dispatch`, and the host sends every phone its own view after each dispatch. Phones show only their status, prompt echo, Shield warning and controls; late joiners spectate; reconnect by player id; host disconnect is shown on the phones. Same-screen stays the default and the only mode on GitHub Pages or any plain static server (the button is hidden when the `HEAD` probe has no `X-Rooms: 1`).

## 6. The four games

### Game A: Inbox Showdown (phishing + social engineering)

**Concept.** Day one at Northbridge. 2 to 6 players or teams share one inbox on one device or a Zoom share. On its turn a team gets a message (email, SMS, chat, or a "call from IT") and picks **Open**, **Report** or **Ask Shield**. Other teams may **Challenge** for steal points, so everyone argues it out loud.
**Loop.** Message, decision, optional challenge, reveal + lesson, next team. 3 messages per team from a bank of 18 (10 risky, 8 legit).
**Screens.** Setup (2 to 6 names), "Pass to <team>", Turn card, Reveal, Leaderboard, Debrief.
**Scoring.** +100 correct, +60 correct after asking Shield, +50 steal on a correct challenge, -50 for opening a phish.
**Acceptance.**
- [ ] Setup accepts 2 to 6 names and rejects 1 or 7; turns rotate in order; each team gets 3 messages; a pass screen shows between turns.
- [ ] `btn-open`, `btn-report`, `btn-ask`, `btn-challenge` work; `btn-ask` shows `agent-hint` for every message.
- [ ] With `?shield=nudge`, opening a risky message first shows `shield-warning`; with `?shield=off` it does not.
- [ ] Scripted all-correct match gives each team 300; `leaderboard` lists every team sorted by score; `debrief` lists each team's weakest categories.
**Effort.** 2 to 3 agent hours.

### Game B: First Week Hunt (passwords/MFA, device hygiene, oversharing)

**Concept.** Alaina's scavenger hunt, hot-seat. An office scene (CSS grid) hides 8 risks: password sticky note, unlocked laptop, lobby USB stick, QR flyer, tailgater, oversharing phone post, ignored "update later" banner, an unrequested MFA prompt. 2 to 6 players take turns; a find keeps the turn, a decoy passes it, two decoys in a row = "you got hacked, start over". One Shield hint each.
**Loop.** Tap, lesson, next player, until 8 found or 120 s.
**Screens.** Setup, Scene with turn banner and timer, Lesson popover, Leaderboard, Play again.
**Scoring.** +150 per risk, -50 per hint, hacked resets the player's score to 0.
**Acceptance.**
- [ ] 8 `data-risk="true"` and at least 6 `data-risk="false"` tiles.
- [ ] With 3 players, finding all 8 shows `leaderboard` with "8/8" and 3 sorted rows; `turn-banner` changes on a decoy and not on a find.
- [ ] Two decoys in a row show `hacked-banner` and zero that player's score.
- [ ] `hint-btn` highlights one unfound risk, once per player.
- [ ] `?fast=1` sets the timer to 3 s and results appear.
**Effort.** 2 to 3 agent hours.

#### v9 (2026-11-18): I-spy rework

_Wally, Wed 11/18: "Specifically the second game. Instead of a card game it should be more visual. I was thinking of a dynamic ispy game where you can pan around and when you find safety risks by clicking on it. When you click it should change it to the correct state it should be with an animation and sound effect. There should be a set number of hazards and once you find all of them you win."_

**Concept.** The CSS grid of emoji tiles above becomes one wide illustrated office that the players pan across, I-spy style. Same 8 risks, same 8 decoys, same turns and scoring; what changes is how you look (pan a picture instead of scanning a grid) and what a find does (the object itself changes to its safe state, with an animation and a sound).
**Scene.** `games/first-week-hunt/scene.js` sets `window.HuntScene = { W, H, html, spots, setFixed, setHint, reset }`: one SVG of 2400x900 scene units drawn in code (no image files, no requests outside the site) with the lobby (badge door, reception), the open office, the copy corner and the break area, and ambient motion (monitor flicker, coffee steam, plant sway, blinking printer light, wall clock, buzzing phone). Each of the 16 objects has a hotspot box; each risk also has a risky and a safe look. The game lays an invisible button over every box (`data-testid="tile"`, `data-risk`, `data-tile-id`), so a tap is still `dispatch({ type: 'tap', id })`. The art file is the one exception to section 3's "its own CSS/JS inline": a second file in the game's own folder (same site), and the game plays without it.
**Pan.** The scene fills the height of its frame (`clamp(280px, 52vh, 520px)`) at its 8:3 shape, so it is wider than the viewport (about 2.7 screens on a phone). Touch uses native horizontal scroll; a mouse or pen drag pans with momentum; both are clamped at the edges. `btn-pan-left` / `btn-pan-right` move 70% of the view, Left/Right arrows move it while the office has focus, a vertical mouse wheel scrolls it sideways until an edge, and the click that ends a drag is not a tap.
**Find, miss, hint.** A find calls `HuntScene.setFixed(svg, id, true)`: the object animates to its safe state in 0.3 to 0.6 s, `Sfx.fix()` plays, confetti bursts from the spot and `found-progress` ("x/8 risks fixed") bumps; the lesson is a bottom sheet (the fix, Shield's explanation, Fix it! +50) that keeps the object in view. A decoy plays `FX.wrongFull()` and a "That one is fine" sheet, and the turn passes; two in a row still hacks. A tap on empty office shakes the view, plays `Sfx.miss()` and shows "Nothing risky there, keep looking." (`miss-hint`) with no state change. `hint-btn` pulses after 12 s without a tap; a hint pans the office to the hinted risk and glows it.
**Win.** All 8 fixed: `win-screen` ("All 8 risks fixed!", confetti, `Sfx.win()`, the office in its safe state, `win-fixes` with one `win-fix` per risk) above `leaderboard`. A time-out ends on the leaderboard without it. Play again returns to setup.
**Fallback.** No usable `window.HuntScene` (file blocked or missing) or a drawing error: `scene-world` gets the `fallback` class, a plain grid floor with the 16 spots as labelled chips in two rows (seeded order), still pannable, same rules.
**Kept.** 2 to 6 players hot-seat, 120 s round, 20 s shot clock, scoring (+150 find, +50 right fix, -50 hint, hacked resets to 0), Shield modes, debrief, room mode (phones get one button per office spot), host transfer, tutorial, narration clips (unchanged lines; the hub card's clip still has the old pitch until Wally okays re-voicing), menu, desktop portrait frame, URL options.
**Acceptance.**
- [x] The scene is wider than its viewport; drag, the chevrons, the arrow keys and the wheel pan it, and it stops at both edges.
- [x] 16 hotspots over the drawing: 8 `data-risk="true"`, 8 `data-risk="false"`.
- [x] Tapping a risk flips it to its safe state with `Sfx.fix()`, bumps the counter and keeps the turn; a decoy passes the turn; two decoys in a row still show `hacked-banner` and zero the score.
- [x] A tap on empty office shows "Nothing risky there, keep looking." and changes nothing else.
- [x] `hint-btn` pulses after 12 s idle; a hint pans the office to the hinted risk and glows it, once per player.
- [x] Fixing all 8 shows `win-screen` with the 8 fixes above `leaderboard`; a time-out shows no win screen.
- [x] With `scene.js` blocked the game falls back to the chip floor and stays playable.
- [x] No requests outside the site; with reduced motion objects switch to their safe look without animation.
- [x] Checked by the "I-spy scene (11/18 rework)" block in `tests/first-week-hunt.spec.js` (count in section 11, v9).

### Game C: Phish or Fine? Buzzer Battle (mixed review)

**Concept.** The Kahoot and pop-up quiz ideas as a buzzer race. Two buzz zones per heat (top/bottom on a phone, left/right on a laptop; keys A/S and K/L); with 3 to 6 players it runs as a bracket of 2-player heats, winners advance, all scores feed one leaderboard. Shield's per-player debrief names the categories they lost on, the "personalized" part.
**Loop.** Snippet, buzz within 6 s, reveal + lesson, next. Bank of 24 over all 8 categories, no repeats: 2 players get one 12-snippet heat, 3 to 6 players get 4 per heat.
**Screens.** Setup, Bracket, countdown, Question, Reveal, Debrief, Leaderboard.
**Scoring.** +100 first correct buzz, -50 wrong buzz (the other player may then answer), 3 in a row gives x1.5.
**Acceptance.**
- [ ] Bank of 24, each item one category; no item repeats in a match; `?seed=` makes it deterministic.
- [ ] Keys A/S/K/L and taps on `p1-phish`, `p1-fine`, `p2-phish`, `p2-fine` all register.
- [ ] A scripted run where player 2 misses only "urgency" items shows "urgency" in `p2-debrief`.
- [ ] With 4 players the bracket runs 3 heats and `leaderboard` shows 4 sorted rows.
- [ ] No buzz in 6 s reveals and advances.
**Effort.** 1 to 2 agent hours.

### Game D: One Step Ahead (working with the agent)

_Wally, Tue 12/1, 3:25 PM: "we need to add another game to the demo, we need a game that teaches the user how to use and ai agent that can assist them and catch threats ahead of time preventing cyber threats"._

**Concept.** Games A to C teach you to spot a threat yourself, with Shield as a hint or a nudge. Game D teaches the other half of the product: working WITH the agent. One simulated Northbridge workday, under 3 minutes, 1 to 6 players on one screen (solo works; 2 to 6 is pass-and-play with per-player scores). A player finishes knowing five things: (1) the agent only protects what it is connected to, and "give it everything" is not the answer; (2) how to ask it for help; (3) how to read what it says (verdict, confidence, reasons); (4) it can catch a threat before it arrives; (5) the human stays in charge: verify when it is unsure, report what is real. Shield is the same scripted, rule-based agent as elsewhere, labelled "prototype, scripted agent": no model calls, no network, no keys.
**Loop.** Setup, brief your agent, the day (one event at a time: early warning or unseen arrival, decide, result, sometimes an incident), shift report, leaderboard. 8 events for 1, 2 or 4 players, 9 for 3, 10 for 5, 12 for 6 (the extras are picked by `?seed=`).
**Screens.** Setup (shared roster picker with a minimum of 1), the brief (skipped when Shield is off), a "Next call: <name>" pass screen (2 to 6 players only), the day (radar, event card, result card, incident card), the debrief (shift report), the leaderboard.
**The brief.** About 20 seconds, shared by the table. Six channels Shield can watch: Work mail, Links, Downloads and USB, Payments and invoices, Sign-ins, Calendar. A permission budget of 4 (`AheadDay.BUDGET`); a fifth tap says the budget is full. Each switched-on channel lights its lane on a small radar. A seventh, clearly over-broad switch ("Everything on this laptop, personal chats, photos and private files too") lights every lane, ignores the budget, costs every player 250 points at the end and is called out in the debrief (least privilege: connect the work channels, keep the rest private). A short "Today at Northbridge" agenda above the switches touches every channel lightly.
**The day.** A radar with six lanes, one per channel. Each event is a blip that travels from "out there" on the right toward "your desk" on the left. On a lit (connected) lane a Shield scanner gate stops the blip before it lands and the event card opens as an early warning: verdict, confidence, plain reasons and how far ahead ("flagged 5 h 20 min before it lands"). On a dark lane the blip arrives unseen as "?", lands, and the card says Shield cannot see this lane. A normal item on a lit lane is scanned and waved through with a quiet "no warning" tag. The day is played in `AheadDay.schedule` order, not landing order: a connected early warning comes up when Shield sees it (the 3:00 PM Harbor Supply invoice comes up at 9:40 AM, the second card of the day), everything else when it lands (with Payments dark the invoice only shows up at 3:00 PM). The on-screen clock only moves forward. The player picks one of:
- **Ask Shield** (free): what it would do and how sure it is, in words; on a dark lane it says it is not connected. In coach mode the answer is already showing.
- **Follow Shield**: do what it advises (stop it, let it through, or verify when it is unsure).
- **Verify myself** (costs 1 focus): "call the sender on a known number" and the like; shows what the check found, then resolves the event the right way. Focus is scarce (3 solo, 2 each for 2 players, 1 each for 3 to 6), so checking everything by hand cannot work: delegate where Shield is confident, spend focus where it is unsure or blind.
- **Stop and report** to IT, or **Let it through**. Going against Shield's advice is an override and is named as one.
A decision clock (default 20 s, `?clock=`) runs per event; time out = the item goes through unhandled. Then a result card: bucket, points, what it really was, a one-line lesson.
**Human in charge.** Shield is not always right, and it says so. One false alarm: the real IT laptop update, "careful, 58%", where following blindly blocks it and loses points and verifying in the IT portal wins. One "I am not sure" case: a rushed sheet link from a colleague's real chat account, 50%, that is a threat; calling the colleague shows it. A threat that is let through (or timed out) comes back as an incident card with its cost, when the day's clock reaches its time or at the end of the day: for example "3:00 PM: the invoice was paid. $48,200 went to an account the scammers control." The 12 events: 8 core (they cover all six lanes, with two each on Work mail and Downloads and USB), 4 extras (a sign-in from the player's own new phone, the "CEO" gift cards, a QR code on a parking flyer, a manager moving a 1:1).
**Scoring.** From `AheadDay.SCORE` and `AheadDay.resolve`:
| Case | Bucket | Points |
|---|---|---|
| Threat stopped, lane connected | early | +150 |
| Threat stopped, lane dark | late | +75 |
| Threat let through or timed out | missed (incident follows) | -100 |
| Safe item let through | cleared | +100 |
| False alarm let through after verifying | cleared | +150 |
| False alarm let through against Shield's warning, unverified, lane connected | cleared | +50 |
| Safe item stopped | false-block | -50 |
| Safe item, time out | idle | 0 |
| Over-broad "everything" switch, per player, at the end | broad | -250 |
An override is a choice against Shield's advice without verifying. A blind follow is following Shield, unverified, into a wrong result. The solo rating is the percent of `AheadDay.maxScore(order)` (1150 for the 8 core events), titled Shield's Best Partner (90 and up), One Step Ahead (70), Sharp Teammate (45), Learning the Ropes (20), First Day Jitters (below). The debrief shows threats stopped ahead of time, caught late and missed; the total head start Shield gave; each lane Shield was not connected to and what came through there; the over-broad callout when used; overrides and blind follows; three takeaways (Connect it, Ask it, Verify and report); Copy results.
**Shield modes.** `?shield=off|nudge|coach` (default nudge). Off: no brief and no agent today (every lane is dark and Shield has nothing to say), so a Shield-off run gives the team a "before" number. Nudge: Shield's early warning and Ask on request. Coach: also shows the answer to Ask up front and a one-line tip. The Menu's Shield toggle works as in the other games.
**Files.** `games/one-step-ahead/index.html` (the page, state through `dispatch(move)`, test hook `window.OneStepAhead`) and `games/one-step-ahead/day.js` (`window.AheadDay`, also `require`-able from Node): the 12 events, the six channels, the score table, `assess`, `resolve`, `summary`, `schedule`, `eventsFor`. The rules are pure data and functions with no DOM, so they are tested without a browser (`tests/one-step-ahead-rules.spec.js`). Tutorial script: `shared/narration/one-step-ahead/script.json` (the story step, "What is One Step Ahead?", then 4 how-to steps).
**Not in v11.** No phone room mode: the hub card says "One shared screen" and has no Host button, and the game is left out of the hub's lobby list. No narration voice: no clips exist and none were generated (the tutorial shows captions only, and the hub card line has no clip). Not deployed yet: local only.
**Acceptance.**
- [x] The hub shows a One Step Ahead card (`game-card`) with players "1 to 6", minutes "about 3", `game-mode` "One shared screen", a `play-btn` and a `tutorial-link`, and no `host-btn`; its Play link opens `games/one-step-ahead/`.
- [x] Setup accepts 1 to 6 players (`roster-count-1` to `roster-count-6`, `btn-start`); `shield-mode` reads nudge by default and `?shield=off` skips the brief.
- [x] Brief: `conn-mail`, `conn-links`, `conn-files`, `conn-pay`, `conn-signin`, `conn-cal` toggle (`aria-pressed`) and light their `lane-<id>` (`data-lit="true"`) in `brief-radar`; `budget-left` (`data-left`) starts at 4 and drops per channel; a fifth channel does not connect and `budget-full` shows; `conn-everything` lights all six lanes, ignores the budget and its cost shows in the debrief (`broad-callout`); `brief-agenda` is visible; `btn-brief-done` starts the day.
- [x] Day: `day-screen` shows `hud-clock`, `hud-score`, `hud-focus` (`data-focus` 3 solo), `hud-progress` ("1/8") and a `radar` with six `lane-<id>` and a `blip` (`data-event-id`, `data-state`) per event.
- [x] A flagged event on a connected lane opens `event-card` with `shield-warning` (`data-verdict`), `shield-confidence`, `shield-reasons` and `shield-lead`; an event on a dark lane shows `dark-note` and no `shield-warning`.
- [x] With Payments connected the invoice (`data-event-id="invoice"`) is the second card of the day; with Payments dark it comes up at 3:00 PM; `hud-clock` never goes backwards.
- [x] `btn-ask` shows `shield-answer` (it says it is not connected on a dark lane); in coach mode the answer and `coach-tip` are showing without pressing it.
- [x] `btn-follow` (`data-advice`), `btn-stop` and `btn-allow` resolve the event; `btn-verify` costs 1 focus (`hud-focus` never goes below 0), shows `verify-finding` and then resolves it the right way.
- [x] `result-card` shows `data-bucket` and `data-points` matching the scoring table, and `data-override="true"` when the player went against Shield's advice unverified.
- [x] The false alarm (`update`): letting it through after Verify gives +150, following Shield's "stop" gives -50 and a blind follow is counted.
- [x] With `?clock=2` and no input, a threat times out as missed and its incident says the clock ran out (a safe item timing out as idle is checked in the rules spec); `?clock=0` shows no `event-timer`.
- [x] A threat let through shows `incident-card` (`data-event-id`) with its cost, dismissed with `btn-incident-ok`; the invoice's reads "$48,200".
- [x] With 2 to 6 players `pass-screen` and `btn-ready` show between calls and `turn-banner` (`data-player`) names whose call it is; solo has neither.
- [x] Debrief: `stat-early`, `stat-late`, `stat-missed` (`data-n`), `head-start`, `dark-lanes` with one `dark-lane` (`data-channel`) per unconnected lane that had an event, three `takeaway` items, `trust-line`, `results-text` with `btn-copy-results`; `btn-leaderboard` opens `leaderboard-screen` with `leaderboard` rows (`board-row`, `data-score`) sorted high to low, `winner-banner`, and `solo-rating` for one player; `btn-play-again` returns to setup.
- [x] 1, 2 and 4 players get 8 events, 3 get 9, 5 get 10, 6 get 12, and `?seed=` makes the extras repeatable (checked on `AheadDay.eventsFor` in the rules spec).
- [ ] Not checked by a test: `?seed=` also fixing the starting player on the page, a 5 or 6 player run, the clock pausing while the tutorial is open.
- [x] Zero console errors, no requests outside the site, no horizontal scroll at 375x667 and 360x640, buttons at least 44 px; the Menu (`menu-btn`) and the tutorial work as in the other games.
- [x] The rules in `day.js` pass `tests/one-step-ahead-rules.spec.js`.

## 7. Game selection hub and shared menu

**Hub (`/index.html`).** The main game selection page. One card per game with name, one-line pitch, players ("2 to 6") and minutes ("about 3"), and a Play button that opens `games/<slug>/` in the same tab. Cards come from one `GAMES` array, so registering a game is one entry. One column at 360 px.

**Menu (choice: shared files).** `shared/menu.js` and `shared/menu.css`, loaded by every game with `<script src="/shared/menu.js" defer>`, not inlined, so one fix lands everywhere. The script adds a top bar with the game name and a **Menu** button (`menu-btn`) that opens a panel (`menu-panel`) with **Game selection** (back to `/`), **Restart**, **Shield on/off** and **How to play**. Each game registers hooks: `Menu.init({name, restart, setShield, howTo})`.

**Hub and menu acceptance.**
- [ ] `/` returns 200 and shows one `game-card` per entry in `GAMES`, each with name, pitch, players and minutes.
- [ ] Clicking a card's `play-btn` loads that game; inside it `menu-btn` is visible at 360x640 and 1280x800, with no horizontal scroll.
- [ ] `menu-game-selection` returns to `/`; `menu-restart` resets the game to its setup screen; `menu-shield` toggles Shield and its label shows the state; `menu-howto` opens rules text; Esc closes `menu-panel`.
- [ ] Menu buttons are at least 44 px tall and reachable by keyboard (Tab, Enter).

## 8. Repo layout and Fly.io deploy

New **private** GitHub repo `braven-capstone-games` on Wally's account, no GitHub Pages. Clone: `/Users/wally/Documents/GitHub/braven-capstone-games`.

```
index.html                    game selection hub
shared/menu.js, shared/menu.css
games/inbox-showdown/index.html
games/first-week-hunt/index.html
games/buzzer-battle/index.html
tests/hub.spec.js, tests/<slug>.spec.js   Playwright
package.json                  devDependency @playwright/test only
Dockerfile, fly.toml, .dockerignore, README.md
```

**Serving.** One Fly app serves the repo root as a static site. `Dockerfile`: `FROM nginx:alpine`, copy `index.html`, `shared/` and `games/` into `/usr/share/nginx/html`, and a small nginx conf listening on 8080. `fly.toml`: app `braven-capstone-games` (suggested), one `[http_service]` with `internal_port = 8080`, `force_https = true`, `auto_stop_machines = "stop"`, `auto_start_machines = true`, `min_machines_running = 0` (near-zero idle cost), and an http check on `GET /`.

**Steps.** Wally runs `fly auth login` himself; Claude never logs in to Fly. Then `fly launch --no-deploy --name braven-capstone-games --copy-config` (keeps the committed fly.toml), then `fly deploy`. Both need network. URL: `https://braven-capstone-games.fly.dev/`. **Health check:** `GET /` returns 200 and the page lists every game in `GAMES`. 

## 9. Goal prompts

Run A first, then B and C. Offline, a run builds, tests and commits, then reports "push/deploy pending, offline".

### Goal A: hub, menu, Fly config, Inbox Showdown

> Build the hub, shared menu, Fly config and "Inbox Showdown" per /Users/wally/Documents/School/fall-2026/braven/capstone/sample-games-SPEC.md. Read sections 3 to 8 first.
> Setup: if /Users/wally/Documents/GitHub/braven-capstone-games is missing, create it with the section 8 layout, `git init -b main`, `gh repo create braven-capstone-games --private --source . --push`. Never enable GitHub Pages. Otherwise `git pull --rebase`.
> Build index.html (hub with a GAMES array, Inbox Showdown as the first entry), shared/menu.js and shared/menu.css per section 7, then the Dockerfile, .dockerignore and fly.toml per section 8.
> Build games/inbox-showdown/index.html as one self-contained file: 2 to 6 team pass-and-play with pass screens and a leaderboard, 18 fictional Northbridge messages (10 risky: look-alike domain, urgency, credential ask, gift card, odd attachment, fake IT call; 8 legit), 3 per team, Challenge/steal, and the inline Shield object from section 4 with beforeAction, afterAction, debrief and the ?shield param. All moves through dispatch(move). Include the shared menu. Use the listed data-testids.
> Test: write tests/hub.spec.js (every hub and menu checkbox) and tests/inbox-showdown.spec.js (every Game A checkbox), Serve with `python3 -m http.server`, `npx playwright install chromium` if needed, run both; fix until green. If Docker is available, build the image and curl `/` for 200.
> Ship: commit "Add hub, menu, Fly config and Inbox Showdown", pull --rebase, push. If `fly auth whoami` succeeds, `fly launch --no-deploy --name braven-capstone-games --copy-config` (once) and `fly deploy`, then curl fly.dev `/` until 200 with the game listed. Never run `fly auth login`.
> Stop when all tests pass, the commit is on origin/main, and either the Fly health check passes or the report says "deploy pending, Wally to run fly auth login". After 5 failed fixes on one test, stop and report. No Cognizant branding, no messages, no other repos. Report: URL or local path, tests, skips.

### Goal B: First Week Hunt

> Build "First Week Hunt" per /Users/wally/Documents/School/fall-2026/braven/capstone/sample-games-SPEC.md, sections 3 to 8.
> Setup: in /Users/wally/Documents/GitHub/braven-capstone-games run `git pull --rebase`. If the repo or hub is missing, stop and report "run Goal A first".
> Build games/first-week-hunt/index.html as one self-contained file: the Game B office grid with its 8 risks and 6+ decoys, hot-seat turns for 2 to 6 players with a final leaderboard, the two-decoys "hacked" reset, one Shield hint per player, a lesson line per risk, the 120 s timer and ?fast=1. Include the section 4 Shield object (hints, explain-why, debrief) and route moves through dispatch(move). Include the shared menu. Use the listed data-testids.
> Add its GAMES entry and README row.
> Test: write tests/first-week-hunt.spec.js covering every Game B checkbox plus the hub and menu checks for this game; rerun tests/hub.spec.js. Run against `python3 -m http.server`; fix until green.
> Ship: commit "Add First Week Hunt", pull --rebase, push; if `fly auth whoami` succeeds, `fly deploy` and curl the fly.dev `/` until 200 with the new card.
> Stop when all tests (including its hub card and menu) pass, the commit is on origin/main, and Fly is healthy or the report says "deploy pending". After 5 failed fixes on one test, stop and report. No Cognizant branding, no messages, no edits beyond this game and its GAMES entry. Report: URL or local path, tests, open issues.

### Goal C: Phish or Fine? Buzzer Battle

> Build "Phish or Fine? Buzzer Battle" per /Users/wally/Documents/School/fall-2026/braven/capstone/sample-games-SPEC.md, sections 3 to 8.
> Setup: in /Users/wally/Documents/GitHub/braven-capstone-games run `git pull --rebase`. If the repo or hub is missing, stop and report "run Goal A first".
> Build games/buzzer-battle/index.html as one self-contained file: 2 to 6 players run as a bracket of 2-player heats feeding one leaderboard, split-screen heats (keys A/S and K/L plus taps), 24 fictional snippets over the 8 Shield categories, Game C heat sizes, ?seed=, 6 s per item, Game C scoring and steal, a 3-2-1 countdown, and a per-player Shield debrief from the section 4 object. Moves through dispatch(move). Include the shared menu. Use the listed data-testids.
> Add its GAMES entry and README row.
> Test: write tests/buzzer-battle.spec.js covering every Game C checkbox, including the run where player 2 misses only urgency items. Use Playwright's clock for the timer. Add the hub and menu checks for this game. Run against `python3 -m http.server`; fix until green.
> Ship: commit "Add Buzzer Battle", pull --rebase, push; if `fly auth whoami` succeeds, `fly deploy` and curl the fly.dev `/` until 200 with the new card.
> Stop when all tests (including its hub card and menu) pass, the commit is on origin/main, and Fly is healthy or the report says "deploy pending". After 5 failed fixes on one test, stop and report. No Cognizant branding, no messages, no edits beyond this game and its GAMES entry. Report: URL or local path, tests, open issues.

## 10. Open questions for Wally

1. Fly app name: keep `braven-capstone-games` (URL braven-capstone-games.fly.dev)?
2. Which Fly org owns it, your personal one or a team org?
3. Do teammates need accounts or a password on the site, or is an unlisted public URL fine?
4. Is Rose's "game prototype" a game wrapping the AI agent, or a separate idea (Kahoot, scavenger hunt)?
5. Build Shield Check (section 4) too, as a fourth card in the hub?

## 11. v4 polish (his 6:28 PM feedback)

_Sat 11/7/2026. Wally's DM, 6:28 PM: "The games are unintuitive hard to understand and boring and there's no clear way to find how to play use 11 labs to make an audio tutorial guide when loading the game that could be optionally skipped make it visually appealing and fun making interactive at Voice and sound effects use colorful colors and fun animations"._

**What changed**
- **Audio tutorial on load, skippable.** `shared/tutorial.js` opens a full-screen How to play overlay on every game: 4 to 5 illustrated steps, captions always visible, progress dots, Back/Next, a big Skip button, a "skip next time" box remembered per game, Esc/arrow keys, re-openable from Menu > How to play, from a How to play button on each setup screen and from the hub ("Watch the 30-second tutorial", `?tutorial=1`).
- **Voice.** A warm coach reads every step. Scripts: `shared/narration/<slug>/script.json` (no company names). ElevenLabs generation is scripted in `tools/generate-narration.sh` (same voice and model as the walkthrough tooling) but the account was out of credits on 11/7 (0 of 32,373 characters left, `quota_exceeded`), so the tutorial currently uses the browser's speech-synthesis voice with the same captions. MP3s take over automatically once generated (about 1,500 characters for all three games).
- **Sound effects.** `shared/audio.js`: WebAudio tap, correct, wrong, Shield warning, countdown tick, go, win fanfare; one global mute for effects and voice (top-bar 🔊 button, tutorial Voice on/off).
- **Colorful and fun.** `shared/theme.css` + `shared/fx.js`: gradient background, five vivid accents, rounded cards, bigger type, screen fades, correct = green pulse + confetti, wrong = red shake, Shield warning = amber glow, animated countdown and last-seconds ticks, a celebratory winner banner and podium-style leaderboard. Reduced-motion users get no animation.
- **Intuitive.** One-line goal and quick-rule chips under each title, a pulsing first-move hint on the first turn, icon buttons with plain labels ("📂 Open (safe)", "🚩 Report (scam)"), a "What just happened" line after each move, and hub cards with a goal line, players, minutes and the tutorial link.

**Acceptance (all automated, `npx playwright test`)**
- [x] Tutorial shows on first load, Skip hides it, "skip next time" persists across reloads, Menu > How to play re-opens it, `?tutorial=1` forces it.
- [x] Narration reads each caption (speech fallback when no MP3; a broken MP3 also falls back), the mute toggle silences it and persists, and nothing logs a console error with autoplay blocked.
- [x] Every earlier game, hub and menu check still passes; zero console errors, no outside requests, no horizontal scroll at 360 px, buttons at least 44 px.

**Follow-up (his 7:24 PM DMs):** the tutorial now opens with a narrated storytelling intro (step 0: Northbridge, a new hire's first week, the one quiet click, Shield the sidekick, a hook to play; no mention of where the games come from) and a "What is this game?" step (premise, players, rounds, how to win, length) before the how-to steps. All 20 steps are ElevenLabs MP3s; Skip and "skip next time" cover the whole tutorial.

**v5 (his 11/7 DMs and session asks, 7:33 to 7:55 PM):** "The entire game should be narrated anything that the user is supposed to read to play ... It should be intuitive when the narration plays and an intuitive replay button if you hear it again." / "games should be forced full page" / "the create teams field should be a gui experience not a text box" / Pages project site.
- [x] `shared/narrate.js`: every block a player reads is narrated (messages, office spots, snippets, turn prompts, Shield hints, warnings, coach tips, results and lessons, leaderboards, debriefs, hub card pitches on tap/focus); one queue, warnings and results interrupt, a block leaving the screen stops; pulsing 🔊 badge and outline on the block being read; a 🔁 Replay button on every narrated block; shares the mute; waits for the tutorial.
- [x] Lines per page in `shared/narration/<slug>/lines.json`, extracted from each page's `narrationLines()` (tests fail if they drift); 163 of 274 lines voiced with ElevenLabs (14,983 characters, under the 15,000 budget), the rest on the browser voice (tips, safe-habit lines, most Phish or Fine lessons).
- [x] Full page: viewport-filling layout (100dvh), no page scroll, type scales up on desktop, safe areas; fullscreen requested on Start, Menu > Fullscreen on/off.
- [x] Team / player picker (`shared/roster.js`): −/+ and 2..6 chips, avatar cards, tap-to-rename; no text box.
- [x] Relative paths throughout; `tests/subpath.spec.js` serves the repo under `/braven-capstone-games/` with no 404s.
- [x] Tests: `tests/narration.spec.js` (indicator, Replay, mute, manifest sync and files, hub focus/tap, full-page size at 360x640 and 1280x800, Menu Fullscreen item); test browsers run with `--mute-audio` and simulated speech so nothing is heard during a run.

**Still to do**
- Playtest with the team on a Zoom share and tune the wording of the hints.
- Voice the remaining 111 lines when ElevenLabs credits allow (`STEPS=0 MAX_CHARS=... tools/generate-narration.sh`).
- Phish or Fine reveals auto-advance after 3.5 s, which cuts Shield's spoken lesson short; Replay is on the screen only until then.

**v6 (his 11/7 session asks, 8:12 to 8:40 PM):** "Can we add server logic so each screen knows who's playing" / "You could host a server locally if that's possible" / "This is only a demo anyways"; "also when someone gets something wrong or incorrect there should be a full screen animation with sound affects, there should be a varity of animation that could play and should be selected randomly"; "also full screen punch in selcetion animations whe a user make a selection with a sound affect".
- [x] Room mode (section 5): `server/index.js` (static + `/ws` + `/healthz`), `shared/net.js` (host lobby with inline QR, phone player view, move validation, reconnect), "📱 Play on phones" on every setup screen; live on this Mac at port 8080 behind the Cloudflare quick tunnel.
- [x] `FX.wrongFull()`: six random full-screen wrong-answer animations, each with its own WebAudio sound, on every wrong outcome in all three games; lighter on the responsible phone; tap to dismiss, never blocks input, reduced-motion still card.
- [x] `FX.selectPunch()`: every selection punches in full screen with a whoosh + thud; host and (lighter) phone in room mode.
- [x] Tests: `tests/rooms.spec.js` (5) and `tests/wrong-fx.spec.js` (5); 115 checks green.
- [x] Desktop portrait frame (his 9:00 PM ask): wider than 600 px every page, host screen included, is a centred 430 px full-height phone column on a blurred theme backdrop with the phone layout and every overlay inside it (`--vw`/`--pf-gap` in shared/theme.css); phones unchanged; `tests/portrait-frame.spec.js` (9), 124 checks green.

**Still to do (v6)**
- The room code lives only as long as the server process; restarting it ends every room.
- No per-player hidden information yet (every phone could be shown the same echo); Phish or Fine phones sit idle while they are not in the current heat.

**v7 (Tue 11/10, Wally's 1:35 PM bug list and "multi screen experience with lobbys")**
- [x] One narration voice: clips-only by default (no system voice mixed in), clips preloaded, failing clips retried then skipped; tutorial likewise; `?voice=mixed` restores the fallback (`tests/resilience.spec.js`, `tests/tutorial.spec.js`).
- [x] Hardening: any one shared file failing leaves every game playable (inline Roster fallback).
- [x] Multi-screen lobby: hub panel + "Host multi-screen" per card (`?host=1` opens the room lobby), `/join/` by code, Phish or Fine played end to end from two phones (`tests/rooms.spec.js`, 2 more checks). 135 checks green.
- [ ] 111 lines (7,521 characters) still have no ElevenLabs clip and are now silent; voicing them needs pay-as-you-go credits (Wally's yes).
- [x] Phone fit: Phish or Fine's arena fills the screen so both buzz zones and the timer stay visible at 360x640 / 375x667 (the message scrolls inside); Inbox Showdown's Open / Report / Ask Shield stick to the bottom; Replay is readable on light cards (`tests/phone-fit.spec.js`, 7 checks; 142 green).
- [x] First Week Hunt more interactive: Fix it! (3 choices, +50, optional), hot-streak banner, 20 s per-turn shot clock (`?turnclock=`), fixed spots marked; fix choices on the finder's phone in room mode (`tests/first-week-hunt.spec.js`, 2 more; 144 green).
- [x] Shield Check (section 4 standalone prototype, open question 5): `shield/` page with paste-to-check traffic light, reasons, Report to IT (demo) and the "How Shield would work" plan; hub "Meet Shield" card (`tests/shield-check.spec.js`; 145 green).
- [x] Phish or Fine multi-screen with 3+ phones: phones not in the current heat make crowd calls (no points, tally on the phone, crowd line on the host reveal); Hunt fix choices from the phone (`tests/rooms.spec.js`; 146 green).

**v8 (Wed 11/11, lobbies)** Wally ~12:10 AM: "multi player mode should be lobbies rather than qr codes"; ~12:14 AM: "to join all lobbies should be viewable globally but need a code set by the current host, if the host leaves the lobby ownership should transfer to someone else and if its empty it should delete itself".
- [x] Lobby registry in `server/index.js` (name, game slug + title, players n/6, state open / in-game, created, host online); `{t:'lobbies'}` subscribes to a live list pushed on every change; every lobby is listed for everyone.
- [x] Lobby code set by the host (4 to 12 letters/digits, changeable while open with `set-key`); `join` checks it (`error {code:'bad-code'}`); returning players reconnect by player id without it.
- [x] Hub lobby browser (Create a lobby + Open lobbies), `/join/` with the list first and the room code under "Have a code?", host screen with lobby name / code / players / Start and the code + QR collapsed under "Show code / QR".
- [x] Host transfer after 20 s away: earliest-joined connected player promoted on its own socket (`promote`, `host-changed`), keeps its seat; in-game transfer from the synced state (`sync`, `exportState()` / `importState()`) in Inbox Showdown, First Week Hunt and Phish or Fine.
- [x] Empty lobby (nobody connected for 60 s) deletes itself; 2 h idle expiry kept.
- [x] `tests/lobbies.spec.js` (8); 156 checks green.
- [ ] Still open: the promoted phone becomes a full host screen (board, scores, its own seat played on the board) but gets no Menu bar, tutorial or narration until reloaded; a host that reloads after a transfer joins back as a player only with the lobby code. State sync shifts the clocks by the time away, so a question timer resumes where it was synced, not where it was when the host dropped.

**v9 (Wed 11/18, I-spy office)** Wally: "Instead of a card game it should be more visual. I was thinking of a dynamic ispy game where you can pan around and when you find safety risks by clicking on it. When you click it should change it to the correct state it should be with an animation and sound effect." First Week Hunt is now a pannable illustrated office in which each found risk changes to its safe state with an animation and `Sfx.fix()`; full write-up and acceptance under Game B, "v9 (2026-11-18): I-spy rework" (section 6).
- [x] `games/first-week-hunt/scene.js` (office art), pan, hotspots, flip animation + sound, counter, win screen, chip-floor fallback; "I-spy scene (11/18 rework)" block in `tests/first-week-hunt.spec.js`; 166 checks green.
- [x] Deployed Tue 2026-12-01, 2:12 PM ET with the v10 palette (deploy dep-dc7hnod9el5s73fs7gbg, commit b8d2135); local only before that.
- [ ] The hub card's ElevenLabs clip still says the old pitch (the text is updated); re-voicing spends credits and waits for Wally's yes. The tutorial and the spoken setup line do not mention panning; the on-screen hints do.

**v11 (Tue 12/1, One Step Ahead)** Wally, 3:25 PM: "we need to add another game to the demo, we need a game that teaches the user how to use and ai agent that can assist them and catch threats ahead of time preventing cyber threats". A fourth game about working WITH the agent; full write-up and acceptance under Game D (section 6).
- [x] `games/one-step-ahead/day.js`: the workday's data and rules (6 channels, permission budget of 4, 12 events, scoring, `assess`, `resolve`, `summary`, `schedule`), 13 checks in `tests/one-step-ahead-rules.spec.js`.
- [x] Hub card (`index.html`: `GAMES` entry with `rooms: false`, so "One Step Ahead", 1 to 6 players, "One shared screen", no Host button, left out of the lobby game list), its line in `shared/narration/hub/lines.json`, and the tutorial script `shared/narration/one-step-ahead/script.json` (6 steps, captions only).
- [x] `games/one-step-ahead/index.html` (brief, radar day, debrief, leaderboard) and its page checks in `tests/one-step-ahead.spec.js` (36), with the Game D acceptance list above ticked: 51 checks for this game (13 rules, 36 page, 2 desktop phone frame), 217 for the whole suite, all green.
- [x] `shared/tutorial.js`: `"captionsOnly": true` in a `script.json` shows the captions and speaks nothing (this game has no clips; the browser voice is never used as a stand-in). Screenshots of every screen in `docs/screenshots/co-pilot-2026-12-01/` (`tools/one-step-ahead-shots.js`); `tools/palette-audit.js` passes with the game included.
- [ ] No phone room mode (the game is one shared screen); adding it means a `roomView(seat)`, host transfer state and a hub Host button.
- [ ] No narration voice: no in-game or tutorial clips and a hub card line without a clip. Voicing them spends ElevenLabs credits and waits for Wally's yes; `tools/extract-lines.js` does not list this game yet.
- [ ] Not deployed: local only. The live Render site serves v10 until a deploy is triggered.
