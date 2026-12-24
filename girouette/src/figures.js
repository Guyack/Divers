// Figures du cours : SVG, lecture au doigt, réglages. Les calculs sont dans modeles.js.
import { el } from './dom.js';
import * as P from './modeles.js';
import { FICHES } from './contenu.js';
import { annee } from './moteur.js';

const NS = 'http://www.w3.org/2000/svg', L = 360, G = 40, D = 12, H0 = 12, B = 36;
function s(nom, a = {}, ...enfants) {
  const [tag, ...c] = nom.split('.'), e = document.createElementNS(NS, tag);
  if (c.length) e.setAttribute('class', c.join(' '));
  for (const [k, v] of Object.entries(a)) e.setAttribute(k, v);
  e.append(...enfants.flat()); return e;
}
export const nb = (x, d = 1) => x.toFixed(d).replace('-0', Number(x.toFixed(d)) === 0 ? '0' : '-0').replace('.', ',').replace('-', '−');
const pas = (a, b, n) => Array.from({ length: Math.round((b - a) / n) + 1 }, (_, i) => a + i * n);

/** Repère : axes, grille discrète, lecture au doigt. x et y : { min, max, pas, titre, d, texte }. */
function repere({ x, y, h = 230, nom }) {
  const X = (v) => G + ((v - x.min) / (x.max - x.min)) * (L - G - D), Y = (v) => h - B - ((v - y.min) / (y.max - y.min)) * (h - B - H0);
  const fond = s('g.axes'), marques = s('g'), lecture = s('g', { 'aria-hidden': 'true' });
  for (const v of pas(y.min, y.max, y.pas)) fond.append(s('line', { x1: G, x2: L - D, y1: Y(v), y2: Y(v) }), s('text', { x: G - 6, y: Y(v) + 4, 'text-anchor': 'end' }, y.texte ? y.texte(v) : nb(v, y.d ?? 0)));
  for (const v of pas(x.min, x.max, x.pas)) fond.append(s('text', { x: X(v), y: h - B + 15, 'text-anchor': 'middle' }, x.texte ? x.texte(v) : nb(v, x.d ?? 0)));
  fond.append(s('line.base', { x1: G, x2: L - D, y1: h - B, y2: h - B }), s('text.titre', { x: L - D, y: h - 4, 'text-anchor': 'end' }, x.titre));
  const svg = s('svg.graphe', { viewBox: `0 0 ${L} ${h}`, role: 'img', 'aria-label': nom }, fond, marques, lecture);
  const chemin = (pts) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join('');
  const bornes = (e) => { const r = svg.getBoundingClientRect(), k = L / r.width; return [x.min + (((e.clientX - r.left) * k - G) / (L - G - D)) * (x.max - x.min), y.min + ((h - B - (e.clientY - r.top) * k) / (h - B - H0)) * (y.max - y.min)]; };
  return {
    svg, X, Y, h, marques, lecture, x, y, chemin, bornes, titreY: el('p.titre-y', null, y.titre),
    ligne: (pts, c = 's1') => s(`path.serie.${c}`, { d: chemin(pts) }),
    points: (pts, c = 's1', r = 4) => pts.map(([a, b]) => s(`circle.point.${c}`, { cx: X(a), cy: Y(b), r })),
    note: (vx, vy, t, a = {}) => s('text.note', { x: X(vx), y: Y(vy), ...a }, t),
    peindre: (...e) => marques.replaceChildren(...e.flat()),
  };
}
const legende = (...l) => el('ul.legende', null, l.map(([c, t]) => el('li', null, el(`i.${c}`), t)));
const valeur = () => el('p.lecture', { role: 'status' });

/** Lecture au doigt sur des séries [nom, points]. `par` = 'x' ou 'y' : l'axe sur lequel on choisit. */
function lire(r, sortie, series, par, repos) {
  const k = par === 'x' ? 0 : 1, autre = par === 'x' ? r.y : r.x, axe = par === 'x' ? r.x : r.y;
  const fin = () => { r.lecture.replaceChildren(); sortie.textContent = repos(); };
  const bouge = (e) => {
    const v = r.bornes(e)[k]; if (v < axe.min - (axe.max - axe.min) * 0.05 || v > axe.max * 1.05 + 0.01) return fin();
    const l = series().map(([n, p]) => [n, p.reduce((a, b) => (Math.abs(b[k] - v) < Math.abs(a[k] - v) ? b : a))]), vrai = l[0][1][k];
    r.lecture.replaceChildren(par === 'x' ? s('line.fil', { x1: r.X(vrai), x2: r.X(vrai), y1: H0, y2: r.h - B }) : s('line.fil', { x1: G, x2: L - D, y1: r.Y(vrai), y2: r.Y(vrai) }));
    sortie.textContent = `${axe.lu ? axe.lu(vrai) : nb(vrai, axe.d ?? 0)} : ${l.filter(([, p]) => Math.abs(p[k] - vrai) < (axe.max - axe.min) / 20).map(([n, p]) => `${n ? n + ' ' : ''}${nb(p[1 - k], autre.dl ?? 1)}`).join(', ')} ${autre.unite ?? ''}`;
  };
  r.svg.addEventListener('pointermove', bouge); r.svg.addEventListener('pointerdown', bouge); r.svg.addEventListener('pointerleave', fin);
  return fin; // à appeler une fois les séries prêtes
}
function reglage(nom, { min, max, pas: p, v, dire }, change) {
  const sortie = el('output'), i = el('input', { type: 'range', min: String(min), max: String(max), step: String(p), value: String(v), 'aria-label': nom, oninput: () => { maj(); change(); } });
  const maj = () => { const t = dire(Number(i.value)); sortie.textContent = t; i.setAttribute('aria-valuetext', t); };
  maj();
  return { noeud: el('label.reglage', null, el('span', null, nom, sortie), i), get v() { return Number(i.value); } };
}
function choix(nom, options, v, change) {
  const g = el('div.puces', { role: 'group', 'aria-label': nom }, options.map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(k === v), onclick: (e) => { o.v = k; for (const b of g.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); change(); } }, t)));
  const o = { noeud: g, v }; return o;
}
const tableau = (tetes, lignes) => el('details.valeurs', null, el('summary', null, 'Voir les valeurs'), el('table', null, el('thead', null, el('tr', null, tetes.map((t) => el('th', { scope: 'col' }, t)))), el('tbody', null, lignes.map((l) => el('tr', null, l.map((c) => el('td', null, c)))))));
const vitesse = (o = {}) => ({ min: 0, max: 20, pas: 5, titre: 'Vent (m/s)', unite: 'm/s', ...o });
const hauteur = (o = {}) => ({ min: 0, max: 500, pas: 100, titre: 'Hauteur (m)', lu: (v) => `${nb(v, 0)} m`, ...o });

// --- Champs colorés ---
function champ({ x, y, h, nom, nx, ny, f, couleur }) {
  const r = repere({ x, y, h, nom }), dx = (x.max - x.min) / nx, dy = (y.max - y.min) / ny, g = s('g', { 'shape-rendering': 'crispEdges' });
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = x.min + (i + 0.5) * dx, b = y.min + (j + 0.5) * dy, v = f(a, b); if (v == null) continue;
    const c = s('rect', { x: r.X(a - dx / 2), y: r.Y(b + dy / 2), width: r.X(dx) - r.X(0) + 0.3, height: r.Y(0) - r.Y(dy) + 0.3 }); c.style.fill = couleur(v); g.append(c);
  }
  r.peindre(g); return r;
}
const divergent = (v) => `color-mix(in oklab, var(${v < 0 ? '--s2' : '--s1'}) ${Math.round(Math.min(1, Math.abs(v) / 18) * 100)}%, var(--neutre))`;
const unique = (v) => `color-mix(in oklab, var(--h1) ${Math.round(Math.min(1, Math.max(0, (v - 1) / 12)) * 100)}%, var(--h0))`;
const echelle = (couleur, valeurs, unite) => el('div.echelle', null, el('div', null, valeurs.map((v) => { const i = el('i'); i.style.background = couleur(v); return i; })), el('p', null, el('span', null, nb(valeurs[0], 0)), el('span', null, unite), el('span', null, nb(valeurs.at(-1), 0))));
function lireChamp(r, f, dire, repos) {
  const o = valeur(), fin = () => { r.lecture.replaceChildren(); o.textContent = repos; };
  const b = (e) => { const [a, z] = r.bornes(e); if (a < r.x.min || a > r.x.max || z < r.y.min || z > r.y.max) return fin(); const v = f(a, z); r.lecture.replaceChildren(s('circle.viseur', { cx: r.X(a), cy: r.Y(z), r: 6 })); o.textContent = dire(a, z, v); };
  r.svg.addEventListener('pointermove', b); r.svg.addEventListener('pointerdown', b); r.svg.addEventListener('pointerleave', fin); fin(); return o;
}
function rhi() {
  const r = champ({ nom: 'Coupe verticale de la vitesse radiale entre le lidar et la montagne', h: 230, x: { min: 0, max: 6, pas: 1, titre: 'Distance au lidar (km)' }, y: { min: 0, max: 2000, pas: 500, titre: 'Hauteur (m)' }, nx: 72, ny: 50, f: P.coupe, couleur: divergent });
  r.marques.append(r.note(5.05, 120, 'Relief', { 'text-anchor': 'middle' }));
  return [r.titreY, r.svg, echelle(divergent, P.suite(-18, 18, 37), 'Vitesse radiale (m/s)'), lireChamp(r, P.coupe, (x, z, v) => (v == null ? 'Relief' : `${nb(x)} km, ${nb(z, 0)} m : ${nb(v, 0)} m/s`), 'Touche la coupe pour lire une valeur.')];
}
const heure = (t) => `${Math.floor(t % 24)} h`;
function journee() {
  const r = champ({ nom: 'Vitesse du vent selon l’heure et la hauteur, de midi à midi', h: 240, x: { min: 12, max: 36, pas: 6, titre: 'Heure solaire', texte: heure }, y: { min: 0, max: 2000, pas: 500, titre: 'Hauteur (m)' }, nx: 72, ny: 50, f: P.cycle, couleur: unique });
  const tr = (f, a, b) => s('path.contour', { d: r.chemin(P.suite(a, b, 40).map((t) => [t, f(t)])) });
  r.marques.append(tr(P.convective, 12, 18.4), tr(P.convective, 31.1, 36), tr(P.stable, 18.6, 33.9), r.note(15, 800, 'Convective', { 'text-anchor': 'middle' }), r.note(25, 1050, 'Résiduelle', { 'text-anchor': 'middle' }), r.note(24, 60, 'Stable', { 'text-anchor': 'middle' }));
  return [r.titreY, r.svg, echelle(unique, P.suite(1, 13, 25), 'Vent (m/s)'), lireChamp(r, P.cycle, (t, z, v) => `${heure(t)}, ${nb(z, 0)} m : ${nb(v, 0)} m/s`, 'Touche le schéma pour lire une valeur.')];
}

// --- Fondamentaux ---
function geo() {
  const r = repere({ nom: 'Vent géostrophique selon la latitude', x: { min: 20, max: 70, pas: 10, titre: 'Latitude (°)', lu: (v) => `${nb(v, 0)}°` }, y: vitesse({ max: 50, pas: 10 }) }), o = valeur();
  let pts; const g = reglage('Gradient de pression', { min: 0.5, max: 3, pas: 0.1, v: 1.5, dire: (v) => `${nb(v)} hPa / 100 km` }, () => maj()), lat = reglage('Latitude', { min: 20, max: 70, pas: 1, v: 48, dire: (v) => `${v}°` }, () => maj());
  const fin = lire(r, o, () => [['', pts]], 'x', () => { const v = P.geostrophique(g.v, lat.v); return `V géostrophique : ${nb(v)} m/s, soit ${nb(v * 1.944, 0)} nœuds`; });
  function maj() { pts = P.suite(20, 70, 51).map((l) => [l, P.geostrophique(g.v, l)]); const c = pts.filter((p) => p[1] <= 50); r.peindre(r.ligne(c), r.points([[lat.v, P.geostrophique(g.v, lat.v)]].filter((p) => p[1] <= 50), 's1', 5)); fin(); }
  maj(); return [r.titreY, r.svg, o, g.noeud, lat.noeud];
}
function profil() {
  const r = repere({ nom: 'Profil vertical normalisé selon la stabilité', x: { min: 0, max: 1.6, pas: 0.4, d: 1, dl: 2, titre: 'Vent / vent à 100 m' }, y: hauteur({ max: 200, pas: 50 }) }), o = valeur();
  const noms = { '-0.02': 'Instable, L = −50 m', '-0.005': 'Peu instable, L = −200 m', 0: 'Neutre', 0.005: 'Stable, L = 200 m', 0.02: 'Très stable, L = 50 m' }, cles = [-0.02, -0.005, 0, 0.005, 0.02], rug = [0.0002, 0.005, 0.03, 0.1, 0.5], lieux = ['mer', 'sol nu', 'prairie', 'cultures', 'bocage'];
  const i = reglage('Stabilité', { min: 0, max: 4, pas: 1, v: 4, dire: (v) => noms[cles[v]] }, () => maj()), z0 = reglage('Rugosité z₀', { min: 0, max: 4, pas: 1, v: 2, dire: (v) => `${String(rug[v]).replace('.', ',')} m, ${lieux[v]}` }, () => maj());
  const tr = (inv) => P.suite(5, 200, 60).map((z) => [P.ventMO(z, rug[z0.v], inv) / P.ventMO(100, rug[z0.v], inv), z]); let a, n;
  const fin = lire(r, o, () => [['courant', a], ['neutre', n]], 'y', () => `Exposant α : ${nb(P.alpha(rug[z0.v], cles[i.v]), 2)}${cles[i.v] === 0.02 ? '. Au-delà de z = L, la formule sort de son domaine.' : ''}`);
  function maj() { a = tr(cles[i.v]); n = tr(0); r.peindre(r.ligne(n, 'ref'), r.ligne(a)); fin(); }
  maj(); return [r.titreY, r.svg, legende(['s1', 'Profil choisi'], ['ref', 'Neutre']), o, i.noeud, z0.noeud];
}
function moyenne() {
  const brut = P.serieVent(), r = repere({ nom: 'Signal de vent de dix minutes et moyenne glissante', x: { min: 0, max: 10, pas: 2, titre: 'Temps (min)', d: 1, lu: (v) => `${nb(v)} min` }, y: vitesse({ max: 16, pas: 4 }) }), o = valeur(); let pts;
  const k = choix('Fenêtre de moyenne', [[3, '3 s'], [10, '10 s'], [60, '1 min'], [180, '3 min']], 60, () => maj());
  const fin = lire(r, o, () => [['', pts]], 'x', () => `Maximum de la moyenne glissante : ${nb(Math.max(...pts.map((p) => p[1])))} m/s. Moyenne : ${nb(brut.reduce((a, b) => a + b) / 600)} m/s`);
  function maj() { pts = P.glissante(brut, k.v).map((v, i) => [(i + k.v / 2) / 60, v]); r.peindre(r.ligne(brut.map((v, i) => [i / 60, v]), 'brut'), r.ligne(pts)); fin(); }
  maj(); return [r.titreY, r.svg, legende(['s1', 'Moyenne glissante'], ['brut', 'Signal à 1 Hz']), k.noeud, o];
}

// --- Lidar ---
function doppler() {
  const r = repere({ nom: 'Densité spectrale autour de 80 MHz', x: { min: 40, max: 120, pas: 20, titre: 'Fréquence (MHz)', lu: (v) => `${nb(v, 0)} MHz` }, y: { min: 0.8, max: 2, pas: 0.4, d: 1, dl: 2, titre: 'Densité spectrale (bruit = 1)', unite: '' } }), o = valeur(); let sp;
  const v = reglage('Vitesse radiale', { min: -25, max: 25, pas: 1, v: 12, dire: (x) => `${nb(x, 0)} m/s${x ? (x > 0 ? ', éloignement' : ', rapprochement') : ''}` }, () => maj()), c = reglage('CNR', { min: -35, max: -12, pas: 1, v: -18, dire: (x) => `${nb(x, 0)} dB` }, () => maj());
  const fin = lire(r, o, () => [['', sp.f.map((f, i) => [f, sp.y[i]])]], 'x', () => `Vitesse estimée : ${nb(sp.estime)} m/s${Math.abs(sp.estime - v.v) > 1.5 ? '. Le maximum retenu est un pic de bruit.' : ''}`);
  function maj() { sp = P.spectre(v.v, c.v); r.peindre(s('line.repere', { x1: r.X(80), x2: r.X(80), y1: H0, y2: r.h - B }), r.note(80, 1.93, 'vent nul', { dx: 5 }), r.ligne(sp.f.map((f, i) => [f, Math.min(2, sp.y[i])]))); fin(); }
  maj(); return [r.titreY, r.svg, o, v.noeud, c.noeud];
}
function porte() {
  const r = repere({ nom: 'Jet étroit, profil réel et profil restitué', x: vitesse(), y: hauteur() }), o = valeur(), z = P.suite(50, 500, 91), vrai = z.map((h) => [P.jetEtroit(h), h]); let vu;
  const l = reglage('Longueur sondée', { min: 20, max: 200, pas: 10, v: 100, dire: (v) => `${v} m` }, () => maj()), max = (p) => Math.max(...p.map((q) => q[0]));
  const fin = lire(r, o, () => [['réel', vrai], ['vu', vu]], 'y', () => `Maximum réel : ${nb(max(vrai))} m/s. Maximum vu : ${nb(max(vu))} m/s`);
  function maj() { const f = P.vuParPorte(P.jetEtroit, l.v); vu = z.map((h) => [f(h), h]); r.peindre(r.ligne(vrai, 'ref'), r.ligne(vu)); fin(); }
  maj(); return [r.titreY, r.svg, legende(['s1', 'Vu par le lidar'], ['ref', 'Réel']), o, l.noeud];
}
const azimuts = (max = 8) => ({ x: { min: 0, max: 360, pas: 90, titre: 'Azimut du faisceau (°)', lu: (v) => `${nb(v, 0)}°` }, y: { min: -max, max, pas: max / 2, dl: 2, titre: 'Vitesse radiale (m/s), positive en éloignement', unite: 'm/s' } });
function vad() {
  const r = repere({ nom: 'Vitesse radiale selon l’azimut et sinusoïde ajustée', ...azimuts() }), o = valeur(); let pts, a;
  const R = (n, q) => reglage(n, q, () => maj()), v = R('Vent réel', { min: 0, max: 20, pas: 1, v: 10, dire: (x) => `${x} m/s` }), d = R('Direction', { min: 0, max: 350, pas: 10, v: 240, dire: (x) => `${x}°` }), w = R('Vitesse verticale', { min: -5, max: 3, pas: 0.5, v: 0.5, dire: (x) => `${nb(x)} m/s` }), b = R('Bruit et turbulence', { min: 0, max: 1.5, pas: 0.1, v: 0.4, dire: (x) => `σ = ${nb(x)} m/s` });
  const m = choix('Azimuts valides', [[360, 'Cercle complet'], [90, 'Un quadrant']], 360, () => maj());
  const fin = lire(r, o, () => [['ajusté', P.suite(0, 360, 121).map((t) => [t, a.radiale(t)])]], 'x', () => `Restitué : ${nb(a.vit)} m/s, ${nb(a.dir, 0)}°, w = ${nb(a.w)} m/s. Résidu : ${nb(a.residu, 2)} m/s`);
  function maj() { pts = P.balayer({ v: v.v, dir: d.v, w: w.v, bruit: b.v, secteur: m.v }); a = P.ajuster(pts, 75); const dans = (p) => Math.abs(p[1]) <= 8; r.peindre(r.ligne(P.suite(0, 360, 121).map((t) => [t, Math.max(-8, Math.min(8, a.radiale(t)))])), r.points(pts.filter(dans), 's2')); fin(); }
  maj(); return [r.titreY, r.svg, legende(['s2 rond', 'Mesures'], ['s1', 'Ajustement']), o, m.noeud, v.noeud, d.noeud, w.noeud, b.noeud];
}
function reliefFig() {
  const r = repere({ nom: 'Balayage conique avec un gradient de vitesse verticale', ...azimuts(8) }), o = valeur(); let a, e0;
  const g = reglage('Gradient ∂w/∂x', { min: -20, max: 20, pas: 2, v: -8, dire: (x) => `${nb(x, 0)} × 10⁻³ s⁻¹${x ? (x < 0 ? ', crête' : ', creux') : ', terrain plat'}` }, () => maj()), e = reglage('Élévation', { min: 50, max: 80, pas: 5, v: 60, dire: (x) => `${x}°` }, () => maj());
  const fin = lire(r, o, () => [['ajusté', P.suite(0, 360, 121).map((t) => [t, a.radiale(t)])], ['sans relief', P.suite(0, 360, 121).map((t) => [t, e0.radiale(t)])]], 'x', () => `Vent réel : 10 m/s. Restitué : ${nb(a.vit)} m/s (${a.vit > 10.005 ? '+' : ''}${nb((a.vit - 10) * 10, 0)} %). Résidu : ${nb(a.residu, 2)} m/s`);
  function maj() { const q = { v: 10, dir: 270, elev: e.v, h: 100 }, pts = P.balayer({ ...q, gradW: g.v / 1000 }); a = P.ajuster(pts, e.v); e0 = P.ajuster(P.balayer(q), e.v); const c = (f) => P.suite(0, 360, 121).map((t) => [t, f.radiale(t)]); r.peindre(r.ligne(c(e0), 'ref'), r.ligne(c(a)), r.points(pts, 's2', 3.5)); fin(); }
  maj(); return [r.titreY, r.svg, legende(['s2 rond', 'Mesures'], ['s1', 'Ajustement'], ['ref', 'Sans relief']), o, g.noeud, e.noeud];
}

// --- Phénomènes ---
function fleche(r, a, b, c) {
  const [x1, y1, x2, y2] = [r.X(a[0]), r.Y(a[1]), r.X(b[0]), r.Y(b[1])], t = Math.atan2(y2 - y1, x2 - x1), p = (o) => `${x2 - 9 * Math.cos(t + o)} ${y2 - 9 * Math.sin(t + o)}`;
  return Math.hypot(x2 - x1, y2 - y1) < 3 ? s('g') : s(`path.serie.${c}`, { d: `M${x1} ${y1}L${x2} ${y2}M${p(0.42)}L${x2} ${y2}L${p(-0.42)}` });
}
const plan = (nom, xm, xM, ym, yM, p = 5) => repere({ nom, h: Math.round(((yM - ym) / (xM - xm)) * (L - G - D)) + H0 + B, x: { min: xm, max: xM, pas: p, titre: 'Composante vers l’est (m/s)' }, y: { min: ym, max: yM, pas: p, titre: 'Composante vers le nord (m/s)' } });
function inertie() {
  const r = plan('Hodographe de l’oscillation d’inertie', 0, 20, -5, 5), t = reglage('Temps écoulé', { min: 0, max: 12, pas: 0.5, v: 6, dire: (v) => `${nb(v)} h` }, () => maj()), o = valeur();
  const q = repere({ nom: 'Vitesse au cours de la nuit', h: 170, x: { min: 0, max: 12, pas: 3, titre: 'Heures après le découplage' }, y: vitesse({ max: 16, pas: 4 }) }), vit = P.suite(0, 12, 97).map((h) => [h, Math.hypot(...P.inertie(h))]);
  function maj() {
    const p = P.inertie(t.v); r.peindre(r.ligne(P.suite(0, t.v, 60).map((h) => P.inertie(h)), 'ref'), fleche(r, [0, 0], [10, 0], 's2'), fleche(r, [0, 0], p, 's1'), r.note(10, 0, 'équilibre', { 'text-anchor': 'middle', dy: 18 }));
    q.peindre(s('line.repere', { x1: G, x2: L - D, y1: q.Y(10), y2: q.Y(10) }), q.note(6, 10, 'équilibre', { 'text-anchor': 'middle', dy: 15 }), q.ligne(vit), q.points([[t.v, Math.hypot(...p)]], 's1', 5));
    o.textContent = `Vent : ${nb(Math.hypot(...p))} m/s, soit ${nb(Math.hypot(...p) * 10, 0)} % de l’équilibre`;
  }
  maj(); return [r.titreY, r.svg, legende(['s1', 'Vent'], ['s2', 'Équilibre'], ['ref', 'Trajectoire']), o, t.noeud, q.titreY, q.svg];
}
function hodo() {
  const r = plan('Hodographe entre 500 et 1 500 mètres', -5, 15, 0, 20), o = valeur(), bas = P.versUV(10, 215);
  const c = reglage('Contraste de température', { min: 0, max: 3, pas: 0.25, v: 1.5, dire: (v) => `${nb(v, 2)} K / 100 km` }, () => maj()), d = reglage('Air chaud vers', { min: 0, max: 345, pas: 15, v: 180, dire: (v) => `${v}°` }, () => maj());
  function maj() {
    const t = P.thermique(bas, c.v, d.v), a = Math.abs(t.advection) < 0.02 ? 'nulle' : t.advection > 0 ? 'chaude' : 'froide';
    r.peindre(fleche(r, [0, 0], bas, 's2'), fleche(r, [0, 0], t.haut, 's1'), fleche(r, bas, t.haut, 'ref'), r.note(...bas, '500 m', { dx: -8, dy: 16, 'text-anchor': 'end' }));
    o.textContent = `Rotation : ${nb(Math.abs(t.rotation), 0)}° ${t.rotation > 0.5 ? 'à droite' : t.rotation < -0.5 ? 'à gauche' : ''}. Advection ${a}${a === 'nulle' ? '' : `, ${nb(t.advection)} K/h`}`;
  }
  maj(); return [r.titreY, r.svg, legende(['s2', 'Vent à 500 m'], ['s1', 'Vent à 1 500 m'], ['ref', 'Vent thermique']), o, c.noeud, d.noeud];
}
function penalite() {
  const r = repere({ nom: 'Épisode de vent observé et prévu', x: { min: 0, max: 24, pas: 6, titre: 'Heure', lu: heure }, y: vitesse({ max: 16, pas: 4 }) }), o = valeur(), h = P.suite(0, 24, 97), tr = (f) => h.map((t) => [t, f(t)]); let fine;
  const d = reglage('Décalage de la prévision fine', { min: -4, max: 4, pas: 0.5, v: 2.5, dire: (v) => (v ? `${nb(Math.abs(v))} h ${v > 0 ? 'de retard' : 'd’avance'}` : 'aucun') }, () => maj());
  const fin = lire(r, o, () => [['observé', tr(P.episode)], ['fine', fine], ['lisse', tr(P.lissee)]], 'x', () => `Erreur quadratique : prévision fine ${nb(P.erreur((t) => P.episode(t - d.v)))} m/s, prévision lisse ${nb(P.erreur(P.lissee))} m/s`);
  function maj() { fine = tr((t) => P.episode(t - d.v)); r.peindre(r.ligne(tr(P.lissee), 'ref'), r.ligne(tr(P.episode), 's2'), r.ligne(fine)); fin(); }
  maj(); return [r.titreY, r.svg, legende(['s2', 'Observé'], ['s1', 'Prévision fine'], ['ref', 'Prévision lisse']), o, d.noeud];
}

// --- Précision, installation, assimilation ---
const profilVent = (z) => 9 + 19 * (1 - Math.exp(-z / 650));
function repli() {
  const r = repere({ nom: 'Vitesse radiale réelle et vitesse lue', x: { min: -40, max: 40, pas: 20, titre: 'Vitesse radiale (m/s)', unite: 'm/s' }, y: hauteur({ max: 1500, pas: 300 }) }), o = valeur(), z = P.suite(50, 1500, 146), vrai = z.map((h) => [profilVent(h), h]); let lu, vm;
  const b = reglage('Bande passante', { min: 30, max: 100, pas: 5, v: 50, dire: (v) => `${v} MHz` }, () => maj());
  const fin = lire(r, o, () => [['réelle', vrai], ['lue', lu]], 'y', () => `Vitesse maximale mesurable : ± ${nb(vm)} m/s${vm > 27.2 ? '. Aucun repliement.' : ''}`);
  function maj() { vm = P.bande(b.v); lu = vrai.map(([v, h]) => [P.replier(v, vm), h]); const i = lu.findIndex(([v], k) => k && Math.abs(v - lu[k - 1][0]) > vm); r.peindre(...[-vm, vm].map((v) => s('line.repere', { x1: r.X(v), x2: r.X(v), y1: H0, y2: r.h - B })), r.ligne(vrai, 'ref'), ...(i < 0 ? [r.ligne(lu)] : [r.ligne(lu.slice(0, i)), r.ligne(lu.slice(i))])); fin(); }
  maj(); return [r.titreY, r.svg, legende(['s1', 'Vitesse lue'], ['ref', 'Vitesse réelle']), o, b.noeud];
}
function autocov() {
  const r = repere({ nom: 'Autocovariance de la vitesse verticale', x: { min: 0, max: 60, pas: 15, titre: 'Décalage (s)', lu: (v) => `${nb(v, 0)} s` }, y: { min: 0, max: 1.6, pas: 0.4, d: 1, dl: 2, titre: 'Autocovariance de w (m²/s²)', unite: 'm²/s²' } }), o = valeur(), air = (t) => 0.8 * Math.exp(-((t / 38) ** 0.9)); let pts;
  const b = reglage('Bruit de la radiale', { min: 0, max: 0.8, pas: 0.1, v: 0.6, dire: (v) => `σ = ${nb(v)} m/s` }, () => maj());
  const fin = lire(r, o, () => [['', pts]], 'x', () => `Variance mesurée : ${nb(0.8 + b.v ** 2, 2)}. Air seul : ${nb(0.8, 2)} m²/s²`);
  function maj() { pts = P.suite(0, 60, 31).map((t) => [t, air(t) + (t === 0 ? b.v ** 2 : 0)]); r.peindre(r.ligne(P.suite(0, 60, 61).map((t) => [t, air(t)]), 'ref'), r.points(pts, 's1', 3.5)); fin(); }
  maj(); return [r.titreY, r.svg, legende(['s1 rond', 'Mesure'], ['ref', 'Prolongement vers zéro']), o, b.noeud];
}
function valid() {
  const r = repere({ nom: 'Vent du lidar selon le vent du mât', h: 300, x: { min: 0, max: 20, pas: 5, titre: 'Mât (m/s)', d: 0 }, y: vitesse({ titre: 'Lidar (m/s)' }) }), o = valeur();
  const g = choix('Gamme de vent', [[0, '3 à 18 m/s'], [1, '4 à 8 m/s']], 0, () => maj()), b = reglage('Biais', { min: -10, max: 10, pas: 1, v: -5, dire: (v) => `${v > 0 ? '+' : ''}${nb(v, 0)} %` }, () => maj()), d = reglage('Dispersion', { min: 0.1, max: 1, pas: 0.1, v: 0.3, dire: (v) => `σ = ${nb(v)} m/s` }, () => maj());
  function maj() {
    const h = P.hasard(42), [a, c] = g.v ? [4, 8] : [3, 18], pts = Array.from({ length: 120 }, () => { const x = a + (c - a) * h(); return [x, Math.max(0, x * (1 + b.v / 100) + d.v * P.normale(h))]; }), m = P.regression(pts);
    r.peindre(r.ligne([[0, 0], [20, 20]], 'ref'), r.points(pts, 's1', 2.6)); o.textContent = `R² : ${nb(m.r2, 3)}. Écart moyen : ${m.biais > 0 ? '+' : ''}${nb(m.biais)} %`;
  }
  maj(); return [r.titreY, r.svg, legende(['s1 rond', 'Moyennes de 10 min'], ['ref', 'Égalité']), o, g.noeud, b.noeud, d.noeud];
}
function rafales() {
  const r = champ({ nom: 'Vent horizontal au passage d’un front de rafales', h: 230, x: { min: -10, max: 40, pas: 10, titre: 'Minutes après le passage' }, y: { min: 0, max: 2000, pas: 500, titre: 'Hauteur (m)' }, nx: 75, ny: 50, f: P.frontRafales, couleur: fort });
  return [r.titreY, r.svg, echelle(fort, P.suite(2, 22, 21), 'Vent (m/s)'), lireChamp(r, P.frontRafales, (t, z, v) => `${nb(t, 0)} min, ${nb(z, 0)} m : ${nb(v, 0)} m/s`, 'Touche le schéma pour lire une valeur.')];
}
const fort = (v) => unique(1 + ((v - 2) / 20) * 12);
function analyse() {
  const r = repere({ nom: 'Densités de probabilité de l’ébauche, de l’observation et de l’analyse', x: { min: 2, max: 20, pas: 3, titre: 'Vent à 200 m (m/s)' }, y: { min: 0, max: 0.8, pas: 0.2, d: 1, titre: 'Densité de probabilité' } }), o = valeur(), x = P.suite(2, 20, 181);
  const b = reglage('Erreur de l’ébauche', { min: 0.6, max: 3, pas: 0.2, v: 2, dire: (v) => `σ = ${nb(v)} m/s` }, () => maj()), y = reglage('Erreur d’observation', { min: 0.6, max: 3, pas: 0.2, v: 1, dire: (v) => `σ = ${nb(v)} m/s` }, () => maj());
  const g = (m, e) => x.map((v) => [v, Math.exp(-0.5 * ((v - m) / e) ** 2) / (e * Math.sqrt(2 * Math.PI))]);
  function maj() { const [a, e, k] = P.analyser(9, b.v, 13, y.v); r.peindre(r.ligne(g(9, b.v), 'ref'), r.ligne(g(13, y.v), 's2'), r.ligne(g(a, e))); o.textContent = `Analyse : ${nb(a)} m/s, σ = ${nb(e)} m/s. Poids de l’observation : ${nb(k * 100, 0)} %`; }
  maj(); return [r.titreY, r.svg, legende(['s1', 'Analyse'], ['s2', 'Observation'], ['ref', 'Ébauche']), o, b.noeud, y.noeud];
}

// --- Autres cours ---
function frise(a, b, periodes) {
  const ev = FICHES.filter((f) => f.an != null && f.an >= a && f.an <= b), etages = [], h0 = 26, X = (v) => 8 + ((v - a) / (b - a)) * (L - 16);
  // Chaque période prend la première ligne où sa barre et son nom tiennent sans rien toucher.
  const barres = periodes.map(([nom, d, f]) => {
    const x = X(Math.max(a, d)), w = Math.max(3, X(Math.min(b, f)) - x - 2), t = nom.length * 6.6 + 4, cote = t < w ? 'milieu' : x + w + 5 + t < L ? 'droite' : 'gauche';
    const g = cote === 'gauche' ? x - 5 - t : x, dr = cote === 'droite' ? x + w + 5 + t : x + w;
    let n = etages.findIndex((l) => l.every(([u, v]) => dr < u || g > v)); if (n < 0) n = etages.push([]) - 1;
    etages[n].push([g, dr]); return { nom, x, w, cote, y: 8 + n * h0 };
  });
  const base = 14 + etages.length * h0 + 24, svg = s('svg.graphe.frise-figure', { viewBox: `0 0 ${L} ${base + 34}`, role: 'img', 'aria-label': 'Frise chronologique' }), curseur = s('g');
  for (const { nom, x, w, cote, y } of barres) svg.append(s('rect.periode', { x, y, width: w, height: 20, rx: 2 }), s('text.nom-periode', cote === 'milieu' ? { x: x + w / 2, y: y + 14, 'text-anchor': 'middle' } : cote === 'droite' ? { x: x + w + 5, y: y + 14 } : { x: x - 5, y: y + 14, 'text-anchor': 'end' }, nom));
  svg.append(s('line.base', { x1: 8, x2: L - 8, y1: base, y2: base }));
  const u = [1000, 500, 250, 100, 50, 25, 20, 10].find((k) => (b - a) / k >= 3) ?? 10;
  for (let v = Math.ceil(a / u) * u; v <= b; v += u) svg.append(s('text', { x: Math.min(L - 16, Math.max(16, X(v))), y: base + 24, 'text-anchor': 'middle' }, v < 0 ? `−${-v}` : String(v)));
  for (const f of ev) svg.append(s('circle.repere-date', { cx: X(f.an), cy: base, r: 3.5 }));
  svg.append(curseur);
  const o = el('div.evenement', { role: 'status' }), montrer = (i) => { const f = ev[i]; curseur.replaceChildren(s('circle.point.s1', { cx: X(f.an), cy: base, r: 7 })); o.replaceChildren(el('b', null, `${annee(f)} : ${f.s}`), el('p', null, f.x)); };
  const c = reglage('Événement', { min: 0, max: ev.length - 1, pas: 1, v: Math.floor(ev.length / 2), dire: (i) => `${i + 1} sur ${ev.length}` }, () => montrer(c.v)), champ = c.noeud.querySelector('input');
  svg.addEventListener('pointerdown', (e) => { const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) * L) / r.width; champ.value = String(ev.reduce((m, f, i) => (Math.abs(X(f.an) - x) < Math.abs(X(ev[m].an) - x) ? i : m), 0)); champ.dispatchEvent(new Event('input')); });
  montrer(c.v); return [svg, c.noeud, o];
}
function courbe() {
  const r = repere({ nom: 'Forme de courbe à décrire', h: 190, x: { min: 0, max: 24, pas: 6, titre: 'Time (h)' }, y: { min: 0, max: 20, pas: 5, titre: 'Wind speed (m/s)' } }), o = el('div.evenement', { role: 'status' });
  const F = {
    palier: ['Palier', (t) => 5 + 8 * Math.min(1, t / 10), null, ['Wind speed rose steadily to 13 m/s, then ', 'levelled off', '.'], 'Hausse régulière, puis palier. Levelled off : s’est stabilisé.'],
    chute: ['Chute', (t) => 14 - 10 / (1 + Math.exp(-(t - 13) * 2.2)), null, ['Wind speed ', 'plunged by', ' 10 m/s around 13:00.'], 'Baisse forte et rapide. By donne l’écart.'],
    oscille: ['Oscillation', (t) => 10 + 2.5 * Math.sin(t * 1.3), null, ['Wind speed ', 'fluctuated around', ' 10 m/s throughout the day.'], 'Variations sans tendance autour d’une valeur.'],
    pic: ['Pic', (t) => 6 + 10 * P.cloche(t, 15, 2.2), null, ['Wind speed ', 'peaked at', ' 16 m/s at 15:00 before easing.'], 'Peak at donne la valeur du maximum.'],
    retard: ['Retard', (t) => 6 + 9 * P.cloche(t, 14, 3), (t) => 6 + 9 * P.cloche(t, 11, 3), ['The model (solid) ', 'lags the observations by', ' three hours.'], 'Le modèle suit avec retard. By donne la durée.'],
  };
  const c = choix('Forme', Object.entries(F).map(([k, v]) => [k, v[0]]), 'palier', () => maj());
  function maj() { const [, f, g, p, x] = F[c.v], t = P.suite(0, 24, 121); r.peindre(...(g ? [r.ligne(t.map((v) => [v, g(v)]), 'ref')] : []), r.ligne(t.map((v) => [v, f(v)]))); o.replaceChildren(el('p.phrase-en', { lang: 'en' }, p[0], el('mark', null, p[1]), p[2]), el('p', null, x)); }
  maj(); return [r.titreY, r.svg, c.noeud, o];
}

// --- Études de cas ---
const repos = () => 'Touche la courbe pour lire une valeur.';
const ech = (p, k) => p.filter((_, i) => i % k === 0);
function deux(cfg, a, b, par, tetes, k = 5) {
  const r = repere(cfg), o = valeur(); r.peindre(r.ligne(b[1], b[2] ?? 'ref'), r.ligne(a[1])); lire(r, o, () => [[a[0], a[1]], [b[0], b[1]]], par, repos)();
  const i = par === 'x' ? 0 : 1, A = ech(a[1], k);
  return { r, noeuds: [r.titreY, r.svg, legende(['s1', a[3] ?? a[0]], [b[2] ?? 'ref', b[3] ?? b[0]]), o, tableau(tetes, A.map((p) => { const q = b[1].find((z) => Math.abs(z[i] - p[i]) < 1e-6); return [cfg[par].lu(p[i]), nb(p[1 - i]), q ? nb(q[1 - i]) : '–']; }))] };
}
const CASFIG = {
  'c-jet': () => {
    const z = P.suite(40, 600, 57), f = deux({ nom: 'Profils mesuré et prévu à 3 h', x: vitesse(), y: hauteur({ max: 600 }) }, ['lidar', z.map((h) => [11 * (1 - Math.exp(-h / 70)) + 5.6 * P.cloche(h, 220, 100), h]), 0, 'Lidar'], ['modèle', z.map((h) => [11 * (1 - Math.exp(-h / 50)), h]), 'ref', 'Modèle'], 'y', ['Hauteur', 'Lidar (m/s)', 'Modèle (m/s)'], 4);
    f.r.marques.append(...f.r.points([[2, 10]], 's2', 5), f.r.note(2, 10, 'mât, 10 m', { 'text-anchor': 'middle', dy: -11 })); return f.noeuds;
  },
  'c-pluie': () => {
    const t = P.suite(0, 60, 121), n = P.normale, h = P.hasard(9), a = (x) => 1 / (1 + Math.exp(-(x - 27) / 1.2)), g = t.map((x) => [x, n(h) * 0.6 * (1 - a(x)) - 6 * a(x) + n(h) * 0.35 * a(x)]), c = t.map((x) => [x, -17 + 6 * a(x) + n(h) * 0.5]);
    const x = { min: 0, max: 60, pas: 15, titre: 'Temps (min)', lu: (v) => `${nb(v, 0)} min` }, r = repere({ nom: 'Vitesse verticale à 300 m', h: 170, x, y: { min: -8, max: 4, pas: 4, titre: 'Vitesse verticale w (m/s)', unite: 'm/s' } }), q = repere({ nom: 'CNR à 300 m', h: 150, x, y: { min: -20, max: -8, pas: 4, titre: 'CNR (dB)', unite: 'dB' } }), o = valeur(), p = valeur();
    r.peindre(r.ligne(g)); q.peindre(q.ligne(c)); lire(r, o, () => [['w', g]], 'x', repos)(); lire(q, p, () => [['', c]], 'x', () => ' ')();
    return [r.titreY, r.svg, o, q.titreY, q.svg, p, tableau(['Temps', 'w (m/s)', 'CNR (dB)'], ech(g, 10).map((v, i) => [`${nb(v[0], 0)} min`, nb(v[1]), nb(c[i * 10][1])]))];
  },
  'c-crete': () => {
    const h = P.hasard(21), p = P.suite(0, 350, 36).map((d) => [d, -8 * Math.sin(P.rad(d)) ** 2 + 0.5 * P.normale(h)]), r = repere({ nom: 'Écart entre lidar et mât selon la direction du vent', x: { min: 0, max: 360, pas: 90, titre: 'Direction du vent (°)', lu: (v) => `${nb(v, 0)}°`, texte: (v) => `${v}°` }, y: { min: -12, max: 4, pas: 4, titre: 'Écart lidar − mât (%)', unite: '%' } }), o = valeur();
    r.peindre(s('line.repere', { x1: G, x2: L - D, y1: r.Y(0), y2: r.Y(0) }), r.points(p)); lire(r, o, () => [['', p]], 'x', () => 'Touche un point pour lire une valeur.')();
    return [r.titreY, r.svg, o, tableau(['Direction', 'Écart (%)'], ech(p, 3).map((v) => [`${nb(v[0], 0)}°`, nb(v[1])]))];
  },
  'c-hodo': () => {
    const n = [[100, 205, 6], [200, 216, 8], [300, 225, 9.2], [500, 230, 10], [750, 238, 11], [1000, 246, 12], [1250, 253, 13], [1500, 260, 14]], r = plan('Hodographe mesuré de 100 à 1 500 mètres', 0, 15, 0, 10), p = n.map(([, d, v]) => P.versUV(v, d));
    r.peindre(r.ligne(p, 'ref'), r.points(p), ...[0, 3, 5, 7].map((i) => r.note(...p[i], `${n[i][0]} m`, { dx: 8, dy: i === 0 ? 14 : -6, ...(i === 7 ? { 'text-anchor': 'end', dx: 6, dy: 18 } : {}) })));
    return [r.titreY, r.svg, tableau(['Hauteur', 'Direction', 'Vent (m/s)'], n.map(([z, d, v]) => [`${z} m`, `${d}°`, nb(v)]))];
  },
  'c-rhi': rhi,
  'c-repli': () => {
    const n = P.hasard(8), z = P.suite(100, 1600, 76), v = z.map((h) => [P.replier(6 + 19.5 * (1 - Math.exp(-h / 790)) + 0.25 * P.normale(n), 19.4), h]), k = v.findIndex(([a]) => a < 0), r = repere({ nom: 'Vitesse radiale lue selon la hauteur', h: 260, x: { min: -20, max: 20, pas: 10, titre: 'Vitesse radiale (m/s), positive en éloignement', unite: 'm/s' }, y: hauteur({ max: 1600, pas: 400 }) }), o = valeur();
    const net = v.map(([a, h], i) => [i >= k && a > 0 ? a - 38.8 : a, h]);
    r.peindre(s('line.repere', { x1: r.X(0), x2: r.X(0), y1: H0, y2: r.h - B }), r.ligne(net.slice(0, k)), r.ligne(net.slice(k))); lire(r, o, () => [['', net]], 'y', repos)();
    return [r.titreY, r.svg, o, tableau(['Hauteur', 'Radiale (m/s)'], ech(net, 6).map((p) => [`${nb(p[1], 0)} m`, nb(p[0])]))];
  },
  'c-calage': () => {
    const n = P.hasard(17), p = P.suite(0, 350, 36).map((d) => [d, 0.17 * Math.sin(P.rad(d - 40)) + 0.018 * P.normale(n)]), r = repere({ nom: 'Vitesse verticale moyenne selon la direction du vent', x: { min: 0, max: 360, pas: 90, titre: 'Direction du vent (°)', lu: (v) => `${nb(v, 0)}°`, texte: (v) => `${v}°` }, y: { min: -0.3, max: 0.3, pas: 0.1, d: 1, dl: 2, titre: 'w moyen pour 10 m/s (m/s)', unite: 'm/s' } }), o = valeur();
    r.peindre(s('line.repere', { x1: G, x2: L - D, y1: r.Y(0), y2: r.Y(0) }), r.points(p)); lire(r, o, () => [['', p]], 'x', () => 'Touche un point pour lire une valeur.')();
    return [r.titreY, r.svg, o, tableau(['Direction', 'w (m/s)'], ech(p, 3).map((v) => [`${nb(v[0], 0)}°`, nb(v[1], 2)]))];
  },
  'c-cnr': () => {
    const z = P.suite(100, 2400, 116), h = P.hasard(4), b = () => 0.35 * P.normale(h), bas = (v) => Math.max(-29 + b(), v), f = deux({ nom: 'Profils de CNR, veille et jour', h: 260, x: { min: -30, max: -5, pas: 5, titre: 'CNR (dB)', unite: 'dB' }, y: hauteur({ max: 2400, pas: 400 }) }, ['jour', z.map((q) => [bas(-12 - q / 300 - 15 / (1 + Math.exp((900 - q) / 45)) + b()), q]), 0, 'Après le front'], ['veille', z.map((q) => [bas(-10 - q / 260 - 9 / (1 + Math.exp((2050 - q) / 70)) + b()), q]), 'ref', 'Veille'], 'y', ['Hauteur', 'Après (dB)', 'Veille (dB)'], 10);
    f.r.marques.prepend(s('line.repere', { x1: f.r.X(-23), x2: f.r.X(-23), y1: H0, y2: f.r.h - B }), f.r.note(-23, 2280, 'seuil', { dx: -5, 'text-anchor': 'end' })); return f.noeuds;
  },
  'c-rampe': () => {
    const h = P.hasard(13), t = P.suite(12, 18, 73), hm = (v) => `${Math.floor(v + 1e-9)} h ${String(Math.round((v % 1) * 60) % 60).padStart(2, '0')}`, m = (c) => (x) => 6 + 9 / (1 + Math.exp(-(x - c) / 0.07));
    const f = deux({ nom: 'Vent mesuré en amont et prévision du modèle sur le site', x: { min: 12, max: 18, pas: 1, titre: 'Heure', texte: (v) => `${v} h`, lu: hm }, y: vitesse() }, ['modèle', t.map((x) => [x, m(16 + 2 / 3)(x)]), 0, 'Modèle, sur ton site'], ['amont', t.filter((x) => x <= 14.51).map((x) => [x, m(14 + 1 / 3)(x) + 0.35 * P.normale(h)]), 's2', 'Lidar, 45 km en amont'], 'x', ['Heure', 'Modèle (m/s)', 'Amont (m/s)'], 6);
    f.r.marques.prepend(s('line.repere', { x1: f.r.X(14.5), x2: f.r.X(14.5), y1: H0, y2: f.r.h - B }), f.r.note(14.5, 18.6, 'maintenant', { dx: 5 })); return f.noeuds;
  },
  'c-approche': () => {
    const h = P.hasard(31), p = P.suite(0, 6, 61).map((x) => [x, 1 + 9 / (1 + Math.exp(-(x - 2.2) / 0.22)) + 0.12 * P.normale(h)]), r = repere({ nom: 'Vent de face le long de l’axe d’approche', x: { min: 0, max: 6, pas: 1, titre: 'Distance au seuil de piste (km)', d: 1, texte: (v) => String(v), lu: (v) => `${nb(v)} km` }, y: vitesse({ max: 12, pas: 3, titre: 'Vent de face (m/s)' }) }), o = valeur();
    r.peindre(r.ligne(p), r.note(5.9, 11.1, '← sens de l’avion', { 'text-anchor': 'end' })); lire(r, o, () => [['', p]], 'x', repos)();
    return [r.titreY, r.svg, o, tableau(['Distance', 'Vent de face (m/s)'], ech(p, 5).map((v) => [`${nb(v[0])} km`, nb(v[1])]))];
  },
};
export const FIGURES = { geo, journee, profil, moyenne, doppler, porte, vad, relief: reliefFig, inertie, hodo, rhi, penalite, repli, autocov, valid, rafales, analyse, frise, courbe, ...CASFIG };
export const figure = (nom, texte, ...args) => el('figure.fig', null, FIGURES[nom](...args), texte && el('figcaption', null, texte));
