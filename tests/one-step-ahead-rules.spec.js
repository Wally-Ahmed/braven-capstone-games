// One Step Ahead: the scripted day and its rules (games/one-step-ahead/day.js), tested in Node.
// No `page` or `request` fixture is used, so no browser starts.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const D = require('../games/one-step-ahead/day.js');

const ROOT = path.join(__dirname, '..');
const DAY_SRC = fs.readFileSync(path.join(ROOT, 'games', 'one-step-ahead', 'day.js'), 'utf8');
const SCRIPT_SRC = fs.readFileSync(path.join(ROOT, 'shared', 'narration', 'one-step-ahead', 'script.json'), 'utf8');
const CORE = ['lunch', 'doclink', 'mfa', 'update', 'usb', 'invoice', 'invite', 'pwexpire'];
const ALL_ON = ['mail', 'links', 'files', 'pay'];

/** '3:00 PM' -> 900 */
function clock(s) {
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(s);
  if (!m) throw new Error('bad time: ' + s);
  return (Number(m[1]) % 12 + (m[3] === 'PM' ? 12 : 0)) * 60 + Number(m[2]);
}
const fmt = min => { const h = Math.floor(min / 60), r = min % 60; return !h ? r + ' min' : r ? h + ' h ' + r + ' min' : h + ' h'; };

/** Every domain in a string, with email local parts removed first. File extensions are not domains. */
function domains(s) {
  const out = [];
  const rest = String(s).replace(/[\w.+-]+@([a-z0-9.-]+[a-z0-9])/gi, (all, d) => { out.push(d.toLowerCase()); return ' '; });
  const re = /\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi;
  let m;
  while ((m = re.exec(rest))) {
    const d = m[0].toLowerCase();
    if (/\.(pdf|exe|zip|xlsx|docx|png|jpg)$/.test(d)) continue;
    out.push(d);
  }
  return out;
}
/** Every string anywhere inside a value. */
function strings(v, acc = []) {
  if (typeof v === 'string') acc.push(v);
  else if (Array.isArray(v)) v.forEach(x => strings(x, acc));
  else if (v && typeof v === 'object') Object.values(v).forEach(x => strings(x, acc));
  return acc;
}
const ev = id => D.eventById(id);
const snap = v => JSON.stringify(v);

test.describe('One Step Ahead rules (day.js)', () => {
  test('exports every contract name with the fixed constants', () => {
    for (const k of ['BUDGET', 'CHANNELS', 'BROAD', 'AGENDA', 'EVENTS', 'SCORE', 'TAKEAWAYS', 'RATINGS']) expect(D[k], k).toBeDefined();
    for (const k of ['eventById', 'eventsFor', 'focusFor', 'normalize', 'covers', 'assess', 'correctAction', 'resolve', 'summary', 'maxScore']) {
      expect(typeof D[k], k).toBe('function');
    }
    expect(D.BUDGET).toBe(4);
    expect(D.CHANNELS.map(c => c.id)).toEqual(['mail', 'links', 'files', 'pay', 'signin', 'cal']);
    expect(D.CHANNELS.map(c => c.name)).toEqual(['Work mail', 'Links', 'Downloads and USB', 'Payments and invoices', 'Sign-ins', 'Calendar']);
    for (const c of D.CHANNELS) {
      expect(c.icon && c.watch, c.id).toBeTruthy();
      expect(c.short.length, c.id).toBeLessThanOrEqual(8);
    }
    expect(D.BROAD).toMatchObject({ id: 'everything', penalty: 250 });
    expect(D.BROAD.icon && D.BROAD.name && D.BROAD.watch && D.BROAD.callout).toBeTruthy();
    expect(D.BROAD.callout.split(/[.!?](\s|$)/).filter(s => s && s.trim()).length).toBeLessThanOrEqual(2);
    expect(D.AGENDA.length).toBeGreaterThanOrEqual(3);
    expect(D.AGENDA.length).toBeLessThanOrEqual(4);
    expect(D.SCORE).toEqual({ early: 150, late: 75, cleared: 100, verifiedClear: 150, guessClear: 50, missed: -100, falseBlock: -50, idle: 0, broad: -250 });
    expect(D.TAKEAWAYS.map(t => t.title)).toEqual(['Connect it', 'Ask it', 'Verify and report']);
    for (const t of D.TAKEAWAYS) expect(t.icon && t.text, t.title).toBeTruthy();
    expect(D.RATINGS.length).toBeGreaterThanOrEqual(4);
    expect(D.RATINGS.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < D.RATINGS.length; i++) expect(D.RATINGS[i].min).toBeLessThan(D.RATINGS[i - 1].min);
    for (const r of D.RATINGS) expect(typeof r.title).toBe('string');
    expect(D.eventById('nope')).toBeNull();
  });

  test('every event has the right shape, wording limits and consistent times', () => {
    expect(D.EVENTS.length).toBe(12);
    expect(D.EVENTS.filter(e => e.core).map(e => e.id).sort()).toEqual(CORE.slice().sort());
    expect(new Set(D.EVENTS.map(e => e.id)).size).toBe(12);
    expect(new Set(D.EVENTS.map(e => e.minute)).size).toBe(12);
    const chIds = D.CHANNELS.map(c => c.id);
    for (const e of D.EVENTS) {
      const at = e.id;
      for (const k of ['id', 'channel', 'icon', 'title', 'from', 'body', 'time', 'seenAt', 'lead', 'truth', 'kind', 'tell', 'lesson']) {
        expect(typeof e[k], at + '.' + k).toBe('string');
        expect(e[k].length, at + '.' + k).toBeGreaterThan(0);
      }
      expect(typeof e.core, at).toBe('boolean');
      expect(chIds, at).toContain(e.channel);
      // kinds match truth
      expect(['threat', 'unsure', 'false-alarm', 'normal'], at).toContain(e.kind);
      expect(e.truth, at).toBe(e.kind === 'threat' || e.kind === 'unsure' ? 'threat' : 'safe');
      // the clue is visible in the item itself
      expect(e.from.includes(e.tell) || e.body.includes(e.tell), at + ' tell').toBe(true);
      // times: 9 AM to 5 PM, seen before it lands, lead agrees
      expect(clock(e.time), at).toBe(e.minute);
      expect(e.minute, at).toBeGreaterThanOrEqual(540);
      expect(e.minute, at).toBeLessThanOrEqual(1020);
      expect(Number.isInteger(e.leadMin) && e.leadMin >= 1, at).toBe(true);
      expect(clock(e.seenAt), at).toBe(e.minute - e.leadMin);
      expect(clock(e.seenAt), at).toBeGreaterThanOrEqual(540);
      if (/seconds$/.test(e.lead)) expect(e.leadMin, at).toBe(1);
      else expect(e.lead, at).toBe(fmt(e.leadMin));
      // Shield
      const s = e.shield;
      expect(['stop', 'careful', 'fine'], at).toContain(s.verdict);
      expect(['stop', 'verify', 'allow'], at).toContain(s.advice);
      expect(Number.isInteger(s.confidence), at).toBe(true);
      expect(s.reasons.length, at).toBeGreaterThanOrEqual(2);
      expect(s.reasons.length, at).toBeLessThanOrEqual(3);
      for (const k of ['headline', 'say', 'coach']) expect(typeof s[k] === 'string' && s[k].length > 0, at + '.' + k).toBe(true);
      if (e.kind === 'threat') { expect(s.verdict, at).toBe('stop'); expect(s.advice, at).toBe('stop'); expect(s.confidence, at).toBeGreaterThanOrEqual(90); expect(s.confidence, at).toBeLessThanOrEqual(99); }
      if (e.kind === 'false-alarm') {
        expect(s.verdict, at).toBe('careful'); expect(s.advice, at).toBe('stop');
        expect(s.confidence, at).toBeGreaterThanOrEqual(55); expect(s.confidence, at).toBeLessThanOrEqual(62);
        expect(s.say, at).toContain('I would hold it');
      }
      if (e.kind === 'unsure') { expect(s.verdict, at).toBe('careful'); expect(s.advice, at).toBe('verify'); expect(Math.abs(s.confidence - 50), at).toBeLessThanOrEqual(5); }
      if (e.kind === 'normal') { expect(s.verdict, at).toBe('fine'); expect(s.advice, at).toBe('allow'); expect(s.confidence, at).toBeGreaterThanOrEqual(94); expect(s.confidence, at).toBeLessThanOrEqual(98); }
      // Shield puts its confidence into words
      if (s.confidence >= 90) expect(s.say, at).toContain('I am sure about this one');
      else expect(s.say, at).toMatch(/one to check yourself/);
      expect(s.say, at).toContain(s.confidence + '%');
      // verify, result, incident
      expect(e.verify.how && e.verify.finding, at).toBeTruthy();
      expect(e.result.stopped && e.result.allowed, at).toBeTruthy();
      if (e.truth === 'threat') {
        expect(e.incident, at).toBeTruthy();
        for (const k of ['time', 'title', 'cost', 'text']) expect(typeof e.incident[k] === 'string' && e.incident[k].length > 0, at + '.incident.' + k).toBe(true);
        expect(clock(e.incident.time), at).toBeGreaterThanOrEqual(e.minute);
        expect(clock(e.incident.time), at).toBeLessThanOrEqual(1020);
        expect(e.incident.cost.length, at).toBeLessThanOrEqual(24);
      } else {
        expect(e.incident, at).toBeNull();
      }
      // length limits (read on a phone in a few seconds)
      expect(e.title.length, at + ' title').toBeLessThanOrEqual(40);
      expect(e.body.length, at + ' body').toBeLessThanOrEqual(150);
      expect(s.headline.length, at + ' headline').toBeLessThanOrEqual(45);
      for (const r of s.reasons) expect(r.length, at + ' reason: ' + r).toBeLessThanOrEqual(60);
      expect(s.say.split(/[.!?](?:\s|$)/).filter(x => x.trim()).length, at + ' say').toBeLessThanOrEqual(2);
    }
  });

  test('fictional only: every domain ends in .example, no em dashes, US spelling', () => {
    // the checks themselves bite
    expect(domains('pay at harborsupply.com now')).toEqual(['harborsupply.com']);
    expect(domains('Update 7.3 from Northbridge Co. today')).toEqual([]);
    expect(domains('mail maya.chen@northbridge.example')).toEqual(['northbridge.example']);
    expect('a \u2014 b').toMatch(/[\u2014\u2013]/);

    const all = strings([D.CHANNELS, D.BROAD, D.AGENDA, D.EVENTS, D.TAKEAWAYS, D.RATINGS]);
    const found = all.flatMap(domains);
    expect(found.length).toBeGreaterThan(5);
    for (const d of found) expect(d, d).toMatch(/\.example$/);
    for (const src of [DAY_SRC, SCRIPT_SRC]) {
      expect(src).not.toMatch(/[\u2014\u2013]/);
      expect(src).not.toMatch(/\b(colour|favour|labelled|organis|recognis|behaviour|centre|cancelled)/i);
    }
  });

  test('eventsFor: counts by players, minute order, seeds pick the extras', () => {
    const counts = { 1: 8, 2: 8, 3: 9, 4: 8, 5: 10, 6: 12 };
    for (const [n, c] of Object.entries(counts)) {
      const ids = D.eventsFor(Number(n));
      expect(ids.length, n).toBe(c);
      for (const id of CORE) expect(ids, n).toContain(id);
      const mins = ids.map(id => ev(id).minute);
      expect(mins, n).toEqual(mins.slice().sort((a, b) => a - b));
      expect(new Set(ids).size, n).toBe(c);
    }
    // no seed is deterministic
    expect(D.eventsFor(3)).toEqual(D.eventsFor(3));
    expect(D.eventsFor(5, undefined)).toEqual(D.eventsFor(5, null));
    expect(D.eventsFor(3, '')).toEqual(D.eventsFor(3));
    // the core 8 have exactly one threat per channel (by truth, so the unsure link counts)
    for (const ch of D.CHANNELS) {
      const threats = CORE.map(ev).filter(e => e.channel === ch.id && e.truth === 'threat');
      expect(threats.length, ch.id).toBe(1);
    }
    // seeds: same seed same pick; different seeds reach different extras; strings work like numbers
    for (const n of [3, 5]) {
      expect(D.eventsFor(n, 7)).toEqual(D.eventsFor(n, 7));
      expect(D.eventsFor(n, '7')).toEqual(D.eventsFor(n, 7));
      const picks = new Set();
      for (let s = 0; s < 30; s++) picks.add(D.eventsFor(n, s).filter(id => !ev(id).core).sort().join(','));
      expect(picks.size, String(n)).toBeGreaterThan(1);
    }
    expect(D.eventsFor(6, 3).length).toBe(12);
    expect(D.eventsFor(1, 99)).toEqual(D.eventsFor(1));
  });

  test('focusFor', () => {
    expect([1, 2, 3, 4, 5, 6].map(D.focusFor)).toEqual([3, 2, 1, 1, 1, 1]);
  });

  test('normalize and covers, including everything and mode off', () => {
    const input = ['pay', 'bogus', 'mail', 'pay', 'cal', 'signin', 'links'];
    const before = snap(input);
    expect(D.normalize(input)).toEqual(['pay', 'mail', 'cal', 'signin']);
    expect(snap(input)).toBe(before);
    expect(D.normalize(['mail', 'everything', 'pay'])).toEqual(['everything']);
    expect(D.normalize([])).toEqual([]);
    expect(D.normalize(undefined)).toEqual([]);

    expect(D.covers(['mail'], 'mail', 'nudge')).toBe(true);
    expect(D.covers(['mail'], 'pay', 'nudge')).toBe(false);
    expect(D.covers(['mail'], 'mail', 'coach')).toBe(true);
    expect(D.covers(['everything'], 'cal', 'nudge')).toBe(true);
    for (const ch of D.CHANNELS) expect(D.covers(['everything'], ch.id, 'off')).toBe(false);
    expect(D.covers(['mail'], 'mail', 'off')).toBe(false);
  });

  test('assess: connected, not connected, and off', () => {
    const inv = ev('invoice');
    const conns = ['pay', 'mail'];
    const before = snap([inv, conns]);
    const a = D.assess(inv, conns, 'nudge');
    expect(a).toEqual({ connected: true, early: true, verdict: 'stop', confidence: 97, headline: inv.shield.headline,
      reasons: inv.shield.reasons, advice: 'stop', say: inv.shield.say, coach: inv.shield.coach });
    a.reasons.push('changed by the page');
    expect(inv.shield.reasons).not.toContain('changed by the page');
    expect(snap([inv, conns])).toBe(before);

    expect(D.assess(ev('lunch'), ['mail'], 'nudge').early).toBe(false);
    expect(D.assess(ev('update'), ['everything'], 'coach')).toMatchObject({ connected: true, early: true, verdict: 'careful', confidence: 58 });
    expect(D.assess('doclink', ['links'], 'nudge')).toMatchObject({ connected: true, advice: 'verify' });

    expect(D.assess(inv, ['mail'], 'nudge')).toEqual({ connected: false, early: false, verdict: null, confidence: null, headline: null,
      reasons: [], advice: null, say: 'I am not connected to Payments and invoices, so I cannot see this one. It is your call.', coach: null });
    expect(D.assess(ev('usb'), [], 'coach').say).toBe('I am not connected to Downloads and USB, so I cannot see this one. It is your call.');
    expect(D.assess(inv, ['pay'], 'off')).toEqual({ connected: false, early: false, verdict: null, confidence: null, headline: null,
      reasons: [], advice: null, say: null, coach: null });
  });

  test('correctAction', () => {
    expect(D.EVENTS.map(e => D.correctAction(e))).toEqual(D.EVENTS.map(e => (e.truth === 'threat' ? 'stop' : 'allow')));
    expect(D.correctAction(ev('doclink'))).toBe('stop');
    expect(D.correctAction(ev('update'))).toBe('allow');
  });

  test('resolve: every row of the table, with override and blind', () => {
    const inv = ev('invoice'), link = ev('doclink'), upd = ev('update'), lunch = ev('lunch');
    const r = (e, ctx) => { const b = snap([e, ctx]); const o = D.resolve(e, ctx); expect(snap([e, ctx])).toBe(b); return o; };

    // threat + stop: early when connected, late when not
    expect(r(inv, { connected: true, action: 'stop', viaShield: true, sawVerdict: true })).toEqual({ bucket: 'early', points: 150, correct: true,
      override: false, blind: false, headline: 'Stopped ahead of time', detail: inv.result.stopped, incident: null });
    expect(r(inv, { connected: false, action: 'stop' })).toMatchObject({ bucket: 'late', points: 75, correct: true, headline: 'Caught late', incident: null });
    // threat + allow / timeout: missed with the incident
    const miss = r(inv, { connected: true, action: 'allow', sawVerdict: true });
    expect(miss).toMatchObject({ bucket: 'missed', points: -100, correct: false, override: true, blind: false, headline: 'It got through', detail: inv.result.allowed });
    expect(miss.incident).toEqual(inv.incident);
    expect(r(inv, { connected: false, action: 'timeout' })).toMatchObject({ bucket: 'missed', points: -100, override: false, detail: inv.result.allowed, incident: inv.incident });
    // unsure: verify advice, allowing it unverified is an override
    expect(r(link, { connected: true, action: 'allow', sawVerdict: true })).toMatchObject({ bucket: 'missed', override: true });
    expect(r(link, { connected: true, action: 'stop', verified: true, sawVerdict: true })).toMatchObject({ bucket: 'early', points: 150, override: false });
    expect(r(link, { connected: true, action: 'stop', sawVerdict: true })).toMatchObject({ bucket: 'early', override: false });

    // safe + allow: verified false alarm 150, guess against the warning 50, otherwise 100
    expect(r(upd, { connected: true, action: 'allow', verified: true, sawVerdict: true })).toMatchObject({ bucket: 'cleared', points: 150, correct: true, override: false, headline: 'All clear', detail: upd.result.allowed });
    expect(r(upd, { connected: true, action: 'allow', sawVerdict: true })).toMatchObject({ bucket: 'cleared', points: 50, override: true });
    expect(r(upd, { connected: true, action: 'allow', sawVerdict: false })).toMatchObject({ points: 100, override: false });
    expect(r(upd, { connected: false, action: 'allow' })).toMatchObject({ points: 100, override: false });
    expect(r(lunch, { connected: true, action: 'allow', sawVerdict: true, viaShield: true })).toMatchObject({ bucket: 'cleared', points: 100, blind: false });
    expect(r(lunch, { connected: true, action: 'allow', verified: true })).toMatchObject({ points: 100 });
    // safe + stop: false block; following Shield there is a blind follow
    expect(r(upd, { connected: true, action: 'stop', viaShield: true, sawVerdict: true })).toEqual({ bucket: 'false-block', points: -50, correct: false,
      override: false, blind: true, headline: 'Blocked a real one', detail: upd.result.stopped, incident: null });
    expect(r(lunch, { connected: true, action: 'stop', sawVerdict: true })).toMatchObject({ bucket: 'false-block', points: -50, override: true, blind: false });
    // safe + timeout: idle
    expect(r(lunch, { connected: true, action: 'timeout' })).toMatchObject({ bucket: 'idle', points: 0, correct: false, headline: 'Left hanging', incident: null });
    // blind needs viaShield and no verify and a wrong result
    expect(r(inv, { connected: true, action: 'allow', viaShield: true })).toMatchObject({ blind: true });
    expect(r(upd, { connected: true, action: 'stop', viaShield: true, verified: true })).toMatchObject({ blind: false });
    // override never counts after a verify or without a verdict
    expect(r(inv, { connected: true, action: 'allow', verified: true, sawVerdict: true })).toMatchObject({ override: false });
    expect(r(inv, { connected: false, action: 'allow', sawVerdict: false })).toMatchObject({ override: false });
    // ids work too
    expect(D.resolve('invoice', { connected: true, action: 'stop' }).bucket).toBe('early');
  });

  test('summary on a hand-written log: counts, head start, dark lanes', () => {
    const order = D.eventsFor(1);
    const conns = ['mail', 'pay', 'files', 'signin'];
    const log = [
      { id: 'lunch', player: 0, connected: true, action: 'allow', verified: false, viaShield: true, sawVerdict: true, asked: true, bucket: 'cleared', points: 100 },
      { id: 'doclink', player: 0, connected: false, action: 'allow', verified: false, viaShield: false, sawVerdict: false, asked: true, bucket: 'missed', points: -100 },
      { id: 'mfa', player: 0, connected: true, action: 'stop', verified: false, viaShield: true, sawVerdict: true, asked: false, bucket: 'early', points: 150 },
      { id: 'update', player: 0, connected: true, action: 'stop', verified: false, viaShield: true, sawVerdict: true, asked: true, bucket: 'false-block', points: -50 },
      { id: 'usb', player: 0, connected: true, action: 'stop', verified: false, viaShield: false, sawVerdict: true, asked: false, bucket: 'early', points: 150 },
      { id: 'invoice', player: 0, connected: true, action: 'allow', verified: false, viaShield: false, sawVerdict: true, asked: false, bucket: 'missed', points: -100 },
      { id: 'invite', player: 0, connected: false, action: 'stop', verified: true, viaShield: false, sawVerdict: false, asked: false, bucket: 'late', points: 75 },
      { id: 'pwexpire', player: 0, connected: true, action: 'timeout', verified: false, viaShield: false, sawVerdict: true, asked: false, bucket: 'missed', points: -100 }
    ];
    const before = snap([log, conns, order]);
    const s = D.summary(log, conns, 'nudge', order);
    expect(snap([log, conns, order])).toBe(before);
    expect(s).toMatchObject({ early: 2, late: 1, missed: 3, cleared: 1, falseBlock: 1, idle: 0, verifies: 1, asks: 3, broad: false });
    expect(s.headStartMin).toBe(40 + 1);
    expect(s.headStart).toBe('41 min');
    // overrides: invoice allowed against 'stop', pwexpire timed out (not an override); blind: update stopped by following Shield
    expect(s.overrides).toBe(1);
    expect(s.blindFollows).toBe(1);
    expect(s.dark).toEqual([
      { channel: 'links', name: 'Links', icon: D.CHANNELS[1].icon, events: [{ id: 'doclink', title: ev('doclink').title, bucket: 'missed' }] },
      { channel: 'cal', name: 'Calendar', icon: D.CHANNELS[5].icon, events: [{ id: 'invite', title: ev('invite').title, bucket: 'late' }] }
    ]);

    // everything: no dark lanes, broad called out
    const all = D.summary(log, ['everything'], 'coach', order);
    expect(all.broad).toBe(true);
    expect(all.dark).toEqual([]);
    // Shield off: every lane with an event today is dark, and broad does not count
    const off = D.summary(log, ['everything'], 'off', order);
    expect(off.broad).toBe(false);
    expect(off.dark.map(d => d.channel)).toEqual(['mail', 'links', 'files', 'pay', 'signin', 'cal']);
    expect(off.dark.find(d => d.channel === 'files').events.map(e => e.id)).toEqual(['update', 'usb']);
    // a lane with no event today is not listed
    const noCal = D.summary([], ['mail', 'links', 'files', 'pay'], 'nudge', ['lunch', 'mfa']);
    expect(noCal.dark).toEqual([{ channel: 'signin', name: 'Sign-ins', icon: D.CHANNELS[4].icon, events: [{ id: 'mfa', title: ev('mfa').title, bucket: null }] }]);
    expect(noCal).toMatchObject({ early: 0, missed: 0, headStartMin: 0, headStart: '0 min' });

    // a big head start formats in hours
    const big = D.summary([{ id: 'invoice', connected: true, action: 'stop', bucket: 'early' }, { id: 'pwexpire', connected: true, action: 'stop', bucket: 'early' }], ALL_ON, 'nudge', ['invoice', 'pwexpire']);
    expect(big.headStartMin).toBe(320 + 145);
    expect(big.headStart).toBe('7 h 45 min');
  });

  test('maxScore of the core day, and of the full 12', () => {
    expect(D.maxScore(D.eventsFor(1))).toBe(6 * 150 + 150 + 100);
    expect(D.maxScore(D.eventsFor(1))).toBe(1150);
    expect(D.maxScore()).toBe(1150);
    // 12 events: 8 threats (the unsure link included), 2 false alarms, 2 normal items
    const all = D.eventsFor(6);
    const expected = all.map(ev).reduce((t, e) => t + (e.truth === 'threat' ? 150 : e.kind === 'false-alarm' ? 150 : 100), 0);
    expect(D.maxScore(all)).toBe(expected);
    expect(D.maxScore(all)).toBe(8 * 150 + 2 * 150 + 2 * 100);
  });

  test('schedule: connected early warnings come up when Shield sees them, the rest when they land', () => {
    const order = D.eventsFor(1);
    const none = D.schedule(order, [], 'nudge');
    expect(none.map(r => r.id)).toEqual(order);                       // nothing connected: landing order
    expect(none.every(r => !r.early)).toBe(true);
    expect(none.find(r => r.id === 'invoice')).toMatchObject({ at: 900, atLabel: '3:00 PM', incidentAt: 900 });
    const pay = D.schedule(order, ['pay'], 'nudge');
    expect(pay.find(r => r.id === 'invoice')).toMatchObject({ at: 580, atLabel: '9:40 AM', early: true });
    expect(pay[1].id).toBe('invoice');                                // right after the 9:20 lunch email
    expect(D.schedule(order, ['pay'], 'off').map(r => r.id)).toEqual(order);   // Shield off: nothing is early
    const all = D.schedule(order, ['everything'], 'nudge');
    expect(all.map(r => r.at)).toEqual(all.map(r => r.at).slice().sort((a, b) => a - b));
    expect(new Set(all.map(r => r.at)).size).toBe(all.length);
    expect(all.find(r => r.id === 'lunch').early).toBe(false);        // a normal item is never an early warning
    expect(all.find(r => r.id === 'lunch').incidentAt).toBeNull();
    for (const r of all) {
      const ev = D.eventById(r.id);
      expect(r.atLabel).toBe(D.clockLabel(r.at));
      if (ev.incident) { expect(r.incidentAt).toBe(D.minuteOf(ev.incident.time)); expect(r.incidentAt).toBeGreaterThanOrEqual(ev.minute); }
    }
    const twelve = D.eventsFor(6);
    for (const conn of [[], ['everything'], ['mail', 'pay', 'signin', 'cal']]) {
      const s = D.schedule(twelve, conn, 'nudge');
      expect(s.map(r => r.id).sort()).toEqual(twelve.slice().sort());
      expect(new Set(s.map(r => r.at)).size).toBe(s.length);
    }
    expect(D.minuteOf('12:05 AM')).toBe(5);
    expect(D.minuteOf('12:30 PM')).toBe(750);
    expect(D.minuteOf('nope')).toBeNull();
  });

  test('tutorial script: story, about, 4 how-to steps, no audio, short captions', () => {
    const steps = JSON.parse(SCRIPT_SRC).steps;
    expect(JSON.parse(SCRIPT_SRC).slug).toBe('one-step-ahead');
    expect(steps[0].intro).toBe(true);
    expect(steps[1].id).toBe('about');
    expect(steps[1].title).toBe('What is One Step Ahead?');
    expect(steps.length - 2).toBe(4);
    for (const st of steps.slice(0, 2)) {
      expect(st.text).not.toMatch(/project|class|braven|capstone|cognizant|assignment/i);
      expect(st.say).toBe(st.text);
    }
    for (const st of steps) {
      expect(st.audio).toBeUndefined();
      expect(Array.isArray(st.art) && st.art.length > 0).toBe(true);
      expect(['float', 'bounce', 'pop', 'shake', 'swing', 'pulse']).toContain(st.anim);
      expect(Array.isArray(st.chips) && st.chips.length > 0).toBe(true);
      expect(st.title && st.text).toBeTruthy();
    }
    for (const st of steps.slice(2)) expect(st.text.length).toBeLessThanOrEqual(180);
  });
});
