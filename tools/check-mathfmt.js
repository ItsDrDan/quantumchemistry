#!/usr/bin/env node
/* OpenStax-style equation check (games/brand/mathfmt.v1.js). No browser: loads Quantum Quest's main script in Node
   with a stub page and walks the whole bank, running the page's own display transforms: mfTs on questions, data
   and choices, mfDisp on every feedback message (correct, worked answer, step-by-step hints).
   Fails if the wording changes, an equation line is empty or holds a block, an equation lands inside a button,
   a phase label / unit / element symbol is set in italic, or a known formula is not typeset.
   Usage: node tools/check-mathfmt.js   (MF_LIST=1 lists the centered lines) */
const fs = require('fs'), vm = require('vm'), path = require('path');
const M = require('../../games/brand/mathfmt.v1.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
if (/\(\?<[=!]/.test(html)) { console.log('FAIL index.html has a regex lookbehind: iOS Safari before 16.4 cannot parse it and the whole script fails'); process.exit(1); }
if (!html.includes('games/brand/mathfmt.v1.js')) { console.log('FAIL mathfmt.v1.js is not loaded by index.html'); process.exit(1); }
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('const bank=[]'));
const el = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' || k === 'classList' ? new Proxy({}, { get: () => () => {}, set: () => true }) : k === 'value' || k === 'innerHTML' || k === 'textContent' ? '' : el(), apply: () => el(), set: () => true });
const ctx = { console, Math, JSON, Date, Number, String, Array, Object, Set, Map, RegExp, Error, Symbol, Proxy, Promise, isFinite, parseFloat, parseInt, URL, URLSearchParams,
  document: el(), navigator: { userAgent: 'node' }, location: { search: '?course=1A', href: 'http://x/?course=1A', pathname: '/' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  matchMedia: () => ({ matches: false, addEventListener() {} }), setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, requestAnimationFrame: () => 0, addEventListener() {},
  history: { replaceState() {} }, getComputedStyle: () => ({}), Image: function () {}, ddMath: M };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
const expose = ';globalThis.__G={bank,shown,qeHints:typeof qeHints!=="undefined"?qeHints:null,mfTs,mfDisp,mfSubs,MF};';
try { vm.runInContext(main + expose, ctx, { timeout: 60000 }); } catch (e) { if (!ctx.__G) { console.log('FAIL could not load the game script: ' + e.message); process.exit(1); } }
const G = ctx.__G;
if (!G.MF) { console.log('FAIL ddMath was not picked up by the page script'); process.exit(1); }
const VARS = new Set(['h', 'c', 'λ', 'ν', 'φ', 'n', 'ℓ', 'm', 'E', 'R', 'Z', 'r', 'v', 'a₀', 'x', 'p']);
function eqBodies(s) { const out = []; let i = 0; while ((i = s.indexOf('<span class="dd-eq">', i)) >= 0) { let d = 0, j = i; const re = /<span\b|<\/span>/g; re.lastIndex = i; let m; while ((m = re.exec(s))) { d += m[0] === '</span>' ? -1 : 1; if (!d) { j = m.index; break; } } out.push(s.slice(i + 22, j)); i = j; } return out; }
let n = 0, eqs = 0, frs = 0, fails = 0; const seen = new Set(), lines = new Set();
const fail = (m, t) => { fails++; if (fails <= 15) console.log('FAIL', m, '\n     ', String(t).slice(0, 240)); };
const esc = s => s.replace(/<(?![a-zA-Z\/!])/g, '&lt;');
function test(f, before, where) {
  if (!before || typeof before !== 'string') return; const key = f + before; if (seen.has(key)) return; seen.add(key); n++;
  const after = G[f](before);
  /* the page adds subscripts to plain-text labels (Ephoton → E<sub>photon</sub>) on purpose: compare tags against that, and the words against the source */
  for (const p of M.verify(esc(G.mfSubs(before)), after)) if (!/^<(?:sub|i)> count|^empty or block content/.test(p)) fail(where + ': ' + p, before);
  if (M.plain(esc(before)) !== M.plain(after)) fail(where + ': wording changed', before);
  if (/<span class="dd-eq">\s*<\/span>/.test(after)) fail(where + ': empty equation', before);
  /* ddMath.verify also flags an equation that merely comes after a <br> or <div>; check what is really inside each equation instead */
  for (const body of eqBodies(after)) if (/<(?:div|table|br|p)\b/.test(body) || !M.plain(body)) fail(where + ': empty or block content in an equation', after);
  if (/<button[^>]*>(?:(?!<\/button>)[\s\S])*dd-eq/.test(after)) fail(where + ': equation inside a button', after);
  for (const m of after.matchAll(/<i class="dd-v">([^<]*)<\/i>/g)) if (!VARS.has(m[1])) fail(where + ': unexpected italic ' + m[1], after);
  if (/\(<i class="dd-v">[^<]*<\/i>\)/.test(after)) fail(where + ': phase label in italic', after);
  if (/\d ?<i class="dd-v">(?:m|s|g|h)<\/i>(?![<₀-₉ₑ²])/.test(after)) fail(where + ': unit after a number in italic', after);
  eqs += (after.match(/class="dd-eq"/g) || []).length; frs += (after.match(/class="dd-fr"/g) || []).length;
  if (process.env.MF_LIST) for (const m of after.matchAll(/<span class="dd-eq">((?:(?!<\/span><\/span>)[\s\S])*)/g)) lines.add(M.plain(m[1]).replace(/\d+/g, '#'));
}
for (const q of G.bank) {
  test('mfTs', q.q, q.mode + ' question'); test('mfTs', q.data, q.mode + ' data');
  for (const c of q.choices || []) test('mfTs', c, q.mode + ' choice');
  if (q.why) { test('mfDisp', '✓ Correct! ' + q.why + ' · +12 XP!', q.mode + ' correct');
    let sh = ''; try { sh = G.shown(q); } catch (e) {}
    test('mfDisp', '📖 Worked answer: <b>' + sh + '</b><br>' + q.why + '<br><small>This problem is now 👀 assisted.</small>', q.mode + ' worked answer'); }
  if (q.hint) test('mfDisp', '💡 Hint: ' + q.hint, q.mode + ' hint');
  if (G.qeHints) { let L = []; try { L = G.qeHints(q) || []; } catch (e) {}
    /* the page shows each hint in its own <div class="qe-hint">; mfDisp formats the inside of each div on its own, so test them one by one
       (ddMath.verify misreads an equation that sits after an earlier <div> in the same string) */
    L.forEach((h, i) => test('mfDisp', `<b>💡 Hint ${i + 1} of ${L.length}</b> ${h}`, q.mode + ' step hint')); }
}
/* the most-seen formulas must come out typeset */
const want = [['ν = c/λ = 7.402 × 10<sup>14</sup> Hz.', /dd-eq[\s\S]*dd-fr/], ['KEmax = hc/λ − φ = 1.831 × 10<sup>-19</sup> J. The positive result allows electron emission.', /^<span class="dd-eq">KE<sub>max<\/sub>/],
  ['Use λ = h/(mv), with mass in kg.', /<span class="dd-fr"><span><i class="dd-v">h<\/i><\/span><span><i class="dd-v">m<\/i><i class="dd-v">v<\/i>/], ['2n² = 2 electrons.', /dd-eq[\s\S]*<i class="dd-v">n<\/i>²/],
  ['Convert km/s to m/s before applying λ = h/(mv).', /km\/s to m\/s/]];
for (const [t, re] of want) { const a = G.mfDisp(t); if (!re.test(a.replace(/<span class="dd-nw">|<\/span>(?=<\/span>| <span class="dd-nw">)/g, ''))) fail('not typeset as expected', t + '\n      → ' + a); }
if (process.env.MF_LIST) console.log([...lines].sort().join('\n'));
console.log(`${fails ? 'FAILED' : 'OK'} mathfmt: ${G.bank.length} questions, ${n} distinct texts, ${eqs} centered equation lines, ${frs} stacked fractions, ${fails} problems`);
process.exit(fails ? 1 : 0);
