import test from 'node:test';
import assert from 'node:assert/strict';
import { depart, mesuresStandard } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { TISSUS, creerSimulation } from '../src/simulation.js';
import { mailler, raffiner } from '../src/maillage.js';
import { adoucir, affiner, completer, creuser, lisser, normales, porter } from '../src/surface.js';

const coudre = (genre, v, plus) => { const j = tracer({ genre, ...mesuresStandard(genre === 'homme' ? 50 : 40, genre), ...depart(v, genre), ...plus }), c = creerCorps(j.params); return [j, c, mailler(j, c, 2.4)]; };
const poser = (m, s) => {
  const x = m.positions, nor = adoucir(m.tris, normales(m.tris, x)), P = new Float32Array(3 * s.n), N = new Float32Array(3 * s.n), C = new Float32Array(s.n);
  for (let i = 0; i < s.nb; i++) for (let k = 0; k < 3; k++) { P[3 * i + k] = x[3 * m.particule[i] + k]; N[3 * i + k] = nor[3 * m.particule[i] + k]; }
  completer(s, P, N, C, 0.2);
  return { P, N, C };
};

for (const [genre, v, plus] of [['femme', 'robe', {}], ['femme', 'jupe', { bas: 'fronce', fente: 0 }], ['homme', 'chemise', {}], ['homme', 'pantalon', {}]]) test(`surface affichée : ${genre} ${v}`, () => {
  const [, , m] = coudre(genre, v, plus), s = affiner(m), { P, N, C } = poser(m, s);
  assert.ok(P.every(Number.isFinite) && N.every(Number.isFinite) && C.every((q) => q >= 0 && q <= 1));
  assert.equal(s.groupes.length, m.pieces.length);
  assert.equal(s.groupes.reduce((t, g) => t + g.nombre, 0), s.index.length, 'chaque triangle a son étoffe');
  assert.ok(Math.max(...s.index) < s.n);
  // Une couture reste fermée : les milieux d'arête des deux pièces tombent au même endroit.
  const vus = new Map();
  for (let i = s.nb; i < s.n1; i++) {
    const [a, b] = [s.parents[2 * (i - s.nb)], s.parents[2 * (i - s.nb) + 1]].map((k) => m.particule[k]).sort((p, q) => p - q), k = `${a}_${b}`, o = vus.get(k);
    if (o === undefined) vus.set(k, i); else for (let c = 0; c < 3; c++) assert.ok(Math.abs(P[3 * i + c] - P[3 * o + c]) < 1e-4, 'couture fermée');
  }
  // Le bord a l'épaisseur du tissu.
  s.sources.forEach((q, i) => { const o = s.n1 + 3 * i + 1; assert.ok(Math.abs(Math.hypot(...[0, 1, 2].map((c) => P[3 * o + c] - P[3 * q + c])) - 0.2) < 1e-3, 'épaisseur'); });
});

test('les bords libres sont ceux du vêtement : ceinture et ourlet d’une jupe', () => {
  const [j, , m] = coudre('femme', 'jupe', { fente: 0 }), s = affiner(m);
  let l = 0;
  for (let i = 0; i < s.libres.length; i += 2) l += Math.hypot(...[0, 1].map((c) => s.plat[2 * s.libres[i] + c] - s.plat[2 * s.libres[i + 1] + c]));
  assert.ok(Math.abs(l - j.chiffres.tourBas - j.chiffres.tourTaille) < 1.5, `${l}`);
});

test('un point posé sur un cylindre suit la courbe, pas la corde', () => {
  const r = 10, a = 0.3, P = [Math.sin(-a) * r, 0, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * r, 0, 5, r], N = [Math.sin(-a), 0, Math.cos(a), Math.sin(a), 0, Math.cos(a), 0, 0, 1], p = [0, 0, 0], n = [0, 0, 0];
  porter(P, N, [0, 1, 2, 0.5, 0.5, 0], 0, p, n);
  assert.ok(Math.abs(Math.hypot(p[0], p[2]) - r) < 0.05, `${p}`); // la corde est à 0,45 cm
  porter(P, N, [0, 1, 2, 0.5, 0.5, 0], 0.5, p, n);
  assert.ok(Math.abs(Math.hypot(p[0], p[2]) - r - 0.5) < 0.05);
});

test('un creux reçoit de l’ombre, une bosse non', () => {
  const n = 9, vallee = (h) => {
    const x = [], tris = [], haut = [], c = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { x.push(i, h * Math.abs(i - 4), -j); haut.push(0, 1, 0); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const k = j * n + i; tris.push([k, k + 1, k + n], [k + 1, k + n + 1, k + n]); }
    creuser(tris, x, haut, c);
    return c[4 * n + 4];
  };
  assert.ok(vallee(0.6) > 0.3, `${vallee(0.6)}`);
  assert.equal(vallee(-0.6), 0);
});

test('le bras plié : un point enfoncé ressort à sa surface', () => {
  const [, c] = coudre('homme', 'chemise', {}), n = [0, 0, 0];
  for (const s of [8, 20, 29, 40, 52]) for (const cote of [1, -1]) {
    const q = c.bras.lieu(s, 1.2, 1); q[0] *= cote;
    assert.ok(c.repousserBras(q, 0, 0, n) > 0);
    const loin = [...q]; assert.ok(c.repousserBras(loin, 0, 0, n) < 0.6, `s = ${s}`);
  }
});

test('le lissage efface la trame sans rétrécir ni déplacer les bords', () => {
  const [, c, m] = coudre('femme', 'jupe', { fente: 0 }), s = affiner(m), sim = creerSimulation(m, c, TISSUS.popeline);
  for (let i = 0; i < 150; i++) sim.avancer();
  const x = sim.x, y = lisser(s, m.tris, x, normales(m.tris, x));
  let pire = 0;
  for (let i = 0; i < y.length; i += 3) { const d = Math.hypot(y[i] - x[i], y[i + 1] - x[i + 1], y[i + 2] - x[i + 2]); if (s.fixe[i / 3]) assert.ok(d < 1e-4); pire = Math.max(pire, d); }
  assert.ok(pire < 0.35 * m.pas, `${pire}`); // un tiers de maille
  const tour = (q) => { let v = 0; for (let i = 0; i < q.length; i += 3) v += Math.hypot(q[i], q[i + 2]); return v; };
  assert.ok(Math.abs(tour(y) / tour(x) - 1) < 0.004, 'volume gardé');
});

for (const [genre, v, plus] of [['femme', 'jupe', { bas: 'fronce', fente: 0 }], ['femme', 'robe', { col: 'claudine', manche: 'ballon', volant: 14 }], ['homme', 'chemise', {}], ['homme', 'pantalon', {}]]) test(`maille coupée en quatre : ${genre} ${v}`, () => {
  const [, c, m] = coudre(genre, v, plus), r = raffiner(m, m.positions);
  const aire = (q) => q.pieces.reduce((s, pc) => s + pc.tris.reduce((t, [a, b, d]) => { const [A, B, D] = [pc.pts[a], pc.pts[b], pc.pts[d]]; return t + Math.abs((B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0])) / 2; }, 0), 0);
  assert.ok(Math.abs(aire(r) / aire(m) - 1) < 1e-9, 'même quantité de tissu');
  assert.equal(r.tris.length, 4 * m.tris.length);
  // Toute couture assemblée le reste, milieux compris : même nombre de bords libres, deux fois plus fins.
  assert.equal(affiner(r).libres.length, 2 * affiner(m).libres.length);
  // Boutons, poches et col ne bougent pas.
  const lieu = (q, [a, b, d, u, w, z]) => [0, 1, 2].map((k) => u * q.positions[3 * q.particule[a] + k] + w * q.positions[3 * q.particule[b] + k] + z * q.positions[3 * q.particule[d] + k]);
  m.boutons.forEach((l, i) => { const A = lieu(m, l), B = lieu(r, r.boutons[i]); assert.ok(Math.hypot(...A.map((q, k) => q - B[k])) < 1e-9); });
  m.ajouts.forEach((a, i) => a.lies.forEach((l, k) => { const A = lieu(m, l), B = lieu(r, r.ajouts[i].lies[k]); assert.ok(Math.hypot(...A.map((q, n) => q - B[n])) < 1e-9); }));
  assert.equal(r.taille.length, m.taille.length * 2);
  const sim = creerSimulation(r, c, TISSUS.popeline);
  for (let i = 0; i < 12; i++) sim.avancer();
  assert.ok(sim.x.every(Number.isFinite));
});

test('le tissu ne se traverse plus : deux couches gardent leur distance', () => {
  const [, c, m] = coudre('femme', 'jupe', { bas: 'fronce', fente: 0 }), sim = creerSimulation(m, c, TISSUS.viscose);
  for (let i = 0; i < 150; i++) sim.avancer();
  const v = Array.from({ length: sim.n }, () => new Set());
  for (const t of m.tris) for (const i of t) for (const j of t) v[i].add(j);
  let trop = 0;
  for (let i = 0; i < sim.n; i++) for (let j = i + 1; j < sim.n; j++) {
    const d = Math.hypot(sim.x[3 * i] - sim.x[3 * j], sim.x[3 * i + 1] - sim.x[3 * j + 1], sim.x[3 * i + 2] - sim.x[3 * j + 2]);
    if (d < 0.3 * m.pas && ![...v[i]].some((k) => v[k].has(j))) trop++;
  }
  assert.ok(trop < sim.n * 0.005, `${trop} points sur ${sim.n}`);
});
