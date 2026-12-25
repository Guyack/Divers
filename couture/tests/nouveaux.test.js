import test from 'node:test';
import assert from 'node:assert/strict';
import { CHOIX, GENRES, bordCote, depart, mesuresStandard, nettoyer, permis } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { mailler, raffiner } from '../src/maillage.js';
import { etapes, fournitures } from '../src/gamme.js';
import { plansDeCoupe } from '../src/coupe.js';
import { stylesDe } from '../src/manteau.js';
import { longueur } from '../src/geom.js';
import { verifier } from './cousu.js';

const de = (vetement, genre, t, o = {}) => ({ genre, ...mesuresStandard(t, genre), ...depart(vetement, genre), ...o });
const tous = (f) => { for (const genre in GENRES) for (const t of GENRES[genre].tailles) f(genre, t); };
const texte = (l) => l.flat().join(' | ');

test('veste : tous les styles, toutes les tailles, se cousent', () => {
  tous((genre, t) => { for (const [k, [, o, longueur]] of Object.entries(stylesDe({ vetement: 'veste' }))) verifier(tracer(de('veste', genre, t, { ...o, longueur })), `veste ${genre} ${t} ${k}`); });
  for (const longueur of [0, 26, 60]) for (const cassure of [0, 22]) for (const boutonnage of ['droit', 'croise']) verifier(tracer(de('veste', 'femme', 40, { longueur, cassure, boutonnage })), `veste ${longueur} ${cassure} ${boutonnage}`);
});

test('sweat : toutes les tailles et tous les choix se cousent', () => {
  tous((genre, t) => { for (const col of ['sans', 'capuche']) verifier(tracer(de('sweat', genre, t, { col })), `sweat ${genre} ${t} ${col}`); });
  for (const manche of Object.keys(CHOIX.manche)) for (const formeEncolure of ['rond', 'v']) for (const longueur of [0, 28, 60]) verifier(tracer(de('sweat', 'femme', 42, { manche, formeEncolure, longueur })), `sweat ${manche} ${formeEncolure} ${longueur}`);
});

test('la longueur d’un sweat comprend son bord-côte', () => {
  const j = tracer(de('sweat', 'homme', 50)), p = j.params;
  assert.equal(j.lBas, p.longueur - bordCote(p));
  assert.equal(tracer(de('tshirt', 'homme', 50)).lBas, tracer(de('tshirt', 'homme', 50)).params.longueur);
});

test('capuche : pour le sweat et le manteau seulement, assez grande pour la tête', () => {
  tous((genre, t) => {
    const j = tracer(de('sweat', genre, t)), { profondeur, hauteur } = j.col.capuche;
    assert.ok(hauteur >= 32 && hauteur <= 42 && profondeur >= 24 && profondeur <= 34, `${genre} ${t} : ${profondeur} × ${hauteur}`);
  });
  verifier(tracer(de('manteau', 'femme', 40, { col: 'capuche' })), 'manteau à capuche');
  for (const v of ['tshirt', 'chemise', 'robe', 'veste']) assert.equal(permis(nettoyer({ vetement: v }), 'col', 'capuche'), false, v);
  const r = nettoyer({ ...depart('sweat', 'femme'), vetement: 'robe' });
  assert.deepEqual([r.col, r.poches], ['sans', 'sans']); assert.notEqual(r.manche, 'cotes');
});

test('en 3D : la capuche part de toute l’encolure et le bord-côte ferme le bas', () => {
  for (const genre in GENRES) {
    const j = tracer(de('sweat', genre, genre === 'homme' ? 50 : 40)), m = mailler(j, creerCorps(j.params), 2.6), f = raffiner(m, m.positions);
    const enc = j.demis.reduce((s, d) => s + d.bords.find((b) => b.nom === 'encolure').segs.reduce((t, q) => t + longueur(q), 0), 0);
    for (const q of [m, f]) {
      assert.ok(q.tombant.bord.every((i) => Number.isInteger(i) && i % 3 === 0));
      assert.equal(q.pieces.filter((o) => o.nom === 'bordcote').length, 4);
      assert.ok(q.ajouts.every((a) => a.tris.length > 5));
    }
    assert.ok(m.tombant.bord.length > (2 * enc) / 3.5, `${genre} : ${m.tombant.bord.length} points`);
    assert.equal(m.tombant.bord[0], m.tombant.bord.at(-1), `${genre} : les deux bords se rejoignent devant`);
  }
});

test('montage et fournitures parlent du bon vêtement', () => {
  const dire = (v, genre, o, tissu) => { const j = tracer(de(v, genre, genre === 'homme' ? 50 : 40, o)), plan = plansDeCoupe(j, 150, true).principal; assert.ok(plan.metrage > 90 && plan.metrage < 330, `${v} ${plan.metrage}`); return `${texte(fournitures(j, plan, tissu))} ${texte(etapes(j, tissu))}`; };
  assert.match(dire('veste', 'femme', {}, 'flanelle'), /20 mm.*la veste/s); assert.doesNotMatch(dire('veste', 'homme', {}, 'flanelle'), /manteau|undefined|NaN/);
  assert.match(dire('sweat', 'femme', {}, 'molleton'), /cordon.*kangourou.*capuche.*bord-côte/s);
  assert.doesNotMatch(dire('sweat', 'homme', { col: 'sans', poches: 'sans' }, 'jersey'), /capuche|cordon|kangourou|t-shirt|glissière|undefined|NaN/);
  assert.match(dire('manteau', 'femme', { col: 'capuche', poches: 'sans' }, 'lainage'), /capuche prise entre/);
});
