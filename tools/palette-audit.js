#!/usr/bin/env node
/* Palette audit (2026-12-01). Scans every colour literal in the shipped files and fails when one is outside the
 * navy / teal palette. Rules and tokens: docs/palette-2026-12-01/PALETTE.md.
 *
 *   node tools/palette-audit.js            whole site
 *   node tools/palette-audit.js <file...>  only these files
 *
 * A colour passes when it is: near-neutral (low saturation, or very dark, or very light), OR inside the cyan-blue
 * band (hue 165 to 235), OR one of the KEPT colours below (each with its reason). Old token names and the old
 * arcade hexes always fail.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const DEFAULT_FILES = ['index.html', 'join/index.html', 'shield/index.html',
  'games/inbox-showdown/index.html', 'games/phish-or-fine/index.html', 'games/first-week-hunt/index.html',
  'games/one-step-ahead/index.html', 'games/one-step-ahead/day.js',
  'games/first-week-hunt/scene.js',
  'shared/theme.css', 'shared/menu.css', 'shared/tutorial.css',
  'shared/fx.js', 'shared/net.js', 'shared/roster.js', 'shared/tutorial.js', 'shared/menu.js', 'shared/narrate.js', 'shared/audio.js'];

/* Colours kept on purpose. Key: lower-case #rrggbb. Value: why. */
const KEPT = {
  '#62e87b': 'semantic: right / safe / green light', '#12924a': 'semantic: right (deep)', '#d8fbe0': 'semantic: right (light)',
  '#ff5a5f': 'semantic: wrong / danger / red light', '#c92a3c': 'semantic: wrong (deep)', '#ffb3b8': 'semantic: wrong (light text)',
  '#ffe3e5': 'semantic: error paper', '#7a0c18': 'semantic: error ink',
  '#ffc93c': 'semantic: careful / yellow light', '#ffe6a3': 'semantic: careful (light)', '#3a2a06': 'semantic: careful (deep)',
  /* games/first-week-hunt/scene.js: the people in the office keep natural skin and hair (clothes are in the palette) */
  '#ffdbac': 'scene: natural skin tone', '#f1c27d': 'scene: natural skin tone', '#e0ac69': 'scene: natural skin tone',
  '#c68642': 'scene: natural skin tone', '#8d5524': 'scene: natural skin tone',
  '#6b3e26': 'scene: natural hair', '#2d1b0e': 'scene: natural hair', '#111827': 'scene: natural hair',
  '#e0a93b': 'scene: natural hair', '#c58b3c': 'scene: natural hair',
  '#ffecb8': 'scene: the label and narration call it a yellow note', '#ffd970': 'scene: the label and narration call it a yellow note (top strip)'
};

const OLD = ['#ffd23f', '#84f06b', '#ff4fa3', '#a78bfa', '#ff8a3d', '#22d3ee', '#1b1446', '#1e1b4b', '#24145e', '#2b1475', '#2a1b6e',
  '#312e81', '#d9d0ff', '#c4b5fd', '#0f172a', '#0b1222', '#1e293b', '#334155', '#475569', '#64748b', '#94a3b8', '#cbd5e1', '#e2e8f0',
  '#f1f5f9', '#f8fafc', '#ef4444', '#ff5c7a', '#ff4f6d', '#f59e0b', '#ffb020', '#22c55e', '#4ade80', '#16a34a', '#fca5a5', '#fde68a'];
const OLD_TOKENS = /var\(\s*--(pink|sun|aqua|lime|violet|orange)\b/g;

function hexOf(r, g, b) { return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); }
function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s, l };
}
function verdict(r, g, b) {
  const hex = hexOf(r, g, b);
  if (OLD.includes(hex)) return 'old arcade colour';
  if (KEPT[hex]) return null;
  const { h, s, l } = hsl(r, g, b);
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  if (chroma <= 28 || s < 0.16) return null;                 // neutral
  if (h >= 165 && h <= 235) return null;                      // cyan-blue band
  return 'outside the palette (hue ' + Math.round(h) + ', sat ' + s.toFixed(2) + ', light ' + l.toFixed(2) + ')';
}

function scan(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const out = [];
  src.split('\n').forEach((line, i) => {
    let m;
    const reHex = /#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/g;
    while ((m = reHex.exec(line))) {
      const before = line.slice(Math.max(0, m.index - 1), m.index);
      if (/[&\w]/.test(before)) continue;                      // &#39; entities, url fragments inside words
      let h = m[1];
      if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map(c => c + c).join('');
      h = h.slice(0, 6);
      const v = verdict(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
      if (v) out.push({ file, line: i + 1, colour: m[0].toLowerCase(), why: v });
    }
    const reRgb = /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/g;
    while ((m = reRgb.exec(line))) {
      const v = verdict(+m[1], +m[2], +m[3]);
      if (v) out.push({ file, line: i + 1, colour: m[0] + ')', why: v });
    }
    const reNamed = /(?:color|background|fill|stroke|border(?:-\w+)*|shadow)\s*[:=]\s*['"]?\s*(red|green|blue|yellow|orange|purple|pink|magenta|lime|violet|gold|crimson|tomato|hotpink|limegreen)\b/gi;
    while ((m = reNamed.exec(line))) out.push({ file, line: i + 1, colour: m[1], why: 'named colour, use a token or a palette hex' });
    while ((m = OLD_TOKENS.exec(line))) out.push({ file, line: i + 1, colour: m[0] + ')', why: 'old token name' });
  });
  return out;
}

const files = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_FILES;
let bad = [];
files.forEach(f => { if (fs.existsSync(path.join(ROOT, f))) bad = bad.concat(scan(f)); else console.log('skip (missing): ' + f); });
if (!bad.length) { console.log('palette-audit: OK, ' + files.length + ' files, every colour literal is in the palette'); process.exit(0); }
const byFile = {};
bad.forEach(b => { (byFile[b.file] = byFile[b.file] || []).push(b); });
Object.keys(byFile).forEach(f => {
  console.log('\n' + f + ' (' + byFile[f].length + ')');
  byFile[f].forEach(b => console.log('  ' + String(b.line).padStart(5) + '  ' + b.colour.padEnd(26) + b.why));
});
console.log('\npalette-audit: ' + bad.length + ' colour literal(s) outside the palette');
process.exit(1);
