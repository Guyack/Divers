// Règles sans interface : mémoire de révision, choix des fiches, questions, carte météo.

export const ECARTS = [0, 1, 3, 7, 16, 35]; // jours avant de revoir une fiche, selon son niveau
export const ACQUIS = 3;

/** Numéro du jour local : change à minuit, chez la personne. */
export const jour = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

export function melanger(liste, hasard = Math.random) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

/** Note une réponse. Une fiche ne monte que si elle était à revoir : rejouer dans la journée ne gonfle rien. */
export function noter(m, juste, auj, maj = Date.now()) {
  if (!juste) return { n: Math.max(0, (m?.n ?? 0) - 2), du: auj, maj };
  if (m && m.du > auj) return m;
  const n = Math.min(ECARTS.length - 1, (m?.n ?? 0) + 1);
  return { n, du: auj + ECARTS[n], maj };
}

/** Fiches à revoir d'abord, puis nouvelles, puis le reste ; mélangées dans chaque groupe. */
export function choisir(fiches, memoire, auj, nombre, hasard = Math.random) {
  const rang = (f) => { const m = memoire[f.id]; return !m ? 1 : m.du <= auj ? 0 : 2; };
  return melanger(fiches, hasard).sort((a, b) => rang(a) - rang(b)).slice(0, nombre);
}

export function annee(f) {
  const a = Math.abs(f.an), d = f.an < 0 ? `${a} av.\u00a0J.-C.` : `${a}`;
  return f.env ? `vers ${d}` : d;
}
export const reponse = (f) => f.an != null ? annee(f) : f.t;

/** Question à quatre choix (trois si la fiche impose ses erreurs), ou null s'il n'y a pas assez de fiches voisines. */
export function question(f, toutes, hasard = Math.random) {
  const bonne = reponse(f);
  let faux = f.faux;
  if (!faux) {
    const memes = toutes.filter((g) => g.th === f.th && !g.faux && g.id !== f.id && (g.an != null) === (f.an != null) && (g.force != null) === (f.force != null) && !!g.ex === !!f.ex);
    let proches = melanger(memes, hasard);
    // Anglais : un verbe parmi des verbes, sinon la forme trahit la réponse.
    if (f.ex) proches.sort((a, b) => (verbe(b) === verbe(f)) - (verbe(a) === verbe(f)));
    // Dates : ni trop voisines, ni évidentes. Beaufort : au moins deux forces d'écart.
    if (f.an != null) proches.sort((a, b) => ecart(a, f) - ecart(b, f));
    if (f.force != null) proches = proches.filter((g) => Math.abs(g.force - f.force) > 1);
    faux = [];
    for (const g of proches) {
      const r = reponse(g);
      if (r !== bonne && !faux.includes(r) && (g.force == null || faux.every((x) => Math.abs(+x.slice(6) - g.force) > 1))) faux.push(r);
      if (faux.length === (f.an != null ? 6 : 3)) break;
    }
    if (f.an != null) faux = melanger(faux, hasard).slice(0, 3);
  }
  return faux.length ? { f, enonce: f.s, bonne, choix: melanger([bonne, ...faux], hasard) } : null;
}
const verbe = (f) => f.t.startsWith('to ');
// Un écart de 15 ans vers l'an 1900 compte autant qu'un écart de 400 ans dans l'Antiquité.
function ecart(a, b) {
  const e = Math.abs(a.an - b.an), pas = Math.max(15, (2030 - b.an) * 0.08);
  return e < pas ? 1e6 - e : e;
}

/** Cinq fiches d'un même genre, aux réponses et aux définitions toutes différentes. */
export function paires(fiches, memoire, auj, nombre = 5, hasard = Math.random) {
  const possibles = fiches.filter((f) => !f.faux && f.force == null);
  const genre = (f) => f.th + (f.an != null ? '-an' : '');
  const genres = {};
  for (const f of possibles) (genres[genre(f)] ??= []).push(f);
  const assez = Object.values(genres).filter((g) => g.length >= 4);
  if (!assez.length) return [];
  const g = assez[Math.floor(hasard() * assez.length)], pris = [];
  for (const f of choisir(g, memoire, auj, g.length, hasard)) {
    if (pris.some((p) => reponse(p) === reponse(f) || p.s === f.s)) continue;
    pris.push(f);
    if (pris.length === nombre) break;
  }
  return pris;
}

/** Le mot à composer : la forme exacte dans la phrase, sinon la réponse elle-même. */
export function mot(f) {
  const m = f.ex?.match(/^(.*)\{(.+)\}(.*)$/);
  return m ? { avant: m[1], mot: m[2], apres: m[3] } : { avant: '', mot: f.t, apres: '' };
}
/** Compare une saisie : casse, accents, apostrophes et espaces ne comptent pas. */
export const saisie = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘`]/g, "'").replace(/[\s-]+/g, ' ').trim();
export const estLettre = (c) => /[\p{L}\p{N}]/u.test(c);
export const composable = (f) => f.th === 'anglais' && f.an == null;

// --- Carte météo : une dépression et un anticyclone, x vers l'est, y vers le sud (comme l'écran) ---

export function creerCarte(hasard = Math.random, sud = false) {
  const gauche = hasard() < 0.5, h = () => (hasard() - 0.5) * 0.12;
  const bas = { x: (gauche ? 0.28 : 0.72) + h(), y: 0.4 + h() * 2, a: -26, r: 0.2 + hasard() * 0.05 };
  const haut = { x: (gauche ? 0.74 : 0.26) + h(), y: 0.6 + h() * 2, a: 20, r: 0.24 + hasard() * 0.06 };
  return { bas, haut, sud };
}
export function pressionEn(c, x, y) {
  let p = 1013;
  for (const s of [c.bas, c.haut]) p += s.a * Math.exp(-((x - s.x) ** 2 + (y - s.y) ** 2) / (2 * s.r ** 2));
  return p;
}
export function gradient(c, x, y) {
  const e = 1e-4;
  return [(pressionEn(c, x + e, y) - pressionEn(c, x - e, y)) / (2 * e), (pressionEn(c, x, y + e) - pressionEn(c, x, y - e)) / (2 * e)];
}
/** Direction vers laquelle souffle le vent (radians, sens écran), dévié de 25° vers les basses pressions. */
export function ventEn(c, x, y) {
  const [gx, gy] = gradient(c, x, y), versBas = Math.atan2(-gy, -gx);
  // Hémisphère nord : la basse pression est à gauche du vent ; à l'écran (y vers le bas), +90° tourne à droite.
  return versBas + (c.sud ? -1 : 1) * (Math.PI / 2 - (25 * Math.PI) / 180);
}
export const forceEn = (c, x, y) => Math.hypot(...gradient(c, x, y));

/** Point où la réponse ne dépend que d'un centre, à bonne distance. `centre` : 'bas' ou 'haut'. */
export function pointAutour(c, centre, hasard = Math.random) {
  const s = c[centre];
  let mieux = null;
  for (let i = 0; i < 150; i++) {
    const a = hasard() * 2 * Math.PI, d = s.r * (0.95 + hasard() * 0.4), x = s.x + d * Math.cos(a), y = s.y + d * Math.sin(a);
    if (x < 0.2 || x > 0.8 || y < 0.2 || y > 0.8) continue; // place pour les flèches
    const [gx, gy] = gradient(c, x, y), n = Math.hypot(gx, gy), signe = centre === 'bas' ? 1 : -1;
    const net = (signe * (gx * Math.cos(a) + gy * Math.sin(a))) / n;
    if (!mieux || net > mieux.net) mieux = { x, y, net };
    if (net > 0.97) break;
  }
  return mieux;
}
/** Trois points dont le premier rang est net : le plus fort a au moins 1,6 fois le gradient des autres. */
export function troisPoints(c, hasard = Math.random) {
  for (let essai = 0; essai < 400; essai++) {
    const pts = Array.from({ length: 3 }, () => ({ x: 0.12 + hasard() * 0.76, y: 0.14 + hasard() * 0.72 }));
    if (pts.some((p, i) => pts.some((q, j) => j < i && Math.hypot(p.x - q.x, p.y - q.y) < 0.25))) continue;
    if (pts.some((p) => [c.bas, c.haut].some((s) => Math.hypot(p.x - s.x, p.y - s.y) < 0.11))) continue;
    const f = pts.map((p) => forceEn(c, p.x, p.y)), max = Math.max(...f), bon = f.indexOf(max);
    if (f.every((v, i) => i === bon || max > 1.6 * v)) return { pts, bon };
  }
  return null;
}
/** Segments d'isobare au niveau `p` (marching squares) dans un carré unité. */
export function isobare(c, p, n = 56) {
  const v = [], seg = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push(pressionEn(c, i / n, j / n) - p);
  const at = (i, j) => v[j * (n + 1) + i];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = at(i, j), b = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1), pts = [];
    if (a > 0 !== b > 0) pts.push([i + a / (a - b), j]);
    if (b > 0 !== d > 0) pts.push([i + 1, j + b / (b - d)]);
    if (e > 0 !== d > 0) pts.push([i + e / (e - d), j + 1]);
    if (a > 0 !== e > 0) pts.push([i, j + a / (a - e)]);
    for (let k = 0; k + 1 < pts.length; k += 2) seg.push([pts[k], pts[k + 1]].map(([x, y]) => [x / n, y / n]));
  }
  return seg;
}

/** Barbules d'un vent en nœuds (multiple de 5) : fanions de 50, grandes de 10, petite de 5. */
export const barbules = (v) => ({ fanions: Math.floor(v / 50), grandes: Math.floor((v % 50) / 10), petites: (v % 10) / 5 });
export const CAPS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];

/** Programme du jour : les six jeux dans un ordre stable, qui change chaque jour. */
export function programme(auj) {
  let g = auj * 7919 + 13;
  const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  h(); h();
  return melanger(['souffle', 'isobares', 'mot', 'frise', 'paires', 'rafale'], h);
}
/** Jours d'affilée avec au moins une partie ; aujourd'hui peut être encore à jouer. */
export function serie(jours, auj) {
  let d = jours[auj] ? auj : auj - 1, n = 0;
  while (jours[d]) { n++; d--; }
  return n;
}
