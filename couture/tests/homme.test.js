import test from 'node:test';
import assert from 'node:assert/strict';
import { depart, mesuresStandard } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { mailler } from '../src/maillage.js';
import { verifierTombe } from './tombe.js';

const de = (genre, t, v, o = {}) => ({ genre, ...mesuresStandard(t, genre), ...depart(v, genre), ...o });

for (const [nom, o, tissu] of [
  ['chemise homme', de('homme', 50, 'chemise'), 'oxford'],
  ['chemise homme, grande taille', de('homme', 60, 'chemise', { col: 'officier' }), 'lin'],
  ['chemise femme en satin', de('femme', 38, 'chemise'), 'satin'],
  ['t-shirt', de('homme', 46, 'tshirt'), 'jersey'],
  ['gilet', de('homme', 54, 'gilet'), 'tweed'],
  ['manteau femme', de('femme', 40, 'manteau'), 'lainage'],
  ['manteau homme croisé long', de('homme', 60, 'manteau', { boutonnage: 'croise', longueur: 85 }), 'tweed'],
  ['manteau trapèze à col claudine', de('femme', 34, 'manteau', { col: 'claudine', evasement: 20, poches: 'plaquees' }), 'minky'],
  ['pantalon homme étroit', de('homme', 60, 'pantalon', { largeurBas: 34 }), 'gabardine'],
  ['pantalon femme large', de('femme', 34, 'pantalon', { largeurBas: 60, poches: 'plaquees' }), 'mousseline'],
  ['short', de('homme', 44, 'short'), 'denim'],
]) test(`tombé stable : ${nom}`, () => verifierTombe(o, tissu));

test('le buste homme a les mesures demandées, jambes comprises', () => {
  const o = de('homme', 50, 'pantalon'), c = creerCorps(tracer(o).params);
  assert.ok(Math.abs(c.tour(0) - o.taille) < 0.5 && Math.abs(c.tour(-20) - o.hanches) < 1.5);
  assert.ok(Math.abs(2 * Math.PI * c.jambe.rayon(-o.montant) - o.cuisse) < 0.5);
  assert.equal(creerCorps(tracer(de('homme', 50, 'chemise')).params).jambe, null);
});

test('pantalon : la fourche et l’entrejambe sont cousus, les ourlets restent séparés', () => {
  const j = tracer(de('homme', 50, 'pantalon')), m = mailler(j, creerCorps(j.params)), q = m.pieces.filter((p) => p.nom === 'jambe');
  const ids = (p, bord) => p.bord[bord].map((g) => m.particule[p.base + g]);
  for (const dos of [false, true]) { const [a, b] = q.filter((p) => p.dos === dos); assert.deepEqual(ids(a, 'fourche'), ids(b, 'fourche')); assert.ok(!ids(a, 'ourlet').some((i) => ids(b, 'ourlet').includes(i))); }
  for (const s of [1, -1]) { const [a, b] = q.filter((p) => p.signe === s); assert.deepEqual(ids(a, 'entrejambe'), ids(b, 'entrejambe')); }
});

test('les pièces rapportées sont de vraies surfaces', () => {
  for (const o of [de('homme', 50, 'chemise'), de('homme', 50, 'pantalon', { poches: 'plaquees' }), de('homme', 50, 'tshirt'), de('femme', 40, 'jupe', { poches: 'plaquees' })]) {
    const j = tracer(o), m = mailler(j, creerCorps(j.params));
    assert.ok(m.ajouts.length && m.ajouts.every((a) => a.tris.length > 20), o.vetement);
  }
});
