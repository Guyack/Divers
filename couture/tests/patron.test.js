import test from 'node:test';
import assert from 'node:assert/strict';
import { aire, boite, dist, longueur } from '../src/geom.js';
import { BORNES, TAILLES, mesuresStandard } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { planDeCoupe } from '../src/coupe.js';
import { decouper, meilleurePlanche, pdfPatron, FORMATS } from '../src/impression.js';

const proche = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg} : ${a} au lieu de ${b}`);

/** Le contour se croise-t-il lui-même ? */
function croise(p) {
  const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < p.length; i++) for (let j = i + 2; j < p.length; j++) {
    if (i === 0 && j === p.length - 1) continue;
    const [a, b, c, d] = [p[i], p[i + 1], p[j], p[(j + 1) % p.length]];
    if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return [i, j];
  }
  return null;
}

function verifier(j, nom) {
  const p = j.params;
  for (const q of j.pieces) {
    assert.ok(q.coupe.flat().every(Number.isFinite), `${nom} ${q.id} : cotes valides`);
    assert.equal(croise(q.coupe), null, `${nom} ${q.id} : contour de coupe simple`);
    assert.ok(Math.abs(aire(q.coupe)) > Math.abs(aire(q.couture)), `${nom} ${q.id} : la coupe entoure la couture`);
  }
  const l = (zone, dos, nom) => {
    const q = j.demis.find((d) => d.zone === zone && d.dos === dos);
    return q.bords.find((b) => b.nom === nom).segs.reduce((t, g) => t + longueur(g), 0);
  };
  for (const zone of new Set(j.demis.map((q) => q.zone))) proche(l(zone, false, 'cote'), l(zone, true, 'cote'), 0.2, `${nom} ${zone} : côtés assemblables`);
  if (p.vetement !== 'jupe') {
    proche(l('corsage', false, 'epaule'), l('corsage', true, 'epaule'), 0.01, `${nom} : épaules`);
    for (const dos of [false, true]) proche(l('corsage', dos, 'taille'), l('jupe', dos, 'taille'), 0.6, `${nom} : corsage et jupe à la taille`);
  }
  proche(j.chiffres.tourTaille, p.taille + p.aisanceTaille, 0.4, `${nom} : tour de taille cousu`);
  for (const q of j.pieces.flatMap((d) => d.pinces)) proche(dist(q.A, q.T), dist(q.B, q.T), 0.01, `${nom} : jambes de pince`);
}

test('toutes les tailles standard donnent des pièces qui se cousent entre elles', () => {
  for (const t of TAILLES) for (const vetement of ['jupe', 'robe', 'haut']) for (const evasement of [0, 6, 12, 20, 34, 60])
    for (const fente of [0, 20]) verifier(tracer({ ...mesuresStandard(t), vetement, evasement, fente }), `${vetement} ${t}, ${evasement}°`);
});

test('mesures variées tirées au hasard', () => {
  let s = 42;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 400; i++) {
    const o = Object.fromEntries(Object.entries(BORNES).map(([k, [a, b]]) => [k, a + (b - a) * r()]));
    o.hanches = Math.min(170, o.taille + -8 + 45 * r());
    o.vetement = ['jupe', 'robe', 'haut'][i % 3]; o.formeEncolure = ['rond', 'v', 'carre'][(i / 3 | 0) % 3];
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
  const j = tracer({});
  for (const cle of Object.keys(FORMATS)) {
    const r = pdfPatron(j, cle), s = Buffer.from(r.octets).toString('latin1');
    assert.ok(s.startsWith('%PDF-1.4') && s.endsWith('%%EOF'));
    const carres = [...s.matchAll(/([\d.-]+) ([\d.-]+) m ([\d.-]+) ([\d.-]+) l ([\d.-]+) ([\d.-]+) l ([\d.-]+) ([\d.-]+) l s/g)]
      .map((m) => m.slice(1).map(Number)).filter((v) => Math.abs(v[2] - v[0] - 283.465) < 0.01 && Math.abs(v[3] - v[5] - 283.465) < 0.01);
    assert.ok(carres.length >= 1, `${cle} : carré témoin présent`);
    assert.equal((s.match(/\/Type \/Page /g) ?? []).length, r.pages);
  }
  assert.match(Buffer.from(pdfPatron(j, 'a4').octets).toString('latin1'), /MediaBox \[0 0 595\.276 841\.89\]/);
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
  assert.equal(planDeCoupe(tracer({ evasement: 60 }), 110), null);
});
