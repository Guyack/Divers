// Réunit les contenus de la version web (../girouette/src) et ceux de l'app (fiches.mjs), les range par thématique, et calcule des valeurs de
// référence qui servent aux tests : les deux versions doivent donner les mêmes nombres.
// Usage : node outils/exporter.mjs
import { writeFileSync } from 'node:fs';
import { THEMES, BEAUFORT, FICHES as FICHES_WEB } from '../../girouette/src/contenu.js';
import { DOSSIERS, QUESTIONS, CAS } from '../../girouette/src/dossiers.js';
import { DOSSIERS_AUTRES, QUESTIONS_AUTRES } from '../../girouette/src/dossiers-autres.js';
import { CALCULS, tirer } from '../../girouette/src/calculs.js';
import { THEMATIQUES, classer } from './thematiques.mjs';
import { FICHES_APP } from './fiches.mjs';
import * as P from '../../girouette/src/modeles.js';
import * as M from '../../girouette/src/moteur.js';

const ici = (f) => new URL('../app/src/' + f, import.meta.url);
const bloc = ([t, a, b]) => t === 'l' ? { t, lignes: a.map((x) => [x]) } : t === 'tab' ? { t, tetes: a, lignes: b } : t === 'eq' ? { t, texte: a, legende: b }
  : t === 'fig' ? { t, legende: b, ...(Array.isArray(a) ? { nom: a[0], debut: a[1], fin: a[2], periodes: a[3].map(([nom, debut, fin]) => ({ nom, debut, fin })) } : { nom: a }) } : { t, texte: a };
const FICHES = [...FICHES_WEB, ...FICHES_APP];
const dossiers = [...DOSSIERS, ...DOSSIERS_AUTRES], tqDossier = classer('dossiers', dossiers.map((d) => d.id)), tqFiche = classer('fiches', FICHES.map((f) => f.id));
for (const f of FICHES) if (THEMATIQUES.find((t) => t.id === tqFiche[f.id]).cours !== f.th) throw new Error(`${f.id} : thématique d'un autre cours`);
const rang = (d) => THEMATIQUES.findIndex((t) => t.id === tqDossier[d.id]);
const contenu = {
  // Ici, la partie histoire s'appelle simplement « Histoire ».
  themes: Object.entries({ ...THEMES, epoques: { nom: 'Histoire', court: 'Histoire' } }).map(([id, t]) => ({ id, ...t })),
  beaufort: BEAUFORT.map(([nom, vitesse, noeuds, vagues, terre, mer]) => ({ nom, vitesse, noeuds, vagues, terre, mer })),
  fiches: FICHES.map((f) => ({ ...f, tq: tqFiche[f.id] })),
  thematiques: THEMATIQUES.map(({ id, cours, nom, but }) => ({ id, cours, nom, but })),
  dossiers: dossiers.sort((a, b) => rang(a) - rang(b)).map(({ niveau, ...d }) => ({ ...d, tq: tqDossier[d.id], corps: d.corps.map(bloc), sources: d.sources.map((s) => (Array.isArray(s) ? { texte: s[0], url: s[1] } : { texte: s })) })),
  questions: [...QUESTIONS, ...QUESTIONS_AUTRES],
  cas: CAS.map((c) => ({ ...c, etapes: c.etapes.map((e) => ({ q: e.q, options: e.options.map(([texte, juste, note]) => ({ texte, juste: !!juste, note })) })) })),
};
writeFileSync(ici('main/assets/contenu.json'), JSON.stringify(contenu));

const h = P.hasard(2024), ref = { calculs: [], modeles: {}, programmes: [], cartes: [] };
for (const id in CALCULS) for (let k = 0; k < 12; k++) { const g = Math.floor(h() * 1e6) + 1, c = tirer(id, P.hasard(g)); ref.calculs.push({ id, graine: g, q: c.q, rep: c.rep, d: c.d, tol: c.tol, unite: c.unite, solution: c.solution, pieges: c.pieges.map(([v, m]) => ({ v, m })) }); }
const m = ref.modeles, aplat = (l) => l.flat(3);
m.geostrophique = [20, 48, 70].map((l) => P.geostrophique(1.5, l));
m.ventMO = [-0.02, -0.005, 0, 0.02].flatMap((i) => [5, 40, 200].map((z) => P.ventMO(z, 0.03, i)));
m.serieVent = P.serieVent().slice(0, 50);
m.glissante = P.glissante(P.serieVent(), 60).slice(0, 20);
m.spectre = [P.spectre(12, -18).estime, P.spectre(-20, -35).estime, ...P.spectre(12, -18).y.slice(0, 40)];
m.porte = [100, 220, 400].map(P.vuParPorte(P.jetEtroit, 100));
const pts = P.balayer({ v: 10, dir: 240, w: 0.5, bruit: 0.4 }), a = P.ajuster(pts, 75); m.balayer = aplat(pts); m.ajuster = [a.u, a.v, a.w, a.vit, a.dir, a.residu, a.radiale(33)];
m.secteur = (() => { const x = P.ajuster(P.balayer({ v: 10, dir: 270, elev: 60, gradW: -0.008, secteur: 90 }), 60); return [x.vit, x.dir, x.w]; })();
m.inertie = P.inertie(6); m.thermique = (() => { const t = P.thermique(P.versUV(10, 215), 1.5, 180); return [...t.haut, t.v2, t.d2, t.rotation, t.advection]; })();
m.coupe = [[1, 200], [3, 900], [5, 1900], [2.5, 50]].map(([x, z]) => P.coupe(x, z)); m.cycle = [[13, 300], [20, 200], [27, 150], [34, 1200]].map(([t, z]) => P.cycle(t, z));
m.rafales = [[-5, 100], [2, 200], [10, 900], [30, 300]].map(([t, z]) => P.frontRafales(t, z)); m.replier = [21, -15, 45].map((v) => P.replier(v, 19.4));
m.analyser = P.analyser(9, 2, 13, 1); m.regression = Object.values(P.regression([[1, 2.1], [2, 3.8], [3, 6.3], [4, 7.7]])); m.erreur = [P.erreur((t) => P.episode(t - 2.5)), P.erreur(P.lissee)];
ref.programmes = [20000, 20446, 20811].map((j) => ({ jour: j, jeux: M.programme(j) }));
ref.cartes = [3, 77, 1234].map((g) => { const k = P.hasard(g), c = M.creerCarte(k, g === 77), p = M.pointAutour(c, 'bas', k), t = M.troisPoints(c, k); return { graine: g, sud: g === 77, valeurs: [M.pressionEn(c, 0.3, 0.6), M.ventEn(c, 0.4, 0.4), M.forceEn(c, 0.6, 0.5), p.x, p.y, p.net, ...t.pts.flatMap((q) => [q.x, q.y]), t.bon, M.isobare(c, 1005).length] }; });
writeFileSync(ici('test/resources/reference.json'), JSON.stringify(ref));
console.log(`${contenu.thematiques.length} thématiques, ${contenu.fiches.length} fiches, ${contenu.dossiers.length} dossiers, ${contenu.questions.length} questions, ${contenu.cas.length} cas ; ${ref.calculs.length} calculs de référence`);
