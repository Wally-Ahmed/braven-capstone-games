/* One Step Ahead: the scripted workday and its rules (pure data and pure functions).
 *
 * Browser: <script src="day.js"></script> sets window.AheadDay.
 * Node:    require('./day.js') returns the same object (tests use this; no browser needed).
 *
 * No DOM, no Date, no unseeded randomness, no network. Shield here is a scripted, rule-based
 * prototype agent: every verdict, confidence and reason below is written by hand.
 * Every company, person, address and amount is fictional (Northbridge Co., northbridge.example).
 * Contract: see the "day.js contract" in the build notes; names, ids and shapes are fixed.
 */
(function (root) {
  'use strict';

  var BUDGET = 4;

  /* Lane order on the radar, top to bottom. */
  var CHANNELS = [
    { id: 'mail', icon: '📧', name: 'Work mail', short: 'Mail', watch: 'Your work inbox: who sent it, links and attachments' },
    { id: 'links', icon: '🔗', name: 'Links', short: 'Links', watch: 'Links you open from chat, docs and QR codes' },
    { id: 'files', icon: '💾', name: 'Downloads and USB', short: 'Files', watch: 'Files you download and USB sticks you plug in' },
    { id: 'pay', icon: '💳', name: 'Payments and invoices', short: 'Pay', watch: 'Invoices and payments before the money moves' },
    { id: 'signin', icon: '🔐', name: 'Sign-ins', short: 'Sign-ins', watch: 'Sign-ins to your account and approval requests' },
    { id: 'cal', icon: '📅', name: 'Calendar', short: 'Calendar', watch: 'Meeting invites and the links inside them' }
  ];

  var BROAD = {
    id: 'everything',
    icon: '🌐',
    name: 'Everything on this laptop, personal chats, photos and private files too',
    watch: 'Every lane, plus your personal chats, photos and private files',
    penalty: 250,
    callout: 'You gave Shield everything, even your personal chats and photos. It only needs the work channels it protects, so connect those and keep the rest private.'
  };

  var AGENDA = [
    'Morning: lunch order email, and Finance is chasing Q4 numbers',
    'Afternoon: IT laptop update, then sign in again',
    '3:00 PM: the Harbor Supply invoice gets paid',
    'Invites for tomorrow\'s planning call go out today'
  ];

  /* The day. 8 core events (one threat per channel) and 4 extras that join with 3, 5 or 6 players.
     minute = minutes since midnight when the item lands on your desk. seenAt / leadMin = when Shield
     flags it, if its lane is connected. */
  var EVENTS = [
    {
      id: 'lunch', core: true, channel: 'mail', icon: '🥪',
      title: 'Team lunch order',
      from: 'Maya Chen, maya.chen@northbridge.example',
      body: 'Hi team, lunch is on Northbridge today! Reply with your pick by 11 AM: tacos, salad or noodles.',
      time: '9:20 AM', minute: 560, seenAt: '9:19 AM', leadMin: 1, lead: '1 min',
      truth: 'safe', kind: 'normal',
      tell: 'maya.chen@northbridge.example',
      shield: {
        verdict: 'fine', confidence: 97,
        headline: 'A normal team email',
        reasons: ['Sent by a colleague on northbridge.example', 'No links, no files, no money asked for'],
        advice: 'allow',
        say: 'Let it through. I am sure about this one, 97%, so you do not need to spend focus on it.',
        coach: 'Green with a high number means I checked it and found nothing odd.'
      },
      verify: { how: 'Ask Maya at her desk if she sent the lunch email', finding: 'She did. Tacos are winning.' },
      result: { stopped: 'You reported a lunch order. Maya is confused, and you miss the tacos.', allowed: 'You sent your pick. Lunch is sorted.' },
      incident: null,
      lesson: 'Let Shield clear the everyday stuff so your focus goes where it matters.'
    },
    {
      id: 'doclink', core: true, channel: 'links', icon: '📄',
      title: 'Rushed sheet link from Priya',
      from: 'Priya Nair (Finance), team chat',
      body: 'hey can u check these numbers before 2? need it fast, sign in here: files-northbridge.example/q4',
      time: '11:10 AM', minute: 670, seenAt: '10:52 AM', leadMin: 18, lead: '18 min',
      truth: 'threat', kind: 'unsure',
      tell: 'files-northbridge.example',
      shield: {
        verdict: 'careful', confidence: 50,
        headline: 'Not sure about this link',
        reasons: ['It comes from Priya\'s real work account', 'The rushed tone is not how she usually writes', 'I have never seen this link site before'],
        advice: 'verify',
        say: 'I am only about half sure, 50%, so this is one to check yourself. Ask Priya another way before you open it.',
        coach: 'Yellow near 50% means I cannot tell. Spend your focus here.'
      },
      verify: { how: 'Call Priya on her desk number from the staff directory', finding: 'Priya never sent it. Someone took over her chat account this morning.' },
      result: { stopped: 'You reported it. IT locks the account and warns Priya\'s team.', allowed: 'You opened it and typed your password into a fake sign-in page.' },
      incident: { time: '11:30 AM', title: 'Your account sent the link on', cost: '240 colleagues spammed', text: 'Someone signed in as you and sent the same fake link to 240 colleagues.' },
      lesson: 'When Shield is unsure, check with the person another way.'
    },
    {
      id: 'mfa', core: true, channel: 'signin', icon: '📲',
      title: 'Far-away sign-in, then approvals',
      from: 'Northbridge sign-in alerts',
      body: 'Sign-in to your account from another country. Your phone now shows 6 approval requests in 2 minutes.',
      time: '12:15 PM', minute: 735, seenAt: '11:35 AM', leadMin: 40, lead: '40 min',
      truth: 'threat', kind: 'threat',
      tell: '6 approval requests in 2 minutes',
      shield: {
        verdict: 'stop', confidence: 96,
        headline: 'Someone else is signing in as you',
        reasons: ['Your password was tried from another country', 'Six approval requests in two minutes', 'Your laptop shows no sign-in from you'],
        advice: 'stop',
        say: 'Deny them all and report it. I am sure about this one, 96%, so you do not need to spend focus on it.',
        coach: 'Approval requests you did not ask for mean someone has your password.'
      },
      verify: { how: 'Check your sign-in history in the IT portal you bookmarked', finding: 'Those sign-ins were not you. Your password was leaked.' },
      result: { stopped: 'You denied every request. IT resets your password.', allowed: 'You tapped Approve to make the requests stop. They are in.' },
      incident: { time: '12:40 PM', title: 'Your mailbox was copied', cost: '1 mailbox copied', text: 'The attacker read your email and saved a copy of everything in it.' },
      lesson: 'Never approve a sign-in you did not start.'
    },
    {
      id: 'update', core: true, channel: 'files', icon: '🔄',
      title: 'Laptop update from IT',
      from: 'Northbridge IT, it-updates@northbridge.example',
      body: 'Update 7.3 is ready for your laptop. Install it from the IT portal before 5 PM today.',
      time: '1:30 PM', minute: 810, seenAt: '1:24 PM', leadMin: 6, lead: '6 min',
      truth: 'safe', kind: 'false-alarm',
      tell: 'it-updates@northbridge.example',
      shield: {
        verdict: 'careful', confidence: 58,
        headline: 'Careful, this update is new to me',
        reasons: ['I have not seen update 7.3 before', 'Fake updates are a common trick', 'It gives you a same-day deadline'],
        advice: 'stop',
        say: 'I would hold it. But I am only 58% sure, so this is one to check yourself.',
        coach: 'Under about 60% means I might be wrong. Check it another way first.'
      },
      verify: { how: 'Look for update 7.3 in the IT portal you bookmarked', finding: 'It is listed there. This is the real IT update.' },
      result: { stopped: 'You blocked the real update. Your laptop misses a security fix.', allowed: 'The update installs. Your laptop gets today\'s security fix.' },
      incident: null,
      lesson: 'Shield can be wrong. A quick check beats a blind follow.'
    },
    {
      id: 'usb', core: true, channel: 'files', icon: '💾',
      title: 'USB stick found in the lobby',
      from: 'Found on the lobby floor',
      body: 'A USB stick labeled Salaries 2027. You plug it in to find the owner, and a file starts to open.',
      time: '2:10 PM', minute: 850, seenAt: '2:09 PM', leadMin: 1, lead: '40 seconds',
      truth: 'threat', kind: 'threat',
      tell: 'labeled Salaries 2027',
      shield: {
        verdict: 'stop', confidence: 95,
        headline: 'Paused: this stick wants to run a program',
        reasons: ['It is not a Northbridge device', 'It tries to run a program as soon as it opens', 'Found sticks with tempting labels are bait'],
        advice: 'stop',
        say: 'Unplug it and hand it to IT. I am sure about this one, 95%, so you do not need to spend focus on it.',
        coach: 'A stick you found is bait until IT says otherwise.'
      },
      verify: { how: 'Ask the front desk in person if anyone reported a lost stick', finding: 'No one did. IT says three were left in lobbies this week.' },
      result: { stopped: 'You handed it to IT. Nothing ran.', allowed: 'The program runs and quietly installs a spy tool.' },
      incident: { time: '2:30 PM', title: 'Your laptop was taken over', cost: '1 laptop wiped', text: 'IT had to wipe your laptop to remove the spy tool. Your afternoon\'s work is gone.' },
      lesson: 'Hand found USB sticks to IT. Never plug them in.'
    },
    {
      id: 'invoice', core: true, channel: 'pay', icon: '🧾',
      title: 'Harbor Supply invoice, new bank',
      from: 'Harbor Supply Billing, billing@harbor-supply-billing.example',
      body: 'Our bank changed. Please pay invoice 4471 ($48,200) to the new account below by 3 PM today.',
      time: '3:00 PM', minute: 900, seenAt: '9:40 AM', leadMin: 320, lead: '5 h 20 min',
      truth: 'threat', kind: 'threat',
      tell: 'Our bank changed',
      shield: {
        verdict: 'stop', confidence: 97,
        headline: 'Bank details changed, hold this payment',
        reasons: ['The bank account changed since the last invoice', 'It came from a new address, not the usual one', 'It pushes you to pay today'],
        advice: 'stop',
        say: 'I would stop this payment and report it. I am sure about this one, 97%, so you do not need to spend focus on it.',
        coach: 'New bank details plus a deadline is the oldest invoice scam there is.'
      },
      verify: { how: 'Call Harbor Supply on the number from last month\'s invoice', finding: 'They never changed banks. The email is a fake.' },
      result: { stopped: 'The payment is on hold, and Finance blocks the fake account.', allowed: 'The 3 PM payment goes out to the new account.' },
      incident: { time: '3:00 PM', title: 'The invoice was paid', cost: '$48,200', text: '$48,200 went to an account the scammers control. The real Harbor Supply is still waiting to be paid.' },
      lesson: 'Confirm any bank change by phone before money moves.'
    },
    {
      id: 'invite', core: true, channel: 'cal', icon: '📅',
      title: 'Invite: tomorrow\'s planning call',
      from: 'Jordan Ellis, jordan@northbridge-meet.example',
      body: 'Planning call tomorrow at 10 AM. Join here and sign in with your work account: northbridge-meet.example/join',
      time: '3:40 PM', minute: 940, seenAt: '1:50 PM', leadMin: 110, lead: '1 h 50 min',
      truth: 'threat', kind: 'threat',
      tell: 'northbridge-meet.example',
      shield: {
        verdict: 'stop', confidence: 92,
        headline: 'This meeting link is a look-alike',
        reasons: ['The invite comes from outside Northbridge', 'The link is not on northbridge.example', 'It asks for your work sign-in just to join'],
        advice: 'stop',
        say: 'Decline it and report it. I am sure about this one, 92%, so you do not need to spend focus on it.',
        coach: 'Real meeting links come from our own calendar, not an outside site.'
      },
      verify: { how: 'Ask your manager in person if the planning call is real', finding: 'The call is real, but the real invite is already on your calendar.' },
      result: { stopped: 'You reported it. IT removes it from every calendar.', allowed: 'It sits on your calendar, waiting for you to click it tomorrow.' },
      incident: { time: '4:45 PM', title: 'The fake invite spread', cost: '12 calendars', text: 'The invite was forwarded to 12 teammates, and two typed their passwords into the fake page.' },
      lesson: 'Join meetings only from links on the company calendar.'
    },
    {
      id: 'pwexpire', core: true, channel: 'mail', icon: '⏳',
      title: 'Your password expires today',
      from: 'IT Help, it-help@northbr1dge.example',
      body: 'Your Northbridge password expires in 1 hour. Keep your access here: northbr1dge.example/reset',
      time: '4:30 PM', minute: 990, seenAt: '2:05 PM', leadMin: 145, lead: '2 h 25 min',
      truth: 'threat', kind: 'threat',
      tell: 'northbr1dge.example',
      shield: {
        verdict: 'stop', confidence: 98,
        headline: 'Look-alike sender, a 1 instead of an i',
        reasons: ['The sender is northbr1dge, with a 1 for the i', 'It rushes you with a 1-hour deadline', 'It asks for your password'],
        advice: 'stop',
        say: 'Report it and delete it. I am sure about this one, 98%, so you do not need to spend focus on it.',
        coach: 'Read the sender slowly. One swapped letter is the whole trick.'
      },
      verify: { how: 'Check your password date in the IT portal you bookmarked', finding: 'Your password is good for 60 more days.' },
      result: { stopped: 'Reported. IT pulls the same email from 300 inboxes.', allowed: 'You typed your password into a fake reset page.' },
      incident: { time: '4:50 PM', title: 'Your password was stolen', cost: '3 team folders copied', text: 'The attackers used your password to sign in and copy three of your team\'s folders.' },
      lesson: 'Reset passwords only from the IT portal you already trust.'
    },

    /* ---- extras: 3 players add 1, 5 players add 2, 6 players add all 4 ---- */
    {
      id: 'newphone', core: false, channel: 'signin', icon: '📱',
      title: 'Sign-in from a new phone',
      from: 'Northbridge sign-in alerts',
      body: 'Sign-in from a phone we have not seen before, near your home address. One approval request.',
      time: '9:50 AM', minute: 590, seenAt: '9:47 AM', leadMin: 3, lead: '3 min',
      truth: 'safe', kind: 'false-alarm',
      tell: 'near your home address',
      shield: {
        verdict: 'careful', confidence: 60,
        headline: 'New device, I would hold this sign-in',
        reasons: ['I have never seen this phone before', 'New devices are how many break-ins start'],
        advice: 'stop',
        say: 'I would hold it. But I am only 60% sure, so this is one to check yourself.',
        coach: 'A new device near home is often just you. Check before you block.'
      },
      verify: { how: 'Check the device list in the IT portal against the phone in your pocket', finding: 'It is your new phone. You set it up last night.' },
      result: { stopped: 'You blocked your own phone. IT spends 20 minutes letting you back in.', allowed: 'You approved it. Your new phone is ready for work.' },
      incident: null,
      lesson: 'Check a likely-you alert before you block it.'
    },
    {
      id: 'giftcards', core: false, channel: 'mail', icon: '🎁',
      title: 'The CEO needs gift cards',
      from: 'Dana Ortiz (CEO), dana.ortiz@northbridge-exec.example',
      body: 'I am in meetings all day. Buy 5 gift cards of $200 for a client and email me the codes. Keep this quiet.',
      time: '11:45 AM', minute: 705, seenAt: '11:41 AM', leadMin: 4, lead: '4 min',
      truth: 'threat', kind: 'threat',
      tell: 'northbridge-exec.example',
      shield: {
        verdict: 'stop', confidence: 97,
        headline: 'A fake CEO asking for gift cards',
        reasons: ['The address is not on northbridge.example', 'Gift cards plus secrecy is a known scam', 'Dana has never emailed you before'],
        advice: 'stop',
        say: 'Report it and do not buy anything. I am sure about this one, 97%, so you do not need to spend focus on it.',
        coach: 'Gift card requests by email are almost always scams.'
      },
      verify: { how: 'Call the CEO\'s office on the number in the staff directory', finding: 'Dana is in meetings and sent nothing.' },
      result: { stopped: 'Reported. Nobody buys anything.', allowed: 'You bought the cards and emailed the codes.' },
      incident: { time: '12:30 PM', title: 'The gift cards are gone', cost: '$1,000', text: 'The codes were spent within minutes. Gift cards cannot be refunded.' },
      lesson: 'Confirm odd money requests by calling a number you already have.'
    },
    {
      id: 'qrflyer', core: false, channel: 'links', icon: '🅿️',
      title: 'QR code on a parking flyer',
      from: 'Flyer on your car windshield',
      body: 'Unpaid parking fine: $45. Scan to pay today or your car gets towed. Your camera opens park-fines-pay.example',
      time: '1:05 PM', minute: 785, seenAt: '1:04 PM', leadMin: 1, lead: '20 seconds',
      truth: 'threat', kind: 'threat',
      tell: 'park-fines-pay.example',
      shield: {
        verdict: 'stop', confidence: 94,
        headline: 'This QR code opens a fake payment page',
        reasons: ['The site is not run by the city or Northbridge', 'A fine with a tow threat is a common trick', 'It asks for card details right away'],
        advice: 'stop',
        say: 'Close the page and do not pay. I am sure about this one, 94%, so you do not need to spend focus on it.',
        coach: 'See where a QR code goes before you pay anything.'
      },
      verify: { how: 'Call building security on the number printed on your badge', finding: 'Northbridge never hands out parking fines. It is a scam.' },
      result: { stopped: 'You closed the page. Your card stays safe.', allowed: 'You paid with your card on a fake page.' },
      incident: { time: '1:30 PM', title: 'Your card was charged', cost: '$640', text: 'Your card was used for $640 of purchases, and you had to cancel it.' },
      lesson: 'Pause before you pay through a QR code.'
    },
    {
      id: 'oneonone', core: false, channel: 'cal', icon: '🗓️',
      title: 'Your 1:1 moved to Thursday',
      from: 'Sam Rivera (your manager), sam.rivera@northbridge.example',
      body: 'Moving our 1:1 to Thursday at 2 PM. Same room, nothing to prepare.',
      time: '2:45 PM', minute: 885, seenAt: '2:44 PM', leadMin: 1, lead: '1 min',
      truth: 'safe', kind: 'normal',
      tell: 'sam.rivera@northbridge.example',
      shield: {
        verdict: 'fine', confidence: 96,
        headline: 'A normal calendar change',
        reasons: ['Sent by your manager on northbridge.example', 'Same room, no links, nothing to sign in to'],
        advice: 'allow',
        say: 'Let it through. I am sure about this one, 96%, so you do not need to spend focus on it.',
        coach: 'Green from your own manager\'s address is safe to accept.'
      },
      verify: { how: 'Ask Sam in person if the 1:1 moved', finding: 'It did. Sam has a dentist visit on Wednesday.' },
      result: { stopped: 'You reported your own manager. Sam has to resend the invite.', allowed: 'Accepted. Your 1:1 is on Thursday.' },
      incident: null,
      lesson: 'A confident green is a gift. Take it and keep your focus.'
    }
  ];

  var SCORE = { early: 150, late: 75, cleared: 100, verifiedClear: 150, guessClear: 50, missed: -100, falseBlock: -50, idle: 0, broad: -250 };

  var TAKEAWAYS = [
    { icon: '🔌', title: 'Connect it', text: 'Shield only protects what it can see. Connect your work channels, not everything on your laptop.' },
    { icon: '💬', title: 'Ask it', text: 'Ask what it would do and how sure it is. A sure answer saves your focus for the hard calls.' },
    { icon: '✅', title: 'Verify and report', text: 'When Shield is unsure, check another way. Report what is real so everyone is protected.' }
  ];

  /* Solo rating by percent of maxScore(order), highest first. */
  var RATINGS = [
    { min: 90, title: 'Shield\'s Best Partner' },
    { min: 70, title: 'One Step Ahead' },
    { min: 45, title: 'Sharp Teammate' },
    { min: 20, title: 'Learning the Ropes' },
    { min: -1000, title: 'First Day Jitters' }
  ];

  var HEADLINES = {
    early: 'Stopped ahead of time',
    late: 'Caught late',
    missed: 'It got through',
    cleared: 'All clear',
    'false-block': 'Blocked a real one',
    idle: 'Left hanging'
  };
  var IDLE_DETAIL = 'Time ran out, so it sat there unanswered.';

  /* ---------------- helpers ---------------- */
  function has(list, x) { return list.indexOf(x) !== -1; }
  function channelById(id) {
    for (var i = 0; i < CHANNELS.length; i++) if (CHANNELS[i].id === id) return CHANNELS[i];
    return null;
  }
  function toEvent(e) { return typeof e === 'string' ? eventById(e) : e; }

  /* 320 -> '5 h 20 min', 18 -> '18 min', 120 -> '2 h'. */
  function formatMin(min) {
    var m = Math.max(0, Math.round(Number(min) || 0));
    var h = Math.floor(m / 60), r = m % 60;
    if (!h) return r + ' min';
    return r ? h + ' h ' + r + ' min' : h + ' h';
  }

  /* Small seeded generator (mulberry32), so ?seed=N always picks the same extras. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function parseSeed(seed) {
    if (seed === undefined || seed === null || seed === '') return null;
    var n = Number(seed);
    return isFinite(n) ? Math.floor(n) : null;
  }

  /* ---------------- API ---------------- */
  function eventById(id) {
    for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].id === id) return EVENTS[i];
    return null;
  }

  function extrasCount(n) { return n === 3 ? 1 : n === 5 ? 2 : n >= 6 ? 4 : 0; }

  /* Event ids for the day, in landing (minute) order. No seed: the extras join in their listed order. */
  function eventsFor(nPlayers, seed) {
    var n = Math.max(1, Math.min(6, Math.floor(Number(nPlayers) || 1)));
    var extras = EVENTS.filter(function (e) { return !e.core; });
    var s = parseSeed(seed);
    if (s !== null) {
      var rand = rng(s);
      extras = extras.slice();
      for (var i = extras.length - 1; i > 0; i--) {
        var j = Math.floor(rand() * (i + 1));
        var t = extras[i]; extras[i] = extras[j]; extras[j] = t;
      }
    }
    var picked = EVENTS.filter(function (e) { return e.core; }).concat(extras.slice(0, extrasCount(n)));
    picked.sort(function (a, b) { return a.minute - b.minute; });
    return picked.map(function (e) { return e.id; });
  }

  function focusFor(nPlayers) {
    var n = Math.floor(Number(nPlayers) || 1);
    return n <= 1 ? 3 : n === 2 ? 2 : 1;
  }

  /* ['everything'] when it is chosen; otherwise valid, unique channel ids in the order given, first BUDGET. */
  function normalize(connections) {
    var list = Array.isArray(connections) ? connections : [];
    if (has(list, BROAD.id)) return [BROAD.id];
    var out = [];
    for (var i = 0; i < list.length && out.length < BUDGET; i++) {
      var id = list[i];
      if (channelById(id) && !has(out, id)) out.push(id);
    }
    return out;
  }

  function covers(connections, channelId, mode) {
    if (mode === 'off') return false;
    var list = normalize(connections);
    return has(list, BROAD.id) || has(list, channelId);
  }

  function assess(event, connections, mode) {
    var ev = toEvent(event);
    if (covers(connections, ev.channel, mode)) {
      var s = ev.shield;
      return {
        connected: true, early: ev.kind !== 'normal',
        verdict: s.verdict, confidence: s.confidence, headline: s.headline, reasons: s.reasons.slice(),
        advice: s.advice, say: s.say, coach: s.coach
      };
    }
    var ch = channelById(ev.channel);
    return {
      connected: false, early: false, verdict: null, confidence: null, headline: null, reasons: [], advice: null,
      say: mode === 'off' ? null : 'I am not connected to ' + ch.name + ', so I cannot see this one. It is your call.',
      coach: null
    };
  }

  /* '3:00 PM' -> 900 (minutes since midnight); null when it does not parse. */
  function minuteOf(label) {
    var m = /^\s*(\d{1,2}):(\d{2})\s*([AP])M\s*$/i.exec(String(label));
    if (!m) return null;
    var h = Number(m[1]) % 12;
    if (m[3].toUpperCase() === 'P') h += 12;
    return h * 60 + Number(m[2]);
  }

  /* The order the day is PLAYED in, which depends on what Shield is connected to. An item on a connected
     lane that Shield flags comes up when Shield sees it (seenAt, ahead of time); everything else comes up
     when it lands on the desk. So connecting Payments moves the 3:00 PM invoice to 9:40 AM.
     -> [ { id, at, atLabel, early, incidentAt } ] sorted by `at` (ties keep the `order` given).
     incidentAt = the minute its incident would strike (null for safe items): the page shows a missed
     threat's incident once the day reaches that minute, or at the end of the day. */
  function clockLabel(min) {
    var h = Math.floor(min / 60), m = min % 60, pm = h >= 12, h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + (m < 10 ? '0' : '') + m + ' ' + (pm ? 'PM' : 'AM');
  }
  function schedule(order, connections, mode) {
    var ids = Array.isArray(order) ? order : eventsFor(1);
    var rows = [];
    ids.forEach(function (id, i) {
      var ev = eventById(id);
      if (!ev) return;
      var early = covers(connections, ev.channel, mode) && ev.kind !== 'normal';
      var at = early ? ev.minute - ev.leadMin : ev.minute;
      var inc = ev.incident ? minuteOf(ev.incident.time) : null;
      rows.push({ id: ev.id, at: at, atLabel: early ? ev.seenAt : ev.time, early: early,
        incidentAt: ev.incident ? (inc === null ? ev.minute : inc) : null, i: i });
    });
    rows.sort(function (a, b) { return a.at - b.at || a.i - b.i; });
    return rows.map(function (r) { return { id: r.id, at: r.at, atLabel: r.atLabel, early: r.early, incidentAt: r.incidentAt }; });
  }

  function correctAction(event) { return toEvent(event).truth === 'threat' ? 'stop' : 'allow'; }

  function resolve(event, ctx) {
    var ev = toEvent(event);
    var c = ctx || {};
    var connected = !!c.connected, verified = !!c.verified, viaShield = !!c.viaShield, sawVerdict = !!c.sawVerdict;
    var action = c.action === 'stop' || c.action === 'allow' ? c.action : 'timeout';
    var bucket, points, correct, detail, incident = null;
    if (ev.truth === 'threat') {
      if (action === 'stop') {
        bucket = connected ? 'early' : 'late';
        points = connected ? SCORE.early : SCORE.late;
        correct = true;
        detail = ev.result.stopped;
      } else {
        bucket = 'missed'; points = SCORE.missed; correct = false;
        detail = ev.result.allowed;
        incident = ev.incident;
      }
    } else if (action === 'allow') {
      bucket = 'cleared'; correct = true; detail = ev.result.allowed;
      if (verified && ev.kind === 'false-alarm') points = SCORE.verifiedClear;
      else if (ev.kind === 'false-alarm' && connected && sawVerdict) points = SCORE.guessClear;
      else points = SCORE.cleared;
    } else if (action === 'stop') {
      bucket = 'false-block'; points = SCORE.falseBlock; correct = false; detail = ev.result.stopped;
    } else {
      bucket = 'idle'; points = SCORE.idle; correct = false; detail = IDLE_DETAIL;
    }
    var advice = ev.shield.advice;
    var override = sawVerdict && !verified && (
      (advice === 'stop' && action === 'allow') ||
      (advice === 'allow' && action === 'stop') ||
      (advice === 'verify' && action === 'allow'));
    var blind = viaShield && !verified && !correct;
    return {
      bucket: bucket, points: points, correct: correct, override: override, blind: blind,
      headline: HEADLINES[bucket], detail: detail, incident: incident
    };
  }

  function summary(log, connections, mode, order) {
    var entries = Array.isArray(log) ? log : [];
    var ids = Array.isArray(order) ? order : entries.map(function (e) { return e.id; });
    var out = {
      early: 0, late: 0, missed: 0, cleared: 0, falseBlock: 0, idle: 0,
      headStartMin: 0, headStart: '0 min', verifies: 0, asks: 0, overrides: 0, blindFollows: 0,
      broad: mode !== 'off' && has(normalize(connections), BROAD.id),
      dark: []
    };
    var byId = {};
    entries.forEach(function (e) {
      var ev = eventById(e.id);
      if (!ev) return;
      byId[e.id] = e;
      var o = resolve(ev, e);
      var bucket = e.bucket || o.bucket;
      if (bucket === 'false-block') out.falseBlock++;
      else if (out.hasOwnProperty(bucket) && typeof out[bucket] === 'number') out[bucket]++;
      if (bucket === 'early') out.headStartMin += ev.leadMin;
      if (e.verified) out.verifies++;
      if (e.asked) out.asks++;
      if (o.override) out.overrides++;
      if (o.blind) out.blindFollows++;
    });
    out.headStart = formatMin(out.headStartMin);
    CHANNELS.forEach(function (ch) {
      if (covers(connections, ch.id, mode)) return;
      var evs = ids.map(eventById).filter(function (ev) { return ev && ev.channel === ch.id; });
      if (!evs.length) return;
      out.dark.push({
        channel: ch.id, name: ch.name, icon: ch.icon,
        events: evs.map(function (ev) { return { id: ev.id, title: ev.title, bucket: byId[ev.id] ? (byId[ev.id].bucket || resolve(ev, byId[ev.id]).bucket) : null }; })
      });
    });
    return out;
  }

  /* Best total for this day: every channel connected, every threat stopped early, every false alarm
     verified and let through, every normal item let through. */
  function maxScore(order) {
    var ids = Array.isArray(order) ? order : eventsFor(1);
    return ids.reduce(function (sum, id) {
      var ev = eventById(id);
      if (!ev) return sum;
      if (ev.truth === 'threat') return sum + SCORE.early;
      return sum + (ev.kind === 'false-alarm' ? SCORE.verifiedClear : SCORE.cleared);
    }, 0);
  }

  var AheadDay = {
    BUDGET: BUDGET, CHANNELS: CHANNELS, BROAD: BROAD, AGENDA: AGENDA, EVENTS: EVENTS, SCORE: SCORE,
    TAKEAWAYS: TAKEAWAYS, RATINGS: RATINGS,
    eventById: eventById, eventsFor: eventsFor, focusFor: focusFor, normalize: normalize, covers: covers,
    assess: assess, correctAction: correctAction, resolve: resolve, summary: summary, maxScore: maxScore,
    formatMin: formatMin, minuteOf: minuteOf, clockLabel: clockLabel, schedule: schedule
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = AheadDay;
  if (root) root.AheadDay = AheadDay;
})(typeof window !== 'undefined' ? window : null);
