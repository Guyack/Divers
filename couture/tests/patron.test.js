import test from 'node:test';
import assert from 'node:assert/strict';
import { aire, boite, dist, longueur } from '../src/geom.js';
import { BORNES, CHOIX, GENRES, PATTE, TAILLES, depart, enBas, jambes, mesuresStandard, sansTaille } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { planDeCoupe, plansDeCoupe } from '../src/coupe.js';
import { croise, proche, verifier } from './cousu.js';
import { decouper, meilleurePlanche, pdfPatron, FORMATS } from '../src/impression.js';

test('toutes les tailles standard donnent des pièces qui se cousent entre elles', () => {
  for (const t of TAILLES) for (const vetement of ['jupe', 'robe', 'haut']) for (const evasement of [0, 6, 12, 20, 34, 60])
    for (const fente of [0, 20]) verifier(tracer({ ...mesuresStandard(t), vetement, evasement, fente }), `${vetement} ${t}, ${evasement}°`);
});

test('toutes les options, sur les tailles extrêmes et moyennes', () => {
  for (const [genre, tailles] of [['femme', [34, 40, 52]], ['homme', [44, 50, 60]]]) for (const t of tailles) for (const vetement of GENRES[genre].vetements) for (const [cle, valeurs] of Object.entries(CHOIX)) for (const v of Object.keys(valeurs)) for (const manche of cle === 'manche' ? [v] : ['sans', 'droite'])
    verifier(tracer({ genre, ...mesuresStandard(t, genre), ...depart(vetement, genre), volant: 12, manche, [cle]: v }), `${genre} ${vetement} ${t}, ${cle} ${v}, manche ${manche}`);
});

test('mesures variées tirées au hasard', () => {
  let s = 42;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 500; i++) {
    const o = Object.fromEntries(Object.entries(BORNES).map(([k, [a, b]]) => [k, a + (b - a) * r()]));
    o.hanches = Math.min(170, o.taille + -8 + 45 * r());
    const tirer = (t) => Object.keys(t)[Math.floor(r() * Object.keys(t).length)];
    o.genre = tirer(GENRES);
    o.vetement = GENRES[o.genre].vetements[Math.floor(r() * GENRES[o.genre].vetements.length)];
    for (const k in CHOIX) o[k] = tirer(CHOIX[k]);
    o.bras = o.poitrine * 0.3 + 4 * r(); o.poignet = 14 + 6 * r(); o.cuisse = o.hanches * (0.52 + 0.1 * r());
    o.poitrine = Math.max(70, o.taille - 4 + 34 * r()); o.longueurDevant = o.longueurDos + 1 + 6 * r();
    o.carrure = o.poitrine * 0.36 + 3 * r(); o.encolure = 30 + o.poitrine * 0.07; o.hauteurPoitrine = 24 + 8 * r(); o.ecartPoitrine = o.poitrine / 5;
    verifier(tracer(o), `essai ${i} ${JSON.stringify(o)}`);
  }
});

test('jupe droite : le tour du bas vaut hanches + aisance', () => {
  proche(tracer({ hanches: 98, aisanceHanches: 4, evasement: 0 }).chiffres.tourBas, 102, 0.01, 'tour du bas');
});

test('les marges demandées sont respectées', () => {
  const j = tracer({ evasement: 0, marge: 1.5, margeDos: 2, ourlet: 5, longueur: 60, hanches: 98, aisanceHanches: 4 });
  const dos = boite(j.pieces[1].coupe);
  proche(dos.x0, -2, 0.01, 'milieu dos'); proche(dos.y1, 65, 0.01, 'ourlet'); proche(dos.x1, 25.5 + 1.5, 0.01, 'côté');
  proche(boite(j.pieces[0].coupe).x0, 0, 0.01, 'pas de marge au pli');
});

test('PDF : carré témoin de 10 cm et formats de page exacts', () => {
  for (const j of [tracer({}), tracer({ vetement: 'robe', manche: 'ballon', col: 'claudine', ouverture: 'devant', poches: 'plaquees' })]) for (const cle of Object.keys(FORMATS)) {
    const r = pdfPatron(j, cle), s = Buffer.from(r.octets).toString('latin1');
    assert.ok(s.startsWith('%PDF-1.4') && s.endsWith('%%EOF'));
    const carres = [...s.matchAll(/([\d.-]+) ([\d.-]+) m ([\d.-]+) ([\d.-]+) l ([\d.-]+) ([\d.-]+) l ([\d.-]+) ([\d.-]+) l s/g)]
      .map((m) => m.slice(1).map(Number)).filter((v) => Math.abs(v[2] - v[0] - 283.465) < 0.01 && Math.abs(v[3] - v[5] - 283.465) < 0.01);
    assert.ok(carres.length >= 1, `${cle} : carré témoin présent`);
    assert.equal((s.match(/\/Type \/Page /g) ?? []).length, r.pages);
  }
  assert.match(Buffer.from(pdfPatron(tracer({}), 'a4').octets).toString('latin1'), /MediaBox \[0 0 595\.276 841\.89\]/);
});

test('découpe A4 : aucune portion du patron ne manque', () => {
  for (const evasement of [0, 34, 60]) {
    const { pl, dec } = meilleurePlanche(tracer({ evasement }), 'a4');
    assert.deepEqual(decouper(pl, FORMATS.a4).pages.length, dec.pages.length);
    for (const t of pl.traits) for (const [x, y] of t.pts)
      assert.ok(dec.pages.some((z) => x >= z.x0 - 1e-6 && x <= z.x1 + 1e-6 && y >= z.y0 - 1e-6 && y <= z.y1 + 1e-6));
  }
});

const dansPoly = (p, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};

test('plan de coupe : pièces dans le tissu, sans chevauchement', () => {
  for (const vetement of ['jupe', 'robe', 'haut']) for (const evasement of [0, 12, 34]) for (const laize of [110, 140, 150]) for (const sens of [false, true]) {
    const j = tracer({ vetement, evasement, longueur: vetement === 'haut' ? 21 : 60 }), plan = planDeCoupe(j, laize, sens);
    if (!plan) { assert.ok(laize === 110 && evasement === 34, `${vetement} ${evasement}° doit passer en ${laize}`); continue; }
    const nom = `${vetement} ${evasement}° ${laize} ${sens}`;
    assert.ok(plan.poses.length >= j.pieces.length, nom);
    for (const q of plan.poses) { const b = boite(q.pts); assert.ok(b.x0 >= -0.01 && b.x1 <= plan.largeur && b.y0 >= -0.01 && b.y1 <= plan.metrage, nom); }
    plan.poses.forEach((a, i) => plan.poses.forEach((b, k) => { if (i !== k) assert.ok(!a.pts.some((p) => dansPoly(p, b.pts)), `${nom} : ${a.titre} sur ${b.titre}`); }));
  }
  for (const o of [{ vetement: 'robe', bas: 'fronce', manche: 'ballon', col: 'claudine', ouverture: 'devant', poches: 'couture' }, { vetement: 'trapeze', manche: 'cloche', longueurManche: 40, col: 'claudine', volant: 15, poches: 'plaquees' }]) for (const laize of [140, 150]) for (const sens of [false, true]) {
    const plan = planDeCoupe(tracer({ ...o, laize }), laize, sens);
    assert.ok(plan, `${o.vetement} complète en ${laize}`);
    plan.poses.forEach((a, i) => plan.poses.forEach((b, k) => { if (i !== k) assert.ok(!a.pts.some((p) => dansPoly(p, b.pts)), `${o.vetement} ${laize} : ${a.titre} sur ${b.titre}`); }));
  }
  assert.equal(planDeCoupe(tracer({ evasement: 60 }), 110), null);
});

test('homme : toutes les tailles, avec les réglages de départ de chaque vêtement', () => {
  for (const t of GENRES.homme.tailles) for (const v of GENRES.homme.vetements) {
    const j = tracer({ genre: 'homme', ...mesuresStandard(t, 'homme'), ...depart(v, 'homme') });
    assert.equal(j.params.vetement, v);
    verifier(j, `homme ${v} ${t}`);
    assert.ok(planDeCoupe(j, 150), `homme ${v} ${t} : tient en 150 cm`);
  }
  assert.equal(tracer({ genre: 'homme', vetement: 'jupe' }).params.vetement, 'chemise', 'un vêtement absent du vestiaire est remplacé');
});

test('pas de pince de poitrine pour l’homme, une pour la chemise femme', () => {
  const pinces = (genre) => tracer({ genre, ...mesuresStandard(GENRES[genre].milieu, genre), ...depart('chemise', genre) }).pieces.flatMap((q) => q.pinces).length;
  assert.equal(pinces('homme'), 0);
  assert.ok(pinces('femme') > 0);
});

test('parties contrastées : chaque pièce est coupée une seule fois, dans un seul tissu', () => {
  const j = tracer({ genre: 'homme', ...mesuresStandard(50, 'homme'), ...depart('chemise', 'homme') }), titres = (p) => p.poses.map((q) => q.titre).sort();
  const seul = plansDeCoupe(j, 140, true), deux = plansDeCoupe(j, 140, true, ['col', 'poignet', 'patte']);
  assert.equal(seul.contraste, null);
  assert.deepEqual([...new Set(titres(deux.contraste))], ['Patte de boutonnage', 'Pied de col', 'Poignet', 'Tombant de col']);
  assert.ok(!titres(deux.principal).some((t) => titres(deux.contraste).includes(t)));
  assert.ok(deux.principal.metrage <= seul.principal.metrage);
  const robe = tracer({ vetement: 'robe' });
  assert.ok(plansDeCoupe(robe, 140, false, ['bas']).contraste, 'la jupe d’une robe se change');
  assert.equal(plansDeCoupe(tracer({ vetement: 'jupe' }), 140, false, ['bas']).contraste, null, 'pas de bas séparé sur une jupe');
});
