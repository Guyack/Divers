// Corsage : devant au pli avec pince de poitrine et pince de taille,
// dos en deux morceaux avec pince de taille. La taille est à y = 0, le haut vers les y négatifs.
import { cranEmmanchure, appliquer, bezier, couper, courbeTangente, croiser, dist, lerp, longueur, pivot, tourner, unitaire } from './geom.js';
import { auPli, chapeau, colDebout, consigneMilieu, contourCoupe, court, fmt, manteau, margeMilieu, rogner, sansPince, bordCote } from './jupe.js';
import { modifier } from './libre.js';
import { bordsDevant, lignesDevant, parDessus, dessinerRevers, tracerRevers } from './manteau.js';

const rad = (d) => (d * Math.PI) / 180;

/** Bas du corsage : la ligne de taille est lissée pince fermée, puis rouverte. */
export function tailleLisse(xs, ys, T, cible, dirCote) {
  let d = Math.max(0, xs - cible), courbe, X, sX;
  const L = -T[1];
  for (let tour = 0; tour < 14; tour++) {
    const angle = 2 * Math.atan(d / 2 / L), M = pivot(T, -angle);
    const S = appliquer(M, [xs, ys]), u = tourner(M, dirCote);
    courbe = courbeTangente([{ p: [0, 0], t: [1, 0] }, { p: S, t: [-u[1], u[0]] }], 80);
    const ecart = longueur(courbe) - cible;
    if (Math.abs(ecart) < 0.004 || (d + ecart < 0.5 && d === 0)) break;
    d = Math.max(0, d + ecart);
    if (d < 0.5) d = 0;
  }
  if (!d) return { segs: [courbe], pinces: [] };
  const angle = 2 * Math.atan(d / 2 / L), axe = unitaire(T, [T[0] - d / 2, 0]);
  let l = 0;
  for (let i = 1; i < courbe.length && !X; i++) {
    const a = courbe[i - 1], b = courbe[i], c = croiser(a, unitaire(a, b), T, axe), s = dist(a, b);
    if (c && dist(c, a) <= s + 1e-6 && dist(c, b) <= s + 1e-6) { X = c; sX = l + dist(a, c); }
    l += s;
  }
  const [g, dr] = couper(courbe, sX), rouvrir = pivot(T, angle);
  const droite = dr.map((q) => appliquer(rouvrir, q));
  const A = g.at(-1), B = droite[0];
  return { segs: [g, droite], pinces: [{ A, B, T, cap: chapeau(A, B, T, g.at(-3) ?? g[0]), longueur: dist(A, T), profondeur: dist(A, B) }] };
}

function courbeEncolure(forme, bas, haut, dos) {
  const [w, y] = haut, y0 = bas[1], h = y0 - y;
  if (!dos && forme === 'v') return [[bas, lerp(bas, haut, 0.5), haut]];
  if (!dos && forme === 'carre') { const coin = [w * 0.9, y0]; return [[bas, coin], [coin, haut]]; }
  if (!dos && forme === 'coeur') {
    const creux = [w * 0.48, y0 + 1.2], n = Math.max(1, h * 0.35);
    return [[...bezier(bas, [w * 0.1, y0 + 0.9], [w * 0.26, y0 + 1.2], creux, 10), ...bezier(creux, [w * 0.86, y0 + 1.2], [w * 0.97, y0 - n], haut, 16).slice(1)]];
  }
  return [bezier(bas, [w * 0.62, y0], [w - Math.min(0.6, h * 0.1), y + h * (dos ? 0.35 : 0.5)], haut, 24)];
}

function courbeEmmanchure(tip, dirEpaule, xc, P) {
  const h = P[1] - tip[1], m = [xc, tip[1] + h * 0.58];
  return [...bezier(tip, [tip[0] - dirEpaule[1] * h * 0.2, tip[1] + dirEpaule[0] * h * 0.2], [xc, tip[1] + h * 0.35], m, 14),
    ...bezier(m, [xc, tip[1] + h * 0.84], [xc + (P[0] - xc) * 0.35, P[1]], P, 14).slice(1)];
}

function demi(p, dos, tailleCible, cotes, bas) {
  const r = { epaule: 0, emmanchure: 0, dosRond: 0, encolure: 0, poitrine: 0, carrure: 0, ...p.retouche };
  // Une retouche de poitrine n'élargit que le devant : le dos rend sa part.
  const B = (p.poitrine + p.aisancePoitrine) / 4 + ((dos ? -1 : 1) * r.poitrine) / 4, w = p.encolure / 6 + 0.5;
  const base0 = dos ? p.longueurDos + 2 : p.longueurDevant, base = base0 + (dos ? r.dosRond : 0); // hauteur du point d'encolure
  const profEmm = 13.6 + p.poitrine / 10;
  // Dessous de bras ; sans pince de poitrine, devant et dos sont à la même hauteur.
  const P = [B + (dos ? -1 : 1), (sansPince(p) ? profEmm - p.longueurDos - 2 : -(base0 - profEmm)) + r.epaule + r.emmanchure];
  const pente = rad(dos ? 18 : 20) + Math.asin(r.epaule / p.epaule), dE = [Math.cos(pente), Math.sin(pente)];
  const bateau = p.formeEncolure === 'bateau';
  const large = Math.min(p.echancrure + (bateau ? 3.5 : 0), p.epaule - 4.5);
  const eg = [w, -base];
  let tip = [w + dE[0] * (p.epaule - 0.5), -base + dE[1] * (p.epaule - 0.5)];
  let haut = [eg[0] + dE[0] * large, eg[1] + dE[1] * large];
  let xc = Math.min(p.carrure / 2 - (dos ? 0.4 : 1.4), P[0] - 2.5, tip[0] - 0.2);
  if (dos) xc = Math.max(xc, Math.min(xc + r.carrure / 2, P[0] - 1.5));
  const plafond = P[1] + 7; // le décolleté s'arrête avant la pointe des pinces
  let yMilieu = Math.min(plafond, dos ? -p.longueurDos - r.dosRond + p.decolleteDos : bateau ? haut[1] + 2.5 + p.decolleteDevant : -base + p.encolure / 6 + (p.formeEncolure === 'coeur' ? -0.5 : colDebout(p) ? 0.8 : 1.5) + p.decolleteDevant);
  // Sans couture de taille, le côté se cintre doucement et garde de l'aisance.
  let xs = bas ? P[0] - Math.max(-6, Math.min(sansPince(p) && p.vetement !== 'gilet' ? 0.8 : 2.8, (B - (p.taille + 6) / 4) * 0.6)) : Math.max(tailleCible, P[0] - (P[0] - tailleCible) * 0.38);
  if (!bas && xs - tailleCible < 0.6) xs = tailleCible; // trop peu pour une pince : le côté prend tout

  // Encolure qui bâille : le haut du devant pivote autour de la poitrine, la pince de côté absorbe le reste.
  let Bp, monte = 0, dirE = dE;
  if (!dos && !sansPince(p)) {
    Bp = [Math.min(p.ecartPoitrine / 2, P[0] - 8), Math.min(P[1] + 9, Math.max(P[1] + 1, -base + p.hauteurPoitrine))];
    if (r.encolure) {
      const M = pivot(Bp, r.encolure / dist(Bp, haut)), y = P[1];
      xc = appliquer(M, [xc, tip[1] + (P[1] - tip[1]) * 0.58])[0];
      haut = appliquer(M, haut); tip = appliquer(M, tip); dirE = tourner(M, dE);
      [P[0], P[1]] = appliquer(M, P); monte = y - P[1];
    }
  }

  // Col à revers : le devant s'ouvre le long de la cassure.
  const revers = !dos && p.col === 'tailleur' ? tracerRevers(p, haut, dirE) : null;
  if (revers) yMilieu = revers.y0;
  const bords = [
    { nom: 'encolure', segs: revers ? [[[0, yMilieu], revers.C, haut]] : courbeEncolure(p.formeEncolure, [0, yMilieu], haut, dos), pinces: [] },
    { nom: 'epaule', segs: [[haut, tip]] },
    { nom: 'emmanchure', segs: [courbeEmmanchure(tip, dirE, xc, P)] },
  ];
  let S, cote, poitrine = null;
  if (dos || sansPince(p)) {
    S = [xs, -0.3];
    cote = { nom: 'cote', segs: [[P, S]], pinces: [] };
  } else {
    // Pince de poitrine : la différence entre devant et dos se ferme sur le côté.
    const prof = Math.min(7, Math.max(1, p.longueurDevant - p.longueurDos - 0.5)) + monte;
    S = [xs, 0];
    let T, U, L;
    U = [P[0] - 0.5, P[1] + 5];
    for (let i = 0; i < 40; i++) {
      T = [Bp[0] + unitaire(Bp, U)[0] * 2.5, Bp[1] + unitaire(Bp, U)[1] * 2.5];
      const ang = 2 * Math.asin(Math.min(0.6, prof / 2 / dist(T, U)));
      const ferme = appliquer(pivot(T, ang), S), u = unitaire(P, ferme);
      S = [xs, S[1] + (cotes - dist(P, ferme)) * 0.8];
      U = [P[0] + u[0] * Math.min(5, cotes * 0.3), P[1] + u[1] * Math.min(5, cotes * 0.3)];
      L = appliquer(pivot(T, -ang), U);
    }
    poitrine = { A: U, B: L, T, cap: chapeau(U, L, T, P), longueur: dist(U, T), profondeur: dist(U, L), Bp };
    cote = { nom: 'cote', segs: [[P, U], [L, S]], pinces: [poitrine] };
  }
  bords.push(cote);
  if (bas) return prolonger({ zone: 'long', dos, revers, bords, base, P, S, tip, haut, yMilieu, poitrine }, p, bas.total);
  const pointe = dos ? [Math.min(p.ecartPoitrine / 2, S[0] * 0.5), P[1] + 1.5] : [poitrine.Bp[0], Math.min(poitrine.Bp[1] + 2.5, -8)];
  const dernier = cote.segs.at(-1);
  const t = tailleLisse(S[0], S[1], pointe, tailleCible, unitaire(S, dernier[0]));
  // Le contour est parcouru dans le sens horaire : la taille va du côté vers le milieu.
  const segs = [...t.segs].reverse().map((q) => [...q].reverse());
  const pinces = t.pinces.map((q) => ({ ...q, A: q.B, B: q.A }));
  bords.push({ nom: 'taille', segs, pinces });
  bords.push({ nom: 'milieu', segs: [[[0, 0], [0, yMilieu]]] });
  return { zone: 'corsage', dos, bords, base, P, S, tip, haut, yMilieu, longTaille: t.segs.reduce((s, q) => s + longueur(q), 0), poitrine };
}

/** Bas de chemise : plat au milieu, il remonte en S et arrive d'équerre sur le côté. */
function liquette(E, L, dir) {
  const [x, y] = E, r = L - y;
  return courbeTangente([{ p: E, t: [-dir[1], dir[0]] }, { p: [x * 0.6, L - r * 0.45], t: unitaire([0, 0], [-x * 0.5, r * 1.1]) }, { p: [x * 0.18, L], t: [-1, 0] }, { p: [0, L], t: [-1, 0] }], 16);
}
/** Bas de gilet : une pointe de chaque côté du boutonnage. */
function pointe([x, y], L) {
  const T = [Math.min(6.5, x * 0.28), L + 6], n = 14, droite = (a, b) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
  return [...droite([x, y], T), ...droite(T, [0, L]).slice(1)];
}

/** Continue le côté de la taille à l'ourlet ; `total` impose la longueur du côté pour qu'il s'assemble. */
function prolonger(q, p, total) {
  const { bords, S, P, dos } = q, cote = bords.at(-1), a = rad(p.evasement), L = p.longueur, hh = p.hautHanches;
  const dir = [Math.sin(a), Math.cos(a)], droit = sansPince(p) && p.vetement !== 'gilet' ? S[0] : 0;
  const mini = Math.max(droit, (p.taille + 6) / 4 + (dos ? -1 : 1)), hanche = [Math.max(mini, (p.hanches + p.aisanceHanches) / 4 + (dos ? -1 : 1)), hh];
  const der = cote.segs.at(-1), haut = der[0], u = unitaire(haut, S), v = unitaire(S, hanche), m = unitaire([0, 0], [u[0] + v[0], u[1] + v[1]]);
  const courbe = courbeTangente([{ p: haut, t: u }, { p: S, t: m }, { p: hanche, t: dir }], 14);
  const avant = cote.segs.slice(0, -1).reduce((s, t) => s + longueur(t), 0) + longueur(courbe);
  // L'ourlet remonte un peu au côté pour tomber d'aplomb et rester lisse à la couture.
  let l = L - hh;
  for (let i = 0; i < 6; i++) l = Math.max(0.5, (L - hh - Math.min(((hanche[0] + dir[0] * l) * Math.tan(a)) / 2, (L - hh) * (1 - dir[1]) + 2)) / dir[1]);
  if (p.pan === 'arrondi') l = Math.max(Math.min(3, l), l - 7); // une liquette remonte sur les côtés, sans atteindre les hanches
  if (total) l = Math.max(0.3, total - avant);
  const E = [hanche[0] + dir[0] * l, hanche[1] + dir[1] * l];
  cote.segs[cote.segs.length - 1] = [...courbe, E];
  const pied = [0, L - (dos ? p.fente : 0)];
  let ourlet = courbeTangente([{ p: E, t: unitaire([0, 0], [-1, (2 * (L - E[1])) / E[0]]) }, { p: [0, L], t: [-1, 0] }], 24);
  if (p.pan === 'arrondi') ourlet = liquette(E, L, dir);
  if (p.pan === 'pointes' && !dos) ourlet = pointe(E, L);
  bords.push({ nom: 'ourlet', segs: [ourlet] });
  if (dos && p.fente) bords.push({ nom: 'fente', segs: [[[0, L], pied]] });
  bords.push({ nom: 'milieu', segs: [[pied, [0, q.yMilieu]]] });
  return { ...q, total: avant + l, hancheCote: hanche, hancheMini: mini, dirCote: dir, ourlet: [...ourlet].reverse() };
}

function piece(q, p) {
  const cousu = p.volant || bordCote(p), marges = { encolure: p.marge, epaule: p.marge, emmanchure: p.marge, cote: p.marge, taille: p.marge, ourlet: cousu ? p.marge : p.ourlet, fente: 4, milieu: margeMilieu(p, q.dos) };
  const long = q.zone === 'long';
  let plats = q.bords.map((b) => ({
    nom: b.nom, ourlet: b.nom === 'ourlet' && !cousu && (p.pan !== 'pointes' || q.dos), // une pointe n'a pas de rentré en miroir
    marge: marges[b.nom],
    pts: b.segs.flatMap((s, i) => (b.pinces?.[i] ? [...s, b.pinces[i].cap] : s)).filter((v, i, t) => !i || dist(v, t[i - 1]) > 1e-6),
  }));
  if (!q.dos && p.ouverture === 'devant') plats = manteau(p) ? bordsDevant(plats, q, p) : rogner(plats);
  const pinces = q.bords.flatMap((b) => b.pinces ?? []).filter(Boolean);
  const y = q.P[1] + 3, xf = q.dos ? 3.4 : 2.6;
  const { e, n } = cranEmmanchure(q.bords[2].segs), repere = e[n], suite = e[n + 1];
  const u = unitaire(repere, suite);
  const crans = [{ p: repere, d: [u[1], -u[0]], l: Math.max(0.5, p.marge), double: q.dos }];
  const notes = q.dos && !auPli(p, true) && !manteau(p) && p.vetement !== 'top' ? [`Zip au milieu dos${long ? ', jusqu’au cran' : ''}`] : [];
  if (q.dos && p.vetement === 'top' && !auPli(p, true)) { notes.push(`Laisser ouvert jusqu’au cran (${FENTE_COU} cm)`); crans.push({ p: [0, q.yMilieu + FENTE_COU], d: [-1, 0], l: p.margeDos }); }
  if (long) {
    if (q.hancheCote[1] < p.longueur - 3 && dist(q.hancheCote, q.ourlet.at(-1)) > 1.5) crans.push({ p: q.hancheCote, d: [q.dirCote[1], -q.dirCote[0]], l: Math.max(0.5, p.marge), double: q.dos });
    if (q.dos && !auPli(p, true) && !court(p.vetement)) for (const y of [...(manteau(p) ? [] : [p.hautHanches]), ...(p.fente ? [p.longueur - p.fente] : [])]) crans.push({ p: [0, y], d: [-1, 0], l: p.margeDos });
    if (q.dos && p.fente) notes.push(`Fente : ${fmt(p.fente)} cm depuis l'ourlet`);
  }
  const fin = long ? q.ourlet[0][1] - 4 : -3;
  return {
    id: q.dos ? 'corsage-dos' : 'corsage-devant', titre: long ? (q.dos ? 'Dos' : 'Devant') : q.dos ? 'Corsage dos' : 'Corsage devant',
    consigne: consigneMilieu(p, q.dos),
    bords: plats, couture: plats.flatMap((b) => b.pts), coupe: contourCoupe(plats), pinces, crans,
    droitFil: [[xf, y], [xf, fin]], pli: auPli(p, q.dos) ? [[0, q.yMilieu + 3], [0, fin]] : null,
    ...(manteau(p) && !q.dos ? { lignes: lignesDevant(p, q) } : {}),
    texte: [xf + 1.2, long ? 9 : Math.max(q.P[1] - 6, q.yMilieu + 2)], quart: q, notes, etroit: !long,
  };
}

export const FENTE_COU = 15; // ouverture du dos d'un top qui s'enfile par la tête
const lg = (q, nom) => q.bords.find((b) => b.nom === nom).segs.reduce((s, t) => s + longueur(t), 0);
/** Biais pour finir l'encolure, et les emmanchures sans manches. */
const biais = (p, a, b) => 2 * [a, b].reduce((s, q) => s + lg(q, 'encolure') + (p.manche === 'sans' ? lg(q, 'emmanchure') : 0), 0);

/** Devant et dos d'un seul tenant, sans couture de taille. */
export function tracerLong(p) {
  if (manteau(p)) p = parDessus(p);
  const essai = demi(p, true, 0);
  let dos = demi(p, true, 0, undefined, {});
  const devant = demi(p, false, 0, dist(essai.P, dos.S), { total: dos.total });
  // Très court, le côté devant peut dépasser celui du dos : c'est alors le dos qui le suit.
  if (devant.total > dos.total + 0.05) dos = demi(p, true, 0, undefined, { total: devant.total });
  modifier([devant, dos], p);
  if (devant.revers) devant.revers = dessinerRevers(devant.revers, p);
  return { devant, dos, pieces: [piece(devant, p), piece(dos, p)], tourPoitrine: p.poitrine + p.aisancePoitrine, biais: biais(p, devant, dos), tourBas: 2 * (longueur(devant.ourlet) + longueur(dos.ourlet)) };
}

export function tracerCorsage(p, tailleDevant, tailleDos) {
  const dos = demi(p, true, tailleDos), devant = demi(p, false, tailleDevant, dist(dos.P, dos.S)), placePince = devant.bords[4].pinces[0] ? longueur(devant.bords[4].segs[1]) / devant.longTaille : undefined;
  modifier([devant, dos], p);
  return {
    devant, dos, pieces: [piece(devant, p), piece(dos, p)], placePince,
    tourPoitrine: p.poitrine + p.aisancePoitrine,
    biais: biais(p, devant, dos),
  };
}
