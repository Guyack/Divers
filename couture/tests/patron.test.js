import test from 'node:test';
import assert from 'node:assert/strict';
import { aire, boite, dist, longueur } from '../src/geom.js';
import { BORNES, TAILLES, metrage, tracerJupe } from '../src/jupe.js';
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
  proche(longueur(j.devant.cote), longueur(j.dos.cote), 0.2, `${nom} : côtés assemblables`);
  proche(j.chiffres.tourTaille, p.taille + p.aisanceTaille, 0.4, `${nom} : tour de taille cousu`);
  for (const q of [...j.devant.pinces, ...j.dos.pinces]) proche(dist(q.A, q.T), dist(q.B, q.T), 0.01, `${nom} : jambes de pince`);
}

test('toutes les tailles standard donnent des pièces qui se cousent entre elles', () => {
  for (const [t, [taille, hanches]] of Object.entries(TAILLES)) for (const evasement of [0, 6, 12, 20, 34, 60])
    for (const fente of [0, 20]) verifier(tracerJupe({ taille, hanches, evasement, fente }), `taille ${t}, ${evasement}°`);
});

test('mesures variées tirées au hasard', () => {
  let s = 42;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 400; i++) {
    const o = Object.fromEntries(Object.entries(BORNES).map(([k, [a, b]]) => [k, a + (b - a) * r()]));
    o.hanches = Math.min(170, o.taille + -8 + 45 * r());
    verifier(tracerJupe(o), `essai ${i} ${JSON.stringify(o)}`);
  }
});

test('jupe droite : le tour du bas vaut hanches + aisance', () => {
  proche(tracerJupe({ hanches: 98, aisanceHanches: 4, evasement: 0 }).chiffres.tourBas, 102, 0.01, 'tour du bas');
});

test('les marges demandées sont respectées', () => {
  const j = tracerJupe({ evasement: 0, marge: 1.5, margeDos: 2, ourlet: 5, longueur: 60, hanches: 98, aisanceHanches: 4 });
  const dos = boite(j.pieces[1].coupe);
  proche(dos.x0, -2, 0.01, 'milieu dos'); proche(dos.y1, 65, 0.01, 'ourlet'); proche(dos.x1, 25.5 + 1.5, 0.01, 'côté');
  proche(boite(j.pieces[0].coupe).x0, 0, 0.01, 'pas de marge au pli');
});

test('PDF : carré témoin de 10 cm et formats de page exacts', () => {
  const j = tracerJupe({});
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
    const { pl, dec } = meilleurePlanche(tracerJupe({ evasement }), 'a4');
    assert.deepEqual(decouper(pl, FORMATS.a4).pages.length, dec.pages.length);
    for (const t of pl.traits) for (const [x, y] of t.pts)
      assert.ok(dec.pages.some((z) => x >= z.x0 - 1e-6 && x <= z.x1 + 1e-6 && y >= z.y0 - 1e-6 && y <= z.y1 + 1e-6));
  }
});

test('métrage : plausible, et refusé si le tissu est trop étroit', () => {
  const m = metrage(tracerJupe({ evasement: 0 }), 140);
  assert.ok(m >= 70 && m <= 110, `${m} cm`);
  assert.equal(metrage(tracerJupe({ evasement: 60 }), 110), null);
});
