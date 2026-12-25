import test from 'node:test';
import assert from 'node:assert/strict';
import { GENRES, depart, mesuresStandard, nettoyer } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { mailler, raffiner } from '../src/maillage.js';
import { etapes, fournitures, metrageDoublure } from '../src/gamme.js';
import { plansDeCoupe } from '../src/coupe.js';
import { stylesDe } from '../src/manteau.js';
import { verifier } from './cousu.js';

const de = (genre, t, o = {}) => ({ genre, ...mesuresStandard(t, genre), ...depart('manteau', genre), ...o });

test('manteau : tous les styles, toutes les tailles, se cousent', () => {
  for (const genre in GENRES) for (const t of GENRES[genre].tailles) for (const [k, [, o, longueur]] of Object.entries(stylesDe({ vetement: 'manteau' }))) for (const doublure of [true, false]) verifier(tracer(de(genre, t, { ...o, longueur, doublure })), `${genre} ${t} ${k}`);
});

test('manteau : hauteur des revers, longueur et boutonnage aux limites', () => {
  for (const cassure of [0, 7, 22]) for (const longueur of [32, 60, 115]) for (const boutonnage of ['droit', 'croise']) for (const t of [34, 52]) verifier(tracer(de('femme', t, { cassure, longueur, boutonnage })), `${t} ${cassure} ${longueur} ${boutonnage}`);
});

test('les options du manteau ne débordent pas sur les autres vêtements', () => {
  const r = nettoyer({ ...depart('manteau', 'femme'), vetement: 'robe' });
  assert.equal(r.col, 'sans'); assert.equal(r.poches, 'sans');
  assert.equal(nettoyer({ vetement: 'manteau', manche: 'sans' }).manche, 'droite');
  assert.deepEqual(tracer({ vetement: 'robe' }).doublures, []);
});

test('manteau en 3D : la femme croise à droite, l’homme à gauche, et le col suit la maille raffinée', () => {
  for (const [genre, cote] of [['femme', 0], ['homme', 1]]) {
    const j = tracer(de(genre, genre === 'homme' ? 50 : 40, { boutonnage: 'croise' })), m = mailler(j, creerCorps(j.params), 2.6), f = raffiner(m, m.positions);
    assert.deepEqual(j.ajouts.find((a) => a.id === 'croisure').cotes, [cote]);
    for (const q of [m, f]) {
      assert.equal(q.tombant.lies.length % q.tombant.colonnes, 0);
      assert.ok(q.tombant.lies.every((l) => l.every(Number.isFinite)) && q.ajouts.every((a) => a.tris.length > 5 && a.niveaux.length === a.pts.length));
      assert.equal(q.niveaux.length, q.boutons.length);
    }
  }
});

test('manteau : montage et fournitures suivent les choix', () => {
  const j = tracer(de('femme', 40, { boutonnage: 'croise' })), plan = plansDeCoupe(j, 150, true).principal, f = fournitures(j, plan, 'lainage').join(' | '), e = etapes(j, 'lainage').map((v) => v.join(' ')).join(' | ');
  assert.ok(plan.metrage > 200 && plan.metrage < 420, `métrage ${plan.metrage}`);
  assert.ok(metrageDoublure(j) > 120);
  assert.match(f, /doublure/); assert.match(f, /bouton plat/); assert.match(e, /revers.*rabat.*doublure/s); assert.match(e, /devant droit/);
  assert.doesNotMatch(etapes(tracer(de('homme', 50, { col: 'officier', doublure: false, poches: 'sans' })), 'tweed').map((v) => v.join(' ')).join(' '), /revers|pince|rabat |doublure/);
});
