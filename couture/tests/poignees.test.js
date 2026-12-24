import test from 'node:test';
import assert from 'node:assert/strict';
import { BORNES, CHOIX, GENRES, depart, mesuresStandard } from '../src/jupe.js';
import { tracer } from '../src/modele.js';
import { creerCorps } from '../src/corps.js';
import { mailler, raffiner, reprendre } from '../src/maillage.js';
import { TISSUS, creerSimulation } from '../src/simulation.js';
import { poigneesCorps, poigneesVetement, tirer } from '../src/poignees.js';

const monter = (o) => { const patron = tracer(o), corps = creerCorps(patron.params); return { patron, corps, m: mailler(patron, corps, 2.6) }; };
const squelette = (o) => { const patron = tracer(o); return { patron, corps: creerCorps(patron.params) }; };
const lieu = (h, x) => (Array.isArray(h.point) ? h.point : [0, 1, 2].map((c) => x[3 * h.point + c]));
const tenues = Object.keys(GENRES).flatMap((genre) => GENRES[genre].vetements.map((v) => ({ genre, ...mesuresStandard(GENRES[genre].milieu, genre), ...depart(v, genre) })));

test('chaque poignée tient un réglage connu, et le point suit la main', () => {
  for (const o of [...tenues, { ...tenues[1], volant: 15 }, { ...tenues[0], bas: 'fronce' }, { ...tenues[0], fente: 20 }]) {
    const { patron, corps, m } = monter(o), p = patron.params;
    for (const [mode, l] of [['vetement', poigneesVetement(patron, m, corps)], ['corps', poigneesCorps(p, corps)]]) {
      assert.ok(l.length >= 3 && new Set(l.map((h) => h.id)).size === l.length);
      for (const h of l) {
        const nom = `${o.genre} ${o.vetement} ${h.id}`, a = lieu(h, m.positions);
        assert.ok(h.cle in BORNES && a.every(Number.isFinite) && h.gain > 0, nom);
        const max = BORNES[h.cle][1], min = h.min ?? BORNES[h.cle][0], v0 = Math.max(p[h.cle], min), pas = mode === 'corps' ? 8 : h.unite === '×' ? 0.5 : h.gain === 1 ? 4 : h.cle === 'evasement' ? 12 : 10;
        const v = v0 + pas > max ? (v0 - min > max - v0 ? Math.max(min, v0 - pas) : max) : v0 + pas, s = Math.sign(v - v0), n = mode === 'corps' ? squelette({ ...o, [h.cle]: v }) : monter({ ...o, [h.cle]: v });
        const g = (mode === 'corps' ? poigneesCorps(n.patron.params, n.corps) : poigneesVetement(n.patron, n.m, n.corps)).find((q) => q.id === h.id), b = lieu(g, n.m?.positions);
        const d = s * a.reduce((t, q, i) => t + (b[i] - q) * h.axe[i], 0);
        if (h.cle === 'evasement') assert.ok(s * (n.patron.chiffres.tourBas - patron.chiffres.tourBas) > 0.5, nom);
        assert.ok(h.cle === 'evasement' ? d >= 0 : d > 0, `${nom} part à l'envers : ${d}`);
        if (h.gain === 1 && mode === 'vetement') assert.ok(d > 1.5, `${nom} ne suit pas : ${d}`);
      }
    }
  }
});

test('tirer respecte le pas et les limites', () => {
  assert.equal(tirer({ gain: 1 }, 60, 3.4, { min: 18, max: 115, pas: 1 }), 63);
  assert.equal(tirer({ gain: 1 }, 60, 300, { min: 18, max: 115, pas: 1 }), 115);
  assert.equal(tirer({ gain: 0.5 }, 4, -20, { min: 0, max: 16, pas: 0.5 }), 0);
  assert.equal(tirer({ gain: 14 }, 2, 1.4, { min: 1.3, max: 2.5, pas: 0.1 }), 2.1);
});

test('un vêtement ajusté garde son tombé et se repose aussi bien', () => {
  const allure = (m, x) => { let pire = 0, s = 0; for (const { i, j, l } of m.liens) { if (l < 1) continue; const e = Math.abs(Math.hypot(x[3 * i] - x[3 * j], x[3 * i + 1] - x[3 * j + 1], x[3 * i + 2] - x[3 * j + 2]) / l - 1); s += e; pire = Math.max(pire, e); } return [s / m.liens.length, pire]; };
  const poser = (m, corps, n) => { const s = creerSimulation(m, corps, TISSUS.popeline); while (s.images < n) s.avancer(); return s; };
  const robe = tenues.find((o) => o.genre === 'femme' && o.vetement === 'robe');
  for (const maj of [{ longueur: 72 }, { evasement: 26 }, { poitrine: 98, taille: 78, hanches: 104 }]) {
    const a = monter(robe), sa = poser(a.m, a.corps, 90), b = monter({ ...robe, ...maj }), neuf = poser(monter({ ...robe, ...maj }).m, b.corps, 110), avant = b.m.positions.slice();
    const fin = raffiner(a.m, sa.x);
    assert.ok(reprendre(b.m, a.m, Float64Array.from(fin.positions)), 'mêmes pièces');
    assert.ok(b.m.positions.every(Number.isFinite) && b.m.positions.some((v, i) => Math.abs(v - avant[i]) > 1));
    const s = poser(b.m, b.corps, 60), [moy, pire] = allure(b.m, s.x), [moy0, pire0] = allure(b.m, neuf.x), nom = JSON.stringify(maj);
    assert.ok(moy < moy0 * 1.3 + 0.002 && pire < pire0 * 1.5 + 0.05, `${nom} : ${moy} ${pire} au lieu de ${moy0} ${pire0}`);
    const bas = (x) => { let y = 0; for (let i = 1; i < x.length; i += 3) y = Math.min(y, x[i]); return y; };
    assert.ok(Math.abs(bas(s.x) - bas(neuf.x)) < 3, `${nom} : ourlet ${bas(s.x)} et ${bas(neuf.x)}`);
  }
  const jupe = monter(tenues[0]), r = monter(robe);
  assert.equal(reprendre(r.m, jupe.m, jupe.m.positions), false);
});
