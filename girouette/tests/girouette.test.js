import test from 'node:test';
import assert from 'node:assert/strict';
import { FICHES, THEMES, BEAUFORT } from '../src/contenu.js';
import * as M from '../src/moteur.js';
import { creerDepot, fusionner } from '../src/depot.js';
import { DOSSIERS, QUESTIONS, CAS, NIVEAUX } from '../src/dossiers.js';
import { DOSSIERS_AUTRES, QUESTIONS_AUTRES, NIVEAUX_AUTRES } from '../src/dossiers-autres.js';
import { CALCULS, tirer, corriger, lireNombre } from '../src/calculs.js';
import * as P from '../src/modeles.js';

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

test('cours : dossiers, questions et cas complets et reliés', () => {
  const dossiers = [...DOSSIERS, ...DOSSIERS_AUTRES], questions = [...QUESTIONS, ...QUESTIONS_AUTRES], niveaux = [...NIVEAUX, ...NIVEAUX_AUTRES];
  const ids = dossiers.map((d) => d.id), tous = [...questions, ...FICHES].map((q) => q.id);
  assert.equal(new Set(tous).size, tous.length); assert.equal(new Set(ids).size, ids.length);
  for (const d of dossiers) {
    assert.ok(niveaux.some(([k]) => k === d.niveau) && d.retenir.length >= 3 && d.sources.length, d.id);
    assert.ok(d.corps.some((b) => b[0] === 'fig' || b[0] === 'tab'), d.id);
    assert.equal(questions.filter((q) => q.cours === d.id).length, 4, d.id);
    for (const s of d.sources) if (Array.isArray(s)) assert.ok(s[0] && s[1].startsWith('https://'), d.id);
    for (const [type, , lignes] of d.corps) if (type === 'tab') assert.ok(lignes.every((l) => l.length === lignes[0].length), d.id);
  }
  for (const q of questions) assert.ok(ids.includes(q.cours) && q.s && q.x && new Set([q.t, ...q.faux]).size === 3, q.id);
  for (const c of CAS) {
    assert.ok(c.dossiers.every((d) => ids.includes(d)) && c.bilan && c.contexte, c.id);
    for (const e of c.etapes) { assert.equal(e.options.filter((o) => o[1]).length, 1, c.id); assert.ok(e.options.every((o) => o[2]) && new Set(e.options.map((o) => o[0])).size === 3, c.id); }
  }
  for (const h of [...ids.map((i) => 'dossier-' + i), ...CAS.map((c) => 'cas-' + c.id)]) assert.match(h, /^[a-z0-9-]+$/);
});

test('applications numériques : la réponse arrondie est acceptée, une erreur de 40 % refusée, les pièges reconnus', () => {
  const h = graine(12);
  for (const id in CALCULS) for (let k = 0; k < 200; k++) {
    const c = tirer(id, h);
    assert.ok(Number.isFinite(c.rep) && !/NaN|undefined/.test(c.q + c.solution) && DOSSIERS.some((d) => d.id === c.cours), id);
    assert.ok(corriger(c, lireNombre(c.rep.toFixed(c.d).replace('.', ','))).ok, `${id} ${c.rep}`);
    assert.ok(!corriger(c, c.rep * 1.4 + 2 * Math.sign(c.rep) * 10 ** -c.d).ok, id);
    for (const [p] of c.pieges) if (Math.abs(p - c.rep) > Math.max(Math.abs(c.rep) * 0.1, 2 * 10 ** -c.d)) assert.ok(corriger(c, p).message, `${id} piège ${p}`);
  }
  assert.equal(lireNombre('−3,5'), -3.5); assert.equal(lireNombre('1 200'), 1200); assert.ok(Number.isNaN(lireNombre('dix')));
});

test('fiches de base : jamais tout un sujet, et le reste suffit aux exercices', () => {
  const l = FICHES.filter((f) => !f.base), g = graine(3);
  assert.ok(l.filter((f) => f.th === 'vent').length > 60);
  for (const f of l) assert.ok(M.question(f, l, g), f.id);
});

test('repliement, analyse, régression', () => {
  proche(P.bande(50), 19.4, 0.03); proche(P.replier(21, 19.4), -17.8, 1e-9); proche(P.replier(-15, 19.4), -15, 1e-9);
  const [a, e, k] = P.analyser(9, 2, 13, 1); proche(k, 0.8, 1e-9); proche(a, 12.2, 1e-9); assert.ok(e < 1);
  proche(P.regression([[1, 2], [2, 4], [3, 6]]).r2, 1, 1e-9);
});

const proche = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
test('modèles : les chiffres cités dans le cours', () => {
  proche(P.geostrophique(1, 48), 7.7, 0.05);
  assert.ok(P.alpha(0.03, -0.02) < 0.1 && P.alpha(0.03, 0.02) > 0.4); proche(P.alpha(0.03, 0), 1 / 7, 0.02);
  const v = (h) => Math.hypot(...P.inertie(h)), t = P.suite(0, 12, 121).sort((a, b) => v(b) - v(a))[0];
  proche(t, 6, 0.2); assert.ok(v(t) > 14);
  proche((2 * Math.PI) / P.coriolis(48) / 3600, 16, 0.2); proche((2 * Math.PI) / P.coriolis(30) / 3600, 24, 0.2);
  proche(P.thermique([5, 8], 1, 180).cisaillement, 3.2, 0.1); assert.ok(P.thermique([5, 8], 1, 180).advection > 0);
  // Cas « advection » : 230°/10 m/s puis 260°/14 m/s donnent 0,8 K/h.
  proche(3.1e-6 * 10 * 14 * Math.sin(P.rad(30)) * 3600, 0.8, 0.03);
});

test('VAD : vent exact sans bruit, biais de relief indépendant de l’élévation, quadrant mal conditionné', () => {
  for (const elev of [50, 60, 75]) {
    const a = P.ajuster(P.balayer({ v: 12, dir: 305, w: -0.7, elev }), elev);
    proche(a.vit, 12, 1e-6); proche(a.dir, 305, 1e-6); proche(a.w, -0.7, 1e-6);
    const b = P.ajuster(P.balayer({ v: 10, dir: 270, gradW: -0.008, elev, h: 100 }), elev);
    proche(b.vit, 9.2, 1e-6); proche(b.residu, 0, 1e-6);
  }
  const ec = (secteur) => { const a = P.ajuster(P.balayer({ v: 10, dir: 240, bruit: 0.4, secteur }), 75); return Math.abs(a.vit - 10); };
  assert.ok(ec(90) > 5 * ec(360));
});

test('spectre : la vitesse est retrouvée à bon CNR, perdue dans le bruit', () => {
  for (const x of [-20, 0, 15]) proche(P.spectre(x, -18).estime, x, 0.6);
  assert.ok(Math.abs(P.spectre(12, -35).estime - 12) > 1.5);
});
