#!/usr/bin/env node
/* Screenshots of every One Step Ahead screen (2026-12-01) at a phone viewport (390x844; SHOTS_DPR=2 for sharper files),
 * and of the five main screens at a desktop viewport (1280x800).
 *
 *   node tools/one-step-ahead-shots.js <origin> <outDir>
 *   e.g. python3 -m http.server 8790 --bind 127.0.0.1 &   then   node tools/one-step-ahead-shots.js http://127.0.0.1:8790 docs/screenshots/co-pilot-2026-12-01
 *
 * It does not start a server (a plain static server is enough: the game has no room mode). One browser, one page at a
 * time. Files: <nn>-<screen>-<phone|desktop>.png. Exit code 1 if a screen could not be reached or the page logged an error.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const { chromium } = require(require.resolve('@playwright/test', { paths: [path.join(__dirname, '..')] }));

const ORIGIN = (process.argv[2] || '').replace(/\/+$/, '');
const OUT = process.argv[3];
if (!ORIGIN || !OUT) { console.error('usage: node tools/one-step-ahead-shots.js <origin> <outDir>'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const GAME = ORIGIN + '/games/one-step-ahead/';
const VIEWS = [
  { name: 'phone', opts: { viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.SHOTS_DPR || 1), isMobile: true, hasTouch: true } },
  { name: 'desktop', opts: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } }
];
/* The desktop view is the same 430 px phone column on a backdrop, so only the main screens are kept at that size. */
const DESKTOP_KEEP = ['02-brief', '06-day-early-warning', '12-incident', '13-report-top', '19-leaderboard'];
let failed = 0;
const errors = [];

async function run(browser, vp) {
  const ctx = await browser.newContext({ ...vp.opts, reducedMotion: 'no-preference' });
  await ctx.addInitScript(() => { try { localStorage.setItem('nb-tutorial-skip:one-step-ahead', '1'); } catch (e) { /* ignore */ } });
  ctx.setDefaultTimeout(15000);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(vp.name + ': ' + String(e).split('\n')[0]));
  page.on('console', m => { if (m.type() === 'error') errors.push(vp.name + ' console: ' + m.text().split('\n')[0]); });
  const t = id => page.getByTestId(id);
  const shot = async name => {
    if (vp.name === 'desktop' && !DESKTOP_KEEP.some(k => name.includes(k)) && name !== 'ERROR') return;
    const f = path.join(OUT, name + '-' + vp.name + '.png'); await page.screenshot({ path: f }); console.log(f);
  };
  const settle = ms => page.waitForTimeout(ms == null ? 1500 : ms);
  const sub = s => page.waitForFunction(x => { const st = window.OneStepAhead.state; return st.phase === 'day' && st.sub === x; }, s);
  const scroll = y => page.evaluate(v => { document.body.scrollTop = v; }, y);
  const cur = () => page.evaluate(() => { const st = window.OneStepAhead.state; return st.cur ? st.cur.id : null; });
  /** Plays cards with `fn(id)` -> testid to click, through results and incidents, until the report. */
  async function playOut(fn) {
    for (;;) {
      const where = await page.evaluate(() => { const st = window.OneStepAhead.state; return st.phase === 'day' ? st.sub : st.phase; });
      if (where === 'debrief') return;
      if (where === 'pass') await t('btn-ready').click();
      else if (where === 'approach') await sub('decide');
      else if (where === 'decide') { let id = fn(await cur()); if (await t(id).isDisabled()) id = 'btn-stop'; await t(id).click(); }
      else if (where === 'result') await t('btn-next').click();
      else if (where === 'incident') await t('btn-incident-ok').click();
      else await page.waitForTimeout(100);
    }
  }
  try {
    /* ---- solo: mail, pay and sign-ins connected; links, files and calendar dark ---- */
    await page.goto(GAME + '?clock=0');
    await t('setup-screen').waitFor(); await settle(900); await shot('01-setup');
    await t('btn-start').click();
    await t('brief-screen').waitFor();
    for (const id of ['mail', 'pay', 'signin']) await t('conn-' + id).click();
    await scroll(0); await settle(700); await shot('02-brief');
    await scroll(99999); await settle(300); await shot('03-brief-switches'); await scroll(0);
    await t('btn-brief-done').click();
    await sub('decide'); await settle(700); await shot('04-day-normal-item');          // lunch: connected, no warning
    await t('btn-allow').click(); await sub('result'); await settle(1500); await t('btn-next').click();
    await page.waitForTimeout(900); await shot('05-day-blip-approaching');             // invoice blip in flight
    await sub('decide'); await settle(1200); await shot('06-day-early-warning');       // invoice, flagged at 9:40 AM
    await t('btn-ask').click(); await settle(900); await shot('07-day-asked-shield');
    await t('btn-follow').click(); await sub('result'); await page.waitForTimeout(350); await shot('08-day-stopped-burst');
    await settle(1500); await shot('09-result-stopped-early');
    await t('btn-next').click();
    await sub('decide'); await settle(800); await shot('10-day-dark-lane');            // doclink: links is dark
    await t('btn-allow').click(); await sub('result'); await settle(1800); await shot('11-result-missed');
    await t('btn-next').click();
    await sub('incident'); await settle(900); await shot('12-incident');
    await t('btn-incident-ok').click();
    await playOut(id => ({ mfa: 'btn-follow', pwexpire: 'btn-follow', update: 'btn-allow', usb: 'btn-verify', invite: 'btn-stop' }[id] || 'btn-stop'));
    await t('debrief').waitFor(); await settle(2200); await shot('13-report-top');
    await scroll(430); await settle(300); await shot('14-report-middle');
    await scroll(99999); await settle(300); await shot('15-report-bottom');
    await t('btn-leaderboard').click(); await t('leaderboard-screen').waitFor(); await settle(900); await shot('16-leaderboard-solo');

    /* ---- 3 players, every lane connected the right way: pass screen and the leaderboard ---- */
    await page.goto(GAME + '?clock=0&fast=1');
    await t('roster-count-3').click();
    await t('btn-start').click();
    await t('brief-screen').waitFor();
    for (const id of ['mail', 'pay', 'signin', 'files']) await t('conn-' + id).click();
    await t('btn-brief-done').click();
    await sub('pass'); await settle(700); await shot('17-pass-screen');
    let n = 0;
    await playOut(id => (++n % 4 === 0 ? 'btn-allow' : n % 3 === 0 ? 'btn-verify' : 'btn-stop'));
    await t('debrief').waitFor(); await settle(1800); await shot('18-report-3-players');
    await t('btn-leaderboard').click(); await t('leaderboard-screen').waitFor(); await settle(1200); await shot('19-leaderboard');
  } catch (e) {
    failed++; console.log('FAILED ' + vp.name + ': ' + String(e.message).split('\n')[0]);
    try { await shot('ERROR'); } catch (e2) { /* ignore */ }
  }
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
  try { for (const vp of VIEWS) await run(browser, vp); } finally { await browser.close(); }
  errors.forEach(e => console.log('PAGE ERROR ' + e));
  process.exit(failed || errors.length ? 1 : 0);
})();
