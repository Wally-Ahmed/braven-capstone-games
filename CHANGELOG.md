# Changelog

Newest first. v4 to v10 each have a section in [README.md](README.md) and an entry in [SPEC.md](SPEC.md) section 11; v9 is also written up under Game B in SPEC section 6.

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
