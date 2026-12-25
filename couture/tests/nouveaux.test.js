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
import { ecartsManche, placerPoint, remede } from '../src/libre.js';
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

test('manche tailleur : deux pièces cousues en 3D, pour la veste et le manteau seulement', () => {
  for (const [v, genre] of [['veste', 'femme'], ['manteau', 'homme']]) {
    const j = tracer(de(v, genre, genre === 'homme' ? 50 : 40)), m = mailler(j, creerCorps(j.params), 2.6), l = m.pieces.filter((q) => q.nom === 'manche');
    assert.deepEqual(j.pieces.filter((q) => q.id.startsWith('manche')).map((q) => q.titre), ['Dessus de manche', 'Dessous de manche']);
    assert.equal(j.doublures.filter((q) => q.id.startsWith('dl-manche')).length, 2);
    assert.equal(l.length, 4);
    for (const s of [1, -1]) {
      const [haut, bas] = [false, true].map((dos) => l.find((q) => q.dos === dos && q.signe === s)), part = (q, nom) => q.bord[nom].map((i) => m.particule[q.base + i]);
      for (const nom of ['saignee', 'coude']) assert.deepEqual(part(haut, nom), part(bas, nom).reverse(), `${v} : ${nom} cousue`);
      const emm = [false, true].flatMap((dos) => part(m.pieces.find((q) => q.nom === 'corsage' && q.dos === dos && q.signe === s), 'emmanchure')), tete = [haut, bas].flatMap((q) => [...part(q, 'teteDevant'), ...part(q, 'teteDos')]);
      assert.deepEqual([...new Set(tete)].sort((a, b) => a - b), [...new Set(emm)].sort((a, b) => a - b), `${v} : la tête remplit l’emmanchure`);
    }
    assert.equal(m.boutons.length, m.niveaux.length);
    assert.equal(m.boutons.length - m.petits, v === 'veste' ? 6 : 0);
  }
  for (const v of ['chemise', 'robe', 'sweat']) assert.notEqual(nettoyer({ vetement: v, manche: 'deux' }).manche, 'deux', v);
  tous((genre, t) => { for (const longueurManche of [18, 40, 70]) verifier(tracer(de('veste', genre, t, { longueurManche })), `manche ${genre} ${t} ${longueurManche}`); });
});

test('manche tailleur dessinée : « égaliser » rattrape ses coutures', () => {
  const o = de('veste', 'femme', 40), points = [{ zone: 'manche', dos: false, bord: 'ourlet', n: 0, dx: 0, dy: 2 }, { zone: 'manche', dos: false, bord: 'coude', n: 0, dx: 0, dy: 2 }], r = tracer({ ...o, libre: { points } });
  const e = ecartsManche(r.manche, r.params);
  assert.deepEqual(e.map((v) => v.bord), ['saignee', 'coude']);
  for (const v of e) {
    const { o: pt, u } = remede(v, r.dessin), s = tracer({ ...o, libre: { points: placerPoint(points, pt, u[0] * v.ecart, u[1] * v.ecart) } });
    assert.ok(!ecartsManche(s.manche, s.params).some((w) => w.bord === v.bord), `${v.bord} égalisée`);
  }
});

test('montage et fournitures parlent du bon vêtement', () => {
  const dire = (v, genre, o, tissu) => { const j = tracer(de(v, genre, genre === 'homme' ? 50 : 40, o)), plan = plansDeCoupe(j, 150, true).principal; assert.ok(plan.metrage > 90 && plan.metrage < 330, `${v} ${plan.metrage}`); return `${texte(fournitures(j, plan, tissu))} ${texte(etapes(j, tissu))}`; };
  assert.match(dire('veste', 'femme', {}, 'flanelle'), /20 mm.*la veste/s); assert.doesNotMatch(dire('veste', 'homme', {}, 'flanelle'), /manteau|undefined|NaN/);
  assert.match(dire('sweat', 'femme', {}, 'molleton'), /cordon.*kangourou.*capuche.*bord-côte/s);
  assert.doesNotMatch(dire('sweat', 'homme', { col: 'sans', poches: 'sans' }, 'jersey'), /capuche|cordon|kangourou|t-shirt|glissière|undefined|NaN/);
  assert.match(dire('veste', 'femme', {}, 'flanelle'), /6 boutons de 15 mm.*dessus et dessous/s); assert.match(dire('veste', 'femme', { manche: 'droite' }, 'flanelle'), /Fermer le dessous de bras/);
  assert.match(dire('manteau', 'femme', { col: 'capuche', poches: 'sans' }, 'lainage'), /capuche prise entre/);
});
