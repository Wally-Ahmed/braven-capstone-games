// Game B "First Week Hunt" acceptance (SPEC.md section 6), its hub card and shared menu (section 7),
// plus the section 3 shared checks.
const { test, expect } = require('@playwright/test');
const { watch, expectClean, expectNoHorizontalScroll, expectTapTargets, setNames, expectRosterBounds } = require('./helpers');

const GAME = '/games/first-week-hunt/';
const SLUG = 'first-week-hunt';

async function start(page, names) {
  await setNames(page, names);
  await page.getByTestId('btn-start').click();
}

const banner = page => page.getByTestId('turn-banner');
const unfoundRisk = page => page.locator('[data-testid="tile"][data-risk="true"]:not([data-found]):enabled').first();
const freshDecoy = page => page.locator('[data-testid="tile"][data-risk="false"]:enabled').first();

/** Taps a tile and closes the lesson popover. */
async function tapAndClose(page, tile) {
  await tile.click();
  await expect(page.getByTestId('lesson-popover')).toBeVisible();
  await expect(page.getByTestId('lesson-text')).not.toBeEmpty();
  await page.getByTestId('btn-lesson-ok').click();
  await expect(page.getByTestId('lesson-popover')).toHaveCount(0);
}
const findOne = page => tapAndClose(page, unfoundRisk(page));
const decoyOne = page => tapAndClose(page, freshDecoy(page));

async function boardRows(page) {
  await expect(page.getByTestId('leaderboard')).toBeVisible();
  return page.getByTestId('leaderboard-row').evaluateAll(rows => rows.map(r => ({
    name: r.querySelector('[data-testid="leaderboard-name"]').textContent,
    score: Number(r.querySelector('[data-testid="leaderboard-score"]').textContent)
  })));
}
const scores = page => page.evaluate(() => window.FirstWeekHunt.state.players.map(p => p.score));

test('office has 8 data-risk="true" and at least 6 data-risk="false" tiles, Northbridge only', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME);
  await start(page, ['A', 'B']);
  await expect(page.getByTestId('scene')).toBeVisible();
  await expect(page.locator('[data-testid="tile"][data-risk="true"]')).toHaveCount(8);
  expect(await page.locator('[data-testid="tile"][data-risk="false"]').count()).toBeGreaterThanOrEqual(6);
  const ids = await page.evaluate(() => window.FirstWeekHunt.TILES.filter(t => t.risk).map(t => t.id).sort());
  expect(ids).toEqual(['laptop', 'mfa', 'post', 'qr', 'sticky', 'tailgate', 'update', 'usb']);
  // every tile maps to one of the 8 Shield categories and has a lesson line
  const ok = await page.evaluate(() => window.FirstWeekHunt.TILES.every(t =>
    ['urgency', 'lookalike', 'credential', 'giftcard', 'attachment', 'mfa', 'oversharing', 'device'].includes(t.category) && t.flag && t.habit));
  expect(ok).toBe(true);
  expect((await page.content()).toLowerCase()).not.toContain('cognizant');
  expectClean(issues);
});

test('setup accepts 2 to 6 names and rejects 1 or 7', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME);
  await expectRosterBounds(page);
  await expect(page.getByTestId('setup-screen')).toBeVisible();
  await start(page, ['A', 'B', 'C', 'D', 'E', 'F']);
  await expect(banner(page)).toContainText("A's turn");
  await expect(page.getByTestId('timer')).toContainText('120');
  expectClean(issues);
});

test('3 players: turn-banner changes on a decoy, not on a find; all 8 found shows 8/8 and 3 sorted rows', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME + '?seed=4');
  await start(page, ['Ava', 'Ben', 'Cy']);
  await expect(banner(page)).toContainText("Ava's turn");
  await findOne(page);                                   // Ava 1 find
  await expect(banner(page)).toContainText("Ava's turn"); // find keeps the turn
  await decoyOne(page);
  await expect(banner(page)).toContainText("Ben's turn"); // decoy passes it
  for (let i = 0; i < 3; i++) { await findOne(page); await expect(banner(page)).toContainText("Ben's turn"); }
  await decoyOne(page);
  await expect(banner(page)).toContainText("Cy's turn");
  for (let i = 0; i < 3; i++) await findOne(page);
  await expect(page.getByTestId('found-progress')).toContainText('7/8');
  await unfoundRisk(page).click();
  await expect(page.getByTestId('btn-lesson-ok')).toContainText('See leaderboard');
  await page.getByTestId('btn-lesson-ok').click();
  await expect(page.getByTestId('found-count')).toContainText('8/8');
  const rows = await boardRows(page);
  expect(rows).toEqual([{ name: 'Cy', score: 600 }, { name: 'Ben', score: 450 }, { name: 'Ava', score: 150 }]);
  for (let i = 1; i < rows.length; i++) expect(rows[i - 1].score).toBeGreaterThanOrEqual(rows[i].score);
  expectClean(issues);
});

test('two decoys in a row show hacked-banner and zero that player\'s score; Shield warns after the first decoy', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME);
  await start(page, ['Ava', 'Ben']);
  await findOne(page); await findOne(page);              // Ava 300
  expect(await scores(page)).toEqual([300, 0]);
  await freshDecoy(page).click();                        // Ava decoy #1
  await expect(page.getByTestId('shield-warning')).toBeVisible();
  await expect(page.getByTestId('shield-warning')).toContainText('One more wrong tap');
  await expect(page.getByTestId('hacked-banner')).toHaveCount(0);
  await page.getByTestId('btn-lesson-ok').click();
  await findOne(page);                                   // Ben 150
  await decoyOne(page);                                  // Ben decoy #1 -> back to Ava
  await expect(banner(page)).toContainText("Ava's turn");
  await freshDecoy(page).click();                        // Ava decoy #2 in a row -> hacked
  await expect(page.getByTestId('hacked-banner')).toBeVisible();
  await expect(page.getByTestId('hacked-banner')).toContainText('hacked');
  expect(await scores(page)).toEqual([0, 150]);
  await page.getByTestId('btn-lesson-ok').click();
  await expect(banner(page)).toContainText("Ben's turn");
  expectClean(issues);
});

test('a find between decoys resets the streak (no hack); Shield counts the stopped mistake', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME);
  await start(page, ['Ava', 'Ben']);
  await decoyOne(page);   // Ava decoy, warned
  await decoyOne(page);   // Ben decoy, warned
  await findOne(page);    // Ava find after warning -> streak reset, stopped 1
  await freshDecoy(page).click();
  await expect(page.getByTestId('hacked-banner')).toHaveCount(0);
  await page.getByTestId('btn-lesson-ok').click();
  expect(await page.evaluate(() => window.FirstWeekHunt.Shield.stopped[0])).toBe(1);
  expectClean(issues);
});

test('hint-btn highlights one unfound risk, once per player', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME + '?seed=9');
  await start(page, ['Ava', 'Ben']);
  await findOne(page);
  await page.getByTestId('hint-btn').click();
  const hinted = page.locator('[data-testid="tile"][data-hinted="true"]');
  await expect(hinted).toHaveCount(1);
  await expect(hinted).toHaveAttribute('data-risk', 'true');
  await expect(hinted).not.toHaveAttribute('data-found', 'true');
  await expect(page.getByTestId('agent-hint')).toBeVisible();
  expect(await scores(page)).toEqual([100, 0]);          // 150 - 50
  await expect(page.getByTestId('hint-btn')).toBeDisabled();
  await tapAndClose(page, hinted);                       // the hinted tile is a real risk
  await expect(page.locator('[data-testid="tile"][data-hinted="true"]')).toHaveCount(0);
  await expect(page.getByTestId('hint-btn')).toBeDisabled(); // still Ava, already used
  await decoyOne(page);                                  // -> Ben
  await expect(page.getByTestId('hint-btn')).toBeEnabled();
  await page.getByTestId('hint-btn').click();
  await expect(page.locator('[data-testid="tile"][data-hinted="true"][data-risk="true"]')).toHaveCount(1);
  await expect(page.getByTestId('hint-btn')).toBeDisabled();
  await decoyOne(page);                                  // -> Ava
  await expect(banner(page)).toContainText("Ava's turn");
  await expect(page.getByTestId('hint-btn')).toBeDisabled();
  expect(await page.evaluate(() => window.FirstWeekHunt.state.players.map(p => p.hintUsed))).toEqual([true, true]);
  expectClean(issues);
});

test('?shield=off: no hint and no decoy warning', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME + '?shield=off');
  await start(page, ['Ava', 'Ben']);
  await expect(page.getByTestId('hint-btn')).toBeDisabled();
  await freshDecoy(page).click();
  await expect(page.getByTestId('lesson-popover')).toBeVisible();
  await expect(page.getByTestId('shield-warning')).toHaveCount(0);
  expectClean(issues);
});

test('?fast=1 sets the timer to 3 s and results appear', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME + '?fast=1');
  await start(page, ['Ava', 'Ben', 'Cy']);
  await expect(page.getByTestId('timer')).toHaveAttribute('data-seconds', '3');
  await findOne(page);
  await expect(page.getByTestId('leaderboard')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('end-reason')).toContainText('Time is up');
  await expect(page.getByTestId('found-count')).toContainText('1/8');
  const rows = await boardRows(page);
  expect(rows.length).toBe(3);
  expect(rows[0]).toEqual({ name: 'Ava', score: 150 });
  expectClean(issues);
});

test('debrief lists two weakest categories per player; copy results; play again returns to setup', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME + '?seed=2');
  await start(page, ['Ava', 'Ben']);
  const decoyCat = await freshDecoy(page).getAttribute('data-tile-id').then(id =>
    page.evaluate(i => window.FirstWeekHunt.TILES.find(t => t.id === i).category, id));
  await decoyOne(page);                                  // Ava misses decoyCat
  while (await unfoundRisk(page).count()) {
    await unfoundRisk(page).click();
    await page.getByTestId('btn-lesson-ok').click();
  }
  await expect(page.getByTestId('found-count')).toContainText('8/8');
  await page.getByTestId('btn-debrief').click();
  await expect(page.getByTestId('debrief')).toBeVisible();
  const players = page.getByTestId('debrief-player');
  await expect(players).toHaveCount(2);
  for (let i = 0; i < 2; i++) await expect(players.nth(i).getByTestId('debrief-weak')).toHaveCount(2);
  await expect(page.locator('[data-testid="debrief-player"][data-player="Ava"] [data-testid="debrief-weak"]').first()).toHaveAttribute('data-category', decoyCat);
  await expect(page.getByTestId('shield-stopped-total')).toContainText('Shield stopped');
  await page.getByTestId('btn-copy-results').click();
  await expect(page.getByTestId('results-text')).toContainText('Ben: 1200');
  await page.getByTestId('btn-play-again').click();
  await expect(page.getByTestId('setup-screen')).toBeVisible();
  expectClean(issues);
});

test('shared checks on every screen: no horizontal scroll at 375x667 and 360x640, buttons >= 44 px', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  for (const vp of [{ width: 375, height: 667 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(vp);
    await page.goto(GAME);
    const check = async () => { await expectNoHorizontalScroll(page); await expectTapTargets(page); };
    await check();                                               // setup
    await start(page, ['Northbridge Night Owls With A Long Name', 'B']);
    await check();                                               // scene
    await page.getByTestId('hint-btn').click();
    await check();                                               // hint
    await unfoundRisk(page).click();
    await check();                                               // lesson popover
    await page.getByTestId('btn-lesson-ok').click();
    await freshDecoy(page).click(); await page.getByTestId('btn-lesson-ok').click();
    await freshDecoy(page).click(); await page.getByTestId('btn-lesson-ok').click();
    await freshDecoy(page).click();
    await expect(page.getByTestId('hacked-banner')).toBeVisible();
    await check();                                               // hacked
    await page.getByTestId('btn-lesson-ok').click();
    while (await unfoundRisk(page).count()) { await unfoundRisk(page).click(); await page.getByTestId('btn-lesson-ok').click(); }
    await check();                                               // leaderboard
    await page.getByTestId('btn-debrief').click();
    await check();                                               // debrief
  }
  expectClean(issues);
});

test.describe('hub card and shared menu for First Week Hunt', () => {
  test('hub lists First Week Hunt as the second GAMES entry with name, pitch, players and minutes', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.goto('/');
    const games = await page.evaluate(() => GAMES);
    expect(games[1].slug).toBe(SLUG);
    const card = page.locator(`[data-testid="game-card"][data-slug="${SLUG}"]`);
    await expect(card).toHaveCount(1);
    await expect(card.getByTestId('game-name')).toHaveText('First Week Hunt');
    await expect(card.getByTestId('game-pitch')).toHaveText(games[1].pitch);
    await expect(card.getByTestId('game-players')).toContainText('2 to 6');
    await expect(card.getByTestId('game-minutes')).toContainText('about 3');
    expectClean(issues);
  });

  for (const vp of [{ width: 360, height: 640 }, { width: 1280, height: 800 }]) {
    test(`play-btn loads the game; menu-btn visible at ${vp.width}x${vp.height}, no horizontal scroll`, async ({ page, baseURL }) => {
      const issues = watch(page, baseURL);
      await page.setViewportSize(vp);
      await page.goto('/');
      await page.locator(`[data-testid="game-card"][data-slug="${SLUG}"]`).getByTestId('play-btn').click();
      await expect(page).toHaveURL(new RegExp(GAME + '$'));
      await expect(page.getByTestId('setup-screen')).toBeVisible();
      await expect(page.getByTestId('menu-btn')).toBeVisible();
      await expectNoHorizontalScroll(page);
      await page.getByTestId('menu-btn').click();
      await expect(page.getByTestId('menu-panel')).toBeVisible();
      await expectNoHorizontalScroll(page);
      expectClean(issues);
    });
  }

  test('menu-game-selection returns to /', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.goto(GAME);
    await page.getByTestId('menu-btn').click();
    await page.getByTestId('menu-game-selection').click();
    await expect(page).toHaveURL(baseURL + '/');
    await expect(page.getByTestId('game-card').first()).toBeVisible();
    expectClean(issues);
  });

  test('menu-restart resets the game to its setup screen', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.goto(GAME);
    await start(page, ['Ava', 'Ben']);
    await findOne(page);
    await expect(page.getByTestId('scene-screen')).toBeVisible();
    await page.getByTestId('menu-btn').click();
    await page.getByTestId('menu-restart').click();
    await expect(page.getByTestId('setup-screen')).toBeVisible();
    await expect(page.getByTestId('menu-panel')).toBeHidden();
    const s = await page.evaluate(() => ({ phase: window.FirstWeekHunt.state.phase, found: window.FirstWeekHunt.state.found.length }));
    expect(s).toEqual({ phase: 'setup', found: 0 });
    expectClean(issues);
  });

  test('menu-shield toggles Shield and its label shows the state', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.goto(GAME);
    await start(page, ['Ava', 'Ben']);
    await page.getByTestId('menu-btn').click();
    const btn = page.getByTestId('menu-shield');
    await expect(btn).toHaveText(/Shield: on/);
    await btn.click();
    await expect(btn).toHaveText(/Shield: off/);
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => window.FirstWeekHunt.Shield.mode)).toBe('off');
    await expect(page.getByTestId('shield-status')).toContainText('off');
    await expect(page.getByTestId('hint-btn')).toBeDisabled();
    await btn.click();
    await expect(btn).toHaveText(/Shield: on/);
    expect(await page.evaluate(() => window.FirstWeekHunt.Shield.mode)).toBe('nudge');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('hint-btn')).toBeEnabled();
    await page.goto(GAME + '?shield=off');
    await page.getByTestId('menu-btn').click();
    await expect(page.getByTestId('menu-shield')).toHaveText(/Shield: off/);
    expectClean(issues);
  });

  test('menu-howto opens rules text; Esc closes menu-panel', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.goto(GAME);
    await page.getByTestId('menu-btn').click();
    await expect(page.getByTestId('menu-howto-text')).toBeHidden();
    await page.getByTestId('menu-howto').click();
    await expect(page.getByTestId('menu-howto-text')).toBeVisible();
    await expect(page.getByTestId('menu-howto-text')).toContainText('hacked');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('menu-panel')).toBeHidden();
    expectClean(issues);
  });

  test('menu buttons are >= 44 px tall and reachable by keyboard (Tab, Enter)', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(GAME);
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('menu-btn')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('menu-panel')).toBeVisible();
    for (const id of ['menu-game-selection', 'menu-restart', 'menu-shield', 'menu-howto', 'menu-close']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box.height, id).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByTestId('menu-game-selection')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('menu-restart')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('menu-shield')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('menu-shield')).toHaveText(/Shield: off/);
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('menu-fullscreen')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('menu-howto')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('menu-howto-text')).toBeVisible();
    await expectTapTargets(page);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('menu-panel')).toBeHidden();
    await expect(page.getByTestId('menu-btn')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(baseURL + '/');
    expectClean(issues);
  });
});

// 11/10 "more interactive": Fix it! choices after a find, a hot-streak banner, and a 20 s shot clock per turn.
test('Fix it: after a find the finder picks the safe fix for +50 (wrong pick: no points, shows the right fix); found spots show fixed', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto(GAME + '?seed=5');
  await setNames(page, ['Ava', 'Ben']);
  await page.getByTestId('btn-start').click();
  const risks = await page.evaluate(() => window.FirstWeekHunt.TILES.filter(t => t.risk).map(t => t.id));
  await page.locator(`[data-tile-id="${risks[0]}"]`).click();
  await expect(page.getByTestId('fix-option')).toHaveCount(3);
  await expect(page.getByTestId('btn-lesson-ok')).toBeVisible(); // optional: you can skip it
  const right = await page.evaluate(id => window.FirstWeekHunt.state.popover.fixOrder.indexOf(0), risks[0]);
  await page.getByTestId('fix-option').nth(right).click();
  await expect(page.getByTestId('fix-result')).toHaveAttribute('data-correct', 'true');
  expect(await scores(page)).toEqual([200, 0]);
  await page.getByTestId('btn-lesson-ok').click();
  await expect(page.locator(`[data-tile-id="${risks[0]}"]`)).toContainText('fixed');
  await page.locator(`[data-tile-id="${risks[1]}"]`).click();
  await expect(page.getByTestId('run-banner')).toContainText('2 risks in a row');
  const wrong = await page.evaluate(() => window.FirstWeekHunt.state.popover.fixOrder.indexOf(1));
  await page.getByTestId('fix-option').nth(wrong).click();
  await expect(page.getByTestId('fix-result')).toHaveAttribute('data-correct', 'false');
  await expect(page.getByTestId('fix-result')).toContainText('The safe fix');
  expect(await scores(page)).toEqual([350, 0]);
  await expectTapTargets(page);
  expectClean(issues);
});

test('shot clock: 20 s per turn, pauses during a lesson, passes the turn when it runs out; ?turnclock=0 turns it off', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.clock.install();
  await page.goto(GAME + '?seed=5');
  await setNames(page, ['Ava', 'Ben']);
  await page.getByTestId('btn-start').click();
  await expect(page.getByTestId('turn-clock')).toContainText('20 s');
  await page.clock.runFor(8000);
  await expect(page.getByTestId('turn-clock')).toContainText('12 s');
  await page.clock.runFor(13000);
  await expect(banner(page)).toContainText("Ben's turn");
  await expect(page.getByTestId('what-happened')).toContainText('ran out of turn time');
  expect(await scores(page)).toEqual([0, 0]);
  await page.goto(GAME + '?seed=5&turnclock=0');
  await setNames(page, ['Ava', 'Ben']);
  await page.getByTestId('btn-start').click();
  await expect(page.getByTestId('turn-clock')).toHaveCount(0);
  expectClean(issues);
});

// 11/18 rework: the office is one wide illustrated picture (scene.js, window.HuntScene, 2400 x 900 scene units)
// inside a viewport that pans sideways; the 8 risks and 8 decoys are invisible hotspot buttons over the drawn
// objects. A found risk flips to its safe look (svg group class hs-fixed) with Sfx.fix(); a tap on the empty
// office is a gentle miss. Without scene.js the game falls back to labelled chips on a plain floor.
test.describe('I-spy scene (11/18 rework)', () => {
  const PHONE = { width: 390, height: 844 };
  const pan = page => page.evaluate(() => window.FirstWeekHunt.pan());
  const isArt = page => page.evaluate(() => window.FirstWeekHunt.scene() === 'art');
  const tileById = (page, id) => page.locator(`[data-testid="tile"][data-tile-id="${id}"]`);
  const svgSpot = (page, id) => page.locator(`[data-testid="scene-world"] > svg g.hs-spot[data-spot="${id}"]`);
  const skipTutorial = baseURL => ({ cookies: [], origins: [{ origin: new URL(baseURL).origin, localStorage: [{ name: 'nb-tutorial-skip:' + SLUG, value: '1' }] }] });
  /** Polls until the pan position is within 2 px of target (chevrons, keys and the hint scroll smoothly). */
  const panSettles = (page, target, message) =>
    expect.poll(async () => Math.abs((await pan(page)).x - target), { message, timeout: 4000 }).toBeLessThanOrEqual(2);

  /** Counts Sfx.fix / Sfx.miss calls and records what FX.shake shook; the real effects still run. */
  async function spyFeedback(page) {
    await page.evaluate(() => {
      const calls = window.__huntCalls = { fix: 0, miss: 0, shake: [] };
      ['fix', 'miss'].forEach(k => { const orig = window.Sfx[k]; window.Sfx[k] = function () { calls[k]++; return orig.apply(this, arguments); }; });
      const shake = window.FX.shake;
      window.FX.shake = function (el) { calls.shake.push(el && el.getAttribute ? el.getAttribute('data-testid') : null); return shake.apply(this, arguments); };
    });
  }
  const calls = page => page.evaluate(() => window.__huntCalls);

  /** A point on screen inside the office viewport that is on no hotspot and no chevron (elementFromPoint agrees). */
  async function emptySpot(page) {
    const pt = await page.evaluate(() => {
      const r = document.querySelector('[data-testid="scene"]').getBoundingClientRect();
      const blockers = [...document.querySelectorAll('[data-testid="tile"], [data-testid="btn-pan-left"], [data-testid="btn-pan-right"]')]
        .map(e => e.getBoundingClientRect());
      for (let y = Math.max(r.top, 0) + 10; y < Math.min(r.bottom, innerHeight) - 10; y += 7) {
        for (let x = Math.max(r.left, 0) + 10; x < Math.min(r.right, innerWidth) - 10; x += 7) {
          if (blockers.some(b => x > b.left - 6 && x < b.right + 6 && y > b.top - 6 && y < b.bottom + 6)) continue;
          const el = document.elementFromPoint(x, y);
          if (el && el.closest('[data-testid="scene"]') && !el.closest('[data-action], [data-pan], button')) return { x, y };
        }
      }
      return null;
    });
    expect(pt, 'an empty spot in the office viewport').not.toBeNull();
    return pt;
  }

  test('registry: 8 risk + 8 decoy hotspots in the scene world, each >= 44x44 px at 360x640; with the art every spot box fits 2400x900, has its svg group under its hotspot, and no two overlap', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto(GAME);
    await start(page, ['Ava', 'Ben']);
    await expect(page.getByTestId('scene-world')).toBeVisible();
    const inWorld = '[data-testid="scene"] [data-testid="scene-world"] [data-testid="tile"][data-action="tap"]';
    await expect(page.locator(inWorld + '[data-risk="true"]')).toHaveCount(8);
    await expect(page.locator(inWorld + '[data-risk="false"]')).toHaveCount(8);
    const sizes = await page.getByTestId('tile').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.tileId, w: r.width, h: r.height }; }));
    expect(sizes).toHaveLength(16);
    expect(sizes.filter(s => s.w < 44 || s.h < 44), 'hotspots under 44x44 px').toEqual([]);
    const mode = await page.evaluate(() => window.FirstWeekHunt.scene());
    expect(['art', 'fallback']).toContain(mode);
    if (await page.evaluate(() => typeof window.HuntScene !== 'undefined')) expect(mode).toBe('art');
    if (mode === 'art') {
      const r = await page.evaluate(() => {
        const S = window.HuntScene, ids = window.FirstWeekHunt.TILES.map(t => t.id);
        const svg = document.querySelector('[data-testid="scene-world"] > svg');
        const world = document.querySelector('[data-testid="scene-world"]').getBoundingClientRect();
        const kx = world.width / S.W, ky = world.height / S.H;
        const hot = id => document.querySelector('[data-testid="tile"][data-tile-id="' + id + '"]').getBoundingClientRect();
        const group = id => svg && svg.querySelector('g.hs-spot[data-spot="' + id + '"]');
        return {
          size: [S.W, S.H], svg: !!svg,
          spots: ids.map(id => Object.assign({ id }, S.spots[id] || {})),
          groups: svg ? [...svg.querySelectorAll('.hs-spot')].map(g => g.getAttribute('data-spot')).sort() : [],
          ids: ids.slice().sort(),
          // each hotspot is centred on its spot box (scaled to the world) ...
          offCentre: ids.filter(id => { const b = S.spots[id], h = hot(id); return !b ||
            Math.abs(h.left + h.width / 2 - world.left - (b.x + b.w / 2) * kx) > 2 || Math.abs(h.top + h.height / 2 - world.top - (b.y + b.h / 2) * ky) > 2; }),
          // ... and lies over its drawing
          offArt: ids.filter(id => { const g = group(id); if (!g) return true; const a = g.getBoundingClientRect(), h = hot(id);
            return !(a.left < h.right && h.left < a.right && a.top < h.bottom && h.top < a.bottom); })
        };
      });
      expect(r.size).toEqual([2400, 900]);
      expect(r.svg, 'scene svg inside scene-world').toBe(true);
      const outside = r.spots.filter(b => ![b.x, b.y, b.w, b.h].every(Number.isFinite) || b.w <= 0 || b.h <= 0 ||
        b.x < 0 || b.y < 0 || b.x + b.w > 2400 || b.y + b.h > 900).map(b => b.id);
      expect(outside, 'spot boxes missing or outside 0..2400 x 0..900').toEqual([]);
      expect(r.groups, 'one .hs-spot group per TILES id').toEqual(r.ids);
      const overlaps = [];
      for (let i = 0; i < r.spots.length; i++) for (let j = i + 1; j < r.spots.length; j++) {
        const a = r.spots[i], b = r.spots[j];
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) overlaps.push(a.id + ' / ' + b.id);
      }
      expect(overlaps, 'overlapping spot boxes').toEqual([]);
      expect(r.offCentre, 'hotspots not centred on their spot box').toEqual([]);
      expect(r.offArt, 'hotspots not over their svg group').toEqual([]);
    }
    expectClean(issues);
  });

  test('pan: chevrons (dim at the edges), panTo clamps, ArrowRight, wheel and a mouse drag move the office; the drag opens nothing; no page-level horizontal scroll at 390x844 and 360x640', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.setViewportSize(PHONE);
    await page.goto(GAME);
    await start(page, ['Ava', 'Ben']);
    const p0 = await pan(page);
    expect(p0.max, 'the office is wider than a phone').toBeGreaterThan(0);
    expect(p0.x).toBe(0);
    await expect(page.getByTestId('btn-pan-left')).toHaveClass(/\bedge\b/);
    await expect(page.getByTestId('btn-pan-right')).not.toHaveClass(/\bedge\b/);
    await expectNoHorizontalScroll(page);
    // chevrons: 70% of the viewport width, smooth
    await page.getByTestId('btn-pan-right').click();
    await expect.poll(async () => (await pan(page)).x).toBeGreaterThan(0);
    await panSettles(page, Math.min(p0.max, Math.round(p0.width * 0.7)), 'right chevron pans 70% of the width');
    await expect(page.getByTestId('btn-pan-left')).not.toHaveClass(/\bedge\b/);
    await page.getByTestId('btn-pan-left').click();
    await panSettles(page, 0, 'left chevron pans back');
    // panTo clamps both ways; the chevron at the reached edge dims
    let r = await page.evaluate(() => window.FirstWeekHunt.panTo(999999));
    expect(Math.abs(r.x - r.max)).toBeLessThanOrEqual(1);
    expect(r.max).toBe(p0.max);
    await expect(page.getByTestId('btn-pan-right')).toHaveClass(/\bedge\b/);
    await expectNoHorizontalScroll(page);
    r = await page.evaluate(() => window.FirstWeekHunt.panTo(-5));
    expect(r.x).toBe(0);
    await expect(page.getByTestId('btn-pan-left')).toHaveClass(/\bedge\b/);
    // arrow keys on the focused viewport
    await page.getByTestId('scene').focus();
    await page.keyboard.press('ArrowRight');
    await panSettles(page, Math.min(p0.max, 160), 'ArrowRight pans 160 px');
    await page.keyboard.press('ArrowLeft');
    await panSettles(page, 0, 'ArrowLeft pans back');
    // a plain mouse wheel pans sideways
    const vb = await page.getByTestId('scene').boundingBox();
    await page.mouse.move(vb.x + vb.width / 2, vb.y + vb.height / 2);
    await page.mouse.wheel(0, 200);
    await expect.poll(async () => (await pan(page)).x, { message: 'wheel pans' }).toBeGreaterThan(0);
    // a mouse drag that starts on an object pans the office and is not a tap
    await page.evaluate(() => window.FirstWeekHunt.panTo(0));
    const from = await page.evaluate(() => {
      const vp = document.querySelector('[data-testid="scene"]').getBoundingClientRect(), mid = vp.left + vp.width / 2;
      const c = [...document.querySelectorAll('[data-testid="tile"]')].map(e => { const b = e.getBoundingClientRect(); return { e, x: b.left + b.width / 2, y: b.top + b.height / 2 }; })
        .filter(p => p.x > vp.left + 60 && p.x < vp.right - 60 && p.y > vp.top && p.y < Math.min(vp.bottom, innerHeight) && document.elementFromPoint(p.x, p.y) === p.e)
        .sort((a, b) => Math.abs(a.x - mid) - Math.abs(b.x - mid))[0];
      return c ? { x: c.x, y: c.y, id: c.e.dataset.tileId } : null;
    });
    expect(from, 'a hotspot in view to start the drag on').not.toBeNull();
    await spyFeedback(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 120, from.y, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => (await pan(page)).x, { message: 'the drag pans the office' }).toBeGreaterThanOrEqual(100);
    await page.waitForTimeout(400);
    // the click that ends the drag is neither a tap (no lesson) nor a misclick (no miss sound, no hint line)
    await expect(page.getByTestId('lesson-popover')).toHaveCount(0);
    expect((await calls(page)).miss, 'Sfx.miss after a drag').toBe(0);
    expect(await page.getByTestId('miss-hint').getAttribute('class')).not.toMatch(/\bshow\b/);
    await expect(tileById(page, from.id)).not.toHaveAttribute('data-found', 'true');
    expect(await page.evaluate(() => window.FirstWeekHunt.state.found.length + window.FirstWeekHunt.state.checked.length)).toBe(0);
    // smaller phone: still pannable, still no page-level horizontal scroll
    await page.setViewportSize({ width: 360, height: 640 });
    await expect.poll(async () => (await pan(page)).max).toBeGreaterThan(0);
    await expectNoHorizontalScroll(page);
    await page.evaluate(() => window.FirstWeekHunt.panTo(999999));
    await expectNoHorizontalScroll(page);
    expectClean(issues);
  });

  test('tap a risk: data-found, "✓ fixed" badge, svg group hs-fixed, Sfx.fix once, counter 1/8; the lesson sheet opens with the office and the fixed object in view above it', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.setViewportSize(PHONE);
    await page.goto(GAME + '?seed=3');
    await start(page, ['Ava', 'Ben']);
    await expect(page.getByTestId('found-progress')).toContainText('0/8');
    await spyFeedback(page);
    const id = await unfoundRisk(page).getAttribute('data-tile-id');
    const tile = tileById(page, id);
    const art = await isArt(page);
    if (art) await expect(svgSpot(page, id)).not.toHaveClass(/\bhs-fixed\b/);
    await tile.click();
    await expect(tile).toHaveAttribute('data-found', 'true');
    await expect(tile).toBeDisabled();
    await expect(tile.locator('.hs-badge')).toContainText('fixed');
    await expect(page.getByTestId('found-progress')).toContainText('1/8');
    await expect(page.getByTestId('found-progress')).toContainText('risks fixed');
    if (art) await expect(svgSpot(page, id)).toHaveClass(/\bhs-fixed\b/);
    expect((await calls(page)).fix, 'Sfx.fix calls').toBe(1);
    const sheet = page.getByTestId('lesson-popover');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('data-correct', 'true');
    await expect(page.getByTestId('scene')).toBeVisible();
    // the sheet sits at the bottom: a strip of the office, with the object just fixed, stays visible above it
    await expect.poll(() => page.evaluate(id => {
      const vp = document.querySelector('[data-testid="scene"]').getBoundingClientRect();
      const top = document.querySelector('[data-testid="lesson-popover"]').getBoundingClientRect().top;
      const t = document.querySelector('[data-testid="tile"][data-tile-id="' + id + '"]').getBoundingClientRect();
      const cx = t.left + t.width / 2, cy = t.top + t.height / 2;
      return Math.min(vp.bottom, top) - Math.max(vp.top, 0) >= 80 && cy > 0 && cy < top && cx > vp.left && cx < vp.right;
    }, id), { message: 'office strip and the fixed object above the lesson sheet', timeout: 4000 }).toBe(true);
    await page.getByTestId('btn-lesson-ok').click();
    await expect(sheet).toHaveCount(0);
    await expect(tile).toHaveAttribute('data-found', 'true');          // stays fixed once the sheet closes
    if (art) await expect(svgSpot(page, id)).toHaveClass(/\bhs-fixed\b/);
    expect((await calls(page)).fix, 'no second Sfx.fix on re-render').toBe(1);
    expectClean(issues);
  });

  test('misclick on the empty office: shake, one Sfx.miss and "Nothing risky there" for 1.5 s; no state, turn or pan change', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.setViewportSize(PHONE);
    await page.goto(GAME + '?seed=3');
    await start(page, ['Ava', 'Ben']);
    await spyFeedback(page);
    const snap = () => page.evaluate(() => { const s = window.FirstWeekHunt.state; return JSON.stringify({ phase: s.phase, found: s.found, checked: s.checked,
      current: s.current, turnNo: s.turnNo, hinted: s.hinted, popover: s.popover, players: s.players.map(p => [p.score, p.streak, p.found, p.hintUsed]) }); });
    const before = await snap();
    const x0 = (await pan(page)).x;
    await expect(banner(page)).toHaveAttribute('data-player', 'Ava');
    const pt = await emptySpot(page);
    await page.mouse.click(pt.x, pt.y);
    const hint = page.getByTestId('miss-hint');
    await expect(hint).toHaveClass(/\bshow\b/);
    await expect(hint).toContainText('Nothing risky there');
    expect(await snap()).toBe(before);
    await expect(banner(page)).toHaveAttribute('data-player', 'Ava');
    await expect(banner(page)).toContainText("Ava's turn");
    await expect(page.getByTestId('lesson-popover')).toHaveCount(0);
    const c = await calls(page);
    expect(c.miss, 'Sfx.miss calls').toBe(1);
    expect(c.fix).toBe(0);
    expect(c.shake, 'FX.shake on the viewport').toEqual(['scene']);
    expect((await pan(page)).x).toBe(x0);
    await expect(hint).not.toHaveClass(/\bshow\b/, { timeout: 3000 });  // fades after 1.5 s
    expectClean(issues);
  });

  test('Shield hint pans the hinted object into view (centred, clamped at the edge) and marks its svg group hs-hint; the find clears it', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.setViewportSize(PHONE);
    await page.goto(GAME + '?seed=9');
    await start(page, ['Ava', 'Ben']);
    // leave one risk: the one drawn farthest right, so the hint has to pan to reach it
    const target = await page.evaluate(() => {
      const world = document.querySelector('[data-testid="scene-world"]').getBoundingClientRect();
      return [...document.querySelectorAll('[data-testid="tile"][data-risk="true"]')]
        .map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.tileId, cx: r.left + r.width / 2 - world.left }; })
        .sort((a, b) => b.cx - a.cx)[0];
    });
    for (let i = 0; i < 7; i++) await tapAndClose(page, page.locator(`[data-testid="tile"][data-risk="true"]:not([data-found]):not([data-tile-id="${target.id}"])`).first());
    await expect(page.getByTestId('found-progress')).toContainText('7/8');
    await expect(banner(page)).toContainText("Ava's turn");
    const view = await page.evaluate(() => window.FirstWeekHunt.panTo(0));
    expect(target.cx - view.x, 'the last risk starts out of view').toBeGreaterThan(view.width);
    const art = await isArt(page);
    await page.getByTestId('hint-btn').click();
    const hinted = page.locator('[data-testid="tile"][data-hinted="true"]');
    await expect(hinted).toHaveCount(1);
    await expect(hinted).toHaveAttribute('data-tile-id', target.id);
    await panSettles(page, Math.max(0, Math.min(view.max, Math.round(target.cx - view.width / 2))), 'the hint centres the object');
    const inView = await page.evaluate(id => {
      const vp = document.querySelector('[data-testid="scene"]').getBoundingClientRect();
      const t = document.querySelector('[data-testid="tile"][data-tile-id="' + id + '"]').getBoundingClientRect();
      const cx = t.left + t.width / 2, cy = t.top + t.height / 2;
      return cx > vp.left && cx < vp.right && cy > vp.top && cy < vp.bottom;
    }, target.id);
    expect(inView, 'hinted object centre inside the viewport').toBe(true);
    if (art) await expect(svgSpot(page, target.id)).toHaveClass(/\bhs-hint\b/);
    await hinted.click();
    await expect(tileById(page, target.id)).toHaveAttribute('data-found', 'true');
    await expect(page.locator('[data-testid="tile"][data-hinted="true"]')).toHaveCount(0);
    if (art) {
      await expect(svgSpot(page, target.id)).not.toHaveClass(/\bhs-hint\b/);
      await expect(svgSpot(page, target.id)).toHaveClass(/\bhs-fixed\b/);
    }
    expectClean(issues);
  });

  test('hint-btn pulses after 12 s without a tap; a tap on the office stops it', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.clock.install();
    await page.setViewportSize(PHONE);
    await page.goto(GAME + '?turnclock=0');          // no shot clock, so the turn cannot pass mid-wait
    await start(page, ['Ava', 'Ben']);
    const hb = page.getByTestId('hint-btn');
    await expect(hb).toBeEnabled();
    await expect(hb).not.toHaveClass(/\bpulse\b/);
    await page.clock.runFor(6000);
    await expect(hb).not.toHaveClass(/\bpulse\b/);
    await page.clock.runFor(6500);                   // 12.5 s idle
    await expect(hb).toHaveClass(/\bpulse\b/);
    const pt = await emptySpot(page);
    await page.mouse.click(pt.x, pt.y);              // a misclick counts as activity
    await page.clock.runFor(500);
    await expect(hb).not.toHaveClass(/\bpulse\b/);
    expectClean(issues);
  });

  test('fix all 8: win-screen ("All 8 risks fixed!", 8 win-fix items) above the leaderboard with 8/8; a ?fast=1 time-out shows the leaderboard without it', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.goto(GAME + '?seed=6');
    await start(page, ['Ava', 'Ben']);
    while (await unfoundRisk(page).count()) { await unfoundRisk(page).click(); await page.getByTestId('btn-lesson-ok').click(); }
    const win = page.getByTestId('win-screen');
    await expect(win).toBeVisible();
    await expect(win).toContainText('All 8 risks fixed!');
    await expect(page.getByTestId('win-fixes')).toBeVisible();
    await expect(page.getByTestId('win-fix')).toHaveCount(8);
    await expect(page.getByTestId('leaderboard')).toBeVisible();
    await expect(page.getByTestId('found-count')).toContainText('8/8');
    await expect(page.getByTestId('end-reason')).toContainText('Every risk found');
    await expect(page.getByTestId('btn-debrief')).toBeVisible();
    await expect(page.getByTestId('btn-play-again')).toBeVisible();
    const order = await page.evaluate(() => {
      const w = document.querySelector('[data-testid="win-screen"]'), l = document.querySelector('[data-testid="leaderboard"]');
      return { domBefore: !!(w.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING), above: w.getBoundingClientRect().bottom <= l.getBoundingClientRect().top + 1 };
    });
    expect(order).toEqual({ domBefore: true, above: true });
    if (await page.evaluate(() => typeof window.HuntScene !== 'undefined')) {
      await expect(page.locator('[data-testid="win-screen"] svg g.hs-spot.hs-fixed'), 'the win picture shows all 8 fixed').toHaveCount(8);
    }
    await page.goto(GAME + '?fast=1');
    await start(page, ['Ava', 'Ben']);
    await expect(page.getByTestId('leaderboard')).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId('end-reason')).toContainText('Time is up');
    await expect(page.getByTestId('win-screen')).toHaveCount(0);
    expectClean(issues);
  });

  test('fallback: with scene.js blocked the office is the plain floor, still pannable, and a find still flips and counts', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);         // console errors: only the blocked script may appear (checked below)
    await page.route('**/scene.js', r => r.abort());
    await page.setViewportSize(PHONE);
    await page.goto(GAME);
    await start(page, ['Ava', 'Ben']);
    expect(await page.evaluate(() => typeof window.HuntScene)).toBe('undefined');
    expect(await page.evaluate(() => window.FirstWeekHunt.scene())).toBe('fallback');
    await expect(page.getByTestId('scene-world')).toHaveClass(/\bfallback\b/);
    await expect(page.locator('[data-testid="scene-world"] svg')).toHaveCount(0);
    await expect(page.locator('[data-testid="tile"][data-risk="true"]')).toHaveCount(8);
    await expect(page.locator('[data-testid="tile"][data-risk="false"]')).toHaveCount(8);
    const small = await page.getByTestId('tile').evaluateAll(els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length);
    expect(small, 'fallback chips under 44x44 px').toBe(0);
    expect((await pan(page)).max).toBeGreaterThan(0);
    const id = await unfoundRisk(page).getAttribute('data-tile-id');
    await tapAndClose(page, tileById(page, id));
    await expect(tileById(page, id)).toHaveAttribute('data-found', 'true');
    await expect(tileById(page, id)).toContainText('fixed');
    await expect(page.getByTestId('found-progress')).toContainText('1/8');
    const unexpected = issues.consoleErrors.filter(e => !/Failed to load resource|net::ERR_FAILED/.test(e));
    expect(unexpected, 'page errors / console errors besides the blocked scene.js').toEqual([]);
    expect(issues.external).toEqual([]);
  });

  test('a full round (pan, hint, decoy, all 8 fixes, debrief, play again) makes no request outside the site', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.setViewportSize(PHONE);
    await page.goto(GAME + '?seed=7');
    await start(page, ['Ava', 'Ben', 'Cy']);
    await page.getByTestId('btn-pan-right').click();
    await page.getByTestId('hint-btn').click();
    await expect(page.locator('[data-testid="tile"][data-hinted="true"]')).toHaveCount(1);
    await decoyOne(page);
    while (await unfoundRisk(page).count()) { await unfoundRisk(page).click(); await page.getByTestId('btn-lesson-ok').click(); }
    await expect(page.getByTestId('win-screen')).toBeVisible();
    await page.getByTestId('btn-debrief').click();
    await expect(page.getByTestId('debrief')).toBeVisible();
    await page.getByTestId('btn-play-again').click();
    await expect(page.getByTestId('setup-screen')).toBeVisible();
    expect(issues.external, 'requests outside the site').toEqual([]);
    expectClean(issues);
  });

  test('reduced motion: panning is instant, a find sets data-found within 1 s, and the round still plays to the win screen', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', baseURL, viewport: PHONE, storageState: skipTutorial(baseURL) });
    const page = await ctx.newPage();
    const issues = watch(page, baseURL);
    await page.goto(GAME + '?seed=8');
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    await start(page, ['Ava', 'Ben']);
    const p0 = await pan(page);
    await page.getByTestId('btn-pan-right').click();
    expect(Math.abs((await pan(page)).x - Math.min(p0.max, Math.round(p0.width * 0.7))), 'no smooth scroll').toBeLessThanOrEqual(1);
    const id = await unfoundRisk(page).getAttribute('data-tile-id');
    await tileById(page, id).click();
    await expect(tileById(page, id)).toHaveAttribute('data-found', 'true', { timeout: 1000 });
    if (await isArt(page)) await expect(svgSpot(page, id)).toHaveClass(/\bhs-fixed\b/, { timeout: 1000 });
    await page.getByTestId('btn-lesson-ok').click();
    while (await unfoundRisk(page).count()) { await unfoundRisk(page).click(); await page.getByTestId('btn-lesson-ok').click(); }
    await expect(page.getByTestId('win-screen')).toBeVisible();
    await expect(page.getByTestId('found-count')).toContainText('8/8');
    expectClean(issues);
    await ctx.close();
  });
});
