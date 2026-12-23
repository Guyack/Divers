import test from 'node:test';
import assert from 'node:assert/strict';
import { tracerJupe } from '../src/jupe.js';
import { creerCorps } from '../src/corps.js';
import { mailler } from '../src/maillage.js';
import { TISSUS, creerSimulation } from '../src/simulation.js';

test('le buste a les mesures demandées', () => {
  const c = creerCorps({ taille: 80, hanches: 110, hautHanches: 21 });
  assert.ok(Math.abs(c.tour(0) - 80) < 0.1 && Math.abs(c.tour(-21) - 110) < 0.1);
});

test('la fente reste ouverte et le reste du dos est cousu', () => {
  const j = tracerJupe({ evasement: 0, fente: 20 }), m = mailler(j, creerCorps(j.params));
  const [a, b] = m.pieces.filter((p) => p.nom === 'dos');
  for (const q of a.ids.milieu) assert.equal(m.particule[a.base + q.i] === m.particule[b.base + q.i], q.cousu);
  assert.ok(a.ids.milieu.some((q) => !q.cousu));
});

for (const [nom, o, tissu] of [
  ['droite', { evasement: 0, fente: 20 }, 'popeline'],
  ['très évasée', { evasement: 60 }, 'viscose'],
  ['sans creux de taille', { evasement: 0, taille: 104, hanches: 100 }, 'lainage'],
  ['grande taille longue', { evasement: 20, taille: 120, hanches: 140, longueur: 95 }, 'jersey'],
]) test(`tombé stable : ${nom}`, () => {
  const j = tracerJupe(o), c = creerCorps(j.params), m = mailler(j, c, 2.6), s = creerSimulation(m, c, TISSUS[tissu]);
  for (let i = 0; i < 240; i++) s.avancer();
  assert.ok(s.x.every(Number.isFinite), 'positions valides');
  assert.ok(s.vitesse < 3, `au repos (${s.vitesse.toFixed(2)} cm/s)`);
  const t = [...s.tension()].sort((a, b) => a - b);
  assert.ok(t[t.length >> 1] < 0.01, 'le tissu ne s’allonge pas');
  const n = [0, 0, 0], copie = Float64Array.from(s.x);
  let pire = 0;
  for (let i = 0; i < copie.length; i += 3) pire = Math.max(pire, c.repousser(copie, i, 0, n));
  assert.ok(pire < 0.2, `le tissu ne traverse pas le buste (${pire.toFixed(2)} cm)`);
  const taille = m.taille.map((i) => s.x[i + 1]);
  assert.ok(Math.min(...taille) > -13 && Math.max(...taille) < 6, 'la ceinture tient');
});
