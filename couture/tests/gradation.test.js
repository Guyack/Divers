import test from 'node:test';
import assert from 'node:assert/strict';
import { GENRES, depart, mesuresStandard } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { boite } from '../src/geom.js';
import { TAILLES_MAX, estStandard, graderPatron, graduer, nettoyerTailles, tailleProche } from '../src/gradation.js';
import { decouper, meilleurePlanche, pdfPatron, planche, FORMATS } from '../src/impression.js';
import { dxfPatron, exemplaires } from '../src/dxf.js';
import { verifier } from './cousu.js';

const modele = (vetement, genre = 'femme', plus = {}) => ({ genre, ...mesuresStandard(GENRES[genre].milieu, genre), ...depart(vetement, genre), laize: '140', ...plus });
const jeuDe = (e) => { const p = tracer(e); return { p, jeu: graderPatron(e, p) }; };
const latin = (r) => Buffer.from(r.octets).toString('latin1');

test('à mesures standard, chaque taille graduée est la taille standard', () => {
  for (const genre of ['femme', 'homme']) for (const t of GENRES[genre].tailles) {
    const e = modele('chemise', genre), g = graduer(e, t);
    assert.ok(estStandard(g, t), `${genre} ${t}`);
    assert.equal(tailleProche(g), t);
  }
});

test('des mesures personnelles gardent leur écart dans toutes les tailles', () => {
  const e = modele('robe', 'femme', { taille: 76, epaule: 13 }), g = graduer(e, 44), s = mesuresStandard(44);
  assert.equal(tailleProche(e), 40);
  assert.ok(Math.abs(g.taille - s.taille - 4) < 1e-9 && Math.abs(g.epaule - s.epaule - 1) < 1e-9);
  const { jeu } = jeuDe({ ...e, tailles: [44] });
  assert.deepEqual(jeu.map((q) => [q.nom, q.mienne, q.surMesure]), [['40', true, true], ['44', false, false]]);
});

test('liste de tailles nettoyée : la sienne comprise, six au plus, les plus proches', () => {
  const e = modele('robe');
  assert.deepEqual(nettoyerTailles(undefined, e), [40]);
  assert.deepEqual(nettoyerTailles(['42', 42, 99, 'x', null], e), [40, 42]);
  const l = nettoyerTailles(GENRES.femme.tailles, e);
  assert.equal(l.length, TAILLES_MAX);
  assert.ok(l.includes(40) && !l.includes(52));
});

test('chaque vêtement se coud dans les tailles extrêmes, mesures personnelles comprises', () => {
  for (const genre of ['femme', 'homme']) for (const v of GENRES[genre].vetements) for (const plus of [{}, { taille: mesuresStandard(GENRES[genre].milieu, genre).taille + 5 }]) for (const t of [GENRES[genre].tailles[0], GENRES[genre].tailles.at(-1)])
    verifier(tracer(graduer(modele(v, genre, plus), t)), `${genre} ${v} en ${t}`);
});

test('planche emboîtée : une ligne de coupe par taille et une légende', () => {
  const { p, jeu } = jeuDe(modele('robe', 'femme', { manche: 'ballon', tailles: [38, 42] })), pl = planche(p, 120, true, 1, false, jeu);
  assert.equal(pl.traits.filter((t) => t.type === 'coupe' && t.ferme).length, 1 + p.pieces.length * 3, 'carré témoin et trois tailles par pièce');
  for (const t of ['38', '40', '42']) {
    assert.equal(pl.textes.filter((o) => o.s === t).length, p.pieces.length, `numéro ${t} sur chaque pièce`);
    assert.ok(pl.textes.some((o) => o.s.startsWith(`${t} : poitrine`)), `légende ${t}`);
  }
  const s = latin(pdfPatron(p, 'a0', jeu));
  assert.match(s, / RG \[/);
  assert.equal(latin(pdfPatron(p, 'a4', jeu.filter((t) => t.mienne))), latin(pdfPatron(p, 'a4')), 'une seule taille : le patron habituel');
});

test('ceinture : une par taille ; pièce identique : une seule, avec les consignes de chaque taille', () => {
  const jupe = jeuDe(modele('jupe', 'femme', { tailles: [38, 42] })), a = planche(jupe.p, 120, true, 1, false, jupe.jeu).textes.map((o) => o.s);
  for (const t of ['38', '40', '42']) assert.ok(a.some((s) => s.startsWith(`Ceinture ${t} :`)), t);
  const ch = jeuDe(modele('chemise', 'homme', { poches: 'plaquees', tailles: [48, 52] })), b = planche(ch.p, 120, true, 1, false, ch.jeu).textes.map((o) => o.s);
  assert.equal(b.filter((s) => s === 'Poche').length, 1);
  for (const t of ['48', '50', '52']) assert.ok(b.some((s) => s.startsWith(`${t} : `) && /milieu devant/.test(s)), `poche en ${t}`);
});

test('découpe en pages : toutes les tailles y sont', () => {
  const { p, jeu } = jeuDe(modele('manteau', 'femme', { tailles: [36, 44] })), { pl, dec } = meilleurePlanche(p, 'a4', jeu);
  for (const t of pl.traits) for (const [x, y] of t.pts) assert.ok(dec.pages.some((z) => x >= z.x0 - 1e-6 && x <= z.x1 + 1e-6 && y >= z.y0 - 1e-6 && y <= z.y1 + 1e-6));
  assert.equal(decouper(pl, FORMATS.a4).pages.length, dec.pages.length);
});

test('le dessin libre suit dans les autres tailles, et l’appli dit quand il ne tient pas', () => {
  const libre = { points: [{ zone: 'manche', dos: false, bord: 'teteDevant', n: 0, dx: 0, dy: -1 }], pinces: [], decoupes: [] };
  const { jeu } = jeuDe(modele('chemise', 'femme', { libre, tailles: [36, 46] }));
  for (const t of jeu) assert.ok(t.patron.manche.modifie && !t.perdu, t.nom);
});

/** Relit un DXF en paires code / valeur. */
function lire(texte) {
  const l = texte.trimEnd().split('\r\n'), paires = [];
  assert.equal(l.length % 2, 0, 'codes et valeurs par deux');
  for (let i = 0; i < l.length; i += 2) { assert.match(l[i], /^\d+$/); paires.push([+l[i], l[i + 1]]); }
  return paires;
}

test('DXF : un bloc par pièce et par taille, au millimètre', () => {
  const { p, jeu } = jeuDe(modele('robe', 'femme', { manche: 'ballon', col: 'claudine', tailles: [42] })), d = dxfPatron(jeu);
  assert.match(d.texte, /^[\x20-\x7e\r\n]*$/, 'sans accent');
  assert.ok(!/NaN|undefined|Infinity/.test(d.texte));
  const q = lire(d.texte), blocs = [], inserts = [];
  let bloc = null, tracé = null;
  q.forEach(([c, v], i) => {
    if (c !== 0) return;
    if (v === 'BLOCK') blocs.push((bloc = { nom: q[i + 2][1], coupe: [] }));
    if (v === 'ENDBLK') bloc = null;
    if (v === 'INSERT') inserts.push(q[i + 2][1]);
    if (v === 'POLYLINE') tracé = q[i + 1][1];
    if (v === 'VERTEX' && bloc && tracé === '1') bloc.coupe.push([+q[i + 2][1], +q[i + 3][1]]);
  });
  assert.equal(blocs.length, p.pieces.length * 2);
  assert.deepEqual(new Set(inserts), new Set(blocs.map((b) => b.nom)));
  assert.equal(new Set(blocs.map((b) => b.nom)).size, blocs.length, 'noms uniques');
  for (const [i, piece] of p.pieces.entries()) {
    const b = boite(blocs[i * 2].coupe), a = boite(piece.coupe);
    assert.ok(Math.abs(b.l - a.l * 10) < 0.01 && Math.abs(b.h - a.h * 10) < 0.01, piece.titre);
  }
});

test('DXF : le nombre d’exemplaires est celui de la consigne', () => {
  for (const [v, g, x] of [['jupe', 'femme', {}], ['robe', 'femme', { manche: 'ballon', col: 'claudine', volant: 12, poches: 'cote' }], ['chemise', 'homme', { poches: 'plaquees' }], ['pantalon', 'homme', {}], ['tshirt', 'femme', {}], ['manteau', 'femme', { doublure: true }]]) {
    const p = tracer(modele(v, g, x));
    for (const q of [...p.pieces, ...p.doublures]) assert.equal(exemplaires(q), +q.consigne.match(/Couper (\d+) fois/)[1], `${v}, ${q.titre}`);
  }
});
