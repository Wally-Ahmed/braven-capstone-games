// Game D "One Step Ahead" acceptance: games/one-step-ahead/index.html driven through its real buttons.
// day.js as pure functions is covered by tests/one-step-ahead-rules.spec.js; here window.OneStepAhead.state
// and window.AheadDay are only READ, to know which card is up and what the right call is.
// Most runs use ?fast=1&clock=0 (no approach animation, no decision clock).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { watch, expectClean, expectNoHorizontalScroll, expectTapTargets, setNames } = require('./helpers');

const SLUG = 'one-step-ahead';
const GAME = '/games/' + SLUG + '/';
const Q = '?fast=1&clock=0';
const CORE4 = ['mail', 'links', 'files', 'pay'];
const LANES = ['mail', 'links', 'files', 'pay', 'signin', 'cal'];

const tid = (page, id) => page.getByTestId(id);
const S = page => page.evaluate(() => JSON.parse(JSON.stringify(window.OneStepAhead.state)));
const summaryOf = page => page.evaluate(() => {
  const s = window.OneStepAhead.state;
  return window.AheadDay.summary(s.log, s.connections, s.mode, s.order);
});
const inView = loc => loc.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.height > 0; });
const sum = xs => xs.reduce((a, b) => a + b, 0);

async function open(page, query = Q) {
  await page.goto(GAME + query);
  await expect(tid(page, 'setup-screen')).toBeVisible();
}
async function startSolo(page, query = Q) {
  await open(page, query);
  await tid(page, 'btn-start').click();
}
/** Plugs in the given channels on the brief screen, then starts the day. */
async function brief(page, channels) {
  await expect(tid(page, 'brief-screen')).toBeVisible();
  for (const id of channels) {
    await tid(page, 'conn-' + id).click();
    await expect(tid(page, 'conn-' + id)).toHaveAttribute('aria-pressed', 'true');
  }
  await tid(page, 'btn-brief-done').click();
}

/** Waits until the game waits for a player (pass, decide, result, incident) or the day is over. */
const STEP = ['pass', 'decide', 'result', 'incident'].map(s => '[data-testid="day-screen"][data-sub="' + s + '"]').join(', ') + ', [data-testid="debrief"]';
async function waitStep(page) {
  await expect(page.locator(STEP)).toHaveCount(1);
  return page.evaluate(() => { const s = window.OneStepAhead.state; return s.phase === 'day' ? s.sub : s.phase; });
}

/** The card on screen in `decide`, with the answer key read from AheadDay (like inbox-showdown reads its bank). */
async function cardInfo(page) {
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  const info = await page.evaluate(() => {
    const s = window.OneStepAhead.state, D = window.AheadDay, ev = D.eventById(s.cur.id), a = D.assess(ev, s.connections, s.mode);
    return { id: ev.id, kind: ev.kind, truth: ev.truth, channel: ev.channel, connected: s.cur.connected, early: s.cur.early,
      advice: a.advice, sawVerdict: s.cur.sawVerdict, focus: s.players[s.cur.player].focus, player: s.players[s.cur.player].name };
  });
  expect(await tid(page, 'event-card').getAttribute('data-event-id')).toBe(info.id);
  info.clock = (await tid(page, 'hud-clock').textContent()).trim();
  info.progress = (await tid(page, 'hud-progress').textContent()).trim();
  info.banner = await tid(page, 'turn-banner').getAttribute('data-player');
  return info;
}

/** The right call: by hand on a dark lane; verify where Shield is unsure or may be wrong (while focus lasts);
 *  otherwise follow Shield, asking first when it has not spoken yet. */
function rightCall(c) {
  if (!c.connected) return c.truth === 'threat' ? 'stop' : 'allow';
  if (c.kind === 'unsure' || c.kind === 'false-alarm') return c.focus > 0 ? 'verify' : (c.truth === 'threat' ? 'stop' : 'allow');
  return 'follow';
}

/** Makes one call on the card in `decide` and waits for its result card (left on screen).
 *  strategy: 'right' | 'wrong' | 'follow' | 'verify' | 'stop' | 'allow', or a function of the card info returning one. */
async function playCard(page, strategy = 'right') {
  const c = await cardInfo(page);
  let move = typeof strategy === 'function' ? await strategy(c) : strategy;
  if (move === 'right') move = rightCall(c);
  if (move === 'wrong') move = c.truth === 'threat' ? 'allow' : 'stop';
  if (move === 'follow' && !c.sawVerdict) {
    await tid(page, 'btn-ask').click();
    await expect(tid(page, 'btn-follow')).toBeVisible();
    c.asked = true;
  }
  await tid(page, 'btn-' + move).click();
  const card = tid(page, 'result-card');
  await expect(card).toBeVisible();
  expect(await card.getAttribute('data-event-id')).toBe(c.id);
  c.move = move;
  c.bucket = await card.getAttribute('data-bucket');
  c.points = Number(await card.getAttribute('data-points'));
  return c;
}

/** Plays on to the shift report (or until the card `until` is up), passing the screen, making calls and
 *  acknowledging incidents. Returns what happened, in order. */
async function playDay(page, strategy = 'right', { until = null } = {}) {
  const trace = [];
  for (let n = 0; n < 80; n++) {
    const sub = await waitStep(page);
    if (sub === 'debrief') return trace;
    if (sub === 'pass') {
      trace.push({ sub, title: (await tid(page, 'pass-screen').locator('h2').textContent()).trim(), blips: await tid(page, 'blip').count(),
        banner: await tid(page, 'turn-banner').getAttribute('data-player') });
      await tid(page, 'btn-ready').click();
    } else if (sub === 'decide') {
      if (until && (await tid(page, 'event-card').getAttribute('data-event-id')) === until) return trace;
      trace.push({ sub, ...(await playCard(page, strategy)) });
    } else if (sub === 'result') {
      await tid(page, 'btn-next').click();
    } else {
      trace.push({ sub, id: await tid(page, 'incident-card').getAttribute('data-event-id'),
        cost: (await tid(page, 'incident-cost').textContent()).trim(), why: (await tid(page, 'incident-why').textContent()).trim(),
        ok: (await tid(page, 'btn-incident-ok').textContent()).trim() });
      await tid(page, 'btn-incident-ok').click();
    }
  }
  throw new Error('the day did not end');
}
const decides = trace => trace.filter(t => t.sub === 'decide');

/* ------------------------------------------------------------------ 1. solo run to the shift report */

test('solo day: brief 4 channels, 8 right calls, shift report matches AheadDay.summary, rating, Play again', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  const requested = [];
  page.on('request', r => requested.push(r.url()));
  await startSolo(page);
  await expect(tid(page, 'brief-agenda')).toBeVisible();
  await brief(page, CORE4);
  const s0 = await S(page);
  const expectedOrder = await page.evaluate(c => window.AheadDay.schedule(window.AheadDay.eventsFor(1), c, 'nudge').map(r => r.id), CORE4);
  expect(s0.schedule.map(r => r.id)).toEqual(expectedOrder);
  expect(expectedOrder).toEqual(['lunch', 'invoice', 'doclink', 'mfa', 'update', 'pwexpire', 'usb', 'invite']);

  // card 1: the lunch email on a lit lane is normal, so Shield scanned it quietly; Ask, then follow it
  const first = await cardInfo(page);
  expect(first.id).toBe('lunch');
  await expect(tid(page, 'turn-banner')).toContainText('Your call');
  await expect(tid(page, 'event-timer')).toHaveCount(0);            // ?clock=0
  await expect(tid(page, 'shield-quiet')).toBeVisible();
  await expect(tid(page, 'shield-warning')).toHaveCount(0);
  await expect(tid(page, 'btn-follow')).toHaveCount(0);
  await expect(tid(page, 'blip')).toHaveAttribute('data-state', 'cleared');
  await tid(page, 'btn-ask').click();
  await expect(tid(page, 'shield-answer')).toBeVisible();
  await expect(tid(page, 'shield-warning')).toHaveAttribute('data-verdict', 'fine');
  await expect(tid(page, 'btn-ask')).toBeDisabled();
  await expect(tid(page, 'btn-follow')).toHaveAttribute('data-advice', 'allow');
  await tid(page, 'btn-follow').click();
  await expect(tid(page, 'result-card')).toHaveAttribute('data-bucket', 'cleared');
  await expect(tid(page, 'result-card')).toHaveAttribute('data-points', '100');
  await expect(tid(page, 'result-followed')).toBeVisible();
  await expect(tid(page, 'blip')).toHaveAttribute('data-state', 'through');
  await tid(page, 'btn-next').click();

  const trace = await playDay(page, 'right');
  expect(trace.filter(t => t.sub === 'incident')).toEqual([]);
  const cards = [{ ...first, bucket: 'cleared', points: 100 }, ...decides(trace)];
  expect(cards.map(c => c.id)).toEqual(expectedOrder);
  expect(cards.map(c => c.bucket)).toEqual(['cleared', 'early', 'early', 'late', 'cleared', 'early', 'early', 'late']);
  expect(cards.map(c => c.progress)).toEqual(['1/8', '2/8', '3/8', '4/8', '5/8', '6/8', '7/8', '8/8']);
  // the HUD clock shows when each card came up and only moves forward
  const labels = s0.schedule.map(r => r.atLabel);
  expect(cards.map(c => c.clock)).toEqual(labels);
  const mins = await page.evaluate(ls => ls.map(l => window.AheadDay.minuteOf(l)), cards.map(c => c.clock));
  for (let i = 1; i < mins.length; i++) expect(mins[i], cards[i].clock).toBeGreaterThanOrEqual(mins[i - 1]);
  const total = sum(cards.map(c => c.points));
  expect(total).toBe(1000);

  // shift report
  await expect(tid(page, 'debrief')).toBeVisible();
  const s = await summaryOf(page);
  expect([s.early, s.late, s.missed]).toEqual([4, 2, 0]);
  await expect(tid(page, 'stat-early')).toHaveAttribute('data-n', String(s.early));
  await expect(tid(page, 'stat-late')).toHaveAttribute('data-n', String(s.late));
  await expect(tid(page, 'stat-missed')).toHaveAttribute('data-n', String(s.missed));
  await expect(tid(page, 'head-start')).toHaveAttribute('data-min', String(s.headStartMin));
  await expect(tid(page, 'head-start')).toContainText(s.headStart);
  await expect(tid(page, 'debrief-mode')).toContainText('nudge');
  await expect(tid(page, 'trust-line')).toHaveAttribute('data-unsure', '2');
  await expect(tid(page, 'trust-line')).toHaveAttribute('data-verified', '2');
  await expect(tid(page, 'trust-line')).toHaveAttribute('data-blind', '0');
  await expect(tid(page, 'trust-line')).toHaveAttribute('data-overrides', '0');
  await expect(tid(page, 'dark-lane')).toHaveCount(2);              // Sign-ins and Calendar were not connected
  await expect(page.locator('[data-testid="dark-lane"][data-channel="signin"]')).toBeVisible();
  await expect(page.locator('[data-testid="dark-lane"][data-channel="cal"]')).toBeVisible();
  await expect(tid(page, 'broad-callout')).toHaveCount(0);
  await expect(tid(page, 'recap-node')).toHaveCount(8);
  await expect(tid(page, 'takeaways').getByTestId('takeaway')).toHaveCount(3);
  for (const t of ['Connect it', 'Ask it', 'Verify and report']) await expect(tid(page, 'takeaways')).toContainText(t);
  const text = tid(page, 'results-text');
  await expect(text).toContainText('One Step Ahead results (Shield: nudge)');
  await expect(text).toContainText('Stopped ahead of time: 4, caught late: 2, missed: 0');
  await expect(text).toContainText('Head start from Shield: ' + s.headStart);
  await expect(text).toContainText('You: 1000 pts');
  expect(await page.evaluate(() => window.OneStepAhead.resultsText())).toBe((await text.textContent()));
  await tid(page, 'btn-copy-results').click();
  await expect(tid(page, 'btn-copy-results')).toContainText('Copied');
  // no room mode and no narration: this game never loads shared/net.js or shared/narrate.js
  expect(requested.filter(u => /shared\/(net|narrate)\.js/.test(u))).toEqual([]);

  // leaderboard with the solo rating, back to the report, then Play again
  await tid(page, 'btn-leaderboard').click();
  await expect(tid(page, 'leaderboard-screen')).toBeVisible();
  const max = await page.evaluate(() => window.AheadDay.maxScore(window.OneStepAhead.state.order));
  const pct = Math.round(total / max * 100);
  await expect(tid(page, 'solo-rating')).toHaveAttribute('data-percent', String(pct));
  const title = await page.evaluate(p => window.AheadDay.RATINGS.find(r => p >= r.min).title, pct);
  await expect(tid(page, 'solo-rating')).toContainText(title);
  await expect(tid(page, 'winner-banner')).toHaveCount(0);
  await expect(tid(page, 'board-row')).toHaveCount(1);
  await expect(tid(page, 'board-row')).toHaveAttribute('data-score', String(total));
  await tid(page, 'btn-debrief').click();
  await expect(tid(page, 'debrief')).toBeVisible();
  await tid(page, 'btn-leaderboard').click();
  await tid(page, 'btn-play-again').click();
  await expect(tid(page, 'setup-screen')).toBeVisible();
  const after = await S(page);
  expect(after.phase).toBe('setup');
  expect(after.log).toEqual([]);
  expectClean(issues);
});

/* ------------------------------------------------------------------ 2. pass and play */

test('setup: 1 to 6 players offered, 7 not; the first seat becomes Alex at a table; duplicate names refused', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await open(page);
  for (let k = 1; k <= 6; k++) await expect(tid(page, 'roster-count-' + k)).toHaveCount(1);
  await expect(tid(page, 'roster-count-7')).toHaveCount(0);
  await expect(tid(page, 'roster-name')).toHaveText(['You']);
  await tid(page, 'roster-count-2').click();
  await expect(tid(page, 'roster-name').first()).toHaveText('Alex');
  await tid(page, 'roster-count-1').click();
  await expect(tid(page, 'roster-name')).toHaveText(['You']);
  await setNames(page, ['Same', 'same']);
  await tid(page, 'btn-start').click();
  await expect(tid(page, 'setup-error')).toBeVisible();
  await expect(tid(page, 'setup-screen')).toBeVisible();
  expect((await S(page)).phase).toBe('setup');
  expectClean(issues);
});

test('2 players: pass screen and Ready between cards, turns alternate, per-player scores, sorted leaderboard', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await open(page);
  await setNames(page, ['Ana', 'Ben']);
  await tid(page, 'btn-start').click();
  await expect(tid(page, 'brief-screen')).toContainText('the table decides together');
  await brief(page, CORE4);
  // Ana makes the right call every time; Ben lets every threat through
  const trace = await playDay(page, c => c.player === 'Ana' ? 'right' : (c.truth === 'threat' ? 'allow' : 'right'));
  const passes = trace.filter(t => t.sub === 'pass'), cards = decides(trace);
  expect(passes.map(p => p.title)).toEqual(['Ana', 'Ben', 'Ana', 'Ben', 'Ana', 'Ben', 'Ana', 'Ben'].map(n => 'Next call: ' + n));
  expect(passes.every(p => p.blips === 0)).toBe(true);           // no blip while the screen is passed
  expect(cards.map(c => c.banner)).toEqual(['Ana', 'Ben', 'Ana', 'Ben', 'Ana', 'Ben', 'Ana', 'Ben']);
  expect(cards.map(c => c.player)).toEqual(cards.map(c => c.banner));
  // incidents strike by the clock: mfa's (12:40 PM) before update, the invoice's (3:00 PM) before invite;
  // the two still queued after the last card come after its result, earliest first, then the report
  expect(trace.filter(t => t.sub !== 'pass').map(t => t.sub + ':' + t.id)).toEqual([
    'decide:lunch', 'decide:invoice', 'decide:doclink', 'decide:mfa', 'incident:mfa', 'decide:update', 'decide:pwexpire',
    'decide:usb', 'incident:invoice', 'decide:invite', 'incident:invite', 'incident:pwexpire']);
  const incidents = trace.filter(t => t.sub === 'incident');
  expect(incidents.map(i => i.ok)).toEqual(['➡️ Keep going', '➡️ Keep going', '➡️ Keep going', '📋 See the shift report']);
  expect(incidents.map(i => i.id).sort()).toEqual(cards.filter(c => c.bucket === 'missed').map(c => c.id).sort());
  const ana = sum(cards.filter(c => c.player === 'Ana').map(c => c.points));
  const ben = sum(cards.filter(c => c.player === 'Ben').map(c => c.points));
  expect([ana, ben]).toEqual([550, -400]);
  const st = await S(page);
  expect(st.players.map(p => p.score)).toEqual([ana, ben]);
  expect(st.players.map(p => p.focus)).toEqual([0, 2]);         // Ana verified twice, Ben never
  await expect(tid(page, 'debrief')).toBeVisible();
  await expect(tid(page, 'stat-missed')).toHaveAttribute('data-n', '4');
  await tid(page, 'btn-leaderboard').click();
  const rows = tid(page, 'board-row');
  await expect(rows).toHaveCount(2);
  const scores = (await rows.evaluateAll(r => r.map(e => Number(e.getAttribute('data-score')))));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  expect(scores).toEqual([550, -400]);
  await expect(rows.first()).toHaveAttribute('data-player', 'Ana');
  await expect(tid(page, 'board-name')).toHaveText(['Ana', 'Ben']);
  await expect(tid(page, 'board-score')).toHaveText(['550', '-400']);
  await expect(tid(page, 'winner-banner')).toContainText('Ana wins!');
  await expect(tid(page, 'solo-rating')).toHaveCount(0);
  expectClean(issues);
});

/* ------------------------------------------------------------------ 3. the brief decides what Shield sees */

test('Payments connected: the 3:00 PM invoice comes up at 9:40 AM as an early warning; stopping it is early, +150', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await startSolo(page);
  await brief(page, CORE4);
  await playDay(page, 'right', { until: 'invoice' });
  const c = await cardInfo(page);
  expect(c.progress).toBe('2/8');
  expect(c.clock).toBe('9:40 AM');
  expect(await page.evaluate(l => window.AheadDay.minuteOf(l), c.clock)).toBeLessThan(900);
  await expect(tid(page, 'event-card')).toHaveAttribute('data-sub', 'decide');
  await expect(tid(page, 'shield-warning')).toHaveAttribute('data-verdict', 'stop');
  await expect(tid(page, 'shield-confidence')).toHaveAttribute('data-confidence', '97');
  await expect(tid(page, 'shield-reasons').locator('li')).toHaveCount(3);
  await expect(tid(page, 'shield-lead')).toContainText('5 h 20 min');
  await expect(tid(page, 'radar').getByTestId('lane-pay')).toHaveAttribute('data-lit', 'true');
  await expect(tid(page, 'blip')).toHaveAttribute('data-event-id', 'invoice');
  await expect(tid(page, 'blip')).toHaveAttribute('data-state', 'flagged');
  await expect(tid(page, 'dark-note')).toHaveCount(0);
  await expect(tid(page, 'btn-follow')).toHaveAttribute('data-advice', 'stop');
  await tid(page, 'btn-stop').click();
  await expect(tid(page, 'result-card')).toHaveAttribute('data-bucket', 'early');
  await expect(tid(page, 'result-card')).toHaveAttribute('data-points', '150');
  await expect(tid(page, 'result-card')).toHaveAttribute('data-override', 'false');
  await expect(tid(page, 'blip')).toHaveAttribute('data-state', 'stopped');
  await expect(tid(page, 'hud-score')).toHaveAttribute('data-score', '250');
  expectClean(issues);
});

test('Payments dark: the invoice lands at 3:00 PM unseen, Ask says not connected, a stop is late (+75), the report lists Payments', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await startSolo(page);
  await brief(page, ['mail', 'links', 'files', 'signin']);
  await playDay(page, 'right', { until: 'invoice' });
  const c = await cardInfo(page);
  expect(c.clock).toBe('3:00 PM');
  expect(c.connected).toBe(false);
  await expect(tid(page, 'dark-note')).toBeVisible();
  await expect(tid(page, 'dark-note')).toContainText('Payments and invoices is not connected');
  await expect(tid(page, 'shield-warning')).toHaveCount(0);
  await expect(tid(page, 'btn-follow')).toHaveCount(0);
  await expect(tid(page, 'radar').getByTestId('lane-pay')).toHaveAttribute('data-lit', 'false');
  await expect(tid(page, 'blip')).toHaveAttribute('data-state', 'unseen');
  await tid(page, 'btn-ask').click();
  await expect(tid(page, 'shield-answer')).toContainText('I am not connected to Payments and invoices');
  await expect(tid(page, 'shield-warning')).toHaveCount(0);
  await expect(tid(page, 'btn-follow')).toHaveCount(0);
  await tid(page, 'btn-stop').click();
  await expect(tid(page, 'result-card')).toHaveAttribute('data-bucket', 'late');
  await expect(tid(page, 'result-card')).toHaveAttribute('data-points', '75');
  await tid(page, 'btn-next').click();
  await playDay(page, 'right');
  await expect(tid(page, 'debrief')).toBeVisible();
  const pay = page.locator('[data-testid="dark-lane"][data-channel="pay"]');
  await expect(pay).toBeVisible();
  await expect(pay).toContainText('Harbor Supply invoice');
  await expect(pay).toContainText('caught late');
  await expect(tid(page, 'results-text')).toContainText('Not connected: Payments and invoices');
  const s = await summaryOf(page);
  expect(s.dark.map(d => d.channel)).toEqual(['pay', 'cal']);
  await expect(tid(page, 'dark-lane')).toHaveCount(2);
  expectClean(issues);
});

test('brief budget: 4 channels max, a 5th is refused with budget-full; budget-left counts down and back up', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await startSolo(page);
  await expect(tid(page, 'budget-left')).toHaveAttribute('data-left', '4');
  for (const l of LANES) await expect(tid(page, 'brief-radar').getByTestId('lane-' + l)).toHaveAttribute('data-lit', 'false');
  let left = 4;
  for (const id of CORE4) {
    await tid(page, 'conn-' + id).click();
    left--;
    await expect(tid(page, 'budget-left')).toHaveAttribute('data-left', String(left));
    await expect(tid(page, 'conn-' + id)).toHaveAttribute('aria-pressed', 'true');
    await expect(tid(page, 'brief-radar').getByTestId('lane-' + id)).toHaveAttribute('data-lit', 'true');
  }
  await expect(tid(page, 'budget-full')).toHaveCount(0);
  await tid(page, 'conn-signin').click();
  await expect(tid(page, 'budget-full')).toBeVisible();
  await expect(tid(page, 'conn-signin')).toHaveAttribute('aria-pressed', 'false');
  await expect(tid(page, 'budget-left')).toHaveAttribute('data-left', '0');
  await expect(tid(page, 'brief-radar').getByTestId('lane-signin')).toHaveAttribute('data-lit', 'false');
  await tid(page, 'conn-mail').click();
  await expect(tid(page, 'budget-full')).toHaveCount(0);
  await expect(tid(page, 'budget-left')).toHaveAttribute('data-left', '1');
  await expect(tid(page, 'brief-radar').getByTestId('lane-mail')).toHaveAttribute('data-lit', 'false');
  await tid(page, 'conn-signin').click();
  await expect(tid(page, 'conn-signin')).toHaveAttribute('aria-pressed', 'true');
  await expect(tid(page, 'budget-left')).toHaveAttribute('data-left', '0');
  await tid(page, 'btn-brief-done').click();
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  expect((await S(page)).connections).toEqual(['links', 'files', 'pay', 'signin']);
  for (const l of LANES) await expect(tid(page, 'radar').getByTestId('lane-' + l)).toHaveAttribute('data-lit', String(l !== 'mail' && l !== 'cal'));
  expectClean(issues);
});

test('"everything" lights all six lanes, locks the switches, costs 250 at the end and is called out', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await startSolo(page);
  await tid(page, 'conn-mail').click();
  await tid(page, 'conn-everything').click();
  await expect(tid(page, 'conn-everything')).toHaveAttribute('aria-pressed', 'true');
  await expect(tid(page, 'budget-left')).toHaveAttribute('data-override', 'true');
  for (const l of LANES) {
    await expect(tid(page, 'brief-radar').getByTestId('lane-' + l)).toHaveAttribute('data-lit', 'true');
    await expect(tid(page, 'conn-' + l)).toHaveAttribute('aria-disabled', 'true');
    await expect(tid(page, 'conn-' + l)).toHaveAttribute('aria-pressed', String(l === 'mail'));   // the saved picks
  }
  // taps on the locked switches are ignored (force: Playwright treats aria-disabled as not clickable)
  await tid(page, 'conn-links').click({ force: true });
  await tid(page, 'conn-mail').click({ force: true });
  await expect(tid(page, 'conn-links')).toHaveAttribute('aria-pressed', 'false');
  await expect(tid(page, 'conn-mail')).toHaveAttribute('aria-pressed', 'true');
  expect((await S(page)).picks).toEqual(['mail']);
  await tid(page, 'btn-brief-done').click();
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  for (const l of LANES) await expect(tid(page, 'radar').getByTestId('lane-' + l)).toHaveAttribute('data-lit', 'true');
  const trace = await playDay(page, 'right');
  const played = sum(decides(trace).map(c => c.points));
  expect(played).toBe(1150);
  await expect(tid(page, 'debrief')).toBeVisible();
  await expect(tid(page, 'stat-early')).toHaveAttribute('data-n', '6');
  await expect(tid(page, 'broad-callout')).toBeVisible();
  await expect(tid(page, 'broad-callout')).toContainText('-250 points');
  await expect(tid(page, 'dark-none')).toBeVisible();
  await expect(tid(page, 'debrief-mode')).toContainText('over-broad');
  await expect(tid(page, 'results-text')).toContainText('everything on the laptop (over-broad), -250 points');
  await tid(page, 'btn-leaderboard').click();
  await expect(tid(page, 'board-row')).toHaveAttribute('data-score', String(played - 250));
  expectClean(issues);
});

/* ------------------------------------------------------------------ 4. the human stays in charge */

test('not sure: following Shield means verifying (1 focus) and finds the threat; the false alarm followed blindly is blocked, -50', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await startSolo(page);
  await brief(page, CORE4);
  await playDay(page, 'right', { until: 'doclink' });
  await expect(tid(page, 'hud-focus')).toHaveAttribute('data-focus', '3');
  await expect(tid(page, 'shield-warning')).toHaveAttribute('data-verdict', 'careful');
  await expect(tid(page, 'shield-confidence')).toHaveAttribute('data-confidence', '50');
  await expect(tid(page, 'btn-follow')).toHaveAttribute('data-advice', 'verify');
  await expect(tid(page, 'btn-follow')).toContainText('verify');
  await tid(page, 'btn-follow').click();
  const r = tid(page, 'result-card');
  await expect(r).toHaveAttribute('data-bucket', 'early');
  await expect(r).toHaveAttribute('data-points', '150');
  await expect(r).toHaveAttribute('data-blind', 'false');
  await expect(r).toHaveAttribute('data-override', 'false');
  await expect(tid(page, 'verify-finding')).toContainText('Priya never sent it');
  await expect(tid(page, 'hud-focus')).toHaveAttribute('data-focus', '2');
  await tid(page, 'btn-next').click();
  await playDay(page, 'right', { until: 'update' });
  await expect(tid(page, 'shield-warning')).toHaveAttribute('data-verdict', 'careful');
  await expect(tid(page, 'shield-confidence')).toHaveAttribute('data-confidence', '58');
  await expect(tid(page, 'btn-follow')).toHaveAttribute('data-advice', 'stop');
  await tid(page, 'btn-follow').click();
  await expect(r).toHaveAttribute('data-bucket', 'false-block');
  await expect(r).toHaveAttribute('data-points', '-50');
  await expect(r).toHaveAttribute('data-blind', 'true');
  await expect(tid(page, 'result-blind')).toBeVisible();
  await expect(tid(page, 'verify-finding')).toHaveCount(0);
  await expect(tid(page, 'blip')).toHaveAttribute('data-state', 'blocked');
  await expect(tid(page, 'hud-focus')).toHaveAttribute('data-focus', '2');
  await tid(page, 'btn-next').click();
  await playDay(page, 'right');
  await expect(tid(page, 'trust-line')).toHaveAttribute('data-blind', '1');
  expect((await summaryOf(page)).blindFollows).toBe(1);
  expectClean(issues);
});

test('false alarm verified: cleared, +150, the finding shows the real IT update, one focus spent', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await startSolo(page);
  await brief(page, CORE4);
  await playDay(page, 'right', { until: 'update' });
  const before = Number(await tid(page, 'hud-focus').getAttribute('data-focus'));
  expect(before).toBeGreaterThan(0);
  await tid(page, 'btn-verify').click();
  const r = tid(page, 'result-card');
  await expect(r).toHaveAttribute('data-bucket', 'cleared');
  await expect(r).toHaveAttribute('data-points', '150');
  await expect(r).toHaveAttribute('data-blind', 'false');
  await expect(r).toHaveAttribute('data-override', 'false');
  await expect(tid(page, 'verify-finding')).toContainText('This is the real IT update');
  await expect(tid(page, 'hud-focus')).toHaveAttribute('data-focus', String(before - 1));
  await expect(tid(page, 'blip')).toHaveAttribute('data-state', 'through');
  expectClean(issues);
});

test('no focus left: Verify myself and Follow Shield (advice verify) are disabled', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await open(page);
  await setNames(page, ['Ana', 'Ben', 'Cy']);   // 3 players: 1 focus each, 9 cards
  await tid(page, 'btn-start').click();
  const conns = ['mail', 'links', 'pay', 'signin'];
  // the setup this test relies on: Ana gets the unsure link 4th, after the lunch email
  const order = await page.evaluate(c => window.AheadDay.schedule(window.AheadDay.eventsFor(3), c, 'nudge').map(r => r.id), conns);
  expect(order.slice(0, 4)).toEqual(['lunch', 'invoice', 'newphone', 'doclink']);
  await brief(page, conns);
  await playDay(page, c => c.player === 'Ana' ? 'verify' : 'right', { until: 'doclink' });
  const c = await cardInfo(page);
  expect(c.player).toBe('Ana');
  expect(c.focus).toBe(0);
  await expect(tid(page, 'hud-focus')).toHaveAttribute('data-focus', '0');
  await expect(tid(page, 'btn-verify')).toBeDisabled();
  await expect(tid(page, 'btn-follow')).toHaveAttribute('data-advice', 'verify');
  await expect(tid(page, 'btn-follow')).toBeDisabled();
  await expect(tid(page, 'btn-follow')).toContainText('No focus left');
  await tid(page, 'btn-stop').click();                       // the call by hand still works
  await expect(tid(page, 'result-card')).toHaveAttribute('data-bucket', 'early');
  expectClean(issues);
});

/* ------------------------------------------------------------------ 5. overrides and incidents */

test('overrides and incidents: the invoice let through against Shield comes back at 3:00 PM; a dark-lane miss says "not connected"', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await startSolo(page);
  await brief(page, ['mail', 'files', 'pay']);
  const ids = await page.evaluate(() => window.OneStepAhead.state.schedule.map(r => r.id));
  expect(ids).toEqual(['lunch', 'invoice', 'doclink', 'mfa', 'update', 'pwexpire', 'usb', 'invite']);
  await playDay(page, 'right', { until: 'invoice' });
  await tid(page, 'btn-allow').click();
  const r = tid(page, 'result-card');
  await expect(r).toHaveAttribute('data-bucket', 'missed');
  await expect(r).toHaveAttribute('data-points', '-100');
  await expect(r).toHaveAttribute('data-override', 'true');
  await expect(tid(page, 'result-override')).toBeVisible();
  await expect(tid(page, 'blip')).toHaveAttribute('data-state', 'hit');
  await expect(tid(page, 'result-detail')).toHaveText('The 3 PM payment goes out to the new account.');
  await tid(page, 'btn-next').click();
  // doclink on the dark Links lane, let through: its incident (11:30 AM) strikes before the next card (mfa)
  const c = await cardInfo(page);
  expect(c.id).toBe('doclink');
  expect(c.connected).toBe(false);
  await tid(page, 'btn-allow').click();
  await expect(r).toHaveAttribute('data-bucket', 'missed');
  await expect(r).toHaveAttribute('data-override', 'false');
  await tid(page, 'btn-next').click();
  await expect(tid(page, 'incident-card')).toHaveAttribute('data-event-id', 'doclink');
  await expect(tid(page, 'incident-cost')).toHaveText('240 colleagues spammed');
  await expect(tid(page, 'incident-why')).toContainText('Shield was not connected to Links');
  await expect(tid(page, 'hud-clock')).toHaveText('11:30 AM');
  await tid(page, 'btn-incident-ok').click();
  const trace = await playDay(page, 'right');
  const seq = trace.map(t => t.sub + ':' + t.id);
  expect(seq).toEqual(['decide:mfa', 'decide:update', 'decide:pwexpire', 'decide:usb', 'incident:invoice', 'decide:invite']);
  const inc = trace.find(t => t.sub === 'incident');
  expect(inc.cost).toBe('$48,200');
  expect(inc.why).toContain('Shield flagged this at 9:40 AM, 97% sure, and it was overridden');
  await expect(tid(page, 'debrief')).toBeVisible();
  const s = await summaryOf(page);
  expect(s.missed).toBe(2);
  await expect(tid(page, 'stat-missed')).toHaveAttribute('data-n', '2');
  await expect(tid(page, 'trust-line')).toHaveAttribute('data-overrides', String(s.overrides));
  expect(s.overrides).toBe(1);
  expectClean(issues);
});

test('time-out (real 2 s clock): the flagged link goes through and the incident says the clock ran out', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await startSolo(page, '?fast=1&clock=2');
  await brief(page, ['links']);    // doclink comes up 2nd (10:52 AM); its incident (11:30 AM) strikes before mfa (12:15 PM)
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  await expect(tid(page, 'event-card')).toHaveAttribute('data-event-id', 'lunch');
  await tid(page, 'btn-allow').click();                       // the only card played against the real clock
  await expect(tid(page, 'result-card')).toHaveAttribute('data-bucket', 'cleared');
  await tid(page, 'btn-next').click();
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  await expect(tid(page, 'event-card')).toHaveAttribute('data-event-id', 'doclink');
  const timer = tid(page, 'event-timer');
  await expect(timer).toBeVisible();
  expect(Number(await timer.getAttribute('data-left'))).toBeLessThanOrEqual(2);
  await expect(tid(page, 'shield-warning')).toHaveAttribute('data-verdict', 'careful');
  // no click: wait for the clock
  const r = tid(page, 'result-card');
  await expect(r).toHaveAttribute('data-bucket', 'missed', { timeout: 6000 });
  await expect(r).toHaveAttribute('data-points', '-100');
  await expect(r).toHaveAttribute('data-override', 'false');
  await expect(r).toContainText('ran out of time');
  await expect(tid(page, 'result-detail')).toHaveText('You opened it and typed your password into a fake sign-in page.');
  expect((await S(page)).log.at(-1).action).toBe('timeout');
  await tid(page, 'btn-next').click();
  await expect(tid(page, 'incident-card')).toHaveAttribute('data-event-id', 'doclink');
  await expect(tid(page, 'incident-why')).toContainText('the clock ran out');
  expectClean(issues);
});

test('a card that just appeared ignores Next for 350 ms for people (not automated browsers)', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true }); });
  await page.clock.install();
  await startSolo(page);
  await brief(page, ['pay']);
  await page.clock.runFor(50);
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  await tid(page, 'btn-allow').click();
  await expect(tid(page, 'result-card')).toBeVisible();
  await tid(page, 'btn-next').click();                        // the tail of a double tap: ignored
  expect((await S(page)).sub).toBe('result');
  await page.clock.runFor(400);
  await tid(page, 'btn-next').click();
  await page.clock.runFor(50);
  await expect(tid(page, 'event-card')).toHaveAttribute('data-event-id', 'invoice');
  expectClean(issues);
});

/* ------------------------------------------------------------------ 6. Shield off / coach / menu toggle */

test('?shield=off: no brief, every lane dark, no Ask or Follow, stops are late, the report says Shield was off', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await open(page, '?shield=off&fast=1&clock=0');
  await expect(tid(page, 'shield-mode')).toContainText('off');
  await tid(page, 'btn-start').click();
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  await expect(tid(page, 'brief-screen')).toHaveCount(0);
  for (const l of LANES) await expect(tid(page, 'radar').getByTestId('lane-' + l)).toHaveAttribute('data-lit', 'false');
  const trace = await playDay(page, async c => {
    await expect(tid(page, 'btn-ask')).toHaveCount(0);
    await expect(tid(page, 'btn-follow')).toHaveCount(0);
    await expect(tid(page, 'shield-warning')).toHaveCount(0);
    await expect(tid(page, 'dark-note')).toContainText('Shield is off today');
    return 'right';
  });
  const cards = decides(trace);
  expect(cards.length).toBe(8);
  expect(cards.filter(c => c.truth === 'threat').every(c => c.bucket === 'late' && c.points === 75)).toBe(true);
  await expect(tid(page, 'debrief')).toBeVisible();
  await expect(tid(page, 'shield-off-note')).toBeVisible();
  await expect(tid(page, 'debrief-mode')).toContainText('Shield: off');
  await expect(tid(page, 'stat-early')).toHaveAttribute('data-n', '0');
  await expect(tid(page, 'stat-late')).toHaveAttribute('data-n', '6');
  await expect(tid(page, 'stat-missed')).toHaveAttribute('data-n', '0');
  await expect(tid(page, 'head-start')).toHaveAttribute('data-min', '0');
  await expect(tid(page, 'dark-lane')).toHaveCount(6);
  await expect(tid(page, 'trust-line')).toContainText('Shield was off');
  await expect(tid(page, 'results-text')).toContainText('(Shield: off)');
  await expect(tid(page, 'results-text')).toContainText('Connected: Shield was off');
  expectClean(issues);
});

test('?shield=coach: the answer and a coach tip show without asking; Ask shows as answered', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await open(page, '?shield=coach&fast=1&clock=0');
  await expect(tid(page, 'shield-mode')).toContainText('coach');
  await tid(page, 'btn-start').click();
  await brief(page, CORE4);
  // lunch: a normal item on a lit lane still shows Shield's verdict in coach mode
  await cardInfo(page);
  await expect(tid(page, 'shield-answer')).toBeVisible();
  await expect(tid(page, 'coach-tip')).toBeVisible();
  await expect(tid(page, 'shield-warning')).toHaveAttribute('data-verdict', 'fine');
  await expect(tid(page, 'btn-ask')).toBeDisabled();
  await expect(tid(page, 'btn-ask')).toContainText('Shield answered');
  await expect(tid(page, 'btn-follow')).toHaveAttribute('data-advice', 'allow');
  await tid(page, 'btn-follow').click();
  await expect(tid(page, 'result-card')).toHaveAttribute('data-points', '100');
  await tid(page, 'btn-next').click();
  await expect(tid(page, 'coach-tip')).toBeVisible();          // the invoice
  await expect(tid(page, 'shield-answer')).toBeVisible();
  await playDay(page, 'right', { until: 'mfa' });
  // a dark lane: Shield says it is not connected, no coach tip, nothing to follow
  await expect(tid(page, 'shield-answer')).toContainText('not connected to Sign-ins');
  await expect(tid(page, 'coach-tip')).toHaveCount(0);
  await expect(tid(page, 'btn-follow')).toHaveCount(0);
  expectClean(issues);
});

test('Menu > Shield toggles the mode and its label; toggling mid-day goes back to setup', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await open(page);
  await expect(tid(page, 'shield-mode')).toHaveAttribute('data-mode', 'nudge');
  await tid(page, 'menu-btn').click();
  const btn = tid(page, 'menu-shield');
  await expect(btn).toHaveText(/Shield: on/);
  await btn.click();
  await expect(btn).toHaveText(/Shield: off/);
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  await expect(tid(page, 'shield-mode')).toHaveAttribute('data-mode', 'off');
  await expect(tid(page, 'shield-mode')).toContainText('Shield: off');
  expect(await page.evaluate(() => window.OneStepAhead.Shield.mode)).toBe('off');
  await btn.click();
  await expect(btn).toHaveText(/Shield: on/);
  await expect(tid(page, 'shield-mode')).toContainText('Shield: nudge');
  await page.keyboard.press('Escape');
  await expect(tid(page, 'menu-panel')).toBeHidden();
  // mid-day
  await tid(page, 'btn-start').click();
  await brief(page, ['pay']);
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  await tid(page, 'menu-btn').click();
  await tid(page, 'menu-shield').click();
  await expect(tid(page, 'menu-shield')).toHaveText(/Shield: off/);
  await expect(tid(page, 'setup-screen')).toBeAttached();
  expect((await S(page)).phase).toBe('setup');
  await page.keyboard.press('Escape');
  await expect(tid(page, 'setup-screen')).toBeVisible();
  await expect(tid(page, 'shield-mode')).toHaveAttribute('data-mode', 'off');
  await tid(page, 'btn-start').click();                     // off: the brief is skipped
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  expect((await S(page)).mode).toBe('off');
  expectClean(issues);
});

/* ------------------------------------------------------------------ 7. layout */

for (const vp of [{ width: 360, height: 640 }, { width: 375, height: 667 }, { width: 390, height: 844 }]) {
  test(`layout at ${vp.width}x${vp.height}: no horizontal scroll, 44 px buttons on every screen, actions on screen while deciding`, async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.setViewportSize(vp);
    const check = async (where) => {
      await test.step(where, async () => { await expectNoHorizontalScroll(page); await expectTapTargets(page); });
    };
    await open(page);
    await check('setup');
    await tid(page, 'btn-start').click();
    await expect(tid(page, 'brief-screen')).toBeVisible();
    await check('brief');
    await brief(page, ['links', 'signin']);
    await playCard(page, 'right');                            // lunch, dark lane
    await tid(page, 'btn-next').click();
    const c = await cardInfo(page);                           // doclink: Shield's warning is up
    expect(c.id).toBe('doclink');
    await expect(tid(page, 'shield-warning')).toBeVisible();
    await check('decide with a warning');
    for (const id of ['btn-ask', 'btn-follow', 'btn-verify', 'btn-stop', 'btn-allow']) expect(await inView(tid(page, id)), id).toBe(true);
    await tid(page, 'btn-verify').click();
    await expect(tid(page, 'result-card')).toBeVisible();
    await check('result');
    await expect(tid(page, 'btn-next')).toBeVisible();
    expect(await inView(tid(page, 'btn-next')), 'btn-next').toBe(true);
    await tid(page, 'btn-next').click();
    await playCard(page, 'allow');                            // mfa let through: its incident is next
    await tid(page, 'btn-next').click();
    await expect(tid(page, 'incident-card')).toBeVisible();
    await check('incident');
    expect(await inView(tid(page, 'btn-incident-ok')), 'btn-incident-ok').toBe(true);
    await tid(page, 'btn-incident-ok').click();
    await playDay(page, 'right');
    await check('report');
    await tid(page, 'btn-leaderboard').click();
    await expect(tid(page, 'leaderboard-screen')).toBeVisible();
    await check('leaderboard');
    expectClean(issues);
  });
}

test('desktop 1280x800: the page is the centred 430 px portrait column and the menu button shows', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  const f = await page.evaluate(() => { const r = document.body.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  expect(f.w).toBeLessThanOrEqual(430);
  expect(f.w).toBeGreaterThan(300);
  expect(Math.abs(f.x - (1280 - f.w) / 2)).toBeLessThanOrEqual(2);
  expect(f.y).toBe(0);
  expect(f.h).toBeGreaterThanOrEqual(799);
  expect((await page.locator('#app').boundingBox()).width).toBeLessThanOrEqual(430);
  await expect(tid(page, 'menu-btn')).toBeVisible();
  await tid(page, 'btn-start').click();
  await brief(page, ['pay']);
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  expect((await page.locator('#app').boundingBox()).width).toBeLessThanOrEqual(430);
  await expectNoHorizontalScroll(page);
  expectClean(issues);
});

/* ------------------------------------------------------------------ 8. hub card and shared menu */

test('hub card: name, goal, pitch, 1 to 6 players, one-shared-screen chip, no Host button; Play opens the game', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.goto('/');
  const card = page.locator('[data-testid="game-card"][data-slug="' + SLUG + '"]');
  await expect(card).toHaveCount(1);
  const g = await page.evaluate(s => GAMES.find(x => x.slug === s), SLUG);
  await expect(card.getByTestId('game-name')).toHaveText('One Step Ahead');
  await expect(card.getByTestId('game-goal')).toContainText(g.goal);
  await expect(card.getByTestId('game-pitch')).toHaveText(g.pitch);
  await expect(card.getByTestId('game-players')).toContainText('1 to 6');
  await expect(card.getByTestId('game-mode')).toBeVisible();
  await expect(card.getByTestId('host-btn')).toHaveCount(0);
  await card.getByTestId('play-btn').click();
  await expect(page).toHaveURL(new RegExp(GAME + '$'));
  await expect(tid(page, 'setup-screen')).toBeVisible();
  await expect(tid(page, 'menu-title')).toContainText('One Step Ahead');
  await expect(tid(page, 'game-goal')).toBeVisible();
  expect((await page.content()).toLowerCase()).not.toContain('cognizant');
  expectClean(issues);
});

test('menu-game-selection returns to the hub', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await open(page);
  await tid(page, 'menu-btn').click();
  await tid(page, 'menu-game-selection').click();
  await expect(page).toHaveURL(baseURL + '/');
  await expect(tid(page, 'game-card').first()).toBeVisible();
  expectClean(issues);
});

test('the decision clock waits while the menu is open; menu-restart mid-day returns to setup and no timer fires after', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await page.clock.install();
  await startSolo(page, '?fast=1');                          // the default 20 s clock
  await brief(page, ['pay']);
  await page.clock.runFor(50);
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  await expect(tid(page, 'event-timer')).toBeVisible();
  // the menu is open: 30 s pass, the card is still waiting
  await tid(page, 'menu-btn').click();
  await expect(tid(page, 'menu-panel')).toBeVisible();
  await page.clock.runFor(30000);
  expect((await S(page)).sub).toBe('decide');
  await page.keyboard.press('Escape');
  await expect(tid(page, 'menu-panel')).toBeHidden();
  expect((await S(page)).sub).toBe('decide');
  // closed: the clock runs out (the lunch email left hanging)
  await page.clock.runFor(21000);
  await expect(tid(page, 'result-card')).toHaveAttribute('data-bucket', 'idle');
  await tid(page, 'btn-next').click();
  await page.clock.runFor(50);
  await expect(page.locator('[data-testid="day-screen"][data-sub="decide"]')).toBeVisible();
  await tid(page, 'menu-btn').click();
  await tid(page, 'menu-restart').click();
  await expect(tid(page, 'setup-screen')).toBeVisible();
  await expect(tid(page, 'menu-panel')).toBeHidden();
  await page.clock.runFor(60000);
  await expect(tid(page, 'setup-screen')).toBeVisible();
  const s = await S(page);
  expect(s.phase).toBe('setup');
  expect(s.cur).toBeNull();
  expect(s.log).toEqual([]);
  expectClean(issues);
});

test('menu-howto shows the rules text; Esc closes the panel', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  await open(page);
  await tid(page, 'menu-btn').click();
  await expect(tid(page, 'menu-howto-text')).toBeHidden();
  await tid(page, 'menu-howto').click();
  await expect(tid(page, 'menu-howto-text')).toBeVisible();
  await expect(tid(page, 'menu-howto-text')).toContainText('Brief your agent');
  await expect(tid(page, 'menu-howto-text')).toContainText('Verify myself');
  await page.keyboard.press('Escape');
  await expect(tid(page, 'menu-panel')).toBeHidden();
  expectClean(issues);
});

/* ------------------------------------------------------------------ 9. tutorial (captions only) */

test.describe('tutorial', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  const steps = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'shared', 'narration', SLUG, 'script.json'), 'utf8')).steps;
  const overlay = page => tid(page, 'tutorial-overlay');
  async function spySpeech(page) {
    await page.addInitScript(() => {
      window.__spoken = [];
      if (window.speechSynthesis) window.speechSynthesis.speak = u => { window.__spoken.push(u.text); };
    });
  }
  const spoken = page => page.evaluate(() => window.__spoken.slice());

  test('opens on first load, shows every caption in order, speaks nothing, no voice button; Skip closes it', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await spySpeech(page);
    await page.goto(GAME);
    await expect(overlay(page)).toBeVisible();
    await expect(tid(page, 'tutorial-mute')).toBeHidden();
    for (let i = 0; i < steps.length; i++) {
      await expect(tid(page, 'tutorial-progress')).toHaveText('Step ' + (i + 1) + ' of ' + steps.length);
      await expect(tid(page, 'tutorial-caption')).toContainText(steps[i].title);
      await expect(tid(page, 'tutorial-caption')).toContainText(steps[i].text);
      if (i < steps.length - 1) await tid(page, 'tutorial-next').click();
    }
    await expect(tid(page, 'tutorial-next')).toHaveAttribute('data-last', 'true');
    expect(await spoken(page)).toEqual([]);
    await tid(page, 'tutorial-skip').click();
    await expect(overlay(page)).toBeHidden();
    await expect(tid(page, 'setup-screen')).toBeVisible();
    expect(await spoken(page)).toEqual([]);
    expectClean(issues);
  });

  test('?tutorial=1 forces it past "skip next time"; the setup How to play button reopens it', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await page.goto(GAME);
    await expect(overlay(page)).toBeVisible();
    await tid(page, 'tutorial-remember').check();
    await tid(page, 'tutorial-skip').click();
    expect(await page.evaluate(s => localStorage.getItem('nb-tutorial-skip:' + s), SLUG)).toBe('1');
    await page.reload();
    await page.waitForFunction(() => window.Tutorial && window.Tutorial.loaded());
    await expect(overlay(page)).toHaveCount(0);
    await page.goto(GAME + '?tutorial=1');
    await expect(overlay(page)).toBeVisible();
    await expect(tid(page, 'tutorial-progress')).toHaveText(/^Step 1 of/);
    await tid(page, 'tutorial-skip').click();
    await expect(overlay(page)).toBeHidden();
    await tid(page, 'btn-howto').click();
    await expect(overlay(page)).toBeVisible();
    await expect(tid(page, 'tutorial-progress')).toHaveText(/^Step 1 of/);
    expectClean(issues);
  });

  test('?voice=mixed still reads the captions with the browser voice', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    await spySpeech(page);
    await page.goto(GAME + '?voice=mixed');
    await expect(overlay(page)).toBeVisible();
    await expect.poll(async () => (await spoken(page)).some(t => t.includes(steps[0].text))).toBe(true);
    expectClean(issues);
  });
});

/* ------------------------------------------------------------------ 10. resilience */

const notNetFail = issues => issues.consoleErrors.filter(e => !/Failed to load resource/.test(e));
for (const f of ['theme.css', 'menu.css', 'tutorial.css', 'audio.js', 'fx.js', 'menu.js', 'tutorial.js', 'roster.js']) {
  test('stays playable with shared/' + f + ' blocked: start, brief, one card', async ({ page, baseURL }) => {
    const issues = watch(page, baseURL);
    let blocked = 0;
    await page.route('**/shared/' + f, r => { blocked++; return r.abort(); });
    await open(page);
    expect(blocked, f + ' was requested and blocked').toBeGreaterThan(0);
    if (f === 'roster.js') await expect(tid(page, 'roster-fallback')).toBeVisible();
    await tid(page, 'btn-start').click();
    await brief(page, ['pay']);
    const c = await playCard(page, 'right');
    expect(c.id).toBe('lunch');
    await expect(tid(page, 'result-card')).toHaveAttribute('data-bucket', 'cleared');
    await tid(page, 'btn-next').click();
    await expect(tid(page, 'shield-warning')).toBeVisible();   // the invoice, flagged early
    expect(notNetFail(issues), f).toEqual([]);
    expect(issues.external).toEqual([]);
  });
}

test('with day.js blocked the day-missing panel shows and nothing throws', async ({ page, baseURL }) => {
  const issues = watch(page, baseURL);
  let blocked = 0;
  await page.route('**/games/' + SLUG + '/day.js', r => { blocked++; return r.abort(); });
  await page.goto(GAME + Q);
  expect(blocked).toBeGreaterThan(0);
  await expect(tid(page, 'day-missing')).toBeVisible();
  await expect(tid(page, 'btn-reload')).toBeVisible();
  await expect(tid(page, 'setup-screen')).toHaveCount(0);
  await page.evaluate(() => { window.OneStepAhead.dispatch({ type: 'start', names: ['You'] }); window.OneStepAhead.dispatch({ type: 'restart' }); });
  await expect(tid(page, 'day-missing')).toBeVisible();
  expect(await page.evaluate(() => window.OneStepAhead.resultsText())).toContain('did not load');
  expect(notNetFail(issues)).toEqual([]);
  expect(issues.external).toEqual([]);
});
