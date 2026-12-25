import test from 'node:test';
import assert from 'node:assert/strict';
import { depart, mesuresStandard } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { mailler } from '../src/maillage.js';
import { aire, dist, longueur } from '../src/geom.js';
import { contourDe, ecartsManche, estForme, lies, modelesDecoupe, nettoyerLibre, placerPoint, pointsDe, remede } from '../src/libre.js';
import { croise } from './cousu.js';
import { verifierTombe } from './tombe.js';

const modele = (vetement, genre = 'femme', plus = {}) => ({ genre, ...mesuresStandard(genre === 'homme' ? 50 : 40, genre), ...depart(vetement, genre), ...plus });
const VIDE = { points: [], pinces: [], decoupes: [] };
const avec = (o, l) => tracer({ ...o, libre: { ...VIDE, ...l } });
const forme = (r, zone, dos = false) => r.dessin.find((q) => q.zone === zone && q.dos === dos);
const bord = (q, nom) => longueur((q.segs ? q : q.bords.find((b) => b.nom === nom)).segs.flat());
const point = (zone, nom, n, dx, dy, l = []) => placerPoint(l, { zone, dos: false, bord: nom, n }, dx, dy);
const CAS = [['robe', 'femme', { manche: 'ballon', col: 'claudine' }], ['robe', 'femme', { manche: 'cloche' }], ['chemise', 'femme', {}], ['chemise', 'homme', {}], ['chemise', 'femme', { col: 'officier' }], ['tshirt', 'femme', {}],
  ['manteau', 'femme', { manche: 'droite' }], ['manteau', 'femme', {}], ['veste', 'homme', {}], ['manteau', 'homme', { boutonnage: 'croise' }], ['manteau', 'femme', { col: 'claudine' }], ['manteau', 'femme', { col: 'officier' }]];

test('manches, cols et revers se tirent et se coupent toujours', () => {
  for (const [v, g, x] of CAS) {
    const o = modele(v, g, x), r = tracer(o), formes = r.dessin.filter((q) => estForme(q.zone));
    assert.ok(formes.length, `${v} ${JSON.stringify(x)}`);
    for (const q of formes) for (const pt of pointsDe(q, r.params)) {
      let points = [];
      for (const t of [pt, ...lies(pt, r.dessin)]) points = placerPoint(points, t, pt.axe ? 0 : t.miroir ? -0.6 : 0.6, -0.8);
      const s = avec(o, { points }), n = forme(s, q.zone, q.dos), nom = `${v} ${JSON.stringify(x)} ${pt.nom}`;
      assert.ok(!n.refus && n.modifie, nom);
      for (const b of q.bords) if (b.verrou) assert.ok(Math.abs(bord(n, b.nom) - bord(q, b.nom)) < 1e-6, `${nom} : ${b.nom} reste cousu`);
      for (const d of [...s.pieces, ...s.doublures]) assert.ok(!croise(d.coupe) && Math.abs(aire(d.coupe)) > Math.abs(aire(d.couture)), `${nom} : ${d.titre}`);
      const paires = q.zone === 'manche' && s.manche.sous && ['saignee', 'coude'].map((b) => bord(s.manche, b) - bord(s.manche.sous, b) - s.manche.jeu[b]);
      if (paires) assert.ok(paires.every((d) => Math.abs(d) < 0.3), `${nom} : coutures de manche ${paires}`);
      else if (q.zone === 'manche') assert.ok(Math.abs(bord(n, 'dessous') - bord(n, 'dessousDos')) < 0.3, `${nom} : dessous égaux`);
    }
  }
});

test('la manche dit si elle entre dans l’emmanchure, et « égaliser » y remédie', () => {
  const o = modele('tshirt'), r = tracer(o), dire = (l) => { const s = avec(o, { points: l }); return ecartsManche(s.manche, s.params); };
  assert.deepEqual(ecartsManche(r.manche, r.params), [], 'tracé d’origine : rien à dire');
  const basse = point('manche', 'teteDevant', 0, 0, 5), haute = point('manche', 'teteDevant', 0, 0, -6);
  assert.ok(dire(basse).some((e) => e.bord === 'tete' && /trop courte/.test(e.texte)));
  const e = dire(haute).find((q) => q.bord === 'tete'), s = avec(o, { points: haute });
  assert.match(e.texte, /à froncer/);
  assert.equal(e.dos, undefined, 'une seule remarque quand toute la tête est trop longue');
  const { o: pt, u } = remede(e, s.dessin), mieux = placerPoint(haute, pt, u[0] * e.ecart * 0.6, u[1] * e.ecart * 0.6);
  assert.ok((dire(mieux).find((q) => q.bord === 'tete')?.ecart ?? 0) < e.ecart);
  // Une seule moitié trop longue : le dessous de bras de ce côté bouge, pas l'autre.
  const seul = dire(point('manche', 'dessous', 0, 5, 0)).find((q) => q.bord === 'tete');
  assert.equal(seul.dos, false);
  assert.equal(remede(seul, s.dessin).o.bord, 'dessous');
  const serree = point('manche', 'teteDos', 0, 5, 0, point('manche', 'dessous', 0, -5, 0));
  assert.ok(dire(serree).some((q) => q.bord === 'bras' && q.libre), 'le bras ne passe plus');
});

test('un haut de manche déplacé reste rond', () => {
  const m = avec(modele('chemise'), { points: point('manche', 'teteDevant', 0, 0, -4) }).manche, [d, a] = [m.bords[1].segs[0], m.bords[0].segs[0]];
  const pente = (p, q) => Math.abs((q[1] - p[1]) / (q[0] - p[0]));
  assert.ok(pente(d[0], d[2]) < 0.25 && pente(a.at(-3), a.at(-1)) < 0.25);
});

test('le col posé à plat garde sa surface, partagée à l’épaule', () => {
  const o = modele('robe', 'femme', { col: 'claudine' }), points = point('col', 'exterieur', 'devant', 0, 2), s = avec(o, { points }), col = s.pieces.find((q) => q.id === 'col');
  const poses = s.ajouts.filter((a) => a.id === 'col').reduce((t, a) => t + Math.abs(aire(a.contour)), 0);
  assert.ok(Math.abs(poses - Math.abs(aire(col.couture))) < 3, `${poses} pour ${Math.abs(aire(col.couture))}`);
});

test('le revers dessiné se rabat comme il est coupé', () => {
  for (const boutonnage of ['droit', 'croise']) {
    const o = modele('manteau', 'femme', { boutonnage }), s = avec(o, { points: point('revers', 'cran', 0, -3, -2) }), r = s.demis.find((q) => !q.dos).revers, avant = tracer(o).demis.find((q) => !q.dos).revers;
    assert.ok(dist(r.plat.Q, avant.plat.Q) > 3);
    assert.ok(Math.abs(longueur(r.plat.bord) - longueur(r.vu.bord)) < 1e-6 && Math.abs(dist(r.B, r.plat.Q) - dist(r.B, r.vu.Q)) < 1e-6);
    const de = (id) => s.pieces.find((q) => q.id === id), lg = (id, b) => longueur(de(id).bords.find((q) => q.nom === b).pts);
    for (const b of ['revers', 'anglaise']) assert.ok(Math.abs(lg('revers', b) - lg('corsage-devant', b)) < 0.01, `parementure, ${b}`);
  }
});

test('une découpe partage la manche', () => {
  const o = modele('chemise', 'homme'), r = tracer(o);
  for (const m of modelesDecoupe(forme(r, 'manche'), r.params)) {
    const s = avec(o, { decoupes: [m.decoupe] }), l = s.pieces.filter((q) => q.id.startsWith('manche~'));
    assert.equal(l.length, 2, m.nom);
    assert.ok(Math.abs(l.reduce((t, q) => t + Math.abs(aire(q.couture)), 0) - Math.abs(aire(contourDe(r.manche)))) < 0.5, m.nom);
    assert.equal(l.flatMap((q) => q.notes).filter((n) => /bas/.test(n) && /Froncer/.test(n)).length > 0, true, 'la consigne de fronce reste');
  }
});

test('un dessin de manche ne passe pas à une jupe, et le « dos » d’un col est ignoré', () => {
  const l = { points: [{ zone: 'manche', dos: true, bord: 'ourlet', n: 0, dx: 1, dy: 0 }], decoupes: [{ zone: 'col', a: { bord: 'dehors', t: 0.5 }, b: { bord: 'pointe', t: 0.5 } }] };
  assert.equal(nettoyerLibre(l, 'jupe').points.length, 0);
  const n = nettoyerLibre(l, 'robe');
  assert.equal(n.points[0].dos, false);
  assert.equal(n.decoupes.length, 0);
});

test('un col droit dessiné change de hauteur en 3D', () => {
  const o = modele('chemise', 'femme', { col: 'officier' }), haut = (l) => { const j = avec(o, l), m = mailler(j, creerCorps(j.params), 2.6); return Math.max(...m.pieces.find((q) => q.nom === 'pied').pts.map((v) => v[1])); };
  assert.ok(Math.abs(haut({ points: point('pied', 'haut', 0, 0, -2) }) - haut({}) - 2) < 0.1);
});

const large = (l, nom, n, dx, dy) => point('manche', { dessous: 'dessousDos', ourlet: 'dessousDos' }[nom], n, -dx, dy, point('manche', nom, n, dx, dy, l));
for (const [nom, o, points] of [
  ['manche évasée et froncée', modele('robe', 'femme', { manche: 'droite', longueurManche: 40 }), large(point('manche', 'teteDevant', 0, 0, -3), 'ourlet', 0, 6, 0)],
  ['manche tailleur élargie au coude', modele('veste'), point('manche', 'coude', 'milieu', -1.5, 0)],
  ['manche cintrée au coude', modele('tshirt', 'femme', { longueurManche: 58 }), large([], 'dessous', 'milieu', -1, 0)],
]) test(`la 3D suit : ${nom}`, () => {
  assert.ok(!avec(o, { points }).dessin.some((q) => q.refus));
  verifierTombe({ ...o, libre: { ...VIDE, points } }, 'popeline');
});
