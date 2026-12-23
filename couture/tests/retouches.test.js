import test from 'node:test';
import assert from 'node:assert/strict';
import { boite, longueur } from '../src/geom.js';
import { GENRES, depart, mesuresStandard } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { RETOUCHES, actives, croquis, nettoyerRetouches } from '../src/retouches.js';
import { pdfPatron, svgPatron } from '../src/impression.js';
import { proche, verifier } from './cousu.js';
import { verifierTombe } from './tombe.js';

const modele = (genre, vetement, t, plus = {}) => ({ genre, ...mesuresStandard(t, genre), ...depart(vetement, genre), ...plus });
const demi = (j, zone, dos) => j.demis.find((q) => q.zone === zone && q.dos === dos);
const lg = (q, nom) => q.bords.find((b) => b.nom === nom).segs.reduce((s, t) => s + longueur(t), 0);

for (const [genre, tailles] of [['femme', [34, 40, 52]], ['homme', [44, 50, 60]]]) test(`chaque retouche au maximum se coud encore, ${genre}`, () => {
  for (const t of tailles) for (const v of GENRES[genre].vetements) for (const manche of ['sans', 'droite']) {
    const m = modele(genre, v, t, { manche });
    for (const k of Object.keys(actives({ ...m, retouches: Object.fromEntries(Object.keys(RETOUCHES).map((q) => [q, 1])) })).concat(Object.keys(RETOUCHES).filter((q) => RETOUCHES[q].contre && RETOUCHES[q].si(m))))
      verifier(tracer({ ...m, retouches: { [k]: RETOUCHES[k].cm[1] } }), `${genre} ${v} ${t} manche ${manche}, ${k}`);
  }
});

test('retouches combinées au hasard', () => {
  let g = 7;
  const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) {
    const genre = alea() < 0.5 ? 'femme' : 'homme', { vetements, tailles } = GENRES[genre], tire = (l) => l[Math.floor(alea() * l.length)];
    const retouches = Object.fromEntries(Object.keys(RETOUCHES).filter(() => alea() < 0.3).map((k) => [k, alea() * RETOUCHES[k].cm[1]]));
    const v = tire(vetements), t = tire(tailles), ouverture = tire(['dos', 'devant']);
    verifier(tracer(modele(genre, v, t, { retouches, ...(v === 'gilet' || v === 'chemise' ? {} : { ouverture }) })), `essai ${i} ${genre} ${v} ${t} ${JSON.stringify(retouches)}`);
  }
});

test('chaque retouche agit dans le bon sens', () => {
  const essai = (genre, v, r) => { const t = genre === 'homme' ? 50 : 40; return [tracer(modele(genre, v, t)), tracer(modele(genre, v, t, { retouches: r }))]; };
  let [a, b] = essai('femme', 'robe', { tombantes: 1.5 });
  for (const dos of [false, true]) {
    proche(demi(b, 'corsage', dos).tip[1] - demi(a, 'corsage', dos).tip[1], 1.5, 0.2, 'bout d’épaule plus bas');
    proche(demi(b, 'corsage', dos).P[1] - demi(a, 'corsage', dos).P[1], 1.5, 1e-6, 'dessous de bras plus bas');
    proche(lg(demi(b, 'corsage', dos), 'epaule'), lg(demi(a, 'corsage', dos), 'epaule'), 1e-6, 'épaule de même longueur');
  }
  [a, b] = essai('femme', 'robe', { encolure: 2 });
  assert.ok(lg(demi(b, 'corsage', false), 'encolure') < lg(demi(a, 'corsage', false), 'encolure') - 0.3, 'encolure devant plus courte');
  assert.ok(demi(b, 'corsage', false).poitrine.profondeur > demi(a, 'corsage', false).poitrine.profondeur + 0.5, 'pince plus profonde');
  proche(lg(demi(b, 'corsage', true), 'encolure'), lg(demi(a, 'corsage', true), 'encolure'), 1e-6, 'encolure dos inchangée');
  [a, b] = essai('femme', 'robe', { poitrine: 4 });
  proche(demi(b, 'corsage', false).P[0] - demi(a, 'corsage', false).P[0], 2, 1e-6, 'devant élargi de la moitié par côté');
  proche(demi(b, 'corsage', true).P[0], demi(a, 'corsage', true).P[0], 1e-6, 'dos inchangé');
  [a, b] = essai('femme', 'jupe', { baille: 3 });
  proche(demi(a, 'jupe', true).longTaille - demi(b, 'jupe', true).longTaille, 1.5, 0.05, 'dos resserré');
  proche(demi(b, 'jupe', false).longTaille, demi(a, 'jupe', false).longTaille, 0.05, 'devant inchangé');
  proche(a.chiffres.ceinture - b.chiffres.ceinture, 3, 0.1, 'la ceinture suit');
  [a, b] = essai('femme', 'jupe', { cambrure: 1.5, ventre: 1 });
  proche(demi(b, 'jupe', true).milieu[0][1] - demi(a, 'jupe', true).milieu[0][1], 1.5, 1e-6, 'milieu dos creusé');
  proche(demi(b, 'jupe', false).milieu[0][1] - demi(a, 'jupe', false).milieu[0][1], -1, 1e-6, 'milieu devant relevé');
  [a, b] = essai('homme', 'pantalon', { sourire: 2, haute: 1.5 });
  proche(b.demis[0].cuisse + b.demis[1].cuisse - a.demis[0].cuisse - a.demis[1].cuisse, 2, 1e-6, 'pointes de fourche plus longues');
  assert.ok(lg(b.demis[0], 'fourche') > lg(a.demis[0], 'fourche') + 1.2, 'fourche plus longue');
  [a, b] = essai('homme', 'pantalon', { plates: 1.5 });
  assert.ok(b.demis[1].cuisse < a.demis[1].cuisse - 0.7, 'dos moins large sous la fesse');
  [a, b] = essai('homme', 'chemise', { bras: 3 });
  proche(b.manche.W - a.manche.W, 3, 0.6, 'manche plus large');
  [a, b] = essai('homme', 'chemise', { dosRond: 2 });
  proche(demi(a, 'long', true).yMilieu - demi(b, 'long', true).yMilieu, 2, 1e-6, 'dos allongé');
  assert.ok(lg(demi(b, 'long', true), 'emmanchure') > lg(demi(a, 'long', true), 'emmanchure') + 1.2);
});

test('une retouche d’un autre vêtement est gardée sans agir', () => {
  const m = modele('femme', 'jupe', 40), a = tracer(m), b = tracer({ ...m, retouches: { tombantes: 2 } });
  assert.deepEqual(b.pieces.map((q) => q.coupe), a.pieces.map((q) => q.coupe));
  assert.deepEqual(b.retouches, {});
  assert.deepEqual(b.mesures.retouches, { tombantes: 2 });
});

test('retouches enregistrées : valeurs douteuses et retouches opposées', () => {
  assert.deepEqual(nettoyerRetouches({ tombantes: 99, carrees: 1, inconnue: 3, bras: 'x', hanches: '2', constructor: 4 }), { tombantes: 2.5, hanches: 2 });
  for (const v of [null, undefined, 'a', 3, []]) assert.deepEqual(nettoyerRetouches(v), {});
  for (const [k, r] of Object.entries(RETOUCHES)) { for (const c of r.contre ?? []) assert.ok(RETOUCHES[c].contre.includes(k), `${k} et ${c} s'opposent`); assert.ok(croquis(k).includes('class="pli"')); assert.ok(r.cm[0] <= r.cm[1]); }
});

test('le patron montre le tracé d’avant et le cartouche cite les retouches', () => {
  const j = tracer(modele('femme', 'robe', 40, { retouches: { tombantes: 1, poitrine: 2, carrure: 1, hanches: 2 } }));
  assert.ok(j.pieces.filter((q) => q.quart).every((q) => q.avant));
  assert.ok(svgPatron(j, 95).includes('class="avant"') && !svgPatron(tracer(modele('femme', 'robe', 40)), 95).includes('class="avant"'));
  const t = Buffer.from(pdfPatron(j, 'a4').octets).toString('latin1');
  assert.ok(t.includes('Retouches'), 'cartouche');
  assert.ok(boite(j.pieces[0].coupe).l > 0);
});

for (const [genre, v, retouches, tissu] of [
  ['femme', 'robe', { tombantes: 2, encolure: 2, poitrine: 4, cambrure: 2 }, 'popeline'], ['homme', 'chemise', { carrees: 1.5, dosRond: 2, carrure: 3, emmBasse: 2 }, 'popeline'],
  ['homme', 'pantalon', { sourire: 3, haute: 3, fesses: 2, baille: 4 }, 'denim'], ['femme', 'short', { plates: 2, basse: 3, ventre: 2, hanches: 5 }, 'gabardine'],
]) test(`essayage après retouches : ${genre} ${v}`, () => verifierTombe(modele(genre, v, genre === 'homme' ? 50 : 40, { retouches }), tissu));
