// Édition libre : points déplacés, pinces pivotées et découpes, notés comme des écarts au tracé.
// Une mesure changée retrace donc le vêtement et garde ce qu'on y a dessiné.
import { aire, appliquer, boite, croiser, decaler, dist, lerp, longueur, pivot, pointA, unitaire } from './geom.js';
import { chapeau, contourCoupe, enBas, fmt, maille, manteau } from './jupe.js';
import { zonesDe } from './pincer.js';

const BORDS = {
  corsage: ['encolure', 'epaule', 'emmanchure', 'cote', 'taille'], long: ['encolure', 'epaule', 'emmanchure', 'cote', 'ourlet'],
  jupe: ['taille', 'cote', 'ourlet'], jambe: ['taille', 'cote', 'ourlet', 'entrejambe', 'fourche'],
  // Pièces rapportées. Leurs bords cousus à l'encolure sont verrouillés : ils n'apparaissent pas ici.
  manche: ['teteDos', 'teteDevant', 'dessous', 'ourlet', 'dessousDos', 'saignee', 'coude'], col: ['exterieur', 'dehors', 'pointe', 'tour', 'bout', 'fond', 'visage'], pied: ['haut'], revers: ['bord', 'cran'],
};
const FORMES = ['manche', 'col', 'pied', 'revers'];
export const estForme = (zone) => FORMES.includes(zone);
const REPERES = ['milieu', 'taille', 'hanche', 'genou', 'devant', 'epaule', 'dos'];
export const MAX_POINTS = 60, MAX_DECOUPES = 6, ECART = 40;
const fixe = (nom) => nom === 'milieu' || nom === 'fente';
const de = (q, nom) => q.bords.find((b) => b.nom === nom);
const total = (b) => b.segs.reduce((s, t) => s + longueur(t), 0);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

/** Garde ce qui a un sens pour ce vêtement. */
export function nettoyerLibre(l, vetement) {
  const zones = [...zonesDe(vetement), ...(enBas(vetement) ? [] : FORMES)], liste = (t) => (Array.isArray(t) ? t : []).filter((o) => o && zones.includes(o.zone)), dos = (o) => o.dos === true && (!estForme(o.zone) || (o.zone === 'manche' && manteau({ vetement }))), // le dessous d'une manche tailleur compte comme un dos
    vus = new Set(), nombre = Number.isFinite;
  const lieu = (o, zone, milieu) => (o && (BORDS[zone].includes(o.bord) || (milieu && o.bord === 'milieu')) && nombre(o.t) ? { bord: o.bord, t: borne(o.t, 0, 1) } : null);
  return {
    points: liste(l?.points).filter((o) => BORDS[o.zone].includes(o.bord) && (REPERES.includes(o.n) || (nombre(o.n) && o.n >= 0 && o.n <= 1)) && nombre(o.dx) && nombre(o.dy))
      .map((o) => ({ zone: o.zone, dos: dos(o), bord: o.bord, n: o.n, dx: borne(o.dx, -ECART, ECART), dy: borne(o.dy, -ECART, ECART) }))
      .filter((o) => { const k = cleDe(o); return !vus.has(k) && vus.add(k); }).slice(0, MAX_POINTS),
    pinces: liste(l?.pinces).filter((o) => !estForme(o.zone) && BORDS[o.zone].includes(o.de) && Number.isInteger(o.i) && o.i >= 0 && o.i < 4)
      .map((o) => ({ zone: o.zone, dos: o.dos === true, de: o.de, i: o.i, ...(lieu(o, o.zone) ?? {}), dl: nombre(o.dl) ? borne(o.dl, -20, 20) : 0 }))
      .filter((o, i, t) => t.findIndex((u) => u.zone === o.zone && u.dos === o.dos && u.de === o.de && u.i === o.i) === i).slice(0, 12),
    decoupes: liste(l?.decoupes).filter((o) => o.zone === 'manche' || !estForme(o.zone)).map((o) => ({ zone: o.zone, dos: dos(o), a: lieu(o.a, o.zone, true), b: lieu(o.b, o.zone, true), dx: nombre(o.dx) ? borne(o.dx, -ECART, ECART) : 0, dy: nombre(o.dy) ? borne(o.dy, -ECART, ECART) : 0 }))
      .filter((o) => o.a && o.b).slice(0, MAX_DECOUPES),
  };
}
export const cleDe = (o) => [o.zone, o.dos ? 'dos' : 'devant', o.bord, o.n].join('.');
export const vide = (l) => !l || !(l.points.some((o) => o.dx || o.dy) || l.pinces.length || l.decoupes.length);

// ---- Points ----

/** Fraction du bord la plus proche d'un point, pinces non comprises, et distance. */
export function lireSur(b, p) {
  const l = total(b);
  let s = 0, best = { t: 0, d: Infinity };
  for (const seg of b.segs) for (let i = 1; i < seg.length; i++) {
    const a = seg[i - 1], c = seg[i], q = dist(a, c), f = q ? borne(((p[0] - a[0]) * (c[0] - a[0]) + (p[1] - a[1]) * (c[1] - a[1])) / q / q, 0, 1) : 0, d = dist(p, lerp(a, c, f));
    if (d < best.d) best = { t: (s + q * f) / l, d };
    s += q;
  }
  return best;
}
export function lieuSur(b, t) {
  let s = t * total(b);
  for (const seg of b.segs) { const l = longueur(seg); if (s <= l + 1e-9) return pointA(seg, s); s -= l; }
  return [...b.segs.at(-1).at(-1)];
}

const COINS = {
  encolure: 'Encolure, milieu', epaule: 'Encolure, épaule', emmanchure: 'Pointe d’épaule', entrejambe: 'Bas, entrejambe', fourche: 'Pointe de fourche',
  cote: { corsage: 'Dessous de bras', long: 'Dessous de bras', jupe: 'Taille, côté', jambe: 'Taille, côté' }, taille: { corsage: 'Taille, côté', jupe: 'Taille, milieu', jambe: 'Taille, milieu' }, ourlet: 'Bas, côté',
};
const NOMS = {
  manche: { teteDos: ['Dessous de bras, dos', 'Tête, dos'], teteDevant: ['Haut de la tête', 'Tête, devant'], dessous: ['Dessous de bras, devant', 'Coude, devant'], ourlet: ['Bas, devant', 'Bas de manche'], dessousDos: ['Bas, dos', 'Coude, dos'] },
  dessus: { teteDos: ['Haut de la couture dos', 'Tête, dos'], teteDevant: ['Haut de la tête', 'Tête, devant'], saignee: ['Haut de la couture devant', 'Pli du coude'], ourlet: ['Bas, devant', 'Bas de manche'], coude: ['Bas, dos', 'Coude'] },
  sous: { teteDevant: ['Haut de la couture devant', 'Dessous de bras, devant'], teteDos: ['Dessous de bras', 'Dessous de bras, dos'], coude: ['Haut de la couture dos', 'Coude'], ourlet: ['Bas, dos', 'Bas de manche'], saignee: ['Bas, devant', 'Pli du coude'] },
  col: { exterieur: ['', 'Bord du col'], dehors: ['Milieu dos', 'Bord du col'], pointe: ['Pointe du col', 'Bord de la pointe'], tour: ['Milieu dos', 'Bord du col'], bout: ['Pointe du col', 'Bord de la pointe'], fond: ['Haut du visage', 'Dessus de la tête'], visage: ['', 'Bord du visage'] },
  pied: { haut: ['Milieu dos', 'Bord du col'] }, revers: { bord: ['', 'Bord du revers'], cran: ['Pointe du revers', 'Cran'] },
};
const BORD = { encolure: 'Encolure', epaule: 'Épaule', emmanchure: 'Emmanchure', cote: 'Côté', taille: 'Taille', ourlet: 'Ourlet', entrejambe: 'Entrejambe', fourche: 'Fourche', milieu: 'Milieu', teteDos: 'Tête dos', teteDevant: 'Tête devant', dessous: 'Dessous devant', dessousDos: 'Dessous dos', saignee: 'Couture devant', coude: 'Couture dos', exterieur: 'Bord du col', dehors: 'Bord du col', tour: 'Bord du col', pointe: 'Pointe', bout: 'Pointe', haut: 'Bord du col', bord: 'Bord du revers', cran: 'Cran', fond: 'Arrière', visage: 'Bord du visage' };
export const nomBord = (b) => BORD[b] ?? b;

/** Points d'une demi-pièce qu'on peut tirer : coins, repères du tracé et points ajoutés. */
export function pointsDe(q, p, points = []) {
  if (estForme(q.zone)) return pointsForme(q, points);
  const l = [], fige = manteau(p) && !q.dos, tailleur = p.col === 'tailleur';
  q.bords.forEach((b, i) => {
    if (fixe(b.nom)) return;
    const suite = q.bords[i + 1], coin = COINS[b.nom], axe = !i && fixe(q.bords.at(-1).nom);
    // Le revers et la croisure d'un manteau partent de l'encolure et du milieu devant : ces points restent ceux du tracé.
    const garde = (n) => fige && ((b.nom === 'encolure' && (tailleur || n === 0)) || (b.nom === 'epaule' && n === 0 && tailleur) || (b.nom === 'ourlet' && n === 1));
    const dire = (n, t, nom, plus) => { if (!garde(n)) l.push({ zone: q.zone, dos: q.dos, bord: b.nom, n, t, nom, p: lieuSur(b, t), ...plus }); };
    dire(0, 0, typeof coin === 'string' ? coin : coin[q.zone], { coin: true, axe });
    for (const [n, t] of reperesDe(q, b)) dire(n, t, n === 'milieu' ? BORD[b.nom] : `${BORD[b.nom]}, ${{ taille: 'taille', hanche: 'hanches', genou: 'genou' }[n]}`, { courbe: true });
    for (const o of points) if (o.zone === q.zone && o.dos === q.dos && o.bord === b.nom && typeof o.n === 'number' && o.n > 0 && o.n < 1) dire(o.n, o.n, `${BORD[b.nom]}, point ajouté`, { ajoute: true });
    if (suite && fixe(suite.nom)) dire(1, 1, `${b.nom === 'taille' ? 'Taille' : 'Bas'}, milieu`, { coin: true, axe: true });
  });
  return l;
}
/** Points d'une manche, d'un col ou d'un revers : rien ne se tire sur un bord cousu à l'encolure. */
function pointsForme(q, points) {
  const l = [], n = q.bords.length, noms = NOMS[q.dos ? 'sous' : de(q, 'saignee') ? 'dessus' : q.zone];
  q.bords.forEach((b, i) => {
    if (fixe(b.nom) || b.verrou) return;
    const avant = q.bords[(i + n - 1) % n], suite = q.bords[(i + 1) % n], [coin, courbe] = noms[b.nom], dire = (k, t, nom, plus) => l.push({ zone: q.zone, dos: q.dos, bord: b.nom, n: k, t, nom, p: lieuSur(b, t), ...plus });
    if (!avant.verrou) dire(0, 0, coin, { coin: true, axe: fixe(avant.nom) });
    for (const [k, t] of b.reperes ?? []) dire(k, t, k === 'milieu' ? courbe : `${courbe}, ${{ devant: 'devant', epaule: 'épaule', dos: 'arrière' }[k]}`, { courbe: true });
    for (const o of points) if (o.zone === q.zone && o.dos === q.dos && o.bord === b.nom && typeof o.n === 'number' && o.n > 0 && o.n < 1) dire(o.n, o.n, `${BORD[b.nom]}, point ajouté`, { ajoute: true });
    if (fixe(suite.nom)) dire(1, 1, 'Milieu dos', { coin: true, axe: true });
  });
  return l;
}
/** Repères courbes d'un bord : [nom, fraction]. Ils tiennent la ligne en place quand on tire ses voisins. */
function reperesDe(q, b) {
  if (b.reperes) return b.reperes;
  const r = [], a = (n, p) => { if (!p) return; const { t, d } = lireSur(b, p); if (d < 1.5 && t > 0.06 && t < 0.94 && r.every((o) => Math.abs(o[1] - t) > 0.06)) r.push([n, t]); };
  if (['encolure', 'emmanchure', 'ourlet', 'fourche'].includes(b.nom)) r.push(['milieu', 0.5]);
  if (b.nom === 'cote') { if (q.zone === 'long') a('taille', q.S); a('hanche', q.hancheCote); }
  if (q.yG && ['cote', 'entrejambe'].includes(b.nom)) { const s = b.segs.flat(), i = s.findIndex((v, k) => k && (s[k - 1][1] - q.yG) * (v[1] - q.yG) <= 0); if (i > 0) a('genou', s[i]); }
  return r.sort((u, v) => u[1] - v[1]);
}

/** Interpolation souple, sans dépassement, entre des points (t, v). */
function souple(ts, vs, plats = []) {
  const n = ts.length, h = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { h.push(ts[i + 1] - ts[i] || 1e-9); d.push((vs[i + 1] - vs[i]) / h[i]); }
  for (let i = 0; i < n; i++) {
    if (!i) m.push(d[0]); else if (i === n - 1) m.push(d[n - 2]);
    else m.push(d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]));
  }
  if (plats[0]) m[0] = 0;
  if (plats[1]) m[n - 1] = 0;
  return (t) => {
    let i = 0;
    while (i < n - 2 && t > ts[i + 1]) i++;
    const u = borne((t - ts[i]) / h[i], 0, 1), v = u * u, w = v * u;
    return (2 * w - 3 * v + 1) * vs[i] + (w - 2 * v + u) * h[i] * m[i] + (3 * v - 2 * w) * vs[i + 1] + (w - v) * h[i] * m[i + 1];
  };
}
const dense = (s) => s.flatMap((q, i) => { if (!i) return [q]; const n = Math.max(1, Math.ceil(dist(s[i - 1], q))); return Array.from({ length: n }, (_, k) => lerp(s[i - 1], q, (k + 1) / n)); });

const mesurer = (o) => ({ ...o, longueur: dist(o.A, o.T), profondeur: dist(o.A, o.B) });
/** Pince dont l'ouverture a bougé : la pointe se remet à égale distance des deux bords. */
function redresser(o, segs, k, dl = 0) {
  const A = segs[k].at(-1), B = segs[k + 1][0], M = lerp(A, B, 0.5), u = unitaire(A, B), n = [-u[1], u[0]], s = (o.T[0] - M[0]) * n[0] + (o.T[1] - M[1]) * n[1], h = Math.sign(s) * Math.max(3, Math.abs(s) + dl), T = [M[0] + n[0] * h, M[1] + n[1] * h];
  const c = chapeau(A, B, T, segs[k].at(-3) ?? segs[k][0]), cap = dist(c, M) < Math.max(1.5, dist(A, B)) ? c : M;
  return mesurer({ ...o, A, B, T, cap });
}

/** Le haut d'une tête de manche reste rond, comme le creux d'un dessous de manche : le tissu y arrive à plat des deux côtés. */
const PLATS = [['teteDevant', 'teteDos'], ['teteDos', 'teteDevant']];
function deplacer(q, points) {
  const par = new Map(points.filter((o) => o.zone === q.zone && o.dos === q.dos).map((o) => [o.bord + '.' + o.n, o]));
  if (!par.size) return;
  const platsDe = (b) => PLATS[+(q.zone === 'manche' && q.dos)].map((nom) => b.nom === nom), axe = (o, oui) => (oui ? { dx: 0, dy: o.dy } : o), rien = { dx: 0, dy: 0 }, n = q.bords.length, plan = q.bords.map((b, i) => {
    if (fixe(b.nom) || b.verrou) return null;
    const suite = q.bords[(i + 1) % n], avant = q.bords[(i + n - 1) % n], debut = avant.verrou ? rien : axe(par.get(b.nom + '.0') ?? rien, fixe(avant.nom)), fin = suite.verrou ? rien : fixe(suite.nom) ? axe(par.get(b.nom + '.1') ?? rien, true) : axe(par.get(suite.nom + '.0') ?? rien, false);
    const reperes = reperesDe(q, b), ranger = (l) => l.sort((u, v) => u[0] - v[0]).filter((o, k, t) => !k || o[0] - t[k - 1][0] > 1e-4), courbure = par.get(b.nom + '.milieu');
    const noeuds = ranger([[0, debut], ...reperes.filter(([k]) => k !== 'milieu').map(([k, t]) => [t, par.get(b.nom + '.' + k) ?? rien]), [1, fin], ...[...par.values()].filter((o) => o.bord === b.nom && typeof o.n === 'number' && o.n > 0 && o.n < 1).map((o) => [o.n, o])]);
    if (!courbure || !reperes.some(([k]) => k === 'milieu')) return noeuds;
    // Le creux d'une courbe accompagne ses bouts, puis s'écarte de ce qu'on a tiré.
    const suit = (c) => souple(noeuds.map((o) => o[0]), noeuds.map((o) => o[1][c]), platsDe(b))(0.5);
    return ranger([[0.5, { dx: suit('dx') + courbure.dx, dy: suit('dy') + courbure.dy }], ...noeuds.filter((o) => Math.abs(o[0] - 0.5) > 0.02)]);
  });
  q.bords.forEach((b, i) => {
    if (!plan[i] || plan[i].every(([, o]) => !o.dx && !o.dy)) return;
    const ts = plan[i].map((o) => o[0]), X = souple(ts, plan[i].map((o) => o[1].dx), platsDe(b)), Y = souple(ts, plan[i].map((o) => o[1].dy), platsDe(b)), l = total(b);
    b.ecart = (t) => [X(t), Y(t)];
    b.reperes = reperesDe(q, b);
    const suivre = (v) => { const { t } = lireSur(b, v); return [v[0] + X(t), v[1] + Y(t)]; };
    if (b.nom === 'cote') { if (q.hancheCote) q.hancheCote = suivre(q.hancheCote); if (q.S) q.S = suivre(q.S); }
    let s = 0;
    b.segs = b.segs.map((seg) => { const pts = ts.length > 2 ? dense(seg) : seg; return pts.map((v, k) => { if (k) s += dist(pts[k - 1], v); const t = Math.min(1, s / l); return [v[0] + X(t), v[1] + Y(t)]; }); });
    b.pinces = (b.pinces ?? []).map((o, k) => o && redresser(o, b.segs, k));
  });
}

// ---- Pinces ----

/** Toutes les pinces d'une demi-pièce, avec leur nom d'origine (bord et rang dans le tracé). */
export const pincesDe = (q) => q.bords.flatMap((b) => (b.pinces ?? []).flatMap((o, k) => {
  if (!o) return [];
  const l = total(b), s = b.segs.slice(0, k + 1).reduce((t, g) => t + longueur(g), 0);
  return [{ ...o, bord: b.nom, k, t: s / l, longueurBord: l }];
}));

/** Bords où une pince peut s'ouvrir sur ce vêtement. */
export function bordsPince(q, p) {
  if (q.zone === 'jupe' || q.zone === 'jambe') return ['taille'];
  if (manteau(p)) return ['emmanchure', 'cote'];
  return [...(p.col === 'sans' && !maille(p) ? ['encolure'] : []), 'epaule', 'emmanchure', 'cote', ...(q.zone === 'corsage' ? ['taille'] : [])];
}

/**
 * Pivote une pince autour de sa pointe : elle se ferme là où elle était et s'ouvre ailleurs.
 * Seul le morceau compris entre les deux endroits tourne ; le milieu ne bouge jamais.
 */
function pivoter(q, src, cible) {
  const bs = q.bords.findIndex((b) => b.pinces?.includes(src)), bt = q.bords.findIndex((b) => b.nom === cible.bord), S = q.bords[bs], D = q.bords[bt], T = src.T;
  const ks = S.pinces.indexOf(src), l = total(D), s = cible.t * l;
  let reste = s, kt = 0;
  while (kt < D.segs.length - 1 && reste > longueur(D.segs[kt])) reste -= longueur(D.segs[kt++]);
  if (reste < 0.8 && kt === 0 || s > l - 0.8) return false;
  const ouvre = { cle: src.cle, T, neuve: true };
  // On ouvre d'abord une fente sans largeur à l'endroit choisi.
  const seg = D.segs[kt], [g, d] = (() => { let r = reste; const a = [seg[0]]; for (let i = 1; i < seg.length; i++) { const e = dist(seg[i - 1], seg[i]); if (r <= e) { const X = lerp(seg[i - 1], seg[i], e ? r / e : 0); if (dist(X, a.at(-1)) > 1e-6) a.push(X); return [a, dist(X, seg[i]) > 1e-6 ? [X, ...seg.slice(i)] : seg.slice(i)]; } r -= e; a.push(seg[i]); } return [a, [seg.at(-1)]]; })();
  if (g.length < 2 || d.length < 2) return false;
  D.pinces = Array.from({ length: D.segs.length - 1 }, (_, i) => D.pinces?.[i] ?? null);
  D.segs.splice(kt, 1, g, d); D.pinces.splice(kt, 0, ouvre);
  const k0 = S === D && kt <= ks ? ks + 1 : ks, avant = bt < bs || (S === D && kt <= ks); // l'ouverture vient avant la pince
  const [i0, j0, i1, j1] = avant ? [bt, kt + 1, bs, k0] : [bs, k0 + 1, bt, kt]; // du segment (i0, j0) au segment (i1, j1)
  const A = S.segs[k0].at(-1), B = S.segs[k0 + 1][0], angle = (a, b) => Math.atan2((a[0] - T[0]) * (b[1] - T[1]) - (a[1] - T[1]) * (b[0] - T[0]), (a[0] - T[0]) * (b[0] - T[0]) + (a[1] - T[1]) * (b[1] - T[1]));
  const M = pivot(T, -(avant ? angle(A, B) : angle(B, A))), tourne = (v) => appliquer(M, v);
  for (let i = i0; i <= i1; i++) {
    const b = q.bords[i], a = i === i0 ? j0 : 0, z = i === i1 ? j1 : b.segs.length - 1;
    for (let j = a; j <= z; j++) b.segs[j] = b.segs[j].map(tourne);
    for (let j = a; j < z; j++) if (b.pinces?.[j]) b.pinces[j] = { ...b.pinces[j], A: tourne(b.pinces[j].A), B: tourne(b.pinces[j].B), T: tourne(b.pinces[j].T), cap: tourne(b.pinces[j].cap) };
    if (b.nom === 'cote') for (const k of ['hancheCote', 'S']) if (q[k] && (q.zone !== 'long' || !avant)) q[k] = tourne(q[k]);
  }
  // L'ancienne pince est fermée : ses deux bords se rejoignent.
  S.segs.splice(k0, 2, [...S.segs[k0], ...S.segs[k0 + 1].slice(1)]); S.pinces.splice(k0, 1);
  const k = D.pinces.indexOf(ouvre);
  D.pinces[k] = redresser(ouvre, D.segs, k);
  return D.pinces[k];
}

// ---- Ensemble ----

/** Contour cousu, pinces ouvertes comprises. */
export const contourDe = (q) => q.bords.flatMap((b) => b.segs.flatMap((s, i) => (b.pinces?.[i] ? [...s, b.pinces[i].T] : s))).filter((v, i, t) => dist(v, t[(i + 1) % t.length]) > 1e-6);
/** Le contour est-il simple, du bon côté du milieu et à l'endroit ? */
function sain(q) {
  const c = contourDe(q), n = c.length, o = (a, b, d) => (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
  if (!c.flat().every(Number.isFinite) || aire(c) < (estForme(q.zone) ? 12 : 60) || (!['jambe', 'manche', 'revers'].includes(q.zone) && q.bords.some((b) => b.nom === 'milieu') && c.some((v) => v[0] < -0.02))) return false;
  for (let i = 0; i < n; i++) {
    const a = c[i], b = c[(i + 1) % n], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (let j = i + 2; j < n; j++) {
      if (!i && j === n - 1) continue;
      const d = c[j], e = c[(j + 1) % n];
      if (Math.max(d[0], e[0]) < x0 || Math.min(d[0], e[0]) > x1 || Math.max(d[1], e[1]) < y0 || Math.min(d[1], e[1]) > y1) continue;
      if (o(a, b, d) * o(a, b, e) < 0 && o(d, e, a) * o(d, e, b) < 0) return false;
    }
  }
  return q.bords.every((b) => fixe(b.nom) || b.verrou || total(b) > (q.zone === 'manche' ? 0.8 : 1.5)) && pincesDe(q).every((d) => d.t * d.longueurBord > 0.7 && (1 - d.t) * d.longueurBord > 0.7 && d.longueur > 2.5);
}

/** Remet d'accord les cotes que lisent les manches, le col, la ceinture et la 3D. */
function accorder(q, p) {
  if (estForme(q.zone)) {
    const n = q.bords.length;
    q.modifie = true;
    q.bords.forEach((b, i) => { if (b.nom === 'milieu') b.segs = [[[...q.bords[(i + n - 1) % n].segs.at(-1).at(-1)], [...q.bords[(i + 1) % n].segs[0][0]]]]; });
    return;
  }
  const deb = (nom) => de(q, nom).segs[0][0];
  const haut = q.bords[0].segs[0][0], bas = de(q, q.zone === 'corsage' ? 'taille' : 'ourlet').segs.at(-1).at(-1), fente = de(q, 'fente');
  if (q.zone !== 'jambe') {
    const pied = fente ? [0, bas[1] - (p.fente ?? 0)] : [...bas];
    if (fente) fente.segs = [[[...bas], pied]];
    de(q, 'milieu').segs = [[pied, [...haut]]];
  }
  if (q.zone === 'corsage' || q.zone === 'long') Object.assign(q, { haut: deb('epaule'), tip: deb('emmanchure'), P: deb('cote'), yMilieu: haut[1] });
  if (q.zone === 'corsage') q.S = deb('taille');
  if (q.zone === 'corsage') q.longTaille = total(de(q, 'taille'));
  if (de(q, 'ourlet') && q.ourlet) q.ourlet = [...de(q, 'ourlet').segs[0]].reverse();
  if (q.zone === 'jupe') {
    const t = de(q, 'taille');
    Object.assign(q, { taille: t.segs, pinces: (t.pinces ?? []).filter(Boolean), cote: de(q, 'cote').segs[0], milieu: [[...haut], [...bas]] });
    if (q.fronce) { q.largeTaille = total(t); q.fronce = q.largeTaille / q.longTaille; } else q.longTaille = total(t);
  }
  if (q.zone === 'jambe') Object.assign(q, { longTaille: total(de(q, 'taille')), pinces: (de(q, 'taille').pinces ?? []).filter(Boolean), milieu: [...haut], cuisse: q.cuisse, longueurs: { cote: total(de(q, 'cote')), entrejambe: total(de(q, 'entrejambe')) } });
}

const copier = (q) => ({ ...q, bords: q.bords.map((b) => ({ ...b, segs: b.segs.map((s) => s.map((v) => [...v])), pinces: b.pinces ? [...b.pinces] : undefined })) });

/** Applique points et pinces à des demi-pièces tout juste tracées. Une pièce que le dessin rendrait incousable garde son tracé et le signale. */
export function modifier(demis, p) {
  for (const q of demis) {
    for (const b of q.bords) if (b.pinces) b.pinces = b.pinces.map((o, i) => o && { ...o, cle: `${b.nom}.${i}` });
    const { points = [], pinces = [] } = p.libre ?? {}, moi = (o) => o.zone === q.zone && o.dos === q.dos;
    if (!points.some(moi) && !pinces.some(moi)) { if (['jupe', 'jambe'].includes(q.zone)) q.pinces = (de(q, 'taille').pinces ?? []).filter(Boolean); continue; }
    const c = copier(q), permis = bordsPince(q, p);
    let ok = true;
    for (const o of pinces.filter(moi)) {
      const src = pincesDe(c).find((d) => d.cle === `${o.de}.${o.i}`), b = src && de(c, src.bord);
      if (!src) continue;
      let k = src.k;
      if (o.bord && permis.includes(o.bord) && !(o.bord === src.bord && Math.abs(o.t - src.t) * src.longueurBord < 0.3)) {
        const neuve = pivoter(c, b.pinces[k], o);
        if (!neuve) { ok = false; break; }
      }
      const d = pincesDe(c).find((e) => e.cle === src.cle), bord = de(c, d.bord);
      k = d.k;
      if (o.dl) bord.pinces[k] = redresser(bord.pinces[k], bord.segs, k, o.dl);
    }
    if (ok) { deplacer(c, points); accorder(c, p); ok = sain(c); }
    if (ok) Object.assign(q, c); else q.refus = true;
  }
}

/** Le haut et le bas se rejoignent à la taille : une jupe froncée se resserre sur le corsage tel qu'il est dessiné. */
export function accorderTaille(hauts, bas) {
  bas.forEach((q, i) => { if (q.fronce) { q.longTaille = hauts[i].longTaille; q.fronce = q.largeTaille / q.longTaille; } });
}

/** Points liés : ceux qui tombent sur la même couture dans les autres pièces. */
export function lies(o, demis) {
  if (o.zone === 'manche' && demis.some((q) => q.zone === 'manche' && q.dos)) {
    // Manche tailleur : dessus et dessous se cousent devant et dos, et se regardent en miroir.
    const coin = { 'false.teteDos.0': 'coude', 'false.saignee.0': 'teteDevant', 'false.ourlet.0': 'saignee', 'false.coude.0': 'ourlet', 'true.coude.0': 'teteDos', 'true.teteDevant.0': 'saignee', 'true.saignee.0': 'ourlet', 'true.ourlet.0': 'coude' }[`${!!o.dos}.${o.bord}.${o.n}`];
    if (coin) return [{ zone: 'manche', dos: !o.dos, bord: coin, n: 0, miroir: true }];
    return ['saignee', 'coude'].includes(o.bord) ? [{ zone: 'manche', dos: !o.dos, bord: o.bord, n: typeof o.n === 'number' ? Math.round((1 - o.n) * 1000) / 1000 : o.n, miroir: true }] : [];
  }
  if (estForme(o.zone)) {
    // Dessous de manche : le devant et le dos se cousent ensemble et se regardent en miroir.
    const r = o.zone === 'manche' && { 'teteDos.0': ['dessous', 0], 'dessous.0': ['teteDos', 0], 'ourlet.0': ['dessousDos', 0], 'dessousDos.0': ['ourlet', 0] }[`${o.bord}.${o.n}`];
    if (r) return [{ zone: 'manche', dos: false, bord: r[0], n: r[1], miroir: true }];
    const autre = o.zone === 'manche' && { dessous: 'dessousDos', dessousDos: 'dessous' }[o.bord];
    return autre ? [{ zone: 'manche', dos: false, bord: autre, n: typeof o.n === 'number' ? Math.round((1 - o.n) * 1000) / 1000 : o.n, miroir: true }] : [];
  }
  const ailleurs = (zone, dos, bord, n) => ({ zone, dos, bord, n }), a = demis.map((q) => q.zone), l = [];
  const partage = { corsage: ['epaule', 'cote'], long: ['epaule', 'cote'], jupe: ['cote'], jambe: ['cote', 'entrejambe'] }[o.zone];
  const coin = { emmanchure: o.n === 0, ourlet: o.n === 0, fourche: o.n === 0, taille: o.n === 0 && o.zone === 'corsage' }[o.bord];
  const miroir = partage.includes(o.bord) || coin;
  if (miroir) l.push(ailleurs(o.zone, !o.dos, o.bord, o.n));
  if (a.includes('corsage')) {
    if (o.zone === 'corsage' && o.bord === 'taille' && o.n === 0) for (const dos of [false, true]) l.push(ailleurs('jupe', dos, 'cote', 0));
    if (o.zone === 'jupe' && o.bord === 'cote' && o.n === 0) for (const dos of [false, true]) l.push(ailleurs('corsage', dos, 'taille', 0));
    if (o.zone === 'corsage' && o.bord === 'taille' && o.n === 1) l.push(ailleurs('jupe', o.dos, 'taille', 0));
    if (o.zone === 'jupe' && o.bord === 'taille' && o.n === 0) l.push(ailleurs('corsage', o.dos, 'taille', 1));
  }
  return l;
}

/** Note un déplacement dans la liste des points, ou l'enlève quand il ne reste rien. */
export function placerPoint(points, o, dx, dy, garder = false) {
  const k = cleDe(o), reste = points.filter((q) => cleDe(q) !== k), arrondi = (v) => Math.round(v * 20) / 20;
  dx = arrondi(dx); dy = arrondi(dy);
  return dx || dy || garder || (typeof o.n === 'number' && o.n > 0 && o.n < 1) ? [...reste, { zone: o.zone, dos: o.dos, bord: o.bord, n: o.n, dx, dy }] : reste;
}

/** Coutures dont les deux côtés ne mesurent plus la même chose : [{ nom, long: 'dos' | …, ecart, ... }]. */
export function ecarts(demis, seuil = 0.3) {
  const l = [], zones = [...new Set(demis.map((q) => q.zone))], q = (zone, dos) => demis.find((d) => d.zone === zone && d.dos === dos);
  for (const zone of zones) for (const bord of { corsage: ['epaule', 'cote'], long: ['epaule', 'cote'], jupe: ['cote'], jambe: ['cote', 'entrejambe'] }[zone] ?? []) {
    const d = total(de(q(zone, true), bord)) - total(de(q(zone, false), bord));
    if (Math.abs(d) > seuil) l.push({ zone, bord, ecart: Math.abs(d), nom: { epaule: 'Épaule', cote: zones.includes('corsage') ? (zone === 'jupe' ? 'Côté du bas' : 'Côté du haut') : 'Côté', entrejambe: 'Entrejambe' }[bord], long: d > 0 ? 'dos' : 'devant' });
  }
  if (zones.includes('corsage')) for (const dos of [false, true]) {
    const j = q('jupe', dos), d = j.longTaille - q('corsage', dos).longTaille;
    if (Math.abs(d) > Math.max(seuil, 0.6)) l.push({ zone: 'jupe', bord: 'taille', dos, ecart: Math.abs(d), nom: `Taille ${dos ? 'dos' : 'devant'}`, long: d > 0 ? 'bas' : 'haut' });
  }
  return l;
}

/**
 * La manche entre-t-elle dans l'emmanchure, et le bras dans la manche ? Vérifié seulement quand elle a été dessinée.
 * signe : +1 si la longueur mesurée est trop grande, -1 si elle est trop courte ; libre : rien à égaliser d'un clic.
 */
export function ecartsManche(M, p, seuil = 0.3) {
  if (!M?.modifie) return [];
  const l = [], ballon = p.manche === 'ballon', aisance = ballon ? 1.45 : 1.05, dire = (o) => l.push({ zone: 'manche', signe: 1, ...o });
  const somme = (v) => v[0] + v[1], mesures = [[M.tete[0], M.emmanchure[0], false, ' devant'], [M.tete[1], M.emmanchure[1], true, ' dos'], [somme(M.tete), somme(M.emmanchure), undefined, '']];
  const etat = ([t, E]) => (t < E * (ballon ? 1.1 : 1) - 0.05 ? -1 : !ballon && t > E * 1.09 ? 1 : 0), cotes = mesures.slice(0, 2).map(etat);
  // Les deux moitiés ont le même défaut : une seule remarque, sur toute la tête.
  for (const m of seuil === 0 ? mesures : cotes[0] && cotes[0] === cotes[1] ? [mesures[2]] : mesures.slice(0, 2)) {
    const [t, E, dos, cote] = m, v = t - E * aisance, e = etat(m);
    if (seuil === 0) dire({ bord: 'tete', dos, ecart: Math.abs(v), signe: Math.sign(v) || 1 });
    else if (e) dire({ bord: 'tete', dos, ecart: Math.abs(v), signe: e, texte: e < 0 ? `Tête de manche${cote} trop courte de ${fmt((ballon ? 1.1 : 1) * E - t)} cm` : `Tête de manche${cote} : ${fmt(t - E)} cm à froncer` });
  }
  // Dessus et dessous d'une manche tailleur : l'embu du coude, prévu au tracé, ne compte pas.
  if (M.sous) for (const bord of ['saignee', 'coude']) {
    const d = total(de(M, bord)) - total(de(M.sous, bord)) - M.jeu[bord];
    if (Math.abs(d) > seuil || !seuil) dire({ bord, ecart: Math.abs(d), signe: Math.sign(d) || 1, texte: `Couture ${bord === 'coude' ? 'dos' : 'devant'} de la manche : ${fmt(Math.abs(d))} cm de plus ${d > 0 ? 'au dessus' : 'au dessous'}` });
  }
  const d = M.sous ? 0 : total(de(M, 'dessousDos')) - total(de(M, 'dessous'));
  if (!M.sous && (Math.abs(d) > seuil || !seuil)) dire({ bord: 'dessous', ecart: Math.abs(d), signe: Math.sign(d) || 1, texte: `Dessous de manche : ${fmt(Math.abs(d))} cm de plus ${d > 0 ? 'au dos' : 'devant'}` });
  if (!seuil) return l;
  if (M.W < p.bras + 2) dire({ bord: 'bras', libre: true, texte: `Manche trop étroite : ${fmt(M.W)} cm pour un bras de ${fmt(p.bras)} cm` });
  const bas = total(de(M, 'ourlet')) + (M.sous ? total(de(M.sous, 'ourlet')) : 0), besoin = M.poignet || M.tourBas + 2;
  if (bas < besoin) dire({ bord: 'bas', libre: true, texte: M.poignet ? `Bas de manche : ${fmt(besoin - bas)} cm de moins que le poignet` : `Bas de manche trop étroit : ${fmt(bas)} cm, il en faut ${fmt(besoin)}` });
  return l;
}

/** Point à bouger, et dans quel sens, pour rendre une couture égale : le dos suit le devant, le bas suit le haut. */
export function remede(e, demis) {
  if (e.zone === 'manche') {
    // Toute la tête : on baisse ou on remonte son sommet. Une seule moitié : on déplace son dessous de bras.
    if (e.bord === 'tete' && e.dos === undefined) return { o: { zone: 'manche', dos: false, bord: 'teteDevant', n: 0 }, u: [0, e.signe] };
    const sous = demis.find((d) => d.zone === 'manche' && d.dos);
    if (e.bord === 'tete') return { o: { zone: 'manche', dos: false, bord: e.dos ? 'teteDos' : sous ? 'saignee' : 'dessous', n: 0 }, u: [(e.dos ? 1 : -1) * e.signe, 0] };
    if (sous) { // le bas du dessous suit le dessus
      const c = de(sous, e.bord).segs[0], v = e.bord === 'coude' ? unitaire(c.at(-2), c.at(-1)) : unitaire(c[1], c[0]);
      return { o: { zone: 'manche', dos: true, bord: e.bord === 'coude' ? 'ourlet' : 'saignee', n: 0 }, u: [v[0] * e.signe, v[1] * e.signe] };
    }
    const s = de(demis.find((d) => d.zone === 'manche'), 'dessousDos').segs[0], v = unitaire(s[1], s[0]);
    return { o: { zone: 'manche', dos: false, bord: 'dessousDos', n: 0 }, u: [-v[0] * e.signe, -v[1] * e.signe] };
  }
  if (e.bord === 'taille') { const o = { zone: 'jupe', dos: e.dos, bord: 'cote', n: 0 }; return { o, u: [e.long === 'bas' ? -1 : 1, 0] }; }
  const q = demis.find((d) => d.zone === e.zone && d.dos), s = de(q, e.bord).segs.at(-1), v = unitaire(s.at(-2), s.at(-1)), k = e.long === 'dos' ? -1 : 1;
  const o = { zone: e.zone, dos: true, n: 0, bord: { epaule: 'emmanchure', cote: e.zone === 'corsage' ? 'taille' : 'ourlet', entrejambe: 'ourlet' }[e.bord] };
  if (e.bord === 'entrejambe') { const t = de(q, 'entrejambe').segs[0], w = unitaire(t[1], t[0]); return { o: { ...o, bord: 'entrejambe' }, u: [w[0] * k, w[1] * k] }; }
  return { o, u: [v[0] * k, v[1] * k] };
}

// ---- Découpes ----

export const dedans = (p, c) => { let r = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > p[1] !== c[j][1] > p[1] && p[0] < ((c[j][0] - c[i][0]) * (p[1] - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) r = !r; return r; };
const coupent = (a, b, c, d) => { const o = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
const PRISE_PINCE = 1.2; // une découpe qui arrive si près d'une pince passe par elle

/** Ligne d'une découpe sur la demi-pièce : ses bouts, les pinces qu'elle absorbe et son tracé intérieur. */
export function ligneDecoupe(q, d) {
  const bout = (e) => {
    const b = de(q, e.bord), l = total(b), pince = pincesDe(q).filter((o) => o.bord === e.bord && Math.abs(o.t - e.t) * l < PRISE_PINCE).sort((u, v) => Math.abs(u.t - e.t) - Math.abs(v.t - e.t))[0];
    return { bord: e.bord, pince, X: lieuSur(b, e.t) };
  };
  if (!de(q, d.a.bord) || !de(q, d.b.bord)) return null;
  const a = bout(d.a), b = bout(d.b), P = a.pince?.T ?? a.X, R = b.pince?.T ?? b.X;
  if (a.pince && a.pince.cle === b.pince?.cle) return null;
  const m = lerp(P, R, 0.5), C = [m[0] + 2 * d.dx, m[1] + 2 * d.dy], n = Math.max(8, Math.ceil(dist(P, R) / 1.5));
  const pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * P[0] + 2 * u * t * C[0] + t * t * R[0], u * u * P[1] + 2 * u * t * C[1] + t * t * R[1]]; });
  return { a, b, pts, milieu: [m[0] + d.dx, m[1] + d.dy] };
}

/** Coupe une pièce en deux le long d'une ligne ; null si la ligne n'y tient pas. */
export function trancher(piece, q, g, p) {
  let { pts } = g;
  const bouts = [g.a, g.b].map((e) => ({ ...e }));
  // Le milieu de la pièce n'est pas toujours celui du corps : patte ou croisure.
  bouts.forEach((e, k) => {
    if (e.bord !== 'milieu') return;
    const m = piece.bords.filter((b) => b.nom === 'milieu').flatMap((b) => b.pts), xm = m[0][0];
    if (k) pts = [...pts].reverse();
    if (xm > 0.01) { const i = pts.findIndex((v) => v[0] > xm); if (i > 0) pts = [lerp(pts[i - 1], pts[i], (xm - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])), ...pts.slice(i)]; }
    else if (xm < -0.01) pts = [[xm, pts[0][1]], ...pts];
    e.X = pts[0];
    if (k) pts = [...pts].reverse();
  });
  /** Endroit du contour où la ligne arrive : juste avant et juste après, de part et d'autre d'une pince. */
  const attache = (e) => {
    const proche = (P) => { let r = { d: Infinity }; piece.bords.forEach((b, i) => { for (let j = 1; j < b.pts.length; j++) { const u = b.pts[j - 1], v = b.pts[j], l = dist(u, v), f = l ? borne(((P[0] - u[0]) * (v[0] - u[0]) + (P[1] - u[1]) * (v[1] - u[1])) / l / l, 0, 1) : 0, d = dist(P, lerp(u, v, f)); if (d < r.d - 1e-9) r = { d, i, s: j - 1 + f, P }; } }); return r; };
    if (!e.pince) { const o = proche(e.X); return o.d < 0.06 ? [o, o] : null; }
    const o = [e.pince.A, e.pince.B].map(proche);
    return o.every((v) => v.d < 0.06) && o[0].i === o[1].i ? o : null;
  };
  // Un bout tombe hors de la pièce quand un empiècement en a pris le haut : la ligne part alors de cette couture.
  const net0 = piece.couture;
  bouts.forEach((e, k) => {
    if (e.pince || attache(e) || dedans(e.X, net0)) return;
    const l = k ? [...pts].reverse() : pts;
    for (let i = 1; i < l.length; i++) for (let j = 0; j < net0.length; j++) {
      const u = net0[j], v = net0[(j + 1) % net0.length];
      if (!coupent(l[i - 1], l[i], u, v)) continue;
      const X = croiser(u, unitaire(u, v), l[i - 1], unitaire(l[i - 1], l[i])), r = [X, ...l.slice(i)];
      e.X = X; pts = k ? r.reverse() : r;
      return;
    }
  });
  const at = bouts.map(attache);
  if (at.some((o) => !o)) return null;
  const rang = (o) => o.i * 1e4 + o.s, retourne = rang(at[0][0]) > rang(at[1][0]);
  const [a, b] = retourne ? [at[1], at[0]] : at, [ea, eb] = retourne ? [bouts[1], bouts[0]] : bouts, voie = retourne ? [...pts].reverse() : pts;
  const contour = piece.couture;
  // La ligne reste dans la pièce, loin des autres pinces.
  for (let i = 1; i < voie.length; i++) {
    if (i < voie.length - 1 && !dedans(voie[i], contour)) return null;
    for (let k = 0; k < contour.length; k++) if (i > 1 && i < voie.length - 1 && coupent(voie[i - 1], voie[i], contour[k], contour[(k + 1) % contour.length])) return null;
    for (const o of piece.pinces) if (o.cle !== ea.pince?.cle && o.cle !== eb.pince?.cle) for (const v of [o.A, o.B]) if (coupent(voie[i - 1], voie[i], v, o.T)) return null;
    for (const o of piece.losanges ?? []) { const t = [o.haut, o.droite, o.bas, o.gauche]; if (t.some((v, k) => coupent(voie[i - 1], voie[i], v, t[(k + 1) % 4]))) return null; }
  }
  /** Bords du contour, de l'endroit u à l'endroit v dans le sens du tracé. */
  const entre = (u, v) => {
    const n = piece.bords.length, r = [];
    for (let k = 0; k <= n; k++) {
      const i = (u.i + k) % n, o = piece.bords[i], dernier = i === v.i && (k > 0 || v.s >= u.s), d = k ? 0 : u.s, f = dernier ? v.s : o.pts.length - 1;
      const m = [...(k ? [o.pts[0]] : [u.P]), ...o.pts.filter((_, j) => j > d + 1e-6 && j < f - 1e-6), dernier ? v.P : o.pts.at(-1)].filter((w, j, t) => !j || dist(w, t[j - 1]) > 1e-4);
      if (m.length > 1 && longueur(m) > 0.02) r.push({ ...o, pts: m });
      if (dernier) break;
    }
    return r;
  };
  const jambe = (e, P) => (e.pince ? [P] : []), net = (l) => l.filter((v, i, t) => !i || dist(v, t[i - 1]) > 1e-4);
  const dA = net([...jambe(eb, eb.pince?.A), ...[...voie].reverse(), ...jambe(ea, ea.pince?.B)]), dB = net([...jambe(ea, ea.pince?.A), ...voie, ...jambe(eb, eb.pince?.B)]);
  const listes = [[...entre(a[1], b[0]), { nom: 'decoupe', pts: dA, marge: p.marge }], [...entre(b[1], a[0]), { nom: 'decoupe', pts: dB, marge: p.marge }]];
  const bx = boite(dA), travers = bx.l > bx.h, prises = [ea.pince?.cle, eb.pince?.cle];
  const centre = (l) => { const c = l.flatMap((o) => o.pts), o = boite(c); return travers ? (o.y0 + o.y1) / 2 : (o.x0 + o.x1) / 2; }, premier = centre(listes[0]) < centre(listes[1]);
  const morceaux = listes.map((bords, i) => {
    const couture = bords.flatMap((o) => o.pts), manche = q.zone === 'manche', nom = (i === 0) === premier ? (travers ? 'haut' : manche ? 'dos' : 'milieu') : travers ? 'bas' : manche ? 'devant' : 'côté';
    if (Math.abs(aire(couture)) < 25) return null;
    const sur = (v) => couture.some((u, k) => { const w = couture[(k + 1) % couture.length], l = dist(u, w), f = l ? borne(((v[0] - u[0]) * (w[0] - u[0]) + (v[1] - u[1]) * (w[1] - u[1])) / l / l, 0, 1) : 0; return dist(v, lerp(u, w, f)) < 0.08; });
    const m = bords.filter((o) => o.nom === 'milieu' && longueur(o.pts) > 1).flatMap((o) => o.pts), central = m.length > 0, moitie = bords.at(-1).pts, c = pointA(moitie, longueur(moitie) / 2), c2 = pointA(moitie, longueur(moitie) / 2 + 0.2), u = unitaire(c, c2);
    const fil = droitFil(couture, piece.droitFil[0][0]), ys = m.map((v) => v[1]), h = fil[1][1] - fil[0][1], debout = fil[0][1] + h * 0.35, place = placeA(couture, [fil[0][0], debout]);
    const crans = [...piece.crans.filter((k) => sur(k.p)), ...(longueur(moitie) > 12 ? [{ p: c, d: [u[1], -u[0]], l: Math.max(0.5, p.marge) }] : [])];
    return {
      ...piece, id: `${piece.id}~${i}${(piece.id.match(/~/g) ?? []).length}`, titre: `${piece.titre}, ${nom}`, consigne: central ? piece.consigne : 'Couper 2 fois, en miroir', bords, couture, coupe: contourCoupe(bords), avant: undefined,
      crans, pinces: piece.pinces.filter((o) => !(o.cle && prises.includes(o.cle)) && sur(o.A)), losanges: (piece.losanges ?? []).filter((o) => dedans([o.haut[0], o.gauche[1]], couture)), lignes: (piece.lignes ?? []).filter((o) => o.pts.every((v) => dedans(v, couture) || sur(v))),
      pli: piece.pli && central ? [[0, Math.min(...ys) + 1.5], [0, Math.max(...ys) - 1.5]] : null, droitFil: fil, notes: central ? piece.notes : manche ? piece.notes.filter((n) => bords.some((o) => (/bas/.test(n) ? o.nom === 'ourlet' : /^tete/.test(o.nom)))) : [], etroit: true, sobre: boite(couture).h < 24,
      ...(place < 15 && h > 16 ? { vertical: true, texte: [fil[0][0] + 1.4, fil[1][1] - 0.5] } : { texte: [fil[0][0] + 1.2, debout], petit: place < 15 }),
    };
  });
  return morceaux.every(Boolean) ? Object.assign(morceaux, { pts }) : null;
}

const AVANCEE = 3; // la couture d'épaule d'une chemise passe devant, de tant de cm

/** Empiècement de chemise : le haut du dos, prolongé par une bande prise au devant. Rend ses coutures, ou null s'il ne tient pas. */
export function appliquerEmpiecement(pieces, devant, dos, p) {
  const rang = (id) => pieces.findIndex((q) => q.id === id), D = pieces[rang('corsage-dos')], F = pieces[rang('corsage-devant')], pts = (q, nom) => de(q, nom).segs.flat();
  const ligne = (a, b) => { const n = Math.max(6, Math.ceil(dist(a, b) / 1.5)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); };
  const separer = (piece, q, bords, voie, haut) => {
    const r = trancher(piece, q, { a: { bord: bords[0], X: voie[0] }, b: { bord: bords[1], X: voie.at(-1) }, pts: voie }, p), k = r?.findIndex((o) => o.bords.some((b) => b.nom === 'epaule'));
    if (!r || k < 0 || r[1 - k].bords.some((b) => b.nom === 'epaule') || !['encolure', 'emmanchure'].every((n) => r[k].bords.some((b) => b.nom === n))) return null;
    return { haut: r[k], reste: { ...r[1 - k], id: piece.id, titre: piece.titre, consigne: piece.consigne, etroit: piece.etroit, sobre: false, vertical: false, petit: false, ...([piece.texte, ...piece.droitFil].every((v) => dedans(v, r[1 - k].couture)) ? { texte: piece.texte, droitFil: piece.droitFil } : {}) }, pts: r.pts };
  };
  // Dos : une ligne droite, un peu plus haut que le milieu de l'emmanchure, et toujours sous l'encolure.
  const em = pts(dos, 'emmanchure'), y = Math.max(em[0][1] + (em.at(-1)[1] - em[0][1]) * 0.38, dos.bords[0].segs[0][0][1] + 4), i = em.findIndex((v) => v[1] >= y);
  if (i < 1 || y > em.at(-1)[1] - 3) return null;
  const X = lerp(em[i - 1], em[i], (y - em[i - 1][1]) / (em[i][1] - em[i - 1][1] || 1)), B = separer(D, dos, ['milieu', 'emmanchure'], ligne([0, y], X));
  if (!B) return null;
  // Devant : parallèle à l'épaule, de l'encolure à l'emmanchure. Une pince à l'épaule l'en empêche.
  let A = null;
  const ep = de(devant, 'epaule');
  if (ep.segs.length === 1 && de(dos, 'epaule').segs.length === 1) {
    const l = decaler(ep.segs[0], -AVANCEE), a = l[0], z = l.at(-1), u = unitaire(l[1], a), v = unitaire(l.at(-2), z), touche = (c, P, d) => {
      let best = null;
      for (let k = 1; k < c.length; k++) { const Q = croiser(c[k - 1], unitaire(c[k - 1], c[k]), P, d), s = dist(c[k - 1], c[k]); if (Q && dist(Q, c[k - 1]) <= s + 1e-6 && dist(Q, c[k]) <= s + 1e-6 && (!best || dist(Q, P) < dist(best, P))) best = Q; }
      return best && dist(best, P) < 4 ? best : null;
    }, G = touche(pts(devant, 'encolure'), a, u), H = touche(pts(devant, 'emmanchure'), z, v);
    if (G && H) A = separer(F, devant, ['encolure', 'emmanchure'], ligne(G, H));
  }
  const nom = (q, n) => q.bords.find((b) => b.nom === n), net = (l) => l.filter((v, k, t) => !k || dist(v, t[k - 1]) > 1e-4);
  let { bords } = B.haut;
  if (A) {
    // La bande du devant se retourne autour de l'épaule et prolonge le dos.
    const eD = nom(B.haut, 'epaule').pts, eF = nom(A.haut, 'epaule').pts, uD = unitaire(eD[0], eD.at(-1)), uF = unitaire(eF[0], eF.at(-1));
    const poser = (l) => l.map((q) => { const w = [q[0] - eF[0][0], q[1] - eF[0][1]], s = w[0] * uF[0] + w[1] * uF[1], t = w[0] * uF[1] - w[1] * uF[0]; return [eD[0][0] + uD[0] * s - uD[1] * t, eD[0][1] + uD[1] * s + uD[0] * t]; }).reverse();
    const joint = (n, avant) => ({ ...nom(B.haut, n), pts: net(avant ? [...poser(nom(A.haut, n).pts), ...nom(B.haut, n).pts] : [...nom(B.haut, n).pts, ...poser(nom(A.haut, n).pts)]) });
    bords = [joint('encolure', false), { nom: 'decoupe', pts: poser(nom(A.haut, 'decoupe').pts), marge: p.marge }, joint('emmanchure', true), nom(B.haut, 'decoupe'), nom(B.haut, 'milieu')];
  }
  const couture = bords.flatMap((b) => b.pts), cran = (q, d, double) => ({ p: q, d, l: Math.max(0.5, p.marge), double }), e = nom(B.haut, 'epaule').pts, w = unitaire(e[0], e.at(-1)), haut = dos.bords[0].segs[0][0][1];
  const c = nom(B.haut, 'decoupe').pts, milieu = pointA(c, longueur(c) / 2), fin = c.reduce((m, v) => Math.max(m, v[1]), -Infinity);
  const crans = [...B.haut.crans.filter((k) => dist(k.p, milieu) > 1), cran(milieu, [0, 1], true), ...(A ? [cran(e[0], [-w[0], -w[1]]), cran(e.at(-1), w), ...(() => { const s = bords[1].pts, m = pointA(s, longueur(s) / 2), n = pointA(s, longueur(s) / 2 + 0.2), u = unitaire(m, n); return [cran(m, [u[1], -u[0]])]; })()] : [])];
  const piece = { ...B.haut, id: 'empiecement', titre: 'Empiècement', consigne: 'Couper 2 fois au pli', fois: 2, bords, couture, coupe: contourCoupe(bords), crans, notes: A ? ['Crans : couture d’épaule'] : [], pli: [[0, haut + 1.2], [0, fin - 1.2]], droitFil: [[3, haut + 1.5], [3, fin - 1]], texte: [4.2, haut + 3.2], vertical: false, petit: false, etroit: true, sobre: true };
  pieces[rang('corsage-dos')] = B.reste;
  if (A) pieces[rang('corsage-devant')] = A.reste;
  pieces.splice(rang('corsage-dos') + 1, 0, piece);
  // En 3D, un empiècement d'une autre couleur se pose sur le corps, qui reste maillé d'une pièce.
  const pose = (o, dos) => ({ zone: 'long', id: 'empiecement', dos, contour: net(o.haut.couture), fil: [], piqures: [{ pts: nom(o.haut, 'decoupe').pts, d: [0.25] }] });
  return { avance: !!A, ajouts: B.haut.pinces.length ? [] : [pose(B, true), ...(A ? [pose(A, false)] : [])], lignes: [{ zone: 'long', dos: true, pts: B.pts }, ...(A ? [{ zone: 'long', dos: false, pts: A.pts }] : [])] };
}

const PLI = 2; // le dos reçoit 2 cm de plus de chaque côté du milieu
/** Pli creux au milieu dos, sous l'empiècement : la pièce s'élargit au pli du tissu, sur toute sa hauteur. */
export function ouvrirPli(pieces, empiecement) {
  const d = ([x, y]) => [x + PLI, y];
  pieces.forEach((q, i) => {
    if (q.id.split('~')[0] !== 'corsage-dos' || !q.pli) return;
    const n = q.bords.length, axe = (v) => Math.abs(v[0]) < 1e-6, bords = q.bords.map((b, k) => {
      if (b.nom === 'milieu') return b;
      const avant = q.bords[(k + n - 1) % n].nom === 'milieu', apres = q.bords[(k + 1) % n].nom === 'milieu';
      return { ...b, pts: [...(avant && axe(b.pts[0]) ? [b.pts[0]] : []), ...b.pts.map(d), ...(apres && axe(b.pts.at(-1)) ? [b.pts.at(-1)] : [])] };
    });
    const haut = Math.min(...q.bords.find((b) => b.nom === 'milieu').pts.map((v) => v[1])), premier = !pieces.slice(0, i).some((o) => o.pliCreux);
    pieces[i] = { ...q, bords, couture: bords.flatMap((b) => b.pts), coupe: contourCoupe(bords), pinces: q.pinces.map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) && typeof v[0] === 'number' && v.length === 2 ? d(v) : k === 'cap' && Array.isArray(v?.[0]) ? v.map(d) : v]))), losanges: (q.losanges ?? []).map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? d(v) : v]))),
      crans: [...q.crans.map((c) => ({ ...c, p: d(c.p) })), ...(premier ? [{ p: [PLI, haut], d: [0, -1], l: 0.8 }] : [])], droitFil: q.droitFil.map(d), texte: d(q.texte), notes: premier ? [...q.notes, `Pli creux de ${2 * PLI} cm : cran sur le milieu dos`] : q.notes, pliCreux: true };
  });
  const y = empiecement.lignes[0].pts.find((v) => v[0] < 0.01)?.[1] ?? empiecement.lignes[0].pts.reduce((m, v) => (v[0] < m[0] ? v : m))[1];
  empiecement.pli = true;
  empiecement.lignes.push({ zone: 'long', dos: true, pts: Array.from({ length: 9 }, (_, i) => [0.05, y + i * 1.5]) }); // le pli se perd dans le bas
}

/** Largeur libre à droite d'un point, jusqu'au contour. */
function placeA(c, [x, y]) {
  const xs = c.flatMap((u, k) => { const v = c[(k + 1) % c.length]; return u[1] > y !== v[1] > y ? [u[0] + ((v[0] - u[0]) * (y - u[1])) / (v[1] - u[1])] : []; }).filter((v) => v > x);
  return xs.length ? Math.min(...xs) - x : 0;
}
/** Droit-fil d'un morceau : la plus longue verticale, de préférence près de celle d'origine. */
function droitFil(c, x0) {
  const b = boite(c);
  let best = null;
  for (let i = 1; i < 24; i++) {
    const x = b.x0 + (b.l * i) / 24, ys = [];
    c.forEach((u, k) => { const v = c[(k + 1) % c.length]; if (u[0] > x !== v[0] > x) ys.push(u[1] + ((v[1] - u[1]) * (x - u[0])) / (v[0] - u[0])); });
    ys.sort((u, v) => u - v);
    for (let k = 0; k + 1 < ys.length; k += 2) { const l = ys[k + 1] - ys[k], note = l - Math.abs(x - x0) * 0.6 - Math.max(0, x - (b.x0 + b.l * 0.55)) * 1.5; if (!best || note > best.note) best = { note, x, a: ys[k], z: ys[k + 1] }; }
  }
  const r = Math.min(2.5, (best.z - best.a) * 0.18);
  return [[best.x, best.a + r], [best.x, best.z - r]];
}

/** Applique les découpes aux pièces finies. Rend, pour chacune, sa ligne à dessiner en 3D, ou null si elle ne tient pas. */
export function appliquerDecoupes(pieces, demis, p, liste) {
  const noms = new Map(pieces.map((q) => [q.id, q.titre])), lignes = liste.map((d) => {
    const q = demis.find((o) => o.zone === d.zone && o.dos === d.dos), g = q && ligneDecoupe(q, d), id = d.zone === 'manche' ? (d.dos ? 'manche-dessous' : 'manche') : (d.zone === 'corsage' || d.zone === 'long' ? 'corsage-' : '') + (d.dos ? 'dos' : 'devant');
    if (!g || (q.fronce && [d.a.bord, d.b.bord].includes('taille'))) return null;
    for (let i = 0; i < pieces.length; i++) {
      if (pieces[i].id.split('~')[0] !== id) continue;
      const r = trancher(pieces[i], q, g, p);
      if (r) { pieces.splice(i, 1, ...r); return { ...d, ...g, pts: r.pts }; }
    }
    return null;
  });
  // Coupée plus d'une fois, une pièce numérote ses morceaux, de haut en bas puis du milieu vers le côté.
  for (const [id, titre] of noms) {
    const l = pieces.filter((q) => q.id.startsWith(id + '~'));
    if (l.length < 3) continue;
    const centre = new Map(l.map((q) => { const b = boite(q.couture); return [q, [Math.round((b.y0 + b.y1) / 16), b.x0 + b.x1]]; }));
    l.sort((a, b) => centre.get(a)[0] - centre.get(b)[0] || centre.get(a)[1] - centre.get(b)[1]).forEach((q, i) => { q.titre = `${titre}, ${i + 1} sur ${l.length}`; });
  }
  return lignes;
}

/** Découpes toutes faites, avec les pinces à tourner pour qu'elles s'y cachent. */
export function modelesDecoupe(q, p) {
  const o = { zone: q.zone, dos: q.dos, dx: 0, dy: 0 }, l = [], t = (bord, y) => { const b = de(q, bord), s = b.segs.flat(), i = s.findIndex((v, k) => k && (s[k - 1][1] - y) * (v[1] - y) <= 0); return i > 0 ? lireSur(b, lerp(s[i - 1], s[i], (y - s[i - 1][1]) / (s[i][1] - s[i - 1][1] || 1))).t : null; };
  const barre = (cle, nom, bord, y, creux = 0) => { const a = t('milieu', y), b = t(bord, y); if (a !== null && b !== null) l.push({ cle, nom, decoupe: { ...o, a: { bord: 'milieu', t: a }, b: { bord, t: b }, dy: creux } }); };
  if (q.zone === 'manche' && de(q, 'saignee')) {
    l.push({ cle: 'panneau', nom: 'De haut en bas', decoupe: { ...o, a: { bord: 'teteDevant', t: q.dos ? 0.9 : 0.03 }, b: { bord: 'ourlet', t: 0.5 } } });
    l.push({ cle: 'coude', nom: 'En travers', decoupe: { ...o, a: { bord: 'saignee', t: 0.5 }, b: { bord: 'coude', t: 0.5 } } });
    return l;
  }
  if (q.zone === 'manche') {
    l.push({ cle: 'deux', nom: 'En deux parties', decoupe: { ...o, a: { bord: 'teteDos', t: 0.5 }, b: { bord: 'ourlet', t: 0.76 }, dx: -0.5 } });
    l.push({ cle: 'panneau', nom: 'De haut en bas', decoupe: { ...o, a: { bord: 'teteDevant', t: 0.03 }, b: { bord: 'ourlet', t: 0.5 } } });
    l.push({ cle: 'coude', nom: 'En travers', decoupe: { ...o, a: { bord: 'dessousDos', t: 0.5 }, b: { bord: 'dessous', t: 0.5 } } });
    return l;
  }
  if (q.zone === 'corsage' || q.zone === 'long') {
    const poitrine = pincesDe(q).find((d) => d.cle === 'cote.0'), taille = pincesDe(q).find((d) => d.bord === 'taille'), bas = q.zone === 'long' ? 'ourlet' : 'taille';
    if (!q.dos || p.empiecement === 'sans') barre('empiecement', 'Empiècement', 'emmanchure', q.tip[1] + (q.P[1] - q.tip[1]) * (q.dos ? 0.4 : 0.35));
    if (!manteau(p)) l.push({ cle: 'princesse', nom: 'Depuis l’épaule', decoupe: { ...o, a: { bord: 'epaule', t: 0.5 }, b: { bord: bas, t: taille?.t ?? 0.55 }, dx: q.zone === 'long' ? -0.6 : 0 }, ...(poitrine ? { pince: { zone: q.zone, dos: q.dos, de: 'cote', i: 0, bord: 'epaule', t: 0.5, dl: 0 } } : {}) });
    l.push({ cle: 'arrondie', nom: 'Depuis l’emmanchure', decoupe: { ...o, a: { bord: 'emmanchure', t: 0.55 }, b: { bord: bas, t: taille?.t ?? 0.55 }, dx: poitrine ? 0 : q.zone === 'long' ? -2 : -1, dy: poitrine ? 0 : -2 }, ...(poitrine ? { pince: { zone: q.zone, dos: q.dos, de: 'cote', i: 0, bord: 'emmanchure', t: 0.55, dl: 0 } } : {}) });
    if (q.zone === 'long') barre('taille', 'À la taille', 'cote', 0);
  } else if (q.zone === 'jupe') {
    const d = pincesDe(q)[0];
    if (!q.fronce) barre('empiecement', 'Empiècement', 'cote', Math.max(p.hautHanches * 0.62, (d?.T[1] ?? 0) + 1.5));
    if (!q.fronce) l.push({ cle: 'panneau', nom: 'De haut en bas', decoupe: { ...o, a: { bord: 'taille', t: d?.t ?? 0.5 }, b: { bord: 'ourlet', t: 0.5 } } });
    barre('volant', 'En travers du bas', 'cote', p.longueur * 0.68);
  } else {
    const travers = (cle, nom, bord, y) => { const a = t(bord, y), b = t('cote', y); if (a !== null && b !== null) l.push({ cle, nom, decoupe: { ...o, a: { bord, t: a }, b: { bord: 'cote', t: b } } }); };
    if (q.dos) travers('empiecement', 'Empiècement', 'fourche', p.hautHanches * 0.72);
    if (q.yG) travers('genou', 'Au genou', 'entrejambe', q.yG);
    l.push({ cle: 'panneau', nom: 'De haut en bas', decoupe: { ...o, a: { bord: 'taille', t: pincesDe(q)[0]?.t ?? 0.5 }, b: { bord: 'ourlet', t: 0.5 } } });
  }
  return l;
}

/** Nom d'une découpe d'après ses bouts. */
export const nomDecoupe = (d) => `${BORD[d.a.bord]} à ${BORD[d.b.bord].toLowerCase()}`;
export const direEcart = (e) => e.texte ?? `${e.nom} : ${fmt(e.ecart)} cm de plus ${{ dos: 'au dos', devant: 'devant', bas: 'en bas', haut: 'en haut' }[e.long]}`;
