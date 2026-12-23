// Corsage sans manches : devant au pli avec pince de poitrine et pince de taille,
// dos en deux morceaux avec pince de taille. La taille est à y = 0, le haut vers les y négatifs.
import { appliquer, bezier, couper, courbeTangente, croiser, dist, lerp, longueur, pivot, tourner, unitaire } from './geom.js';
import { chapeau, contourCoupe } from './jupe.js';

const rad = (d) => (d * Math.PI) / 180;

/** Bas du corsage : la ligne de taille est lissée pince fermée, puis rouverte. */
function tailleLisse(xs, ys, T, cible, dirCote) {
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
  return [bezier(bas, [w * 0.62, y0], [w - Math.min(0.6, h * 0.1), y + h * (dos ? 0.35 : 0.5)], haut, 24)];
}

function courbeEmmanchure(tip, dirEpaule, xc, P) {
  const h = P[1] - tip[1], m = [xc, tip[1] + h * 0.58];
  return [...bezier(tip, [tip[0] - dirEpaule[1] * h * 0.2, tip[1] + dirEpaule[0] * h * 0.2], [xc, tip[1] + h * 0.35], m, 14),
    ...bezier(m, [xc, tip[1] + h * 0.84], [xc + (P[0] - xc) * 0.35, P[1]], P, 14).slice(1)];
}

function demi(p, dos, tailleCible, cotes) {
  const B = (p.poitrine + p.aisancePoitrine) / 4, w = p.encolure / 6 + 0.5;
  const base = dos ? p.longueurDos + 2 : p.longueurDevant;       // hauteur du point d'encolure
  const profEmm = 13.6 + p.poitrine / 10;
  const P = [B + (dos ? -1 : 1), -(base - profEmm)];             // dessous de bras
  const pente = rad(dos ? 18 : 20), dE = [Math.cos(pente), Math.sin(pente)];
  const large = Math.min(p.echancrure, p.epaule - 4.5);
  const eg = [w, -base], tip = [w + dE[0] * (p.epaule - 0.5), -base + dE[1] * (p.epaule - 0.5)];
  const haut = [eg[0] + dE[0] * large, eg[1] + dE[1] * large];
  const xc = Math.min(p.carrure / 2 - (dos ? 0.4 : 1.4), P[0] - 2.5, tip[0] - 0.2);
  const plafond = P[1] + 7; // le décolleté s'arrête avant la pointe des pinces
  const yMilieu = Math.min(plafond, dos ? -p.longueurDos + p.decolleteDos : -base + p.encolure / 6 + 1.5 + p.decolleteDevant);
  const xs = Math.max(tailleCible, P[0] - (P[0] - tailleCible) * 0.38);

  const bords = [
    { nom: 'encolure', segs: courbeEncolure(p.formeEncolure, [0, yMilieu], haut, dos), pinces: [] },
    { nom: 'epaule', segs: [[haut, tip]] },
    { nom: 'emmanchure', segs: [courbeEmmanchure(tip, dE, xc, P)] },
  ];
  let S, cote, poitrine = null;
  if (dos) {
    S = [xs, -0.3];
    cote = { nom: 'cote', segs: [[P, S]], pinces: [] };
  } else {
    // Pince de poitrine : la différence entre devant et dos se ferme sur le côté.
    const prof = Math.min(7, Math.max(1, p.longueurDevant - p.longueurDos - 0.5));
    const Bp = [Math.min(p.ecartPoitrine / 2, P[0] - 8), Math.min(P[1] + 9, Math.max(P[1] + 1, -base + p.hauteurPoitrine))];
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

function piece(q, p) {
  const marges = { encolure: p.marge, epaule: p.marge, emmanchure: p.marge, cote: p.marge, taille: p.marge, milieu: q.dos ? p.margeDos : 0 };
  const plats = q.bords.map((b) => ({
    nom: b.nom, marge: marges[b.nom],
    pts: b.segs.flatMap((s, i) => (b.pinces?.[i] ? [...s, b.pinces[i].cap] : s)).filter((v, i, t) => !i || dist(v, t[i - 1]) > 1e-6),
  }));
  const pinces = q.bords.flatMap((b) => b.pinces ?? []).filter(Boolean);
  const y = q.P[1] + 3, xf = q.dos ? 3.4 : 2.6;
  const e = q.bords[2].segs[0], repere = e[Math.round(e.length * 0.6)], suite = e[Math.round(e.length * 0.6) + 1];
  const u = unitaire(repere, suite);
  return {
    id: q.dos ? 'corsage-dos' : 'corsage-devant', titre: q.dos ? 'Corsage dos' : 'Corsage devant',
    consigne: q.dos ? 'Couper 2 fois, en miroir' : 'Couper 1 fois au pli',
    bords: plats, couture: plats.flatMap((b) => b.pts), coupe: contourCoupe(plats), pinces,
    crans: [{ p: repere, d: [u[1], -u[0]], l: Math.max(0.5, p.marge), double: q.dos }],
    droitFil: [[xf, y], [xf, -3]], pli: q.dos ? null : [[0, q.yMilieu + 3], [0, -3]],
    texte: [xf + 1.2, Math.max(q.P[1] - 6, q.yMilieu + 2)], quart: q,
    notes: q.dos ? ['Zip au milieu dos'] : [], etroit: true,
  };
}

export function tracerCorsage(p, tailleDevant, tailleDos) {
  const dos = demi(p, true, tailleDos), devant = demi(p, false, tailleDevant, dist(dos.P, dos.S));
  const lg = (q, nom) => q.bords.find((b) => b.nom === nom).segs.reduce((s, t) => s + longueur(t), 0);
  return {
    devant, dos, pieces: [piece(devant, p), piece(dos, p)],
    placePince: devant.bords[4].pinces[0] ? longueur(devant.bords[4].segs[1]) / devant.longTaille : undefined,
    tourPoitrine: p.poitrine + p.aisancePoitrine,
    // Biais pour finir l'encolure et les emmanchures.
    biais: 2 * (lg(devant, 'encolure') + lg(dos, 'encolure') + lg(devant, 'emmanchure') + lg(dos, 'emmanchure')),
  };
}
