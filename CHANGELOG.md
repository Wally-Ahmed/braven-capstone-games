# Changelog

Newest first. v4 to v12 each have a section in [README.md](README.md) and an entry in [SPEC.md](SPEC.md) section 11; v9 is also written up under Game B in SPEC section 6.

## v12 (2026-12-02): Game D, One Step Ahead, dropped

- Wally, Wed 12/2 ~12:35 PM, asked to drop the fourth game and chose "Remove it everywhere". Removed: `games/one-step-ahead/` (page and `day.js`), `shared/narration/one-step-ahead/`, its hub card (`GAMES` entry) and hub narration line, `tests/one-step-ahead.spec.js`, `tests/one-step-ahead-rules.spec.js`, `tools/one-step-ahead-shots.js`, and its entries in the tutorial-skip list, `tools/palette-audit.js`, `tools/palette-shots.js`, `tests/lobbies.spec.js`, `tests/portrait-frame.spec.js`, `tests/tutorial.spec.js`, `tests/subpath.spec.js` and `tests/phish-or-fine.spec.js` (those last tests count three games again).
- The hub is back to Inbox Showdown, First Week Hunt and Phish or Fine. The other three games are untouched. `docs/screenshots/co-pilot-2026-12-01/` is kept as history only. `"captionsOnly"` in `shared/tutorial.js` stays (unused).
- The v11 entry below is left as history.

## v11 (2026-12-01): One Step Ahead, a game about working with the agent (dropped 12/2, see v12)

- Wally: "we need to add another game to the demo, we need a game that teaches the user how to use and ai agent that can assist them and catch threats ahead of time preventing cyber threats". A fourth game, One Step Ahead (`games/one-step-ahead/`, hub card with the 📡 icon): the first three games teach you to spot threats yourself, this one teaches you to work with Shield.
- How it plays: brief Shield on up to 4 of 6 work channels (an over-broad "everything" switch lights every lane but costs 250 points), then a Northbridge workday on a six-lane radar for 1 to 6 players on one screen. On a connected lane Shield flags a threat before it lands (the 3:00 PM invoice scam is flagged at 9:40 AM); on a dark lane it arrives unseen. Ask Shield (free), Follow, Verify (costs scarce focus), Stop and report, or Let it through; threats let through come back as incidents with their cost.
- What a player learns: Shield only protects what it is connected to, how to ask it and read its verdict and confidence, that it can catch threats ahead of time, and that the human stays in charge (verify when it is unsure, report what is real; Shield can be wrong, as with the real IT update it flags at 58%).
- How it is built and tested: the rules and the 12 events are pure functions in `games/one-step-ahead/day.js`, with 13 checks in `tests/one-step-ahead-rules.spec.js`; the page is checked by `tests/one-step-ahead.spec.js`; 51 checks cover the game (13 on the rules, 36 on the page, 2 for the desktop phone frame) and the whole suite is 217, all green with 2 workers. Options: `?shield=`, `?clock=`, `?fast=1`, `?seed=`, `?tutorial=`.
- Looked at: screenshots of every screen at 390x844 and of the five main screens at 1280x800 are in `docs/screenshots/co-pilot-2026-12-01/` (retake with `tools/one-step-ahead-shots.js`). `node tools/palette-audit.js` passes with the game included (19 files).
- One shared-file change: `shared/tutorial.js` honours `"captionsOnly": true` in a game's `script.json` (this game has no voice clips, so its tutorial shows captions and never uses the browser voice; the Voice button is hidden). The other three games are unchanged.
- Not in it: phone room mode (one shared screen, no Host button on its card) and narration voice (the tutorial shows captions only, no clips were generated). Local only: not deployed.

## v10 (2026-12-01): navy and teal palette, matching the deck

- Wally: "i need to update the actual game demo to match the color pallete of the slides". The hub, the three games, Shield Check, the join lobby, room mode, the menu, the tutorial, the effects and the I-spy office moved from the arcade palette (yellow, lime, pink, purple, orange, slate) to the Capstone deck's navy / teal game look.
- One palette, defined once as CSS custom properties in `shared/theme.css`; rules and mapping in `docs/palette-2026-12-01/PALETTE.md`; `tools/palette-audit.js` fails on any colour literal outside it; `tools/palette-shots.js` retakes the screenshots; contact sheets of all of them and the office before and after are in `docs/palette-2026-12-01/`, and the three First Week Hunt pictures in `docs/screenshots/` are retaken.
- Kept on purpose: green for right / safe, yellow for careful, red for wrong / danger / Report (Shield Check's green, yellow or red light), natural skin and hair tones in the office scene, black-on-white QR codes. Emoji keep their own colours.
- No behaviour change: only colour, gradient, glow and shadow values, plus the two Phish or Fine player markers (blue and green circles, they were purple and orange). The 16 I-spy spots were measured against their surroundings before and after: 13 are within 20 percent of before, the printer, the open laptop and the QR flyer are 22 to 25 percent lower, and as whole objects risks and decoys both dropped by about 12 percent on average. The sticky note stays yellow (its label and narration say so).
- Deployed: v9 and v10 live on Render since Tue 2026-12-01, 2:12 PM ET (deploy dep-dc7hnod9el5s73fs7gbg of commit b8d2135, triggered through the Render API). Live check the same afternoon: hub, I-spy office (one risk found and fixed), Shield Check and a two-phone Inbox Showdown room round all passed.

## v9 (2026-11-18): First Week Hunt is an I-spy office

- Wally: "Instead of a card game it should be more visual ... a dynamic ispy game where you can pan around". The emoji card grid is replaced by one wide illustrated Northbridge office (`games/first-week-hunt/scene.js`, an SVG drawn in code, no image files) that players pan by dragging, with the ‹ › buttons, the arrow keys or the mouse wheel.
- Tapping one of the 8 hidden risks changes it to its safe state with an animation, a new `Sfx.fix()` sound, confetti and an "x/8 risks fixed" counter; a tap on empty office gets `Sfx.miss()` and "Nothing risky there, keep looking." with no penalty; fixing all 8 shows an "All 8 risks fixed!" win screen above the leaderboard.
- If `scene.js` does not load, the game plays on a plain pannable floor with labelled chips. Players, clocks, scoring, Shield, room mode and the in-game narration clips are unchanged; the hub card has a new pitch (its clip still says the old one until re-voicing is okayed).
- Checks: an "I-spy scene (11/18 rework)" block in `tests/first-week-hunt.spec.js`, 166 checks green. Deployed with v10 on Tue 2026-12-01, 2:12 PM ET (it was local only until then).

## Earlier

- **v8 (2026-11-11):** lobbies instead of codes: every open lobby listed for everyone, a lobby code set by the host, host transfer after 20 s away (mid-game in all three games), and empty lobbies delete themselves.
- **v7 (2026-11-10):** multi-screen lobby (Host multi-screen on the hub, phones join at `/join/`), one narration voice (ElevenLabs clips only, `?voice=mixed` for the old fallback), every game survives a missing shared file, and the Shield Check page; First Week Hunt gains Fix it! (+50) and the 20 s shot clock.
- **v6 (2026-11-07):** room mode (play on phones through the `server/index.js` relay), six random full-screen wrong-answer animations with their own sounds, and the selection punch-in.
- **v5 (2026-11-07):** everything a player reads is narrated, with 🔁 Replay buttons; full-page layout and Menu > Fullscreen; the tap-to-pick team picker instead of a text box.
- **v4 (2026-11-07):** the narrated How to play tutorial on every game, WebAudio sound effects with one global mute, and the colorful theme and effects.
- **Before v4 (2026-11-07):** the build spec (SPEC.md) and the first builds: the hub, the shared menu and the three games (Goals A to C).
