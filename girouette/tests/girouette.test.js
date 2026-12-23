import test from 'node:test';
import assert from 'node:assert/strict';
import { FICHES, THEMES, BEAUFORT } from '../src/contenu.js';
import * as M from '../src/moteur.js';
import { creerDepot, fusionner } from '../src/depot.js';

const graine = (g) => () => (g = (g * 16807) % 2147483647) / 2147483647;

test('contenu : identifiants uniques, textes présents et assez courts pour le téléphone', () => {
  assert.equal(new Set(FICHES.map((f) => f.id)).size, FICHES.length);
  assert.equal(BEAUFORT.length, 13);
  for (const f of FICHES) {
    assert.ok(THEMES[f.th] && f.s && f.x && M.reponse(f), f.id);
    assert.ok(f.s.length <= 90, `${f.id} : question longue (${f.s.length})`);
    if (!f.faux && f.force == null) assert.ok(M.reponse(f).length <= 40, f.id);
    if (f.faux) assert.ok(f.faux.length === 2 && !f.faux.includes(f.t), f.id);
    if (f.th === 'anglais') { assert.match(f.ex, /\{[^{}]+\}/, f.id); assert.ok(M.composable(f), f.id); }
  }
  assert.equal(M.composable({ th: 'anglais', t: 'x' }), true);
  const ans = FICHES.filter((f) => f.an != null).map((f) => f.an);
  assert.deepEqual(ans, [...ans].sort((a, b) => a - b));
  assert.equal(new Set(ans).size, ans.length);
});

test('questions : choix différents, avec la bonne réponse', () => {
  const h = graine(5);
  for (let k = 0; k < 20; k++) for (const f of FICHES) {
    const q = M.question(f, FICHES, h);
    assert.equal(q.choix.length, f.faux ? 3 : 4, f.id);
    assert.equal(new Set(q.choix).size, q.choix.length, f.id);
    assert.ok(q.choix.includes(M.reponse(f)), f.id);
  }
});

test('paires : cinq couples sans doublon', () => {
  const h = graine(9);
  for (let k = 0; k < 200; k++) {
    const p = M.paires(FICHES, {}, 100, 5, h);
    assert.equal(p.length, 5);
    assert.equal(new Set(p.map(M.reponse)).size, 5);
  }
  assert.deepEqual(M.paires(FICHES.slice(0, 2), {}, 100), []);
});

test('mémoire : monte quand la fiche est due, pas deux fois le même jour, redescend sur erreur', () => {
  let m = M.noter(undefined, true, 10);
  assert.deepEqual([m.n, m.du], [1, 11]);
  assert.equal(M.noter(m, true, 10), m);
  m = M.noter(M.noter(m, true, 11), true, 14);
  assert.deepEqual([m.n, m.du], [3, 21]);
  m = M.noter(m, false, 15);
  assert.deepEqual([m.n, m.du], [1, 15]);
});

test('choix des fiches : à revoir, puis nouvelles, puis déjà sues', () => {
  const f = ['a', 'b', 'c'].map((id) => ({ id })), mem = { a: { n: 2, du: 50 }, c: { n: 1, du: 9 } };
  assert.deepEqual(M.choisir(f, mem, 10, 3).map((x) => x.id), ['c', 'b', 'a']);
});

test('vent : à gauche du vent la basse pression au nord, à droite au sud', () => {
  const h = graine(3);
  for (let k = 0; k < 200; k++) {
    const sud = k % 2 === 1, c = M.creerCarte(h, sud);
    for (const centre of ['bas', 'haut']) {
      const p = M.pointAutour(c, centre, h);
      assert.ok(p.net > 0.8, `point lisible ${p.net}`);
      const a = M.ventEn(c, p.x, p.y), s = c[centre], rx = p.x - s.x, ry = p.y - s.y;
      // Produit vectoriel à l'écran (y vers le bas) : positif = sens des aiguilles d'une montre.
      const tourne = rx * Math.sin(a) - ry * Math.cos(a), sort = rx * Math.cos(a) + ry * Math.sin(a);
      assert.equal(tourne > 0, (centre === 'haut') !== sud, `${centre} sud=${sud}`);
      assert.equal(sort > 0, centre === 'haut', 'rentre dans la dépression, sort de l’anticyclone');
    }
    const t = M.troisPoints(c, h);
    assert.ok(t);
  }
  const c = M.creerCarte(h), seg = M.isobare(c, 1005);
  assert.ok(seg.length > 20);
  for (const [[x, y]] of seg) assert.ok(Math.abs(M.pressionEn(c, x, y) - 1005) < 0.3);
});

test('programme et série', () => {
  for (let d = 0; d < 30; d++) assert.equal(new Set(M.programme(20000 + d)).size, 6);
  assert.deepEqual(M.programme(20001), M.programme(20001));
  assert.equal(M.serie({ 8: 1, 9: 1, 10: 1 }, 10), 3);
  assert.equal(M.serie({ 8: 1, 9: 1 }, 10), 2);
  assert.equal(M.serie({ 8: 1 }, 10), 0);
});

test('jour local : change à minuit', () => {
  assert.equal(M.jour(new Date(2026, 11, 24, 0, 1)) - M.jour(new Date(2026, 11, 23, 23, 59)), 1);
});

test('dépôt : persiste, et deux appareils s’additionnent sans se perdre', async () => {
  const stock = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
  const docs = new Map(), abonnes = [];
  const base = {
    doc: (id) => ({ set: async (v) => { docs.set(id, v); diffuser(); } }),
    onSnapshot: (f) => { abonnes.push(f); f(vue()); },
  };
  const vue = () => ({ docs: [...docs].map(([id, v]) => ({ id, data: () => v })) });
  const diffuser = () => abonnes.forEach((f) => f(vue()));
  const s1 = stock(), a = creerDepot(s1), b = creerDepot(stock());
  a.noter('v-isobare', true); a.partie('rafale', 7);
  const f = a.mettre({ th: 'libre', t: 'Sauge', s: 'Plante aromatique' });
  assert.equal(creerDepot(s1).fiches()[0].t, 'Sauge');
  b.noter('v-isobare', false); b.partie('frise', 4);
  a.brancher(base); await a.envoyer();
  b.brancher(base); await b.envoyer();
  await a.envoyer();
  assert.equal(Object.keys(a.progres.jours[M.jour()]).length, 2);
  assert.deepEqual(a.progres.records, { rafale: 7, frise: 4 });
  assert.equal(b.fiches().length, 1);
  b.retirer(f.id); await b.envoyer();
  assert.equal(a.fiches().length, 0);
  const m = (n) => ({ mem: { x: { n, du: 5, maj: 1000 } } }); // même milliseconde
  assert.deepEqual(fusionner(m(1), m(2)), fusionner(m(2), m(1)));
});

test('barbules et saisie', () => {
  assert.deepEqual(M.barbules(65), { fanions: 1, grandes: 1, petites: 1 });
  assert.deepEqual(M.barbules(25), { fanions: 0, grandes: 2, petites: 1 });
  assert.equal(M.saisie('  Phase-Out '), 'phase out');
  assert.equal(M.saisie('don’t'), "don't");
});
