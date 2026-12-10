#!/usr/bin/env node
/* CHEM 3A orbital diagrams, the class way (2026-12-09): node tools/check-class-diagrams.js
   Every orbital-box builder a CHEM 3A student can get must
   - start at 1s and list every subshell in filling order up to the outermost one (no pre-filled core, no valence-only rows);
   - hold the right electrons in each box, checked against an independent n + ℓ (Madelung) filling of Z − charge;
   - accept a student who fills one ↑ in each box first and then pairs with ↓ (Hund, Pauli), and reject
     a wrong total, a skipped lower box (Aufbau), pairing before every box has one (Hund) and mixed single spins;
   - show a worked answer whose arrows add up to the electron count, and give the 3-step hint ladder in CHEM 3A.
   CHEM 1A must not see the 3A-only items. */
const { load } = require('./load-bank');
const G = load(), S = G.getState();
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; if (fail <= 30) console.log('FAIL', m); } };
const SYM = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr'.split(' ');
const EXC = { Cr: { '4s': 1, '3d': 5 }, Cu: { '4s': 1, '3d': 10 } };
function madelung(e, sym) { // independent filling: sort subshells by n + ℓ, then n
  const subs = []; for (let N = 1; N <= 5; N++) for (let l = 0; l < N && l < 3; l++) subs.push([N + 'spd'[l], N, l]);
  subs.sort((a, b) => (a[1] + a[2]) - (b[1] + b[2]) || a[1] - b[1]);
  const out = {}; let left = e; for (const [k, , l] of subs) { if (left <= 0) break; const c = Math.min(left, 2 * (2 * l + 1)); out[k] = c; left -= c; }
  if (EXC[sym]) Object.assign(out, EXC[sym]);
  return out;
}
const SUP = { '⁺': 1, '⁻': -1 }, DIG = '¹²³';
function species(q) { // [symbol, Z, charge] read from the question text
  let m = String(q.q).match(/Place all (\d+) electrons .* neutral ground-state (\w+)\./); if (m) return [m[2], +m[1], 0];
  m = String(q.q).match(/the ([A-Z][a-z]?)([¹²³]?)([⁺⁻]) ion/); if (m) return [m[1], SYM.indexOf(m[1]) + 1, (m[2] ? DIG.indexOf(m[2]) + 1 : 1) * SUP[m[3]]];
  m = String(q.q).match(/for atomic \w+ \(([A-Z][a-z]?)\)/); if (m) return [m[1], SYM.indexOf(m[1]) + 1, 0];
  return null;
}
const ORDER = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p'];
const fillGood = g => { const a = Array(g[1]).fill(0); for (let j = 0; j < Math.min(g[2], g[1]); j++) a[j] = 1; for (let j = 0; j < Math.max(0, g[2] - g[1]); j++) a[j] = 2; return a; };
const grade = (q, boxes) => { S.q = q; S.boxes = boxes; return G.validOrbital(); };
const strip = s => String(s).replace(/<sup>(\d+)<\/sup>/g, '$1').replace(/<[^>]+>/g, '');

G.setCourse3A(true);
const items3A = G.courseBank().filter(q => q.mode === 'orbitals' && q.type === 'orbital');
ok(items3A.length >= 25, 'CHEM 3A has ' + items3A.length + ' orbital-box builders');
let classItems = 0;
for (const q of items3A) {
  const tag = String(q.q).slice(0, 70), sp = species(q);
  ok(q.energyBuilder, tag + ': 3A builder is a full 1s-up energy diagram');
  ok(sp, tag + ': species not recognized'); if (!sp) continue;
  const [sym, z, charge] = sp, e = z - charge, want = madelung(e, sym), names = q.groups.map(g => g[0]);
  // starts at 1s, follows the filling order with no gaps, reaches the outermost occupied subshell
  ok(names.every((k, i) => k === ORDER[i]), tag + ': rows ' + names.join(' ') + ' are not 1s-up in filling order');
  for (const k of Object.keys(want)) ok(names.includes(k), tag + ': missing occupied ' + k);
  for (const g of q.groups) {
    ok(g[1] === { s: 1, p: 3, d: 5 }[g[0][1]], tag + ': ' + g[0] + ' box count');
    ok(g[2] === (want[g[0]] || 0), `${tag}: ${g[0]} holds ${g[2]}, independent filling says ${want[g[0]] || 0}`);
    ok(g[2] >= 0 && g[2] <= 2 * g[1], tag + ': ' + g[0] + ' over capacity (Pauli)');
  }
  const total = q.groups.reduce((s, g) => s + g[2], 0);
  ok(total === e, `${tag}: ${total} electrons, ${sym}${charge ? ' charge ' + charge : ''} has ${e}`);
  // an empty trailing row only for a cation that lost that subshell (Ch 3 KEY Q2, Na⁺)
  if (!q.groups.at(-1)[2]) ok(charge > 0 && madelung(z, sym)[q.groups.at(-1)[0]] > 0, tag + ': empty top row for a non-cation');
  // grading: the class fill passes; all ↓ singles also pass; wrong ones fail
  const good = q.groups.map(fillGood);
  ok(grade(q, good.map(r => r.slice())), tag + ': class fill (↑ in each box, then pair with ↓) is marked wrong');
  ok(grade(q, good.map(r => r.map(v => v === 1 ? 3 : v))), tag + ': all-↓ singles marked wrong');
  const short = good.map(r => r.slice()); const last = short.findLastIndex(r => r.some(v => v)); const lr = short[last]; const li = lr.findLastIndex(v => v); lr[li] = lr[li] === 2 ? 1 : 0;
  ok(!grade(q, short), tag + ': one electron short is accepted');
  if (q.classDiagram) ok(/You placed \d+ electron/.test(G.classDiagramWrong(q)), tag + ': short diagram message');
  for (let i = 0; i < q.groups.length; i++) {
    const g = q.groups[i];
    if (g[1] > 1 && g[2] >= 2 && g[2] < 2 * g[1] - 1) { // pair up before every box has one (pack pairs from the left; with 2·boxes − 1 electrons packing is the ground state)
      const b = good.map(r => r.slice()); b[i] = Array(g[1]).fill(0); for (let j = 0, left = g[2]; left > 0; j++) { b[i][j] = left >= 2 ? 2 : 1; left -= 2; }
      ok(!grade(q, b), tag + ': Hund violation in ' + g[0] + ' accepted');
      if (q.classDiagram) ok(/Hund/.test(G.classDiagramWrong(q)), tag + ': Hund message for ' + g[0]);
    }
    if (g[1] > 1 && g[2] >= 2 && g[2] <= g[1]) { // mixed spins among singles
      const b = good.map(r => r.slice()); b[i][1] = 3;
      ok(!grade(q, b), tag + ': mixed single spins in ' + g[0] + ' accepted');
      if (q.classDiagram) ok(/Hund/.test(G.classDiagramWrong(q)), tag + ': spin message for ' + g[0]);
    }
    if (i < q.groups.length - 1 && g[2] === 2 * g[1] && q.groups.slice(i + 1).some(h => h[2] < 2 * h[1])) { // move one electron up (Aufbau)
      const b = good.map(r => r.slice()); b[i][0] = 1; const k = q.groups.findIndex((h, x) => x > i && h[2] < 2 * h[1]); const r = b[k], free = r.indexOf(0); if (free >= 0) r[free] = 1; else r[r.indexOf(1)] = 2;
      ok(!grade(q, b), tag + ': Aufbau violation (' + g[0] + ' not full) accepted');
      if (q.classDiagram) ok(/Aufbau|Recount/.test(G.classDiagramWrong(q)), tag + ': Aufbau message for ' + g[0]);
    }
  }
  // worked answer: configuration and arrows match the electron count; hint ladder in CHEM 3A
  const why = strip(q.why), arrows = (why.match(/(?:\d[spd] )((?:↑↓|↑|—)(?: (?:↑↓|↑|—))*)/g) || []).join(' ');
  const nArrows = (arrows.match(/↑↓/g) || []).length * 2 + (arrows.replace(/↑↓/g, '').match(/↑/g) || []).length;
  ok(nArrows === e, `${tag}: worked answer draws ${nArrows} arrows for ${e} electrons`);
  ok(new RegExp('Check: there are ' + e + ' arrows for ' + e + ' electrons').test(why), tag + ': worked answer arrow check');
  ok(/Start at 1s/.test(why) && /Hund/.test(why), tag + ': worked answer names 1s start and Hund');
  ok(G.qeHints(q).length === 3, tag + ': 3A hint ladder has ' + G.qeHints(q).length + ' steps');
  if (q.classDiagram) classItems++;
}
ok(classItems === 19, 'class diagrams (13 atoms C–Ar + Na⁺ Mg²⁺ O²⁻ F⁻ S²⁻ Cl⁻): ' + classItems);
ok(!G.courseBank().some(q => /valence orbital diagram|outer-subshell diagram/.test(q.q)), 'CHEM 3A still has valence-only / core-filled diagrams');
G.setCourse3A(false);
ok(!G.courseBank().some(q => q.only3A), 'CHEM 1A sees 3A-only items');
ok(G.courseBank().length === G.bank.length - G.bank.filter(q => q.only3A).length, 'CHEM 1A bank size');
ok(G.courseBank().filter(q => /valence orbital diagram/.test(q.q)).length === 8, 'CHEM 1A keeps its 8 valence diagrams');
const ga = G.bank.find(q => /neutral ground-state Ga\./.test(q.q));
ok(G.qeHints(ga).length === 1 && /Cr and Cu/.test(ga.hint), 'CHEM 1A Ga hint unchanged');
console.log(`${n} checks on ${items3A.length} CHEM 3A orbital builders (${classItems} class diagrams): ${fail ? fail + ' FAILED' : 'all passed'}`);
process.exit(fail ? 1 : 0);
