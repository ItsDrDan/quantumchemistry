#!/usr/bin/env node
/* CHEM 3A transition metals (v16.3, class-method alignment batch 3): node tools/check-3a-tm.js
   The 3A view now includes the transition metals Dr. Dan teaches in CHEM 3A: Sc–Zn atoms and ions, plus the Mo and Ag
   exceptions (Lecture 7 s61, Lecture 9 s6–9, Quiz #4 "Iron"). For every 3A item that names one of them, this check
   - recomputes the configuration from the atomic number with its own filling (n + ℓ order), the five exceptions
     (Cr, Mo s¹d⁵; Cu, Ag, Au s¹d¹⁰) and "4s leave first" for cations (take from the highest n), and compares it with
     the answer of every typed configuration, every "configuration of X" choice and every "which element/species has" choice;
   - fails if a 3A item names a transition metal outside that set, or asks about magnetism, unpaired electrons,
     quantum numbers or an outer-subshell (core pre-filled) diagram; fails if a 3A hint or why still says Ru is an exception
     or uses the (n − 1)d / ns notation instead of his "4s leave first". */
const { load } = require('./load-bank');
const G = load();
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; if (fail <= 30) console.log('FAIL', m); } };
const SYM = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe'.split(' ');
const TM = new Set('Sc Ti V Cr Mn Fe Co Ni Cu Zn Y Zr Nb Mo Tc Ru Rh Pd Ag Cd Hf Ta W Re Os Ir Pt Au Hg'.split(' ')), TM3A = new Set('Sc Ti V Cr Mn Fe Co Ni Cu Zn Mo Ag'.split(' '));
const EXC = { Cr: ['4s', '3d', 5], Cu: ['4s', '3d', 10], Mo: ['5s', '4d', 5], Ag: ['5s', '4d', 10] };
function fill(z, sym) {
  const subs = []; for (let N = 1; N <= 6; N++) for (let l = 0; l < N && l < 3; l++) subs.push([N + 'spd'[l], N, l]);
  subs.sort((a, b) => (a[1] + a[2]) - (b[1] + b[2]) || a[1] - b[1]);
  const out = {}; let left = z; for (const [k, , l] of subs) { if (left <= 0) break; const c = Math.min(left, 2 * (2 * l + 1)); out[k] = c; left -= c; }
  if (EXC[sym]) { const [s, d, dn] = EXC[sym]; out[s] = 1; out[d] = dn; }
  return out;
}
function config(sym, charge) { const w = fill(SYM.indexOf(sym) + 1, sym);
  for (let k = 0; k < charge; k++) { const top = Object.keys(w).filter(x => w[x] > 0).sort((a, b) => b[0] - a[0] || 'spd'.indexOf(b[1]) - 'spd'.indexOf(a[1]))[0]; w[top]--; }
  for (let k = 0; k < -charge; k++) throw new Error('anion ' + sym);
  for (const k of Object.keys(w)) if (!w[k]) delete w[k]; return w; }
const CORE = { '[Ne]': '1s2 2s2 2p6', '[Ar]': '1s2 2s2 2p6 3s2 3p6', '[Kr]': '1s2 2s2 2p6 3s2 3p6 4s2 3d10 4p6' };
const SUPD = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 };
function parse(txt) { let t = String(txt).replace(/<sup>(\d+)<\/sup>/g, '$1').replace(/<[^>]+>/g, '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => [...m].map(c => SUPD[c]).join(''));
  for (const [c, x] of Object.entries(CORE)) t = t.replace(c, x + ' ');
  const out = {}; for (const m of t.matchAll(/(\d[spdf])(\d+)/g)) out[m[1]] = (out[m[1]] || 0) + +m[2]; return out; }
const same = (a, b) => { const k = new Set([...Object.keys(a), ...Object.keys(b)]); for (const x of k) if ((a[x] || 0) !== (b[x] || 0)) return false; return true; };
const SUP = { '⁺': 1, '⁻': -1 }, DIG = '¹²³';
const species = s => { const m = s.match(/^([A-Z][a-z]?)([¹²³]?)([⁺⁻]?)$/); return m ? [m[1], m[3] ? (m[2] ? DIG.indexOf(m[2]) + 1 : 1) * SUP[m[3]] : 0] : null; };
const plain = q => [q.q, q.data || '', ...(q.choices || []), typeof q.answer === 'string' ? q.answer : ''].join(' ').replace(/<[^>]+>/g, ' ');
const symsIn = t => [...t.matchAll(/\b([A-Z][a-z]?)(?=[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻\s,;:.?)(]|$)/g)].map(m => m[1]);

G.setCourse3A(true);
const bank3A = G.courseBank(), tmItems = bank3A.filter(q => symsIn(plain(q)).some(s => TM.has(s)));
ok(tmItems.length >= 80, 'CHEM 3A has ' + tmItems.length + ' transition-metal items');
let typed = 0, picks = 0, ids = 0;
for (const q of tmItems) {
  const t = plain(q), tag = String(q.q).replace(/<[^>]+>/g, '').slice(0, 80);
  if (!/block|transition element/.test(q.q)) for (const s of symsIn(t)) if (TM.has(s)) ok(TM3A.has(s), tag + ': ' + s + ' is not a 3A transition metal'); // block-locating items (already in 3A) may name any element
  ok(!/paramagnetic|diamagnetic|unpaired|quantum number|outer-subshell|ℓ/i.test(t), tag + ': 1A-only idea in 3A');
  ok(!/\bRu\b|\(n ?− ?1\)d|ns before/.test(String(q.hint) + ' ' + String(q.why)), tag + ': 3A hint/why still uses Ru or (n − 1)d wording: ' + q.hint);
  let m;
  if (q.type === 'configinput' && (m = String(q.q).match(/configuration for ([A-Z][a-z]?[¹²³]?[⁺⁻]?)[ .]/))) { const sp = species(m[1]); typed++;
    ok(same(parse(q.answer), config(...sp)), `${tag}: answer ${q.answer} vs own ${JSON.stringify(config(...sp))}`); }
  if (q.type === 'choice' && (m = String(q.q).match(/configuration of (?:neutral )?([A-Z][a-z]?[¹²³]?[⁺⁻]?)\?/))) { const sp = species(m[1]); picks++;
    const want = config(...sp); ok(same(parse(q.answer), want), `${tag}: answer ${q.answer}`);
    ok(q.choices.filter(c => same(parse(c), want)).length === 1, tag + ': exactly one choice matches the own configuration'); }
  if (q.type === 'choice' && (m = String(q.q).match(/^Which (?:neutral element|species) has (?:the )?ground-state configuration (.*)\?$/))) { ids++;
    const want = parse(m[1]), match = q.choices.filter(c => { const sp = species(c); return sp && same(config(...sp), want); });
    ok(match.length === 1 && match[0] === q.answer, `${tag}: own match ${match} vs answer ${q.answer}`); }
}
ok(typed >= 20 && picks >= 15 && ids >= 20, `coverage: ${typed} typed, ${picks} configuration choices, ${ids} identify-the-species`);
ok(bank3A.some(q => /configuration for Fe \(neutral atom\)/.test(q.q)), 'Quiz #4 Q1b: iron’s complete configuration is in 3A');
// family names he teaches in 3A (Lecture 5 s51): pnictogens (VA) and chalcogens (VIA), each wrong choice with its own note
const fam = bank3A.filter(q => /family name for group 1[56]/.test(q.q));
ok(fam.length === 2, '3A family-name items: ' + fam.length);
for (const q of fam) { const g = +q.q.match(/group (\d+)/)[1]; ok(q.answer === (g === 15 ? 'Pnictogens' : 'Chalcogens') && q.choices.includes(q.answer), q.q + ': answer');
  for (const c of q.choices) if (c !== q.answer) ok(q.wrongWhy && q.wrongWhy[c] && !q.wrongWhy[c].startsWith(q.answer), q.q + ': no why-wrong for ' + c);
  ok(q.hint && q.why && new RegExp(g === 15 ? 'VA' : 'VIA').test(q.why), q.q + ': hint and why with the A-group numeral'); }
const pv = bank3A.find(q => /valence electrons do the pnictogens/.test(q.q)); ok(pv && pv.value === 5, 'pnictogen valence electrons = 5');
G.setCourse3A(false);
ok(!G.courseBank().some(q => /family name for group|do the pnictogens/.test(q.q)), 'CHEM 1A sees the 3A family-name items');
ok(G.courseBank().some(q => /paramagnetic/.test(q.q)) && G.courseBank().some(q => /outer-subshell diagram for isolated Fe²⁺/.test(q.q)), 'CHEM 1A keeps its magnetism and outer-subshell items');
console.log(`${n} checks on ${tmItems.length} CHEM 3A transition-metal items (${typed} typed, ${picks} configuration choices, ${ids} identify-the-species): ${fail ? fail + ' FAILED' : 'all passed'}`);
process.exit(fail ? 1 : 0);
