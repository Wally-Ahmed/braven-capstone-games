/* games/first-week-hunt/scene.js
   First Week Hunt: the illustrated Northbridge Co. office (2400 x 900 scene units).
   Art, per-object risky/safe states, animations and hotspot boxes only.
   Classic script. Sets window.HuntScene = { W, H, html, spots, setFixed, setHint, reset }. */
(function () {
  'use strict';

  var W = 2400, H = 900;
  var FF = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  var INK = '#061226', NAVY = '#0c2647', SLATE = '#14365c', STEEL = '#8fb4d4', MIST = '#d7eeff';
  /* navy / teal palette (docs/palette-2026-12-01/PALETTE.md). Constants renamed with their values: COBALT (blue) is the old pink, MINT the old yellow, SKY the old purple, GOOD the old lime, BAD the old red.
     Meaning-carrying and kept on purpose: GOOD / OK green (safe, go), BAD red (danger, deny), WARN amber (door held open), NOTE yellow (the label says "yellow note"). */
  var COBALT = '#5b8cff', CYAN = '#22e4ff', MINT = '#5eead4', TEAL = '#1fc7c1', SKY = '#38bdf8', GOOD = '#62e87b', BAD = '#ff5a5f', OK = '#12924a', WARN = '#ffc93c', NOTE = '#ffecb8';

  /* Clickable boxes (scene units). Non-overlapping, every w and h >= 90. */
  var SPOTS = {
    sticky:   { x: 600,  y: 300, w: 220, h: 304 },
    laptop:   { x: 824,  y: 432, w: 184, h: 172 },
    usb:      { x: 436,  y: 784, w: 214, h: 104 },
    qr:       { x: 1474, y: 146, w: 212, h: 270 },
    tailgate: { x: 400,  y: 222, w: 196, h: 544 },
    post:     { x: 2020, y: 82,  w: 194, h: 348 },
    update:   { x: 1208, y: 300, w: 248, h: 304 },
    mfa:      { x: 2140, y: 440, w: 170, h: 224 },
    locked:   { x: 1016, y: 432, w: 184, h: 172 },
    shred:    { x: 1912, y: 552, w: 102, h: 214 },
    poster:   { x: 974,  y: 92,  w: 230, h: 320 },
    badge:    { x: 14,   y: 346, w: 174, h: 420 },
    printer:  { x: 1698, y: 422, w: 208, h: 344 },
    photo:    { x: 822,  y: 104, w: 146, h: 174 },
    restart:  { x: 1464, y: 432, w: 228, h: 172 },
    mfaok:    { x: 2218, y: 82,  w: 176, h: 348 }
  };

  /* ---------- tiny SVG string helpers ---------- */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function attrs(o) {
    var s = '', k, v;
    for (k in o) {
      if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
      v = o[k];
      if (v === null || v === undefined || v === false) continue;
      s += ' ' + k + '="' + v + '"';
    }
    return s;
  }
  function tag(n, o, inner) { return '<' + n + attrs(o) + (inner == null ? '/>' : '>' + inner + '</' + n + '>'); }
  function ext(a, b) { if (b) { for (var k in b) { if (Object.prototype.hasOwnProperty.call(b, k)) a[k] = b[k]; } } return a; }
  function R(x, y, w, h, fill, rx, o) { return tag('rect', ext({ x: x, y: y, width: w, height: h, rx: rx || null, fill: fill }, o)); }
  function C(cx, cy, r, fill, o) { return tag('circle', ext({ cx: cx, cy: cy, r: r, fill: fill }, o)); }
  function E(cx, cy, rx, ry, fill, o) { return tag('ellipse', ext({ cx: cx, cy: cy, rx: rx, ry: ry, fill: fill }, o)); }
  function P(d, fill, o) { return tag('path', ext({ d: d, fill: fill || 'none' }, o)); }
  function S(d, stroke, sw, o) { return tag('path', ext({ d: d, fill: 'none', stroke: stroke, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, o)); }
  function L(x1, y1, x2, y2, stroke, sw, o) { return tag('line', ext({ x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke, 'stroke-width': sw, 'stroke-linecap': 'round' }, o)); }
  function cls(c, inner) { return tag('g', { 'class': c }, inner); }
  function tr(x, y, inner, more) { return tag('g', { transform: 'translate(' + x + ' ' + y + ')' + (more ? ' ' + more : '') }, inner); }
  function T(x, y, s, size, o) {
    o = o || {};
    return tag('text', {
      x: x, y: y, 'font-family': FF, 'font-size': size, 'font-weight': o.w || 700,
      fill: o.fill || INK, 'text-anchor': o.a || 'middle',
      textLength: o.fit || null, lengthAdjust: o.fit ? 'spacingAndGlyphs' : null
    }, esc(s));
  }
  function rng(seed) { var s = seed; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

  /* ---------- CSS (lives inside the svg; every class is hs- prefixed) ---------- */
  var CSS = [
    '.hunt-scene{display:block;background:#c2e5ff}',
    '.hunt-scene .hs-safe,.hunt-scene .hs-fine,.hunt-scene .hs-ring{display:none}',
    '.hunt-scene .hs-fixed>.hs-safe,.hunt-scene .hs-fixed>.hs-fine,.hunt-scene .hs-hint>.hs-ring{display:inline}',
    '.hunt-scene .hs-haz.hs-fixed:not(.hs-anim)>.hs-risky{display:none}',
    '.hunt-scene .hs-haz.hs-anim>.hs-risky{animation:hs-out .45s ease-in forwards}',
    '.hunt-scene .hs-haz.hs-anim>.hs-safe{animation:hs-in .4s .1s ease-out both}',
    '.hunt-scene .hs-decoy.hs-anim .hs-fine-in{animation:hs-pop .4s cubic-bezier(.3,1.6,.5,1) both;transform-box:fill-box;transform-origin:50% 50%}',
    '.hunt-scene .hs-hint>.hs-ring{animation:hs-pulse 1.2s ease-in-out infinite}',
    /* sticky: note peels and flies off, screen swaps to the password manager */
    '.hunt-scene .hs-haz.hs-anim[data-spot=sticky]>.hs-risky{animation:hs-out-late .55s linear forwards}',
    '.hunt-scene .hs-anim .hs-note{animation:hs-peel .55s cubic-bezier(.5,0,.8,.5) forwards;transform-box:fill-box;transform-origin:90% 0}',
    '.hunt-scene .hs-anim .hs-oldscreen{animation:hs-out .3s ease-in forwards}',
    '.hunt-scene .hs-haz.hs-anim[data-spot=sticky]>.hs-safe{animation:hs-in .3s .2s ease-out both}',
    /* laptop: lock screen rolls down over the inbox */
    '.hunt-scene .hs-haz.hs-anim[data-spot=laptop]>.hs-risky{animation:hs-out-late .5s linear forwards}',
    '.hunt-scene .hs-haz.hs-anim[data-spot=laptop]>.hs-safe{animation:none}',
    '.hunt-scene .hs-anim .hs-blind{animation:hs-blind .4s cubic-bezier(.3,.7,.3,1) both;transform-box:fill-box;transform-origin:50% 0}',
    '.hunt-scene .hs-anim .hs-lockui{animation:hs-drop .5s .05s cubic-bezier(.3,1.3,.5,1) both}',
    /* usb: stick slides into a sealed IT bag */
    '.hunt-scene .hs-haz.hs-anim[data-spot=usb]>.hs-risky{animation:hs-usb .45s ease-in forwards;transform-box:fill-box;transform-origin:70% 50%}',
    '.hunt-scene .hs-haz.hs-anim[data-spot=usb]>.hs-safe{animation:hs-bag .45s cubic-bezier(.3,1.3,.5,1) both;transform-box:fill-box;transform-origin:50% 100%}',
    '.hunt-scene .hs-anim .hs-stamp{animation:hs-stamp .55s ease-out both;transform-box:fill-box;transform-origin:50% 50%}',
    /* qr: sticker peels off and crumples, a Reported tag swings in */
    '.hunt-scene .hs-haz.hs-anim[data-spot=qr]>.hs-risky{animation:hs-qrpeel .5s cubic-bezier(.5,0,.7,.5) forwards;transform-box:fill-box;transform-origin:100% 0}',
    '.hunt-scene .hs-haz.hs-anim[data-spot=qr]>.hs-safe{animation:hs-in .3s .15s ease-out both}',
    '.hunt-scene .hs-anim .hs-crumple{animation:hs-pop .4s .2s cubic-bezier(.3,1.6,.5,1) both;transform-box:fill-box;transform-origin:50% 50%}',
    '.hunt-scene .hs-anim .hs-tag{animation:hs-swing .45s .15s ease-out both;transform-box:fill-box;transform-origin:8% 50%}',
    /* tailgate: door swings shut, reader goes red, stranger turns to reception */
    '.hunt-scene .hs-haz.hs-anim[data-spot=tailgate]>.hs-risky{animation:hs-out .35s ease-in forwards}',
    '.hunt-scene .hs-haz.hs-anim[data-spot=tailgate]>.hs-safe{animation:none}',
    '.hunt-scene .hs-anim .hs-door{animation:hs-shut .5s cubic-bezier(.3,.8,.4,1) both;transform-box:fill-box;transform-origin:100% 50%}',
    '.hunt-scene .hs-anim .hs-turn{animation:hs-in .3s .25s ease-out both}',
    '.hunt-scene .hs-anim .hs-sign{animation:hs-drop .45s .1s cubic-bezier(.3,1.4,.5,1) both}',
    '.hunt-scene .hs-anim .hs-xlight{animation:hs-pop .35s .2s cubic-bezier(.3,1.6,.5,1) both;transform-box:fill-box;transform-origin:50% 50%}',
    /* post: the photo flips from the badge to a coffee cup */
    '.hunt-scene .hs-haz.hs-anim[data-spot=post]>.hs-risky{animation:hs-flipout .25s ease-in forwards;transform-box:fill-box;transform-origin:50% 50%}',
    '.hunt-scene .hs-haz.hs-anim[data-spot=post]>.hs-safe{animation:hs-flipin .3s .22s ease-out both;transform-box:fill-box;transform-origin:50% 50%}',
    '.hunt-scene .hs-anim .hs-tick{animation:hs-pop .3s .3s cubic-bezier(.3,1.6,.5,1) both;transform-box:fill-box;transform-origin:50% 50%}',
    /* update: nag dialog closes, install bar fills, check pops */
    '.hunt-scene .hs-haz.hs-anim[data-spot=update]>.hs-risky{animation:hs-shrink .3s ease-in forwards;transform-box:fill-box;transform-origin:50% 50%}',
    '.hunt-scene .hs-haz.hs-anim[data-spot=update]>.hs-safe{animation:hs-in .2s .1s ease-out both}',
    '.hunt-scene .hs-anim .hs-progress{animation:hs-fill .4s .15s cubic-bezier(.4,0,.2,1) both;transform-box:fill-box;transform-origin:0 50%}',
    '.hunt-scene .hs-anim .hs-check{animation:hs-pop .3s .3s cubic-bezier(.3,1.6,.5,1) both;transform-box:fill-box;transform-origin:50% 50%}',
    /* mfa: prompt denied, shield pops, buzzing stops */
    '.hunt-scene .hs-haz.hs-anim[data-spot=mfa]>.hs-risky{animation:hs-shrink .3s ease-in forwards;transform-box:fill-box;transform-origin:50% 50%}',
    '.hunt-scene .hs-haz.hs-anim[data-spot=mfa]>.hs-safe{animation:hs-pop .4s .15s cubic-bezier(.3,1.5,.5,1) both;transform-box:fill-box;transform-origin:50% 50%}',
    '.hunt-scene .hs-fixed .hs-amb-buzz{animation:none}',
    /* ambient life: transform/opacity only */
    '.hunt-scene .hs-amb-glow{animation:hs-flicker 3.4s ease-in-out infinite}',
    '.hunt-scene .hs-amb-steam{animation:hs-steam 2.6s ease-out infinite;transform-box:fill-box;transform-origin:50% 100%}',
    '.hunt-scene .hs-amb-steam2{animation-delay:-1.3s}',
    '.hunt-scene .hs-amb-sway{animation:hs-sway 3.8s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}',
    '.hunt-scene .hs-amb-bob{animation:hs-bob 1.5s ease-in-out infinite}',
    '.hunt-scene .hs-amb-led{animation:hs-blink 1.6s linear infinite}',
    '.hunt-scene .hs-sec{animation:hs-spin 60s steps(60,end) infinite}',
    '.hunt-scene .hs-amb-buzz{animation:hs-buzz 1.4s linear infinite;transform-box:fill-box;transform-origin:50% 50%}',
    '.hunt-scene .hs-amb-lines{animation:hs-lines 1.4s linear infinite}',
    '.hunt-scene .hs-amb-pulse{animation:hs-glowp 2.2s ease-in-out infinite}',
    '@keyframes hs-out{from{opacity:1}to{opacity:0;visibility:hidden}}',
    '@keyframes hs-out-late{0%,70%{opacity:1}100%{opacity:0;visibility:hidden}}',
    '@keyframes hs-in{from{opacity:0}to{opacity:1}}',
    '@keyframes hs-pop{0%{transform:scale(0);opacity:0}60%{opacity:1}100%{transform:none;opacity:1}}',
    '@keyframes hs-peel{0%{transform:none}30%{transform:rotate(-16deg) translate(-4px,-4px)}100%{transform:translate(170px,-250px) rotate(-70deg) scale(.35);opacity:0}}',
    '@keyframes hs-blind{from{transform:scaleY(0)}to{transform:none}}',
    '@keyframes hs-drop{0%{transform:translateY(-36px);opacity:0}100%{transform:none;opacity:1}}',
    '@keyframes hs-usb{0%{transform:none}100%{transform:translate(-14px,6px) scale(.55);opacity:0;visibility:hidden}}',
    '@keyframes hs-bag{0%{transform:translateY(-34px) scale(.85);opacity:0}100%{transform:none;opacity:1}}',
    '@keyframes hs-stamp{0%,45%{transform:scale(1.9);opacity:0}100%{transform:none;opacity:1}}',
    '@keyframes hs-qrpeel{0%{transform:none}35%{transform:rotate(-22deg)}100%{transform:translate(-60px,24px) rotate(-90deg) scale(.2);opacity:0;visibility:hidden}}',
    '@keyframes hs-swing{0%{transform:rotate(-30deg);opacity:0}40%{transform:rotate(10deg);opacity:1}75%{transform:rotate(-4deg)}100%{transform:none;opacity:1}}',
    '@keyframes hs-shut{0%{transform:scaleX(.25);opacity:.5}100%{transform:none;opacity:1}}',
    '@keyframes hs-flipout{to{transform:scaleX(0);visibility:hidden}}',
    '@keyframes hs-flipin{from{transform:scaleX(0)}to{transform:none}}',
    '@keyframes hs-shrink{to{transform:scale(.7);opacity:0;visibility:hidden}}',
    '@keyframes hs-fill{from{transform:scaleX(0)}to{transform:none}}',
    '@keyframes hs-pulse{0%,100%{opacity:.4}50%{opacity:1}}',
    '@keyframes hs-flicker{0%,100%{opacity:.55}42%{opacity:.95}47%{opacity:.6}52%{opacity:.9}}',
    '@keyframes hs-steam{0%{transform:translateY(8px) scaleY(.6);opacity:0}35%{opacity:.85}100%{transform:translateY(-26px) scaleY(1.1);opacity:0}}',
    '@keyframes hs-sway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}',
    '@keyframes hs-bob{0%,100%{transform:none}50%{transform:translateY(-5px)}}',
    '@keyframes hs-blink{0%,55%{opacity:1}56%,100%{opacity:.2}}',
    '@keyframes hs-spin{to{transform:rotate(360deg)}}',
    '@keyframes hs-buzz{0%,36%,100%{transform:none}4%,12%,20%,28%{transform:translateX(-3px) rotate(-3deg)}8%,16%,24%,32%{transform:translateX(3px) rotate(3deg)}}',
    '@keyframes hs-lines{0%,36%,100%{opacity:1}50%,86%{opacity:.35}}',
    '@keyframes hs-glowp{0%,100%{opacity:.3}50%{opacity:.8}}',
    '@media (prefers-reduced-motion:reduce){.hunt-scene *{animation:none!important;transition:none!important}.hunt-scene .hs-haz.hs-fixed>.hs-risky{display:none!important}}'
  ].join('');

  /* ---------- reusable drawings ---------- */
  function padlock(cx, cy, body, shackle) {
    return tr(cx, cy, S('M-11 -4 v-9 a11 11 0 0 1 22 0 v9', shackle, 6) + R(-17, -6, 34, 28, body, 6) +
      C(0, 5, 4, INK, { opacity: 0.45 }) + R(-2, 6, 4, 9, INK, 1, { opacity: 0.45 }));
  }
  function tick(cx, cy, r, bg, fg) {
    return C(cx, cy, r, bg) + S('M' + Math.round(cx - r * 0.42) + ' ' + Math.round(cy + r * 0.02) + ' l' + Math.round(r * 0.3) + ' ' + Math.round(r * 0.32) +
      ' l' + Math.round(r * 0.55) + ' ' + Math.round(-r * 0.6), fg, Math.max(4, Math.round(r * 0.22)));
  }
  function monitor(x, y, w, h, deskY) {
    var cx = x + w / 2;
    return R(cx - 11, y + h - 4, 22, deskY - 10 - (y + h), '#1e4a78') + R(cx - 46, deskY - 14, 92, 14, '#1e4a78', 7) +
      R(x + 7, y + 9, w, h, INK, 14, { opacity: 0.18 }) + R(x, y, w, h, NAVY, 14) + R(x + 14, y + 4, w - 28, 4, '#1a4270', 2);
  }
  function laptopBody(x, y, w, h) {
    return R(x + 6, y + 8, w, h, INK, 12, { opacity: 0.16 }) + R(x, y, w, h, '#1e4a78', 12) +
      P('M' + (x - 10) + ' ' + (y + h + 16) + ' L' + (x + w + 10) + ' ' + (y + h + 16) + ' L' + (x + w) + ' ' + (y + h) + ' L' + x + ' ' + (y + h) + ' Z', '#c7e3f5') +
      R(x - 10, y + h + 12, w + 20, 4, STEEL, 2) + R(x + w / 2 - 18, y + h + 3, 36, 5, STEEL, 2);
  }
  function desk(x1, x2, topY) {
    var w = x2 - x1;
    return R(x1 + 8, 754, w - 16, 10, INK, 5, { opacity: 0.12 }) +
      R(x1 + 12, topY + 14, 12, 760 - topY - 14, SLATE, 3) + R(x2 - 24, topY + 14, 12, 760 - topY - 14, SLATE, 3) +
      R(x1 + 24, topY + 14, w - 48, 64, '#70bcc3', 0, { opacity: 0.55 }) +
      R(x1, topY, w, 18, '#84cdd3', 6) + R(x1, topY + 12, w, 6, '#62b0b8', 3);
  }
  function chairBack(x, y, w, h, col) { return R(x, y, w, h, col, 22) + R(x + 8, y + 8, w - 16, h - 16, '#fff', 16, { opacity: 0.16 }) + R(x + 16, y + 12, w - 32, 7, '#fff', 4, { opacity: 0.3 }); }
  function chair(x, y, rot, col, jacket) {
    var s = E(0, -6, 62, 10, INK, { opacity: 0.14 }) + S('M-48 -16 L48 -16 M0 -16 L0 -64', SLATE, 8) +
      C(-48, -10, 8, NAVY) + C(48, -10, 8, NAVY) + C(0, -10, 8, NAVY) +
      R(-8, -84, 16, 30, '#1e4a78', 4) + R(-46, -96, 92, 26, col, 12) +
      R(-38, -204, 76, 104, col, 22) + R(-26, -194, 52, 9, '#fff', 4, { opacity: 0.22 });
    if (jacket) s += P('M-40 -198 C-20 -216 20 -216 40 -198 L46 -118 L26 -126 L20 -172 L-20 -172 L-26 -126 L-46 -118 Z', jacket) + R(-4, -192, 8, 60, '#3f6fe6', 3);
    return tr(x, y, s, 'rotate(' + rot + ')');
  }
  function plant(x, y, pot, sway, k) {
    var lv = P('M0 0 C-34 -16 -40 -54 -10 -72 C-8 -44 -4 -20 0 0 Z', '#12939a') +
      P('M0 0 C34 -18 42 -58 12 -80 C8 -48 4 -22 0 0 Z', '#1fc7c1') +
      P('M0 0 C-14 -30 -6 -76 4 -96 C12 -64 10 -30 0 0 Z', '#0e7490') +
      P('M0 0 C-24 -4 -46 -18 -52 -36 C-30 -34 -12 -20 0 0 Z', '#3dd6c4');
    return tr(x, y, tr(0, -34, sway ? cls('hs-amb-sway', lv) : lv) + R(-17, -36, 34, 36, pot, 7) + R(-20, -40, 40, 9, pot, 4) +
      R(-14, -30, 8, 22, '#fff', 3, { opacity: 0.25 }), k ? 'scale(' + k + ')' : '');
  }
  function hair(style, col) {
    var cap = P('M-34 -364 C-38 -414 38 -414 34 -364 C26 -390 -12 -396 -34 -364 Z', col);
    if (style === 'long') return R(-38, -382, 15, 80, col, 7) + R(23, -382, 15, 80, col, 7) + cap;
    if (style === 'bun') return C(0, -406, 17, col) + cap;
    if (style === 'curly') return C(-24, -388, 15, col) + C(-6, -400, 16, col) + C(14, -400, 16, col) + C(28, -386, 14, col) + C(-33, -368, 10, col) + C(34, -368, 10, col);
    return cap;
  }
  /* A stylised person; o.x/o.y = feet centre. arms: [shoulderX, shoulderY, ctrlX, ctrlY, handX, handY] relative. */
  function person(o) {
    var f = o.face || 0, tw = o.slim ? 38 : 44, sh = o.shoe || NAVY, sl = o.sleeve || o.top;
    var s = E(0, -4, 54, 9, INK, { opacity: 0.15 });
    s += R(-26, -178, 22, 166, o.legs, 10) + R(4, -178, 22, 166, o.legs, 10);
    s += R(-32 + f * 5, -16, 30, 16, sh, 8) + R(2 + f * 5, -16, 30, 16, sh, 8);
    s += R(-tw, -324, tw * 2, 166, o.top, 30) + R(-tw + 10, -314, 12, 120, '#fff', 6, { opacity: 0.14 });
    s += R(-9, -340, 18, 24, o.skin, 4) + (o.under || '');
    s += C(0, -368, 32, o.skin) + hair(o.hairStyle, o.hair);
    s += C(-11 + f * 8, -366, 4.2, INK) + C(11 + f * 8, -366, 4.2, INK) + S('M' + (-8 + f * 8) + ' -352 q8 7 16 0', INK, 4);
    (o.arms || []).forEach(function (A) {
      s += S('M' + A[0] + ' ' + A[1] + ' Q' + A[2] + ' ' + A[3] + ' ' + A[4] + ' ' + A[5], sl, 20) + C(A[4], A[5], 11, o.skin);
    });
    return tr(o.x, o.y, s + (o.extra || ''));
  }
  function cup(x, y) {
    return tr(x, y, P('M-14 -30 L14 -30 L11 10 L-11 10 Z', '#fff', { stroke: SLATE, 'stroke-width': 3, 'stroke-linejoin': 'round' }) +
      R(-13, -18, 26, 12, COBALT) + R(-17, -38, 34, 10, '#1e4a78', 4));
  }
  function phoneHeld(x, y) { return R(x, y, 28, 48, NAVY, 6) + R(x + 4, y + 5, 20, 36, CYAN, 3) + R(x + 7, y + 10, 14, 4, '#fff', 2, { opacity: 0.7 }); }
  function bubble(x, y, w, h, tx, tipX, tipY) {
    return R(x + 6, y + 8, w, h, INK, 18, { opacity: 0.16 }) + R(x, y, w, h, '#fff', 18, { stroke: NAVY, 'stroke-width': 4 }) +
      P('M' + (tx - 13) + ' ' + (y + h - 3) + ' L' + tipX + ' ' + tipY + ' L' + (tx + 13) + ' ' + (y + h - 3) + ' Z', '#fff') +
      S('M' + (tx - 13) + ' ' + (y + h) + ' L' + tipX + ' ' + tipY + ' L' + (tx + 13) + ' ' + (y + h), NAVY, 4);
  }
  /* window with a sky-to-cyan dusk skyline (flat bands, no gradients or urls) */
  function windowArt(x, y, w, h, seed, sun) {
    var r = rng(seed), s = '', i, bx, bw, top, ly;
    var bands = ['#38bdf8', '#4fa6f6', '#5b8cff', '#5586f2', '#4f97e8', '#49b3e6', '#62d2ee'];
    var bh = h / bands.length;
    for (i = 0; i < bands.length; i++) s += R(x, Math.round(y + i * bh), w, Math.ceil(bh) + 1, bands[i]);
    if (sun) s += C(sun[0], sun[1], sun[2] + 18, '#e6fbff', { opacity: 0.3 }) + C(sun[0], sun[1], sun[2], '#e6fbff');
    bx = x;
    while (bx < x + w - 6) {
      bw = Math.min(26 + Math.round(r() * 40), x + w - bx);
      top = Math.round(y + h * (0.34 + r() * 0.24));
      s += R(bx, top, bw, y + h - top, '#4a78e0');
      bx += bw + 3;
    }
    bx = x;
    while (bx < x + w - 6) {
      bw = Math.min(34 + Math.round(r() * 46), x + w - bx);
      top = Math.round(y + h * (0.5 + r() * 0.26));
      s += R(bx, top, bw, y + h - top, '#1e4a78');
      if (bw > 26) {
        for (ly = top + 16; ly < y + h - 12; ly += 26) {
          if (r() > 0.45) s += L(bx + 9, ly, bx + bw - 9, ly, '#b8f4ff', 7, { 'stroke-dasharray': '6 9', 'stroke-linecap': 'butt', opacity: 0.85 });
        }
      }
      bx += bw + 5;
    }
    var n = Math.max(1, Math.round(w / 130));
    for (i = 1; i < n; i++) s += R(Math.round(x + i * w / n) - 4, y, 8, h, '#2f4858');
    s += R(x, y + Math.round(h * 0.28), w, 6, '#2f4858', 0, { opacity: 0.9 });
    s += P('M' + (x + 18) + ' ' + (y + h - 20) + ' L' + (x + 58) + ' ' + (y + 20) + ' L' + (x + 82) + ' ' + (y + 20) + ' L' + (x + 42) + ' ' + (y + h - 20) + ' Z', '#fff', { opacity: 0.09 });
    s += R(x - 4, y - 4, w + 8, h + 8, 'none', 6, { stroke: '#2f4858', 'stroke-width': 10 });
    s += R(x - 12, y + h + 2, w + 24, 12, '#e0f1ff', 4) + R(x - 12, y + h + 12, w + 24, 4, '#8fbbdf', 2);
    return s;
  }
  function clock(cx, cy, r) {
    return C(cx + 4, cy + 6, r, INK, { opacity: 0.15 }) + C(cx, cy, r, '#fff', { stroke: NAVY, 'stroke-width': 6 }) +
      R(cx - 2, cy - r + 6, 4, 8, NAVY) + R(cx - 2, cy + r - 14, 4, 8, NAVY) + R(cx - r + 6, cy - 2, 8, 4, NAVY) + R(cx + r - 14, cy - 2, 8, 4, NAVY) +
      L(cx, cy, cx, cy - Math.round(r * 0.55), NAVY, 6) + L(cx, cy, cx + Math.round(r * 0.45), cy + Math.round(r * 0.12), NAVY, 5) +
      tr(cx, cy, cls('hs-sec', L(0, 6, 0, -(r - 9), COBALT, 4))) + C(cx, cy, 5, COBALT);
  }
  function qrCode(x, y, m) {
    var s = R(x, y, m * 9, m * 9, '#fff'), r = rng(42), i, j;
    function finder(fx, fy) { return R(fx, fy, m * 3, m * 3, INK) + R(fx + 4, fy + 4, m * 3 - 8, m * 3 - 8, '#fff') + R(fx + 7, fy + 7, m * 3 - 14, m * 3 - 14, INK); }
    s += finder(x, y) + finder(x + m * 6, y) + finder(x, y + m * 6);
    for (i = 0; i < 9; i++) {
      for (j = 0; j < 9; j++) {
        if ((i < 3 && j < 3) || (i > 5 && j < 3) || (i < 3 && j > 5)) continue;
        if (r() > 0.5) s += R(x + i * m, y + j * m, m, m, INK);
      }
    }
    return s;
  }

  /* ---------- spot wrapper, hint ring, decoy "fine" badge ---------- */
  function ring(b) {
    var x = b.x - 6, y = b.y - 6, w = b.w + 12, h = b.h + 12;
    return '<g class="hs-ring">' + R(x + 6, y + 6, w - 12, h - 12, CYAN, 20, { 'fill-opacity': 0.08 }) +
      R(x, y, w, h, 'none', 26, { stroke: NAVY, 'stroke-width': 16, 'stroke-opacity': 0.55 }) +
      R(x, y, w, h, 'none', 26, { stroke: CYAN, 'stroke-width': 5 }) + '</g>';
  }
  function fine(b, pos) {
    var cx = pos ? pos[0] : b.x + b.w - 46, cy = pos ? pos[1] : b.y + 24;
    return '<g class="hs-fine">' + tr(cx, cy, cls('hs-fine-in', R(-42, -19, 84, 38, '#3b6890', 19, { stroke: '#fff', 'stroke-width': 3 }) +
      S('M-30 0 l7 7 l12 -13', '#fff', 5) + T(12, 9, 'fine', 26, { fill: '#fff', w: 800 }))) + '</g>';
  }
  function spot(id, kind, always, risky, safe, finePos) {
    var b = SPOTS[id], haz = kind === 'haz';
    return '<g class="hs-spot ' + (haz ? 'hs-haz' : 'hs-decoy') + '" data-spot="' + id + '">' + (always || '') +
      '<g class="hs-risky">' + risky + '</g>' + (haz ? '<g class="hs-safe">' + safe + '</g>' : fine(b, finePos)) + ring(b) + '</g>';
  }

  /* ---------- room shell ---------- */
  function background() {
    var s = '', i, x, y;
    s += R(0, 0, W, H, '#c2e5ff');
    s += R(0, 40, 592, 720, '#4f9d97') + R(592, 40, 1424, 720, '#c2e5ff') + R(1694, 40, 322, 720, '#a6d5fb') + R(2016, 40, 384, 720, '#6fb9b0');
    s += R(0, 652, 592, 96, '#468f89') + R(592, 652, 1424, 96, '#a9d5f8') + R(2016, 652, 384, 96, '#62a99f');
    s += R(0, 648, W, 6, INK, 0, { opacity: 0.07 });
    s += R(0, 746, 592, 14, '#2f625d') + R(592, 746, 1424, 14, '#4b8e9a') + R(2016, 746, 384, 14, '#3f7a73');
    s += R(586, 40, 8, 720, INK, 0, { opacity: 0.1 }) + R(2012, 40, 8, 720, INK, 0, { opacity: 0.1 });
    /* ceiling + recessed lights */
    s += R(0, 0, W, 42, '#b3d8f5') + R(0, 38, W, 6, '#8fbbdf');
    [150, 470, 760, 1100, 1340, 1580, 1830, 2210].forEach(function (lx) {
      s += E(lx, 48, 110, 12, '#ffffff', { opacity: 0.45 }) + R(lx - 46, 24, 92, 12, '#f3faff', 6);
    });
    /* floors: lobby tiles, office wood, break-room tiles */
    s += R(0, 760, 592, 140, '#bdd3e4');
    [792, 832, 878].forEach(function (fy) { s += R(0, fy, 592, 3, '#9db6ca'); });
    for (x = 40; x < 592; x += 92) s += L(x, 760, Math.round(x + (x - 1200) * 0.12), 900, '#9db6ca', 3);
    s += R(592, 760, 1424, 140, '#5aa9b0');
    var rows = [760, 788, 820, 856, 900];
    for (i = 0; i < 4; i++) {
      s += R(592, rows[i + 1] - 2, 1424, 3, '#4b98a0');
      for (x = 592 + ((i * 97) % 170) + 40; x < 2016; x += 210) s += R(x, rows[i] + 2, 3, rows[i + 1] - rows[i] - 4, '#4b98a0');
    }
    s += R(2016, 760, 384, 140, '#cfe0ec');
    [796, 840, 888].forEach(function (fy) { s += R(2016, fy, 384, 3, '#adc3d5'); });
    for (x = 2040; x < 2400; x += 72) s += L(x, 760, Math.round(x + (x - 1200) * 0.12), 900, '#adc3d5', 3);
    s += R(0, 760, W, 12, INK, 0, { opacity: 0.08 });
    /* warm light pools on the floor */
    s += E(760, 790, 180, 18, '#f3faff', { opacity: 0.25 }) + E(1340, 790, 180, 18, '#f3faff', { opacity: 0.25 }) + E(2210, 800, 150, 16, '#f3faff', { opacity: 0.25 });
    void y;
    return s;
  }

  /* ---------- lobby (0-590): turnstile, reception, badge door, USB ---------- */
  function lobby() {
    var s = '';
    /* company sign */
    s += R(34, 104, 356, 140, INK, 22, { opacity: 0.18 }) + R(28, 96, 356, 140, NAVY, 22);
    s += S('M150 152 Q206 112 262 152', CYAN, 8) + S('M178 152 v-15 M206 152 v-20 M234 152 v-15', CYAN, 5) + L(138, 154, 274, 154, COBALT, 7) + C(206, 120, 7, MINT);
    s += T(206, 212, 'Northbridge Co.', 36, { fill: '#fff', w: 800 });

    /* reception desk with a receptionist behind it */
    s += person({ x: 300, y: 760, skin: '#f1c27d', hair: '#6b3e26', hairStyle: 'long', top: '#7dd3fc', sleeve: '#5cc4f7', legs: SLATE,
      arms: [[-36, -304, -64, -240, -32, -184], [36, -304, 64, -240, 32, -184]],
      extra: S('M-35 -374 C-35 -418 35 -418 35 -374', NAVY, 5) + R(-42, -384, 11, 24, NAVY, 4) + S('M-37 -364 q0 22 22 24', NAVY, 4) });
    s += R(196, 754, 196, 10, INK, 5, { opacity: 0.12 });
    s += R(198, 598, 192, 162, '#eef6fc', 14) + R(198, 628, 192, 12, CYAN) + R(198, 640, 192, 4, '#0e9fb8');
    s += T(294, 712, 'Reception', 28, { fill: NAVY, w: 800 });
    s += R(188, 584, 212, 18, '#84cdd3', 8) + R(188, 596, 212, 6, '#62b0b8', 3);
    s += P('M214 584 a14 14 0 0 1 28 0 Z', MINT, { stroke: '#14a39a', 'stroke-width': 3 }) + C(228, 567, 4, '#14a39a');
    s += plant(366, 584, COBALT, true, 0.8);

    /* decoy: coworker badges in at the turnstile (green light) */
    var bd = person({ x: 98, y: 760, skin: '#8d5524', hair: '#111827', hairStyle: 'short', top: COBALT, sleeve: '#4a7bf0', legs: SLATE, face: 1,
      arms: [[-36, -304, -60, -250, -50, -190], [36, -304, 84, -280, 62, -212]] });
    bd += R(20, 560, 32, 200, '#c7e3f5', 8) + R(18, 550, 36, 16, '#5b84a8', 7);
    bd += R(52, 596, 28, 84, '#b8f4ff', 6, { opacity: 0.6, stroke: '#38bdf8', 'stroke-width': 3 }) + R(118, 596, 28, 84, '#b8f4ff', 6, { opacity: 0.6, stroke: '#38bdf8', 'stroke-width': 3 });
    bd += R(146, 560, 32, 200, '#c7e3f5', 8) + R(144, 550, 36, 16, '#5b84a8', 7);
    bd += R(148, 486, 30, 68, NAVY, 6) + cls('hs-amb-pulse', C(163, 502, 18, GOOD, { opacity: 0.55 })) + C(163, 502, 8, GOOD) + S('M159 502 l3 3 l6 -6', NAVY, 4);
    bd += tr(156, 534, R(-13, -17, 26, 34, '#fff', 4, { stroke: SLATE, 'stroke-width': 3 }) + R(-13, -17, 26, 10, CYAN, 3), 'rotate(-8)') + C(160, 550, 11, '#8d5524');
    s += spot('badge', 'decoy', '', bd, '', [142, 370]);

    /* hazard: tailgater with two coffees at the propped badge door */
    var tgA = R(416, 288, 168, 474, '#e7edf3', 6) + R(416, 288, 168, 8, '#c7e3f5', 4) + R(402, 466, 22, 64, NAVY, 6) + R(406, 506, 14, 16, SLATE, 3);
    var tgR = R(430, 302, 140, 458, '#1d4148') + R(450, 328, 100, 290, '#2c6770', 8) + R(430, 704, 140, 56, '#163338') +
      P('M570 302 L526 322 L526 742 L570 760 Z', '#c4ecf2', { stroke: '#5b84a8', 'stroke-width': 4, 'stroke-linejoin': 'round' }) + R(532, 520, 8, 40, STEEL, 3) +
      P('M526 760 L570 760 L570 732 Z', SKY, { stroke: NAVY, 'stroke-width': 4, 'stroke-linejoin': 'round' }) +
      C(413, 484, 7, WARN) +
      person({ x: 494, y: 760, skin: '#e0ac69', hair: '#2d1b0e', hairStyle: 'curly', top: '#2e62d9', sleeve: '#2554c4', legs: '#0c2647',
        under: R(-30, -336, 60, 18, MINT, 9), arms: [[-36, -304, -72, -250, -38, -196], [36, -304, 72, -250, 38, -196]] }) +
      cls('hs-amb-bob', cup(456, 578) + cup(532, 578)) +
      bubble(402, 228, 192, 56, 476, 482, 336) + T(498, 265, 'Hold the door!', 26, { w: 800, fit: 172 });
    var tgS = cls('hs-door', R(430, 302, 140, 458, '#c4ecf2', 0, { stroke: '#5b84a8', 'stroke-width': 4 }) + R(444, 316, 112, 180, '#fff', 4, { opacity: 0.25 }) +
        R(442, 524, 116, 12, STEEL, 6) + T(500, 334, 'Staff only', 26, { fill: NAVY, w: 800, fit: 116 })) +
      cls('hs-turn', person({ x: 486, y: 760, skin: '#e0ac69', hair: '#2d1b0e', hairStyle: 'curly', top: '#2e62d9', sleeve: '#2554c4', legs: '#0c2647', face: -1, slim: true,
        under: R(-28, -336, 56, 18, MINT, 9), arms: [[-30, -304, -66, -262, -58, -206], [30, -304, 50, -240, 24, -196]] }) + cup(428, 568) + cup(510, 578)) +
      cls('hs-sign', R(402, 226, 192, 58, NAVY, 14) + P('M414 255 L438 237 L438 248 L456 248 L456 262 L438 262 L438 273 Z', MINT) +
        T(525, 265, 'Reception', 26, { fill: '#fff', w: 800, fit: 124 })) +
      cls('hs-xlight', C(413, 484, 11, BAD) + S('M408 479 l10 10 M418 479 l-10 10', '#fff', 4));
    s += spot('tailgate', 'haz', tgA, tgR, tgS);
    return s;
  }

  /* hazard: USB stick on the lobby floor (drawn late so it sits on the floor) */
  function usbSpot() {
    var uA = E(544, 858, 104, 10, INK, { opacity: 0.12 });
    var uR = tr(0, 0, R(444, 812, 122, 44, '#f3faff', 7, { stroke: '#a9c9e6', 'stroke-width': 3 }) + C(458, 834, 6, '#a9c9e6') +
        T(514, 844, 'Salaries', 26, { fill: '#2e62d9', w: 700, fit: 94 }), 'rotate(-5 505 834)') +
      S('M566 830 q8 -10 16 -2', SLATE, 4) +
      R(582, 818, 50, 28, COBALT, 8) + R(590, 824, 22, 5, '#fff', 2, { opacity: 0.55 }) + R(632, 822, 16, 20, '#c7e3f5', 3) + R(636, 828, 4, 4, SLATE) + R(642, 828, 4, 4, SLATE);
    var uS = R(452, 792, 194, 90, '#e0f2fe', 16, { opacity: 0.8, stroke: '#38bdf8', 'stroke-width': 4 }) + R(452, 792, 194, 14, '#38bdf8', 7) + R(470, 797, 158, 4, '#0284c7', 2) +
      R(578, 830, 44, 22, COBALT, 7, { opacity: 0.9 }) + R(622, 834, 12, 14, '#c7e3f5', 3) + R(574, 856, 40, 18, '#f3faff', 4, { opacity: 0.9 }) +
      R(462, 812, 26, 60, '#fff', 8, { opacity: 0.3 }) +
      cls('hs-stamp', R(468, 820, 98, 46, MINT, 9, { stroke: NAVY, 'stroke-width': 3 }) + T(517, 853, 'To IT', 28, { fill: NAVY, w: 900 }));
    return spot('usb', 'haz', uA, uR, uS);
  }

  /* ---------- open office (590-1694) ---------- */
  function office() {
    var s = '', i, ry;
    s += windowArt(600, 66, 210, 400, 7, null);
    s += windowArt(1214, 66, 238, 400, 19, [1300, 196, 38]);
    /* pillar with a clock */
    s += R(1470, 42, 220, 718, '#a4d3f9') + R(1470, 42, 16, 718, '#d6eeff') + R(1674, 42, 16, 718, '#8cbfe9') + R(1462, 42, 236, 18, '#97c8ef') + R(1462, 728, 236, 20, '#8cbfe9');
    s += clock(1580, 100, 34);

    /* decoy: framed team photo (people only) */
    var faces = [['#f1c27d', COBALT, '#2d1b0e'], ['#8d5524', CYAN, '#111827'], ['#e0ac69', MINT, '#6b3e26'], ['#ffdbac', SKY, '#c58b3c']];
    var ph = S('M850 142 L896 112 L942 142', SLATE, 4) + C(896, 112, 5, SLATE) +
      R(832, 148, 140, 128, INK, 8, { opacity: 0.16 }) + R(826, 140, 140, 128, '#2c5f9e', 8) + R(834, 148, 124, 112, '#ffffff', 3) +
      R(842, 156, 108, 96, '#8fe0f7', 2) + R(842, 222, 108, 30, '#8fe6d4') + C(930, 174, 10, '#f3faff');
    for (i = 0; i < 4; i++) {
      var px = 858 + i * 25;
      ph += R(px - 11, 214, 22, 38, faces[i][1], 10) + C(px, 204, 10, faces[i][0]) + P('M' + (px - 10) + ' 202 a10 10 0 0 1 20 0 Z', faces[i][2]);
    }
    s += spot('photo', 'decoy', '', ph, '', [922, 128]);

    /* decoy: IT help desk poster */
    var po = R(984, 106, 218, 300, INK, 10, { opacity: 0.16 }) + R(978, 98, 218, 300, '#fff', 10, { stroke: '#c7e3f5', 'stroke-width': 3 }) +
      R(978, 98, 218, 104, CYAN, 10) + R(978, 180, 218, 22, CYAN) +
      S('M1012 160 v-12 a26 26 0 0 1 52 0 v12', NAVY, 7) + R(1004, 148, 16, 28, NAVY, 6) + R(1056, 148, 16, 28, NAVY, 6) + S('M1064 172 q0 18 -20 18', NAVY, 5) +
      T(1138, 172, 'IT', 52, { fill: NAVY, w: 900 }) +
      T(1087, 252, 'Help desk:', 30, { fill: NAVY, w: 800 }) +
      T(1087, 294, 'help.northbridge.co', 26, { fill: '#2452c0', w: 400, fit: 206 }) +
      R(1010, 326, 46, 36, SKY, 10) + P('M1022 360 l0 14 l14 -14 Z', SKY) + C(1022, 344, 4, '#fff') + C(1033, 344, 4, '#fff') + C(1044, 344, 4, '#fff') +
      R(1068, 320, 40, 52, COBALT, 8) + R(1074, 326, 28, 32, '#fff', 3) + C(1088, 365, 3, '#fff') +
      R(1122, 326, 52, 36, MINT, 6) + S('M1124 330 l24 16 l24 -16', NAVY, 4);
    s += spot('poster', 'decoy', '', po, '', [1160, 98]);

    /* hazard: QR sticker over the parking flyer on the pillar */
    var qA = R(1490, 168, 188, 244, INK, 6, { opacity: 0.16 }) + R(1484, 160, 188, 244, '#fff', 6) +
      R(1484, 160, 188, 96, COBALT, 6) + R(1484, 238, 188, 18, COBALT) +
      T(1578, 200, 'Scan for', 26, { fill: INK, w: 800 }) + T(1578, 236, 'free parking', 26, { fill: INK, w: 800, fit: 150 }) +
      R(1506, 286, 94, 24, NAVY, 11) + P('M1522 288 L1536 266 L1572 266 L1586 288 Z', NAVY) + R(1541, 272, 13, 12, '#bae6fd', 2) + R(1558, 272, 14, 12, '#bae6fd', 2) +
      C(1526, 312, 9, '#5b84a8') + C(1580, 312, 9, '#5b84a8') +
      R(1616, 270, 36, 36, '#2e62d9', 7) + T(1634, 298, 'P', 28, { fill: '#fff', w: 900 }) +
      R(1476, 152, 44, 18, '#9ad7ff', 3, { opacity: 0.85, transform: 'rotate(-18 1498 161)' }) + R(1636, 152, 44, 18, '#9ad7ff', 3, { opacity: 0.85, transform: 'rotate(18 1658 161)' });
    var qR = tr(0, 0, R(1536, 326, 98, 84, INK, 6, { opacity: 0.2 }) + R(1530, 318, 98, 84, '#fff', 6, { stroke: NAVY, 'stroke-width': 4 }) + qrCode(1548, 328, 7) +
      R(1516, 312, 36, 14, '#d7eeff', 3, { opacity: 0.9, transform: 'rotate(-28 1534 319)' }) + R(1606, 312, 36, 14, '#d7eeff', 3, { opacity: 0.9, transform: 'rotate(28 1624 319)' }),
      'rotate(5 1579 360)');
    var qS = T(1578, 350, 'northbridge.co', 26, { fill: '#2452c0', w: 600, fit: 168 }) +
      cls('hs-crumple', P('M1492 372 l10 -6 l8 4 l9 -5 l7 8 l-3 9 l6 8 l-8 7 l-10 -2 l-8 5 l-7 -8 l2 -9 Z', '#d7eeff', { stroke: '#5b84a8', 'stroke-width': 3, 'stroke-linejoin': 'round' }) +
        S('M1500 380 l8 4 l6 -6 M1505 392 l7 -3', STEEL, 4)) +
      cls('hs-tag', R(1534, 364, 134, 38, '#c92a3c', 8) + C(1546, 383, 5, '#fff') + T(1609, 392, 'Reported', 26, { fill: '#fff', w: 700, fit: 108 }));
    s += spot('qr', 'haz', qA, qR, qS);

    /* desks (chairs peek out behind the monitors) */
    s += chairBack(640, 512, 134, 78, '#38bdf8') + chairBack(1266, 512, 134, 78, '#9ad7ff');
    s += desk(600, 814, 586) + desk(822, 1010, 586) + desk(1016, 1206, 586) + desk(1212, 1454, 586) + desk(1462, 1692, 586);

    /* hazard: password on a sticky note */
    var stA = monitor(604, 312, 206, 172, 586) + R(764, 556, 26, 30, CYAN, 5) + S('M790 564 q12 0 12 9 t-12 9', CYAN, 5);
    var stOld = R(616, 324, 182, 148, '#f3faff', 4) + R(616, 324, 182, 22, '#38bdf8', 4) + R(616, 340, 182, 6, '#38bdf8') + R(616, 346, 32, 126, MIST) +
      R(660, 360, 120, 10, STEEL, 5) + R(660, 380, 96, 8, '#c7e3f5', 4) + R(660, 396, 110, 8, '#c7e3f5', 4) + R(624, 360, 16, 8, SKY, 4) + R(624, 378, 16, 8, COBALT, 4);
    var note = R(640, 410, 176, 100, INK, 4, { opacity: 0.2 }) + R(634, 404, 176, 100, NOTE, 4) + R(634, 404, 176, 18, '#ffd970', 4) +
      T(650, 448, 'pw:', 28, { a: 'start', w: 800, fill: NAVY }) + T(722, 490, 'Spring2026!', 28, { w: 800, fill: NAVY, fit: 160 });
    var stR = cls('hs-oldscreen', stOld) + cls('hs-note', tr(0, 0, note, 'rotate(-4 722 454)'));
    var stS = R(616, 324, 182, 148, '#ecfeff', 4) + padlock(707, 352, '#0e7490', '#0e7490') +
      T(707, 400, 'Saved in', 26, { fill: INK }) + T(707, 428, 'password', 26, { fill: INK }) + T(707, 456, 'manager', 26, { fill: INK });
    s += spot('sticky', 'haz', stA, stR, stS);

    /* hazard: unlocked laptop on an empty desk */
    var lpA = laptopBody(836, 440, 162, 130);
    var lpR = R(844, 448, 146, 114, '#f3faff', 3) + R(844, 448, 146, 18, COBALT, 3) + R(844, 460, 146, 6, COBALT) + R(844, 466, 20, 96, '#d7eeff') + C(855, 457, 4, '#fff');
    var cols = [COBALT, CYAN, MINT, TEAL], bgs = ['#e3ecff', '#fff', '#e6fbf6', '#fff'];
    for (i = 0; i < 4; i++) {
      ry = 472 + i * 22;
      lpR += R(868, ry, 118, 19, bgs[i], 4) + C(878, ry + 9, 5, cols[i]) + R(890, ry + 4, 44, 5, SLATE, 2) + R(890, ry + 12, 88, 4, STEEL, 2) + R(966, ry + 4, 14, 5, STEEL, 2);
    }
    var lpS = cls('hs-blind', R(844, 448, 146, 114, INK, 3) + R(844, 448, 146, 114, '#14365c', 3, { opacity: 0.35 })) +
      cls('hs-lockui', padlock(917, 482, MIST, MIST) + T(917, 540, 'Locked', 26, { fill: '#eaf6ff' }));
    s += spot('laptop', 'haz', lpA, lpR, lpS);

    /* decoy: laptop on its lock screen */
    var lk = laptopBody(1030, 440, 162, 130) + R(1038, 448, 146, 114, INK, 3) + R(1038, 448, 146, 114, '#14365c', 3, { opacity: 0.35 }) +
      padlock(1111, 482, MIST, MIST) + T(1111, 540, 'Locked', 26, { fill: '#eaf6ff' });
    s += spot('locked', 'decoy', '', lk, '', [1154, 434]);

    /* hazard: security update snoozed five times */
    var upA = cls('hs-amb-glow', R(1210, 302, 244, 192, CYAN, 26, { 'fill-opacity': 0.3 })) + monitor(1216, 312, 232, 172, 586) + plant(1420, 586, SKY, false, 0.55);
    var upR = R(1228, 324, 208, 148, '#bfdbfe', 4) +
      R(1232, 330, 200, 136, '#fff', 12, { stroke: '#60a5fa', 'stroke-width': 3 }) + R(1232, 330, 200, 10, MINT, 5) +
      T(1332, 368, 'Security update', 26, { w: 700, fit: 184 }) + T(1332, 396, 'ready', 26, { w: 700 }) +
      R(1238, 408, 188, 46, MIST, 23, { stroke: STEEL, 'stroke-width': 3 }) + T(1330, 441, 'Remind me later', 26, { w: 500, fill: SLATE, fit: 174 }) +
      C(1428, 396, 20, '#c92a3c', { stroke: '#fff', 'stroke-width': 4 }) + T(1428, 405, 'x5', 26, { w: 800, fill: '#fff' });
    var upS = R(1228, 324, 208, 148, '#14365c', 4) + cls('hs-check', tick(1332, 354, 20, GOOD, '#14365c')) +
      T(1332, 404, 'Installing', 26, { fill: '#fff' }) + T(1332, 432, 'update… 100%', 26, { fill: '#fff', fit: 172 }) +
      R(1250, 446, 164, 14, SLATE, 7) + cls('hs-progress', R(1250, 446, 164, 14, GOOD, 7));
    s += spot('update', 'haz', upA, upR, upS);

    /* decoy: laptop restarting to install updates */
    var rs = laptopBody(1478, 440, 200, 130) + R(1486, 448, 184, 114, NAVY, 3) +
      T(1578, 482, 'Restarting to', 26, { w: 500, fill: MIST }) + T(1578, 510, 'install updates', 26, { w: 500, fill: MIST, fit: 166 }) +
      R(1500, 526, 100, 14, '#1e4a78', 7) + R(1500, 526, 42, 14, CYAN, 7) + T(1636, 541, '42%', 26, { w: 800, fill: CYAN });
    s += spot('restart', 'decoy', '', rs, '', [1646, 434]);

    /* the laptop owner's chair, pushed back with a jacket on it */
    s += chair(944, 814, -9, SLATE, COBALT);
    return s;
  }

  /* ---------- copy corner (1694-2016) ---------- */
  function copyCorner() {
    var s = '';
    s += R(1712, 118, 180, 176, INK, 8, { opacity: 0.14 }) + R(1706, 112, 180, 176, '#fdfdfb', 8, { stroke: STEEL, 'stroke-width': 6 }) +
      R(1722, 130, 52, 34, 'none', 7, { stroke: CYAN, 'stroke-width': 5 }) + S('M1774 147 H1806 M1798 140 l8 7 l-8 7', CYAN, 5) +
      R(1810, 130, 60, 34, 'none', 17, { stroke: COBALT, 'stroke-width': 5 }) + S('M1840 164 V188 M1833 181 l7 7 l7 -7', COBALT, 5) +
      R(1806, 192, 68, 30, 'none', 7, { stroke: SKY, 'stroke-width': 5 }) + S('M1726 204 q14 -14 28 0 t28 0', TEAL, 5) +
      T(1796, 266, 'Q4 goals', 26, { fill: '#2e62d9', w: 800 }) +
      R(1716, 286, 160, 8, STEEL, 4) + R(1730, 280, 26, 8, TEAL, 3) + R(1762, 280, 26, 8, '#2e62d9', 3);
    s += R(1904, 146, 104, 210, INK, 8, { opacity: 0.14 }) + R(1898, 140, 104, 210, '#7aa3c7', 8, { stroke: '#2c5f9e', 'stroke-width': 6 }) +
      tr(0, 0, R(1910, 154, 38, 48, '#fff', 2), 'rotate(-4 1929 178)') + tr(0, 0, R(1954, 158, 36, 42, MINT, 2), 'rotate(5 1972 179)') +
      R(1910, 214, 44, 54, '#cffafe', 2) + R(1960, 216, 32, 40, '#fff', 2) + tr(0, 0, R(1914, 282, 72, 50, '#c7e3f5', 2), 'rotate(-3 1950 307)') +
      R(1918, 170, 22, 4, STEEL, 2) + R(1918, 180, 18, 4, STEEL, 2) + R(1918, 232, 28, 4, STEEL, 2) + R(1922, 300, 50, 4, '#2e62d9', 2) + R(1922, 312, 40, 4, '#2e62d9', 2) +
      C(1929, 158, 5, TEAL) + C(1972, 162, 5, '#2e62d9') + C(1932, 218, 5, '#0e7490') + C(1976, 220, 5, COBALT) + C(1950, 286, 5, MINT);

    /* decoy: printer that holds jobs until you badge in */
    var pr = R(1712, 756, 184, 10, INK, 5, { opacity: 0.12 }) +
      R(1708, 598, 188, 160, '#eaf6ff', 10) + R(1720, 646, 164, 4, '#c7e3f5', 2) + R(1720, 700, 164, 4, '#c7e3f5', 2) +
      R(1782, 620, 40, 8, STEEL, 4) + R(1782, 672, 40, 8, STEEL, 4) + R(1782, 724, 40, 8, STEEL, 4) +
      R(1712, 446, 180, 156, '#f3faff', 10, { stroke: '#8fb4d4', 'stroke-width': 3 }) +
      R(1704, 428, 196, 24, '#9cc0de', 8) + R(1704, 446, 196, 6, STEEL, 3) +
      R(1730, 562, 144, 14, SLATE, 5) + R(1750, 550, 104, 20, '#fff', 2, { stroke: '#c7e3f5', 'stroke-width': 2 }) +
      R(1718, 458, 168, 84, NAVY, 10) + R(1724, 464, 156, 72, '#ecfeff', 6) +
      T(1802, 494, 'Badge in to', 26, { w: 600, fill: INK }) + T(1802, 524, 'release jobs', 26, { w: 600, fill: INK, fit: 140 }) +
      cls('hs-amb-led', C(1876, 584, 6, GOOD)) + C(1858, 584, 6, STEEL);
    s += spot('printer', 'decoy', '', pr, '', [1858, 446]);

    /* decoy: locked shred bin */
    var sh = R(1920, 756, 92, 10, INK, 5, { opacity: 0.12 }) +
      R(1918, 574, 90, 186, '#1e4a78', 10) + R(1926, 584, 74, 168, '#285888', 6) +
      R(1914, 562, 98, 22, SLATE, 7) + R(1932, 568, 62, 8, INK, 3) +
      S('M1951 640 v-12 a12 12 0 0 1 24 0 v12', '#c7e3f5', 6) + R(1946, 636, 34, 30, MINT, 6) + C(1963, 648, 4, NAVY) + R(1961, 650, 4, 8, NAVY, 1) +
      T(1963, 712, 'Shred', 26, { fill: '#fff', w: 800 });
    s += spot('shred', 'decoy', '', sh, '', [1966, 600]);
    return s;
  }

  /* ---------- break area (2016-2400) ---------- */
  function breakArea() {
    var s = '';
    s += windowArt(2030, 66, 360, 400, 31, [2250, 400, 40]);
    s += R(2016, 480, 384, 110, '#8fd3c8') + R(2016, 512, 384, 3, '#7cc2b7') + R(2016, 548, 384, 3, '#7cc2b7');
    s += R(2016, 600, 384, 160, '#3f7a73') + R(2112, 612, 4, 140, '#356a64') + R(2208, 612, 4, 140, '#356a64') + R(2304, 612, 4, 140, '#356a64') +
      R(2096, 640, 6, 30, '#c7e3f5', 3) + R(2124, 640, 6, 30, '#c7e3f5', 3) + R(2288, 640, 6, 30, '#c7e3f5', 3) + R(2316, 640, 6, 30, '#c7e3f5', 3);
    s += R(2014, 588, 386, 16, '#eaf6ff', 5) + R(2014, 600, 386, 4, '#c7e3f5', 2);
    /* coffee machine with a steaming cup */
    s += R(2022, 492, 52, 96, NAVY, 10) + R(2018, 484, 60, 14, SLATE, 6) + R(2040, 516, 16, 12, STEEL, 3) + C(2063, 504, 4, CYAN) +
      R(2036, 556, 24, 30, '#fff', 4, { stroke: '#c7e3f5', 'stroke-width': 2 }) +
      cls('hs-amb-steam', S('M2043 550 q-8 -12 0 -24 t0 -24', '#fff', 5, { opacity: 0.85 })) +
      cls('hs-amb-steam hs-amb-steam2', S('M2053 550 q8 -12 0 -24 t0 -24', '#fff', 5, { opacity: 0.85 }));
    s += plant(2384, 588, SKY, false, 0.8);
    /* two coworkers looking at their phones */
    s += person({ x: 2128, y: 760, skin: '#ffdbac', hair: '#e0a93b', hairStyle: 'bun', top: SKY, sleeve: '#22a8e8', legs: '#14365c', face: 1,
      arms: [[-36, -304, -60, -250, -50, -190], [36, -304, 80, -300, 44, -366]], extra: phoneHeld(30, -414) + C(44, -366, 11, '#ffdbac') });
    s += person({ x: 2322, y: 760, skin: '#c68642', hair: '#111827', hairStyle: 'short', top: '#0e7490', sleeve: '#0b6079', legs: SLATE, face: -1,
      arms: [[36, -304, 60, -250, 50, -190], [-36, -304, -80, -300, -44, -366]], extra: phoneHeld(-58, -414) + C(-44, -366, 11, '#c68642') });
    /* bistro table */
    s += E(2224, 798, 54, 9, INK, { opacity: 0.15 }) + R(2218, 650, 12, 142, SLATE, 4) + E(2224, 792, 46, 9, SLATE) +
      R(2146, 636, 156, 16, '#f3faff', 8, { stroke: '#c7e3f5', 'stroke-width': 3 });

    /* hazard: unattended phone buzzing with a sign-in prompt */
    var mA = bubble(2148, 446, 154, 158, 2226, 2228, 616) +
      cls('hs-amb-buzz', R(2192, 622, 70, 14, NAVY, 5) + P('M2198 624 L2252 624 L2260 616 L2206 616 Z', CYAN, { opacity: 0.9 }));
    var mR = cls('hs-amb-lines', S('M2178 604 q-12 16 0 32 M2164 598 q-16 22 0 44 M2276 604 q12 16 0 32 M2290 598 q16 22 0 44', NAVY, 4)) +
      T(2225, 480, 'Approve', 26, { w: 800 }) + T(2225, 508, 'sign-in?', 26, { w: 800 }) +
      R(2160, 520, 130, 34, OK, 17) + T(2225, 546, 'Approve', 26, { fill: '#fff', w: 700 }) +
      R(2160, 560, 130, 34, '#ffe3e5', 17, { stroke: BAD, 'stroke-width': 3 }) + T(2225, 586, 'Deny', 26, { fill: '#c92a3c', w: 800 });
    var mS = tr(2225, 500, P('M0 -36 L28 -26 V-4 C28 16 14 28 0 34 C-14 28 -28 16 -28 -4 V-26 Z', OK) + S('M-11 0 l8 9 l15 -17', '#fff', 6)) +
      T(2225, 562, 'Denied', 28, { fill: OK, w: 800 }) + T(2225, 592, 'Reported', 26, { fill: SLATE, w: 700 });
    s += spot('mfa', 'haz', mA, mR, mS);

    /* hazard: first-day selfie with the ID badge in it */
    var pA = bubble(2022, 86, 190, 248, 2160, 2172, 346) +
      C(2046, 110, 13, COBALT) + C(2046, 106, 5, '#fff', { opacity: 0.8 }) + R(2066, 102, 84, 10, '#c7e3f5', 5) + R(2066, 116, 50, 6, MIST, 3) +
      T(2034, 280, 'first day!', 26, { a: 'start', w: 800 }) + P('M2190 266 c-4 -9 -18 -6 -14 5 l14 11 l14 -11 c4 -11 -10 -14 -14 -5 Z', COBALT);
    var pR = R(2034, 128, 166, 116, '#b5d8fb', 8) + S('M2090 128 L2117 160 L2144 128', CYAN, 6) +
      R(2085, 156, 64, 82, '#fff', 7, { stroke: SLATE, 'stroke-width': 3 }) + R(2085, 156, 64, 16, COBALT, 7) + R(2085, 166, 64, 6, COBALT) +
      R(2093, 180, 22, 24, '#c7e3f5', 3) + C(2104, 188, 6, '#ffdbac') + R(2097, 196, 14, 8, MINT, 3) +
      R(2120, 182, 22, 6, SLATE, 3) + R(2120, 194, 18, 5, STEEL, 2) +
      R(2093, 212, 4, 18, NAVY) + R(2100, 212, 6, 18, NAVY) + R(2109, 212, 4, 18, NAVY) + R(2116, 212, 8, 18, NAVY) + R(2127, 212, 4, 18, NAVY) + R(2134, 212, 6, 18, NAVY) +
      R(2134, 294, 72, 34, COBALT, 17) + T(2170, 320, 'Post', 26, { fill: INK, w: 800 });
    var pS = R(2034, 128, 166, 116, '#d7eeff', 8) + E(2117, 226, 46, 9, '#fff', { stroke: '#a9c9e6', 'stroke-width': 3 }) +
      P('M2085 176 h64 v18 c0 20 -14 30 -32 30 c-18 0 -32 -10 -32 -30 Z', '#fff', { stroke: '#a9c9e6', 'stroke-width': 3 }) + S('M2149 184 c16 0 16 22 -2 22', '#a9c9e6', 6) +
      E(2117, 180, 28, 6, '#1e4a78') + P('M2117 186 c-3 -6 -11 -4 -9 2 l9 6 l9 -6 c2 -6 -6 -8 -9 -2 Z', '#d7eeff') +
      S('M2104 166 q-6 -8 0 -16 M2128 166 q6 -8 0 -16', '#fff', 4) +
      cls('hs-tick', tick(2180, 146, 15, OK, '#fff')) + T(2117, 320, 'badge cropped', 26, { fill: OK, w: 700, fit: 172 });
    s += spot('post', 'haz', pA, pR, pS);

    /* decoy: coworker approving their own fresh sign-in */
    var mo = bubble(2220, 86, 172, 248, 2282, 2278, 346) +
      T(2306, 124, 'Approve', 26, { w: 800 }) + T(2306, 152, 'sign-in?', 26, { w: 800 }) + R(2238, 166, 136, 4, MIST, 2) +
      T(2306, 200, 'You signed in', 26, { w: 500, fill: SLATE, fit: 152 }) + T(2306, 228, 'just now', 26, { w: 500, fill: SLATE }) +
      tick(2306, 282, 28, OK, '#fff');
    s += spot('mfaok', 'decoy', '', mo, '', [2350, 84]);
    return s;
  }

  /* ---------- assembly + public API ---------- */
  var cache = null;
  function html() {
    if (cache) return cache;
    cache = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2400 900" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Northbridge office" class="hunt-scene">' +
      '<style>' + CSS + '</style>' + background() + lobby() + office() + copyCorner() + breakArea() + usbSpot() + '</svg>';
    return cache;
  }
  function find(root, id) { return root && root.querySelector ? root.querySelector('[data-spot="' + id + '"]') : null; }
  function setFixed(root, id, animate) {
    var el = find(root, id);
    if (!el) return;
    var c = el.classList;
    if (c.contains('hs-fixed')) { if (!animate) c.remove('hs-anim'); return; }
    if (animate) { c.remove('hs-anim'); void el.getBoundingClientRect(); c.add('hs-anim'); } else { c.remove('hs-anim'); }
    c.add('hs-fixed');
  }
  function setHint(root, id, on) {
    var el = find(root, id);
    if (!el) return;
    if (on) el.classList.add('hs-hint'); else el.classList.remove('hs-hint');
  }
  function reset(root) {
    if (!root || !root.querySelectorAll) return;
    var els = root.querySelectorAll('.hs-spot');
    for (var i = 0; i < els.length; i++) els[i].classList.remove('hs-fixed', 'hs-anim', 'hs-hint');
  }

  var API = { W: W, H: H, html: html, spots: SPOTS, setFixed: setFixed, setHint: setHint, reset: reset };
  if (typeof window !== 'undefined') window.HuntScene = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
