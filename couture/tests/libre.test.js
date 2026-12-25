import test from 'node:test';
import assert from 'node:assert/strict';
import { depart, mesuresStandard } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { etapes } from '../src/gamme.js';
import { aire, dist, longueur } from '../src/geom.js';
import { MAX_DECOUPES, bordsPince, contourDe, ecarts, lies, ligneDecoupe, modelesDecoupe, nettoyerLibre, pincesDe, placerPoint, pointsDe, remede } from '../src/libre.js';
import { croise } from './cousu.js';
import { verifierTombe } from './tombe.js';

const modele = (vetement, genre = 'femme', plus = {}) => ({ genre, ...mesuresStandard(genre === 'homme' ? 50 : 40, genre), ...depart(vetement, genre), ...plus });
const VIDE = { points: [], pinces: [], decoupes: [] };
const demi = (r, zone, dos) => r.demis.find((q) => q.zone === zone && q.dos === dos);
const tout = [['jupe'], ['robe'], ['trapeze'], ['haut'], ['top'], ['chemise'], ['tshirt'], ['manteau'], ['pantalon'], ['chemise', 'homme'], ['gilet', 'homme'], ['gilet'], ['pantalon', 'homme']];
const avec = (o, l) => tracer({ ...o, libre: { ...VIDE, ...l } });

test('un point déplacé avec son voisin garde les coutures égales', () => {
  for (const [v, g] of tout) {
    const o = modele(v, g), r = tracer(o);
    for (const q of r.demis.filter((d) => d.zone !== 'volant')) for (const pt of pointsDe(q, r.params, [])) {
      let points = [];
      for (const t of [pt, ...lies(pt, r.demis)]) points = placerPoint(points, t, pt.axe ? 0 : 1, 1);
      const s = avec(o, { points });
      assert.ok(!s.demis.some((d) => d.refus), `${v} ${q.zone} ${pt.bord} ${pt.n} accepté`);
      assert.deepEqual(ecarts(s.demis).map((e) => e.nom), [], `${v} ${q.zone} ${pt.bord} ${pt.n}`);
      assert.ok(Math.abs(aire(contourDe(demi(s, q.zone, q.dos))) - aire(contourDe(q))) > 0.2, `${v} ${pt.bord} ${pt.n} change la pièce`);
    }
  }
});

test('une pince pivote sans changer les coutures', () => {
  for (const [v, zone] of [['robe', 'corsage'], ['trapeze', 'long'], ['manteau', 'long']]) {
    const o = modele(v), r = tracer(o), q = demi(r, zone, false), l = (d, nom) => d.bords.find((b) => b.nom === nom).segs.reduce((s, t) => s + longueur(t), 0);
    for (const bord of bordsPince(q, r.params)) for (const t of [0.3, 0.6, 0.92]) {
      const s = avec(o, { pinces: [{ zone, dos: false, de: 'cote', i: 0, bord, t, dl: 0 }] }), n = demi(s, zone, false);
      if (n.refus) continue; // croiserait la pince de taille
      const d = pincesDe(n).find((e) => e.cle === 'cote.0');
      assert.equal(d.bord, bord);
      assert.ok(Math.abs(dist(d.A, d.T) - dist(d.B, d.T)) < 0.02, 'deux côtés égaux');
      for (const b of q.bords) if (b.nom !== 'milieu') assert.ok(Math.abs(l(n, b.nom) - l(q, b.nom)) < 0.05, `${v} ${bord} ${t} : ${b.nom}`);
      assert.deepEqual(ecarts(s.demis), []);
    }
  }
});

test('une découpe partage la pièce sans rien perdre', () => {
  for (const [v, g] of tout) {
    const o = modele(v, g), r = tracer(o);
    for (const q of r.demis.filter((d) => d.zone !== 'volant')) for (const m of modelesDecoupe(q, r.params)) {
      const s = avec(o, { decoupes: [m.decoupe], pinces: m.pince ? [m.pince] : [] }), id = { corsage: 'corsage', long: 'corsage', jupe: 'jupe', jambe: 'jambe' }[q.zone];
      assert.ok(s.decoupes[0], `${v} ${q.zone} ${m.cle}`);
      const morceaux = s.pieces.filter((p) => p.id.includes('~'));
      assert.equal(morceaux.length, 2, `${v} ${id} ${m.cle}`);
      // La pince laissée ouverte reste dans le morceau ; celle que la découpe avale disparaît.
      const net = (p) => Math.abs(aire(p.couture)) - p.pinces.reduce((t, d) => t + Math.abs(aire([d.A, d.cap, d.B, d.T])), 0);
      const total = morceaux.reduce((t, p) => t + net(p), 0), entiere = avec(o, { pinces: m.pince ? [m.pince] : [] }).pieces.find((p) => p.id === morceaux[0].id.split('~')[0]), plein = net(entiere);
      assert.ok(Math.abs(total - plein) < 2.5, `${v} ${m.cle} : ${total.toFixed(0)} pour ${plein.toFixed(0)}`);
      for (const p of morceaux) assert.ok(!croise(p.coupe) && Math.abs(aire(p.coupe)) > Math.abs(aire(p.couture)), `${v} ${p.titre} se coupe`);
      assert.ok(etapes(s, 'popeline').some(([t]) => t === 'Assembler les découpes'));
    }
  }
});

test('la pince prise dans une découpe quitte l’ordre de montage', () => {
  const o = modele('manteau'), r = tracer(o), m = modelesDecoupe(demi(r, 'long', false), r.params).find((x) => x.pince), noms = (s) => etapes(s, 'popeline').map(([t]) => t);
  assert.ok(noms(r).includes('Coudre les pinces de poitrine'));
  assert.ok(!noms(avec(o, { decoupes: [m.decoupe], pinces: [m.pince] })).includes('Coudre les pinces de poitrine'));
  const h = modele('pantalon', 'homme'), g = modelesDecoupe(demi(tracer(h), 'jambe', true), tracer(h).params).find((x) => x.cle === 'genou');
  assert.ok(noms(avec(h, { decoupes: [g.decoupe] })).some((t) => t === 'Coudre les pinces'), 'une découpe au genou laisse la pince à coudre');
});

test('un dessin incousable est refusé et le tracé d’origine reste', () => {
  const o = modele('robe'), points = placerPoint([], { zone: 'corsage', dos: false, bord: 'emmanchure', n: 0 }, -35, 20);
  const r = avec(o, { points });
  assert.ok(demi(r, 'corsage', false).refus);
  assert.deepEqual(contourDe(demi(r, 'corsage', false)), contourDe(demi(tracer(o), 'corsage', false)));
});

test('le dessin suit quand les mesures changent', () => {
  const points = placerPoint([], { zone: 'corsage', dos: false, bord: 'encolure', n: 0 }, 0, 4);
  for (const poitrine of [84, 92, 104]) {
    const o = modele('robe', 'femme', { poitrine }), y = (r) => demi(r, 'corsage', false).yMilieu;
    assert.ok(Math.abs(y(avec(o, { points })) - y(tracer(o)) - 4) < 1e-6);
  }
});

test('égaliser rapproche les deux longueurs', () => {
  const o = modele('trapeze'), points = placerPoint([], { zone: 'long', dos: false, bord: 'ourlet', n: 0 }, 0, 3), r = avec(o, { points }), [e] = ecarts(r.demis);
  assert.equal(e.long, 'devant');
  const { o: pt, u } = remede(e, r.demis), s = avec(o, { points: placerPoint(points, pt, u[0] * e.ecart, u[1] * e.ecart) });
  assert.ok((ecarts(s.demis, 0).find((x) => x.bord === e.bord)?.ecart ?? 0) < e.ecart * 0.2);
});

test('les données abîmées sont écartées', () => {
  assert.deepEqual(nettoyerLibre(null, 'robe'), VIDE);
  assert.deepEqual(nettoyerLibre({ points: 'x', pinces: 3, decoupes: {} }, 'robe'), VIDE);
  const d = { zone: 'jupe', dos: false, a: { bord: 'milieu', t: 0.3 }, b: { bord: 'cote', t: 0.3 }, dx: 0, dy: 0 };
  const l = nettoyerLibre({ points: [null, { zone: 'corsage', dos: false, bord: 'encolure', n: 0, dx: NaN, dy: 1 }, { zone: 'lune', bord: 'x', n: 0, dx: 1, dy: 1 }, { zone: 'corsage', dos: false, bord: 'encolure', n: 0, dx: 0, dy: 9999 }], pinces: [{ zone: 'corsage', de: '<b>', i: 0 }], decoupes: Array(30).fill(d) }, 'robe');
  assert.ok(l.decoupes.length <= MAX_DECOUPES);
  assert.ok(l.points.every((p) => Number.isFinite(p.dx) && Math.abs(p.dy) <= 40 && p.zone === 'corsage'));
  assert.equal(l.pinces.length, 0);
  assert.doesNotThrow(() => tracer({ ...modele('robe'), libre: l }));
});

test('la ligne de découpe relie bien deux bords', () => {
  const r = tracer(modele('jupe')), q = demi(r, 'jupe', false), m = modelesDecoupe(q, r.params)[0], g = ligneDecoupe(q, m.decoupe);
  assert.ok(dist(g.pts[0], g.pts.at(-1)) > 5);
});

const CAS = {
  'encolure en V et pince à l’épaule': [modele('robe'), { points: placerPoint([], { zone: 'corsage', dos: false, bord: 'encolure', n: 0 }, 0, 8), pinces: [{ zone: 'corsage', dos: false, de: 'cote', i: 0, bord: 'epaule', t: 0.5, dl: 0 }] }],
  'robe trapèze, pince à l’encolure, bas en biais': [modele('trapeze'), { points: placerPoint(placerPoint(placerPoint([], { zone: 'long', dos: false, bord: 'ourlet', n: 1 }, 0, -8), { zone: 'long', dos: false, bord: 'cote', n: 'taille' }, -2, 0), { zone: 'long', dos: true, bord: 'cote', n: 'taille' }, -2, 0), pinces: [{ zone: 'long', dos: false, de: 'cote', i: 0, bord: 'encolure', t: 0.6, dl: 0 }] }],
  'pantalon élargi aux genoux': [modele('pantalon'), { points: [false, true].reduce((l, dos) => placerPoint(l, { zone: 'jambe', dos, bord: 'cote', n: 'genou' }, 4, 0), []) }],
};
for (const [nom, [o, libre]] of Object.entries(CAS)) test(`la 3D suit : ${nom}`, () => {
  assert.ok(!avec(o, libre).demis.some((q) => q.refus));
  verifierTombe({ ...o, libre: { ...VIDE, ...libre } }, 'popeline');
});
