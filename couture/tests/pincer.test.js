import test from 'node:test';
import assert from 'node:assert/strict';
import { GENRES, depart, mesuresStandard } from '../src/jupe.js';
import { dist, longueur } from '../src/geom.js';
import { tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { mailler, raffiner, toucher } from '../src/maillage.js';
import { TISSUS, creerSimulation } from '../src/simulation.js';
import { nettoyerPincements, situer, zonesDe } from '../src/pincer.js';
import { etapes } from '../src/gamme.js';
import { svgPatron } from '../src/impression.js';
import { verifierTombe } from './tombe.js';

const de = (genre, v, o = {}, t = GENRES[genre].milieu) => ({ genre, ...mesuresStandard(t, genre), ...depart(v, genre), ...o });
const lg = (q, nom) => q.bords.find((b) => b.nom === nom)?.segs.reduce((s, t) => s + longueur(t), 0);
let graine = 11;
const hasard = (a, b) => a + ((graine = (graine * 16807) % 2147483647) / 2147483647) * (b - a);

test('pincements au hasard : les coutures s’assemblent toujours, chaque pince reste dans sa pièce', () => {
  let poses = 0;
  for (const genre in GENRES) for (const v of GENRES[genre].vetements) for (let n = 0; n < 6; n++) {
    const zones = zonesDe(v), t = GENRES[genre].tailles.at(n % 2 ? 0 : -1);
    const pincements = Array.from({ length: 1 + (n % 4) }, () => { const zone = zones[Math.floor(hasard(0, zones.length))]; return { zone, dos: hasard(0, 1) > 0.5, f: hasard(0, 1), y: zone === 'corsage' ? hasard(-30, 0) : hasard(-10, 45), prise: hasard(0.5, 6), long: hasard(6, 40), cote: hasard(0, 1) > 0.6, s: 1 }; });
    const j = tracer(de(genre, v, { pincements }, t)), nom = `${genre} ${t} ${v} ${JSON.stringify(pincements)}`;
    assert.equal(j.pincements.length, pincements.length);
    for (const zone of zones) {
      const [a, b] = [false, true].map((dos) => j.demis.find((q) => q.zone === zone && q.dos === dos));
      assert.ok(Math.abs(lg(a, 'cote') - lg(b, 'cote')) < 0.15, `${nom} : côtés ${lg(a, 'cote')} ${lg(b, 'cote')}`);
    }
    if (zones.length === 2) for (const dos of [false, true]) { const [h, b] = zones.map((z) => j.demis.find((q) => q.zone === z && q.dos === dos)); if (!b.fronce) assert.ok(Math.abs(lg(h, 'taille') - lg(b, 'taille')) < 0.05, `${nom} : taille`); }
    for (const q of j.pieces) {
      assert.ok(q.couture.flat().every(Number.isFinite), nom);
      for (const o of q.losanges ?? []) { poses++; assert.ok(Math.abs(dist(o.haut, o.droite) - dist(o.haut, o.gauche)) < 1e-6 && o.bas[1] - o.haut[1] >= 6 - 1e-6 && o.droite[0] - o.gauche[0] <= (o.bas[1] - o.haut[1]) / 3 + 1e-6, nom); }
    }
  }
  assert.ok(poses > 60, `${poses} pinces posées`);
});

test('une pince resserre la 3D et le vêtement se pose bien', () => {
  const o = de('femme', 'trapeze', { aisancePoitrine: 14 }), pincements = [{ zone: 'long', dos: true, f: 0.45, y: -2, prise: 4, long: 24, cote: false, s: 1 }, { zone: 'long', dos: false, f: 1, y: 0, prise: 3, long: 24, cote: true, s: 1 }];
  verifierTombe({ ...o, pincements }, 'popeline');
  const tour = (r) => { const j = tracer(r), m = mailler(j, creerCorps(j.params), 2.6); for (const q of m.pieces) for (const { gauche, droite } of q.pinces) gauche.forEach((g, i) => assert.equal(m.particule[q.base + g], m.particule[q.base + (droite[i] ?? g)])); assert.ok(raffiner(m, m.positions).positions.every(Number.isFinite)); return m.pieces.reduce((s, q) => s + q.tris.reduce((t, [a, b, c]) => { const [A, B, C] = [a, b, c].map((i) => q.pts[i]); return t + Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) / 2; }, 0), 0); };
  const perdu = tour(o) - tour({ ...o, pincements }); // deux losanges de 4 × 24, et la reprise des quatre côtés
  assert.ok(perdu > 96 + 30 && perdu < 96 + 110, `${perdu} cm² repris`);
});

test('le doigt retrouve sa place sur le patron', () => {
  const j = tracer(de('femme', 'robe')), c = creerCorps(j.params), m = mailler(j, c, 2.6), s = creerSimulation(m, c, TISSUS.popeline);
  for (let i = 0; i < 40; i++) s.avancer();
  const t = toucher(m, s.x, [6, -20, -200], [0, 0, 1]);
  assert.ok(t.pc.dos && t.pc.nom === 'jupe' && t.pc.signe === 1);
  assert.ok(Math.abs(t.p[1] - 20) < 5 && t.p[0] > 3 && t.p[0] < 12, String(t.p));
  const l = situer(j.demis.find((q) => q.zone === 'jupe' && q.dos), t.p);
  assert.ok(l.dos && !l.cote && l.f > 0.1 && l.f < 0.6);
  assert.equal(toucher(m, s.x, [100, 0, -200], [0, 0, 1]), null);
  const q = j.demis.find((d) => d.zone === 'jupe'), bord = q.bords.find((b) => b.nom === 'cote').segs[0].at(-1);
  assert.ok(situer(q, [bord[0] - 1, bord[1] - 20]).cote);
});

test('réglages douteux écartés, patron et montage à jour', () => {
  assert.deepEqual(nettoyerPincements('x', 'robe'), []);
  assert.deepEqual(nettoyerPincements([{ zone: 'long', f: 1, y: 1, prise: 1, long: 9 }, null, { zone: 'jupe', f: NaN }], 'jupe'), []);
  assert.equal(nettoyerPincements(Array(20).fill({ zone: 'jupe', f: 4, y: 900, prise: 90, long: 0 }), 'jupe').length, 8);
  const pincements = [{ zone: 'long', dos: true, f: 0.5, y: 0, prise: 3, long: 20 }], j = tracer(de('homme', 'chemise', { pincements })), m = tracer(de('femme', 'manteau', { pincements }));
  assert.match(svgPatron(j, 95), /Pince 3 cm/);
  assert.ok(etapes(j, 'popeline').some(([t]) => /losange/.test(t)) && !etapes(tracer(de('homme', 'chemise')), 'popeline').some(([t]) => /losange/.test(t)));
  assert.equal(m.doublures.find((q) => q.id === 'dl-dos').losanges.length, 1);
});
