#!/usr/bin/env node
/* Palette screenshots (2026-12-01). Takes real screenshots of every page and every main state of the demo, at a phone
 * (390x844 @2x, touch) and a desktop (1280x800) viewport, so the whole demo can be looked over before it goes live.
 *
 *   node tools/palette-shots.js <origin> <outDir> [filter]
 *   e.g. HOST=127.0.0.1 PORT=8788 node server/index.js &   then   node tools/palette-shots.js http://127.0.0.1:8788 /tmp/shots
 *
 * It does not start a server. Run it against server/index.js (the room server), not a plain static server, so the hub's
 * lobby browser, the join page and room mode work. Files: <nn>-<page>-<state>-<phone|desktop>.png (viewport shots;
 * 04-hub-full is full-page; 38/39 are the whole office rendered 2400x900). One line per file; a state that cannot be
 * reached prints "FAILED <name>: <reason>" and the run goes on. Exit code 1 if anything failed.
 *
 * filter (third argument, or env SHOTS_ONLY): comma-separated prefixes; only matching files are written and groups with
 * no match are skipped. A prefix matches "<nn>-<page>-<state>-<vp>" or "<page>-<state>-<vp>", e.g. "38", "hunt",
 * "inbox-wrong", "17-inbox-wrong-fx-phone", "room". States before a match in the same flow still run (not shot).
 *
 * Light on the machine: phone at deviceScaleFactor 1, one browser, one context at a time (join uses 2, room mode 3:
 * a host and two phones, because a room needs 2 players to start), each closed as soon as its shots are taken.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const { chromium } = require(require.resolve('@playwright/test', { paths: [path.join(__dirname, '..')] }));

const ORIGIN = (process.argv[2] || '').replace(/\/+$/, '');
const OUT = process.argv[3];
if (!ORIGIN || !OUT) { console.error('usage: node tools/palette-shots.js <origin> <outDir>'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const FILTER = String(process.argv[4] || process.env.SHOTS_ONLY || '').split(',').map(x => x.trim()).filter(Boolean);
const strip = n => n.replace(/^\d+-/, '');
/** Does a full file stem (nn-page-state-vp) match the filter? */
const wanted = stem => !FILTER.length || FILTER.some(f => stem.startsWith(f) || strip(stem).startsWith(f));
/** Could anything in a group match? stems are "nn-page-state" without the viewport (or a shorter "nn-page-" prefix). */
const groupWanted = stems => !FILTER.length || stems.some(n => FILTER.some(f => n.startsWith(f) || f.startsWith(n) || strip(n).startsWith(f) || f.startsWith(strip(n))));

const SLUGS = ['inbox-showdown', 'first-week-hunt', 'phish-or-fine', 'one-step-ahead'];
const PHONE = { name: 'phone', opts: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const DESKTOP = { name: 'desktop', opts: { viewport: { width: 1280, height: 800 } } };
const SETTLE = 750;

let failed = 0, written = 0;
const pageErrors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tid = (page, id) => page.getByTestId(id);

async function newCtx(browser, vp, { skipTutorial = true } = {}) {
  const ctx = await browser.newContext({ ...vp.opts, reducedMotion: 'no-preference' });
  if (skipTutorial) {
    await ctx.addInitScript(slugs => { try { slugs.forEach(s => localStorage.setItem('nb-tutorial-skip:' + s, '1')); } catch (e) { /* ignore */ } }, SLUGS);
  }
  ctx.setDefaultTimeout(8000);
  ctx.on('page', p => watchPage(p, vp.name));
  return ctx;
}
function watchPage(p, label) {
  p.on('pageerror', e => pageErrors.push(label + ' ' + p.url() + ': ' + String(e).split('\n')[0]));
  p.on('console', m => { if (m.type() === 'error') pageErrors.push(label + ' ' + p.url() + ' console: ' + m.text().split('\n')[0]); });
}

/** Waits for the short selection punch-in (and, unless keepWrong, the wrong-answer overlay) to clear, then for entry animations. */
async function settle(page, { keepWrong = false, ms = SETTLE } = {}) {
  try { await page.locator('[data-testid="fx-punch"]').waitFor({ state: 'detached', timeout: 1500 }); } catch (e) { /* ignore */ }
  if (!keepWrong) { try { await page.locator('[data-testid="fx-wrong"]').waitFor({ state: 'detached', timeout: 2500 }); } catch (e) { /* ignore */ } }
  await sleep(ms);
}

/**
 * Captures one state. prep(page) brings the page to the state (throws if it cannot); then settle + screenshot.
 * opts: { fullPage, locator: fn(page) -> Locator to shoot instead of the viewport, noSettle, keepWrong }
 */
async function cap(nn, pg, st, vpName, page, prep, opts = {}) {
  const stem = `${nn}-${pg}-${st}-${vpName}`, name = stem + '.png';
  const shoot = wanted(stem);
  try {
    if (prep) await prep(page);
    if (!shoot) return true;
    if (!opts.noSettle) await settle(page, { keepWrong: opts.keepWrong });
    const file = path.join(OUT, name);
    const take = () => opts.locator ? opts.locator(page).screenshot({ path: file, animations: 'allow', timeout: 15000 })
      : page.screenshot({ path: file, fullPage: !!opts.fullPage, timeout: 15000 });
    try { await take(); } catch (e) { await sleep(500); await take(); } // one retry: a busy machine can stall a capture
    written++;
    console.log(file);
    return true;
  } catch (e) {
    failed++;
    console.log(`FAILED ${name}: ${String(e && e.message || e).split('\n')[0]}`);
    return false;
  }
}
const intoView = (page, id) => page.evaluate(i => { const el = document.querySelector('[data-testid="' + i + '"]'); if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' }); }, id);

/* ---------------- 1. Hub ---------------- */
async function hub(page, vp) {
  await cap('01', 'hub', 'top', vp, page, async p => {
    await p.goto(ORIGIN + '/');
    await tid(p, 'game-list').waitFor();
    try { await tid(p, 'hub-lobby').waitFor({ timeout: 4000 }); } catch (e) { /* lobby browser only with the room server */ }
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  });
  await cap('02', 'hub', 'cards', vp, page, p => p.evaluate(() => {
    const el = document.querySelector('[data-testid="game-list"]'); el.scrollIntoView({ block: 'start', behavior: 'instant' });
  }));
  await cap('03', 'hub', 'bottom', vp, page, async p => {
    if (!(await tid(p, 'hub-lobby').isVisible())) throw new Error('hub-lobby (lobby browser) not visible: room server not reachable?');
    await p.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  });
  await cap('04', 'hub', 'full', vp, page, p => p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })), { fullPage: true });
}

/* ---------------- 2. Tutorial (own context, no skip flag) ---------------- */
async function tutorial(browser, vp) {
  const ctx = await newCtx(browser, vp, { skipTutorial: false });
  const page = await ctx.newPage();
  await cap('05', 'tutorial', 'first-card', vp.name, page, async p => {
    await p.goto(ORIGIN + '/games/inbox-showdown/');
    await tid(p, 'tutorial-overlay').waitFor();
    await sleep(300);
  });
  await cap('06', 'tutorial', 'later-card', vp.name, page, async p => {
    await tid(p, 'tutorial-next').click();
    await sleep(350);
    await tid(p, 'tutorial-next').click();
    await sleep(350);
    await tid(p, 'tutorial-next').click();
    await tid(p, 'tutorial-progress').waitFor();
  });
  await ctx.close();
}

/* ---------------- 3. Menu ---------------- */
async function menu(page, vp) {
  await cap('07', 'menu', 'open', vp, page, async p => {
    await p.goto(ORIGIN + '/games/phish-or-fine/');
    await tid(p, 'btn-start').waitFor();
    await tid(p, 'menu-btn').click();
    await tid(p, 'menu-panel').waitFor();
  });
  try { await page.keyboard.press('Escape'); } catch (e) { /* ignore */ }
}

/* ---------------- 4. Inbox Showdown ---------------- */
async function inbox(page, vp) {
  const G = 'inbox';
  const msg = p => p.evaluate(() => { const g = window.InboxShowdown; const m = g.MESSAGES.find(x => x.id === g.state.current.item); return { id: m.id, risky: m.risky }; });
  await cap('10', G, 'setup', vp, page, async p => {
    await p.goto(ORIGIN + '/games/inbox-showdown/?shield=nudge&seed=7');
    await tid(p, 'setup-screen').waitFor();
  });
  await cap('11', G, 'setup-6teams', vp, page, async p => {
    await tid(p, 'roster-count-6').click();
    await p.waitForFunction(() => document.querySelectorAll('[data-testid="roster-card"]').length === 6);
  });
  await cap('12', G, 'pass-screen', vp, page, async p => {
    await tid(p, 'btn-start').click();
    await tid(p, 'pass-screen').waitFor();
  });
  await cap('13', G, 'message', vp, page, async p => {
    await tid(p, 'btn-ready').click();
    await tid(p, 'turn-card').waitFor();
  });
  await cap('14', G, 'ask-shield', vp, page, async p => {
    await tid(p, 'btn-ask').click();
    await tid(p, 'agent-hint').waitFor();
    await intoView(p, 'agent-hint');
  });
  await cap('15', G, 'feedback-right', vp, page, async p => {
    const m = await msg(p);
    await tid(p, m.risky ? 'btn-report' : 'btn-open').click();
    if (m.risky === false && await tid(p, 'shield-warning').count()) await tid(p, 'btn-open-anyway').click();
    await tid(p, 'challenge-screen').waitFor();
    await tid(p, 'btn-reveal').click();
    await tid(p, 'reveal').waitFor();
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  });
  await cap('16', G, 'shield-warning', vp, page, async p => {
    await tid(p, 'btn-next').click();
    let risky = false;
    for (let i = 0; i < 14 && !risky; i++) {
      await tid(p, 'btn-ready').click();
      await tid(p, 'turn-card').waitFor();
      const m = await msg(p);
      if (m.risky) { risky = true; break; }
      await tid(p, 'btn-open').click();
      await tid(p, 'btn-reveal').click();
      await tid(p, 'btn-next').click();
    }
    if (!risky) throw new Error('no risky message reached');
    await tid(p, 'btn-open').click();
    await tid(p, 'shield-warning').waitFor();
    await intoView(p, 'shield-warning');
  });
  await cap('17', G, 'wrong-fx', vp, page, async p => {
    await tid(p, 'btn-open-anyway').click();
    await tid(p, 'challenge-screen').waitFor();
    await tid(p, 'btn-reveal').click();
    await tid(p, 'fx-wrong').waitFor({ timeout: 3000 });
    await sleep(380);
  }, { noSettle: true });
  await cap('18', G, 'feedback-wrong', vp, page, async p => {
    await tid(p, 'reveal').waitFor();
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  });
  await cap('19', G, 'results', vp, page, async p => {
    await tid(p, 'btn-next').click();
    await p.evaluate(() => {
      const g = window.InboxShowdown;
      for (let i = 0; i < 300 && g.state.phase !== 'leaderboard'; i++) {
        const s = g.state;
        if (s.phase === 'pass') g.dispatch({ type: 'ready' });
        else if (s.phase === 'turn') { const m = g.MESSAGES.find(x => x.id === s.current.item); g.dispatch({ type: m.risky ? 'report' : 'open' }); }
        else if (s.phase === 'challenge') g.dispatch({ type: 'noChallenge' });
        else if (s.phase === 'reveal') g.dispatch({ type: 'next' });
        else break;
      }
    });
    await tid(p, 'leaderboard').waitFor();
  });
}

/* ---------------- 5. Phish or Fine ---------------- */
async function phish(page, vp) {
  const G = 'phish';
  const S = p => p.evaluate(() => { const g = window.PhishOrFine, s = g.state; return { phase: s.phase, step: s.step, phish: s.q ? g.SNIPPETS.find(x => x.id === s.q.item).phish : null }; });
  await cap('20', G, 'setup', vp, page, async p => {
    await p.goto(ORIGIN + '/games/phish-or-fine/?seed=3');
    await tid(p, 'setup-screen').waitFor();
  });
  await cap('21', G, 'bracket', vp, page, async p => {
    await tid(p, 'roster-count-4').click();
    await tid(p, 'btn-start').click();
    await tid(p, 'bracket').waitFor();
  });
  await cap('22', G, 'countdown', vp, page, async p => {
    await tid(p, 'btn-start-heat').click();
    await tid(p, 'countdown').waitFor();
    await sleep(200);
  }, { noSettle: true });
  await cap('23', G, 'live-round', vp, page, async p => {
    await tid(p, 'question-screen').waitFor({ timeout: 6000 });
  });
  await cap('24', G, 'reveal-right', vp, page, async p => {
    const s = await S(p);
    await p.evaluate(a => window.PhishOrFine.dispatch({ type: 'buzz', slot: 0, choice: a.phish ? 'phish' : 'fine', step: a.step }), s);
    await tid(p, 'reveal').waitFor();
  });
  await cap('25', G, 'reveal-wrong', vp, page, async p => {
    await tid(p, 'btn-next').click();
    await tid(p, 'question-screen').waitFor();
    await sleep(300);
    const s = await S(p);
    await p.evaluate(a => {
      const g = window.PhishOrFine, wrong = a.phish ? 'fine' : 'phish';
      g.dispatch({ type: 'buzz', slot: 0, choice: wrong, step: a.step });
      g.dispatch({ type: 'buzz', slot: 1, choice: wrong, step: g.state.step });
    }, s);
    await tid(p, 'reveal').waitFor();
  });
  await cap('26', G, 'champion', vp, page, async p => {
    await p.evaluate(() => {
      const g = window.PhishOrFine;
      for (let i = 0; i < 500 && g.state.champion == null; i++) {
        const s = g.state;
        if (s.phase === 'bracket') g.dispatch({ type: 'startHeat' });
        else if (s.phase === 'countdown') g.dispatch({ type: 'tick', step: s.step });
        else if (s.phase === 'question') { const ph = g.SNIPPETS.find(x => x.id === s.q.item).phish; g.dispatch({ type: 'buzz', slot: i % 2, choice: ph ? 'phish' : 'fine', step: s.step }); }
        else if (s.phase === 'reveal') g.dispatch({ type: 'next' });
        else break;
      }
    });
    await tid(p, 'champion').waitFor();
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  });
  await cap('27', G, 'results', vp, page, async p => {
    await tid(p, 'btn-results').click();
    await tid(p, 'leaderboard').waitFor();
  });
}

/* ---------------- 6. First Week Hunt ---------------- */
async function hunt(page, vp) {
  const G = 'hunt';
  const pan = p => p.evaluate(() => window.FirstWeekHunt.pan());
  const panTo = async (p, x) => {
    await p.evaluate(v => window.FirstWeekHunt.panTo(v), x);
    await p.waitForFunction(v => Math.abs(window.FirstWeekHunt.pan().x - Math.min(v, window.FirstWeekHunt.pan().max)) <= 2, x, { timeout: 4000 }).catch(() => {});
  };
  await cap('30', G, 'setup', vp, page, async p => {
    await p.goto(ORIGIN + '/games/first-week-hunt/?seed=3&turnclock=0');
    await tid(p, 'setup-screen').waitFor();
  });
  await cap('31', G, 'scene-start', vp, page, async p => {
    await tid(p, 'btn-start').click();
    await tid(p, 'scene-world').waitFor();
    await panTo(p, 0);
  });
  // pan right in steps of ~90% of the view until the right edge
  let p0 = null;
  try { p0 = await pan(page); } catch (e) { /* reported below */ }
  if (p0 && p0.max > 0) {
    const step = Math.max(100, Math.round(p0.width * 0.9));
    for (let k = 1, x = 0; x < p0.max && k <= 12; k++) {
      x = Math.min(p0.max, k * step);
      await cap('32', G, 'pan' + k + (x >= p0.max ? '-end' : ''), vp, page, p => panTo(p, x));
    }
  } else {
    console.log(`note: ${vp} office fits the view (pan max 0), no pan shots`);
  }
  await cap('33', G, 'risk-tapped', vp, page, async p => {
    await panTo(p, 0);
    const id = await p.evaluate(() => {
      const vpR = document.querySelector('[data-testid="scene"]').getBoundingClientRect();
      const tiles = [...document.querySelectorAll('[data-testid="tile"][data-risk="true"]:not([data-found])')];
      const inView = tiles.find(e => { const r = e.getBoundingClientRect(), cx = r.left + r.width / 2; return cx > vpR.left + 20 && cx < vpR.right - 20; });
      return (inView || tiles[0]).dataset.tileId;
    });
    const tile = p.locator(`[data-testid="tile"][data-tile-id="${id}"]`);
    await tile.click();
    await tid(p, 'lesson-popover').waitFor();
  });
  await cap('34', G, 'risk-fixed', vp, page, async p => {
    await tid(p, 'btn-lesson-ok').click();
    await tid(p, 'lesson-popover').waitFor({ state: 'detached' });
    const t = await tid(p, 'found-progress').textContent();
    if (!/1\/8/.test(t)) throw new Error('counter shows "' + t.trim() + '", expected 1/8');
  });
  await cap('35', G, 'miss', vp, page, async p => {
    const pt = await p.evaluate(() => {
      const r = document.querySelector('[data-testid="scene"]').getBoundingClientRect();
      const blockers = [...document.querySelectorAll('[data-testid="tile"], [data-testid="btn-pan-left"], [data-testid="btn-pan-right"]')].map(e => e.getBoundingClientRect());
      for (let y = Math.max(r.top, 0) + 10; y < Math.min(r.bottom, innerHeight) - 10; y += 7) {
        for (let x = Math.max(r.left, 0) + 10; x < Math.min(r.right, innerWidth) - 10; x += 7) {
          if (blockers.some(b => x > b.left - 6 && x < b.right + 6 && y > b.top - 6 && y < b.bottom + 6)) continue;
          const el = document.elementFromPoint(x, y);
          if (el && el.closest('[data-testid="scene"]') && !el.closest('[data-action], [data-pan], button')) return { x, y };
        }
      }
      return null;
    });
    if (!pt) throw new Error('no empty spot in the office view');
    await p.mouse.click(pt.x, pt.y);
    await p.locator('[data-testid="miss-hint"].show').waitFor({ timeout: 2000 });
    await sleep(350);
  }, { noSettle: true });
  await cap('36', G, 'hint', vp, page, async p => {
    await p.locator('[data-testid="miss-hint"].show').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
    await tid(p, 'hint-btn').click();
    await p.locator('[data-testid="tile"][data-hinted="true"]').waitFor();
    await sleep(500); // the hint pans smoothly to the object
  });
  await cap('37', G, 'win', vp, page, async p => {
    await p.evaluate(() => {
      const g = window.FirstWeekHunt;
      for (let i = 0; i < 40; i++) {
        if (g.state.popover) g.dispatch({ type: 'closeLesson' });
        if (g.state.phase !== 'scene') break;
        const left = g.TILES.filter(t => t.risk && !g.state.found.includes(t.id));
        if (!left.length) break;
        g.dispatch({ type: 'tap', id: left[0].id });
      }
      if (g.state.popover) g.dispatch({ type: 'closeLesson' });
    });
    await tid(p, 'win-screen').waitFor();
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  });
  await cap('37', G, 'win-leaderboard', vp, page, p => intoView(p, 'leaderboard'));
}

/** The whole office in one image (2400x900): risky, then all 8 fixed. Viewport-independent, taken once (desktop). */
async function huntWide(browser) {
  const ctx = await newCtx(browser, { name: 'desktop', opts: { viewport: { width: 2400, height: 900 } } });
  const page = await ctx.newPage();
  const shootWide = p => p.locator('#wide-office');
  await cap('38', 'hunt', 'office-wide-risky', 'desktop', page, async p => {
    await p.goto(ORIGIN + '/games/first-week-hunt/');
    await p.waitForFunction(() => window.HuntScene && window.FirstWeekHunt);
    await p.evaluate(() => {
      document.body.innerHTML = '<div id="wide-office" style="width:2400px;height:900px;margin:0">' + window.HuntScene.html() + '</div>';
      document.body.style.cssText = 'margin:0;padding:0;overflow:hidden;background:#06142b;max-width:none;width:2400px;height:900px;min-height:0;border-radius:0;box-shadow:none';
      document.documentElement.style.cssText = 'margin:0;padding:0;overflow:hidden';
    });
  }, { locator: shootWide });
  await cap('39', 'hunt', 'office-wide-fixed', 'desktop', page, p => p.evaluate(() => {
    const root = document.getElementById('wide-office');
    window.FirstWeekHunt.TILES.filter(t => t.risk).forEach(t => window.HuntScene.setFixed(root, t.id, false));
  }), { locator: shootWide });
  await ctx.close();
}

/* ---------------- 7. Shield Check ---------------- */
async function shield(page, vp) {
  const G = 'shield';
  const verdict = async (p, level) => {
    await p.locator(`[data-testid="verdict"][data-level="${level}"]`).waitFor();
    await intoView(p, 'verdict');
  };
  await cap('40', G, 'empty', vp, page, async p => {
    await p.goto(ORIGIN + '/shield/');
    await tid(p, 'shield-check-btn').waitFor();
  });
  await cap('41', G, 'green-safe', vp, page, async p => { await tid(p, 'shield-sample').nth(3).click(); await verdict(p, 'safe'); });
  await cap('42', G, 'yellow-careful', vp, page, async p => {
    await tid(p, 'shield-input').fill('From: alex@northbridge.co\nLunch at noon? Pizza in the kitchen today.');
    await tid(p, 'shield-check-btn').click();
    await verdict(p, 'careful');
  });
  await cap('43', G, 'red-stop', vp, page, async p => { await tid(p, 'shield-sample').nth(0).click(); await verdict(p, 'stop'); });
  await cap('44', G, 'reported', vp, page, async p => {
    await tid(p, 'shield-sample').nth(4).click();
    await verdict(p, 'stop');
    await tid(p, 'shield-report').click();
    await tid(p, 'shield-reported').waitFor();
    await intoView(p, 'shield-reported');
  });
}

/* ---------------- lobby helpers ---------------- */
async function hostLobby(browser, name, slug, key) {
  const ctx = await newCtx(browser, DESKTOP);
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/');
  await tid(page, 'hub-lobby').waitFor({ timeout: 5000 });
  await tid(page, 'hub-lobby-name').fill(name);
  await tid(page, 'hub-lobby-game').selectOption(slug);
  await tid(page, 'hub-lobby-key').fill(key);
  await tid(page, 'hub-create-lobby').click();
  await tid(page, 'room-lobby').waitFor();
  return { ctx, page };
}
async function pickLobby(p, lobbyName) {
  const item = tid(p, 'lobby-item').filter({ hasText: lobbyName });
  await item.first().waitFor({ timeout: 4000 });
  await item.first().getByTestId('lobby-join').click();
  await tid(p, 'join-target').waitFor();
}

/* ---------------- 8. Join page ---------------- */
async function join(browser, vp) {
  const G = 'join';
  const ctx = await newCtx(browser, vp);
  const page = await ctx.newPage();
  const lobbyName = 'Demo ' + vp.name;
  let host = null;
  await cap('50', G, 'empty', vp.name, page, async p => {
    await p.goto(ORIGIN + '/join/');
    await tid(p, 'lobby-browser').waitFor();
    await sleep(800);
    if (!(await tid(p, 'lobby-empty').isVisible())) throw new Error('lobbies already listed (left over from an earlier run? they expire 60 s after their last connection)');
  });
  await cap('51', G, 'lobby-listed', vp.name, page, async p => {
    host = await hostLobby(browser, lobbyName, 'inbox-showdown', 'DEMO42');
    await tid(p, 'lobby-item').filter({ hasText: lobbyName }).first().waitFor({ timeout: 4000 });
  });
  await cap('52', G, 'lobby-selected', vp.name, page, p => pickLobby(p, lobbyName));
  await cap('53', G, 'wrong-code', vp.name, page, async p => {
    await tid(p, 'code-key').fill('WRONG1');
    await tid(p, 'code-name').fill('Ana');
    await tid(p, 'code-join-btn').click();
    await tid(p, 'code-error').waitFor();
    await intoView(p, 'code-error');
  });
  if (host) { try { await tid(host.page, 'room-cancel').click(); await sleep(300); } catch (e) { /* ignore */ } await host.ctx.close(); }
  await ctx.close();
}

/* ---------------- 9. Room mode ---------------- */
async function rooms(browser) {
  const G = 'room';
  const lobbyName = 'Room demo';
  let host, a, b;
  const seat = async (name) => {
    const ctx = await newCtx(browser, PHONE);
    const page = await ctx.newPage();
    await page.goto(ORIGIN + '/join/');
    await pickLobby(page, lobbyName);
    await tid(page, 'code-key').fill('DEMO42');
    await tid(page, 'code-name').fill(name);
    try { await tid(page, 'code-avatar').nth(1).click({ timeout: 1500 }); } catch (e) { /* optional */ }
    await tid(page, 'code-join-btn').click();
    await tid(page, 'player-name').waitFor();
    return { ctx, page };
  };
  try {
    host = await hostLobby(browser, lobbyName, 'inbox-showdown', 'DEMO42');
    await tid(host.page, 'room-show-code').click();
    await host.page.locator('[data-testid="room-qr"] svg').waitFor();
    a = await seat('Ana');
  } catch (e) {
    failed++;
    console.log('FAILED room setup (host lobby / first phone): ' + String(e.message || e).split('\n')[0]);
  }
  if (a) await cap('60', G, 'phone-waiting-room', 'phone', a.page, async p => { await tid(p, 'player-status').waitFor(); });
  if (a) {
    try { b = await seat('Ben'); } catch (e) { failed++; console.log('FAILED room second phone: ' + String(e.message || e).split('\n')[0]); }
  }
  if (host) await cap('61', G, 'host-lobby-qr', 'desktop', host.page, async p => {
    await p.waitForFunction(() => document.querySelectorAll('[data-testid="room-player"]').length >= 2, null, { timeout: 5000 });
    await p.locator('.nr-ov').waitFor();
  });
  if (host && a && b) {
    await cap('62', G, 'host-game', 'desktop', host.page, async p => {
      await tid(p, 'room-start').click();
      await tid(p, 'pass-screen').waitFor();
    });
    await cap('63', G, 'phone-my-turn', 'phone', a.page, p => p.locator('#net-player [data-testid="player-status"][data-status="turn"]').waitFor());
    await cap('64', G, 'phone-not-my-turn', 'phone', b.page, p => p.locator('#net-player [data-testid="player-status"][data-status="wait"]').waitFor());
    await cap('65', G, 'phone-my-turn-message', 'phone', a.page, async p => {
      await tid(p, 'player-btn').filter({ hasText: 'ready' }).click();
      await p.waitForFunction(() => document.querySelectorAll('#net-player [data-testid="player-btn"]').length === 3);
    });
    await cap('66', G, 'host-game-message', 'desktop', host.page, p => tid(p, 'turn-card').waitFor());
  }
  for (const x of [a, b, host]) if (x) await x.ctx.close();
}

/** Groups in order. stems: the file stems each can write (for the filter). ctx: 'own' = runs with one fresh context of the viewport. */
const GROUPS = [
  { name: 'hub', fn: hub, stems: ['01-hub-top', '02-hub-cards', '03-hub-bottom', '04-hub-full'] },
  { name: 'tutorial', fn: tutorial, browser: true, stems: ['05-tutorial-first-card', '06-tutorial-later-card'] },
  { name: 'menu', fn: menu, stems: ['07-menu-open'] },
  { name: 'inbox', fn: inbox, stems: ['10-inbox-setup', '11-inbox-setup-6teams', '12-inbox-pass-screen', '13-inbox-message', '14-inbox-ask-shield',
    '15-inbox-feedback-right', '16-inbox-shield-warning', '17-inbox-wrong-fx', '18-inbox-feedback-wrong', '19-inbox-results'] },
  { name: 'phish', fn: phish, stems: ['20-phish-setup', '21-phish-bracket', '22-phish-countdown', '23-phish-live-round', '24-phish-reveal-right',
    '25-phish-reveal-wrong', '26-phish-champion', '27-phish-results'] },
  { name: 'hunt', fn: hunt, stems: ['30-hunt-setup', '31-hunt-scene-start', '32-hunt-pan', '33-hunt-risk-tapped', '34-hunt-risk-fixed', '35-hunt-miss',
    '36-hunt-hint', '37-hunt-win'] },
  { name: 'shield', fn: shield, stems: ['40-shield-empty', '41-shield-green-safe', '42-shield-yellow-careful', '43-shield-red-stop', '44-shield-reported'] },
  { name: 'join', fn: join, browser: true, stems: ['50-join-empty', '51-join-lobby-listed', '52-join-lobby-selected', '53-join-wrong-code'] }
];

(async () => {
  const t0 = Date.now();
  const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
  try {
    for (const vp of [PHONE, DESKTOP]) {
      for (const g of GROUPS) {
        if (!groupWanted(g.stems.map(s => s + '-' + vp.name)) && !groupWanted(g.stems)) continue;
        // a viewport-specific filter (…-phone) should not run the other viewport's group
        if (FILTER.length && !FILTER.some(f => !/-(phone|desktop)$/.test(f) || f.endsWith('-' + vp.name))) continue;
        let ctx = null;
        try {
          if (g.browser) await g.fn(browser, vp);
          else { ctx = await newCtx(browser, vp); await g.fn(await ctx.newPage(), vp.name); }
        } catch (e) { failed++; console.log(`FAILED ${g.name} ${vp.name}: ${String(e.message || e).split('\n')[0]}`); }
        if (ctx) await ctx.close();
      }
    }
    if (groupWanted(['38-hunt-office-wide-risky-desktop', '39-hunt-office-wide-fixed-desktop'])) await huntWide(browser);
    if (groupWanted(['60-room-phone-waiting-room-phone', '61-room-host-lobby-qr-desktop', '62-room-host-game-desktop', '63-room-phone-my-turn-phone',
      '64-room-phone-not-my-turn-phone', '65-room-phone-my-turn-message-phone', '66-room-host-game-message-desktop'])) await rooms(browser);
  } finally {
    await browser.close();
  }
  if (pageErrors.length) {
    console.log('\npage errors seen (' + pageErrors.length + '):');
    [...new Set(pageErrors)].slice(0, 30).forEach(e => console.log('  ' + e));
  }
  console.log(`\n${written} files written to ${OUT}, ${failed} failed, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
