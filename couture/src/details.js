// Détails ajoutés au vêtement : manches, col, patte de boutonnage, poches et volant.
import { bezier, courbeTangente, decaler, longueur, pointA, unitaire } from './geom.js';
import { PATTE, auPli, contourCoupe, fmt } from './jupe.js';

const segments = (q, nom) => q.bords.find((b) => b.nom === nom).segs;
const total = (segs) => segs.reduce((s, t) => s + longueur(t), 0);

/** Pièce simple : bords cousus dans le sens horaire, chacun avec sa marge. */
function faire({ bords, ...reste }) {
  const couture = bords.flatMap((b) => b.pts);
  return { bords, couture, coupe: contourCoupe(bords), pinces: [], crans: [], notes: [], pli: null, sobre: true, ...reste };
}
function rectangle(l, h, marges, reste) {
  const c = [[0, 0], [l, 0], [l, h], [0, h]], noms = ['haut', 'droite', 'bas', 'gauche'];
  return faire({ bords: noms.map((nom, i) => ({ nom, pts: [c[i], c[(i + 1) % 4]], marge: marges[i] })), l, h, ...reste });
}

/** Tour du bras à la distance s de l'épaule. */
export const tourBras = (p, s) => p.bras + (p.poignet - p.bras) * Math.min(1, Math.max(0, (s - 12) / 46));

/** Moitié de tête de manche, du sommet (0, 0) au dessous de bras (l, h). */
function demiTete(l, h, dos) {
  const m = dos ? [l * 0.53, h * 0.44] : [l * 0.5, h * 0.5], u = unitaire([0, 0], [l * 0.45, h * 0.72]), k = l * 0.22;
  return [...bezier([0, 0], [l * 0.27, 0], [m[0] - u[0] * k, m[1] - u[1] * k], m, 14),
    ...bezier(m, [m[0] + u[0] * k, m[1] + u[1] * k], [l * (dos ? 0.8 : 0.74), h], [l, h], 14).slice(1)];
}

/** Manche montée : la tête suit la longueur exacte des emmanchures, plus un léger embu. */
export function tracerManche(p, devant, dos) {
  const E = [devant, dos].map((q) => total(segments(q, 'emmanchure'))), ballon = p.manche === 'ballon';
  const k = ballon ? 1.45 : 1.05, largeur = (h, i) => {
    let a = 2, b = 60;
    for (let n = 0; n < 40; n++) { const m = (a + b) / 2; if (longueur(demiTete(m, h, i === 1)) < E[i] * k) a = m; else b = m; }
    return a;
  };
  // La tête s'abaisse tant que la manche est trop étroite pour le bras.
  let h = (E[0] + E[1]) * 0.33 + (ballon ? 2 : 0), l;
  for (;;) { l = [largeur(h, 0), largeur(h, 1)]; if (l[0] + l[1] >= p.bras + 5 || h < 6) break; h -= 0.3; }
  const L = Math.max(p.longueurManche, h + 3), W = l[0] + l[1], t = (L - h) / (60 - h);
  const bas = p.manche === 'cloche' ? W * (1.12 + 0.5 * t) : ballon ? W * 1.04 : W + (Math.min(W, Math.max(p.poignet + 8, tourBras(p, L) + 3)) - W) * Math.min(1, t * 1.05);
  const d = (W - bas) / 2, pente = Math.hypot(d, L - h), evase = d < 0 ? Math.min((-d / (L - h)) * (W - 2 * d) / 4, (L - h) * (1 - (L - h) / pente) + 1.5) : 0, yb = L - evase;
  const xa = l[0] - d, xr = -(l[1] - d), v = unitaire([0, 0], [1, (2 * evase) / Math.abs(xa)]);
  const tete = [demiTete(l[0], h, false), demiTete(l[1], h, true).map(([x, y]) => [-x, y]).reverse()];
  const ourlet = d < 0 ? courbeTangente([{ p: [xa, yb], t: [-v[0], v[1]] }, { p: [0, L], t: [-1, 0] }, { p: [xr, yb], t: [-v[0], -v[1]] }], 12) : [[xa, yb], [xr, yb]];
  const bords = [
    { nom: 'teteDos', segs: [tete[1]] }, { nom: 'teteDevant', segs: [tete[0]] },
    { nom: 'dessous', segs: [[[l[0], h], [xa, yb]]] }, { nom: 'ourlet', segs: [ourlet] }, { nom: 'dessousDos', segs: [[[xr, yb], [-l[1], h]]] },
  ];
  const poignet = ballon ? tourBras(p, L) + 3 : 0, crans = [{ p: [0, 0], d: [0, -1], l: Math.max(0.5, p.marge) }];
  // Mêmes crans que sur les emmanchures, à la même distance du dessous de bras.
  [devant, dos].forEach((q, i) => {
    const e = segments(q, 'emmanchure')[0], n = Math.round(e.length * 0.6), s = longueur(e.slice(n)) * (longueur(tete[i]) / E[i]);
    const c = i ? tete[1] : [...tete[0]].reverse(), a = pointA(c, s), b = pointA(c, s + 0.2), v = unitaire(a, b), g = i ? 1 : -1;
    crans.push({ p: a, d: [v[1] * g, -v[0] * g], l: Math.max(0.5, p.marge), double: i === 1 });
  });
  const plats = bords.map((b) => ({ nom: b.nom, pts: b.segs[0], marge: b.nom === 'ourlet' && !ballon ? 2.5 : p.marge, ourlet: b.nom === 'ourlet' && !ballon }));
  const pieces = [faire({ id: 'manche', titre: 'Manche', consigne: 'Couper 2 fois, en miroir', bords: plats, crans, droitFil: [[0, h * 0.45], [0, L - 1.5]], texte: [1.2, h * 0.7],
    notes: ballon ? [`Froncer la tête à ${fmt((E[0] + E[1]))} cm, le bas à ${fmt(poignet)} cm`] : ['Un cran devant, deux crans dos'] })];
  if (ballon) pieces.push(rectangle(6, poignet, [p.marge, p.marge, p.marge, p.marge], { id: 'bracelet', titre: 'Bracelet', consigne: 'Couper 2 fois', droitFil: [[1.2, 2], [1.2, poignet - 2]], pliure: [[3, 0], [3, poignet]], texte: [2.6, poignet / 2 + 5], vertical: true }));
  return { zone: 'manche', bords, h, L, l, W, bas, pieces, poignet, serre: ballon ? poignet / longueur(ourlet) : 1, emmanchure: E, tete: tete.map(longueur) };
}

/** Col claudine à plat : on suit l'encolure, épaule contre épaule. */
export function tracerCol(p, devant, dos) {
  const large = Math.min(6.5, Math.max(4, (devant.P[1] - devant.yMilieu) * 0.55));
  const forme = (q) => {
    const c = segments(q, 'encolure')[0], n = 30, l = longueur(c), int = [], ext = [];
    const pts = Array.from({ length: n + 1 }, (_, i) => pointA(c, (l * i) / n)), dehors = decaler(pts, -1);
    pts.forEach((a, i) => {
      const s = (l * i) / n, w = q.dos ? 1 : Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - s / (large * 0.8)) ** 2));
      // Près de l'épaule, la largeur suit la couture pour que devant et dos se raccordent.
      const e = unitaire(q.haut, q.tip), f = Math.max(0, (i / n - 0.55) / 0.45) ** 1.5, o = i ? unitaire(a, dehors[i]) : [0, 1];
      const u = unitaire([0, 0], [o[0] * (1 - f) + e[0] * f, o[1] * (1 - f) + e[1] * f]);
      int.push(a); ext.push([Math.max(0, a[0] + u[0] * large * w), a[1] + u[1] * large * w]);
    });
    return { int, ext };
  };
  const a = forme(devant), b = forme(dos), ajout = (f) => [...f.int, ...[...f.ext].reverse()];
  // Le devant est retourné et posé contre le dos, le long de l'épaule.
  const uf = unitaire(devant.haut, devant.tip), ub = unitaire(dos.haut, dos.tip);
  const poser = ([x, y]) => {
    const v = [x - devant.haut[0], y - devant.haut[1]], s = v[0] * uf[0] + v[1] * uf[1], n = -v[0] * uf[1] + v[1] * uf[0];
    return [dos.haut[0] + s * ub[0] + n * ub[1], dos.haut[1] + s * ub[1] - n * ub[0]];
  };
  const int = [...b.int, ...a.int.map(poser).reverse().slice(1)], ext = [...b.ext, ...a.ext.map(poser).reverse().slice(1)];
  const pli = auPli(p, true);
  const bords = [
    { nom: 'encolure', pts: int, marge: p.marge }, { nom: 'exterieur', pts: [...ext].reverse(), marge: 0.7 },
    { nom: 'milieu', pts: [b.ext[0], b.int[0]], marge: pli ? 0 : p.marge },
  ];
  const y = (b.int[0][1] + b.ext[0][1]) / 2;
  return {
    ajouts: [{ dos: false, contour: ajout(a) }, { dos: true, contour: ajout(b) }],
    piece: faire({ id: 'col', titre: 'Col', consigne: pli ? 'Couper 2 fois au pli' : 'Couper 4 fois', fois: 2, bords, pli: pli ? [[0, b.int[0][1] + 0.6], [0, b.ext[0][1] - 0.6]] : null, petit: true,
      droitFil: [[1.6, b.int[0][1] + 0.9], [1.6, b.ext[0][1] - 0.6]], texte: [2.1, y] }),
  };
}

export function tracerPatte(p, hauteur) {
  return rectangle(4 * PATTE, hauteur, [p.marge, p.marge, p.marge, p.marge], {
    id: 'patte', titre: 'Patte de boutonnage', consigne: 'Couper 2 fois, entoiler', droitFil: [[1, 6], [1, Math.min(30, hauteur - 4)]], pliure: [[2 * PATTE, 0], [2 * PATTE, hauteur]], texte: [2 * PATTE - 0.5, Math.min(30, hauteur - 4)], vertical: true,
  });
}

/** Boutons au milieu devant, du haut vers le bas, avec un bouton à la taille. */
export function placerBoutons(yHaut, yBas) {
  const n1 = yHaut < 0 ? Math.max(1, Math.round((-1.5 - yHaut) / 8.5)) : 0, y0 = yHaut + 1.5, ys = [];
  for (let i = 0; i < n1; i++) ys.push(y0 + ((0 - y0) * i) / n1);
  for (let y = n1 ? 0 : y0; y < yBas - 6; y += 9.5) ys.push(y);
  return ys;
}

export function tracerPoches(p) {
  if (p.poches === 'plaquees') {
    const l = 14, h = 16, y = p.hautHanches * 0.6, x = Math.max(PATTE + 3, 6), c = 2.5;
    const forme = [[0, 0], [l, 0], [l, h - c], [l - c, h], [c, h], [0, h - c]];
    const bords = forme.map((a, i) => ({ nom: i ? 'tour' : 'haut', pts: [a, forme[(i + 1) % 6]], marge: i ? p.marge : 3, ourlet: !i }));
    return {
      ajout: forme.map(([a, b]) => [a + x, b + y]),
      piece: faire({ id: 'poche', titre: 'Poche', consigne: 'Couper 2 fois', bords, droitFil: [[1.8, 2], [1.8, h - 3.5]], texte: [2.8, 6], notes: [`À ${fmt(x)} cm du milieu, ${fmt(y)} cm sous la taille`], petit: true }),
    };
  }
  const haut = 4, ouv = 15;
  const dehors = [...bezier([0, 0], [7, -1.5], [14, 4], [15, 12], 12), ...bezier([15, 12], [16, 22], [9, 27], [0, haut + ouv + 3], 14).slice(1)];
  const bords = [{ nom: 'sac', pts: dehors, marge: p.marge }, { nom: 'ouverture', pts: [dehors.at(-1), [0, 0]], marge: p.marge }];
  return {
    piece: faire({ id: 'sac', titre: 'Sac de poche', consigne: 'Couper 4 fois', fois: 2, bords, droitFil: [[2, 3], [2, 19]], texte: [3, 11], notes: [`Haut du sac à ${fmt(PLACE_SAC)} cm sous la taille, sur le côté`], petit: true,
      crans: [haut, haut + ouv].map((y) => ({ p: [0, y], d: [-1, 0], l: Math.max(0.5, p.marge) })) }),
  };
}
export const PLACE_SAC = 4;

/** Volant froncé : assez de lés pour passer dans la laize, deux par deux. */
export function tracerVolant(p, tourBas, laize) {
  const tour = tourBas * p.ampleurVolant, max = laize / 2 - 2.5 - 2 * p.marge, paires = Math.ceil(tour / 2 / max), l = tour / 2 / paires, h = p.volant;
  return {
    h, tour, les: 2 * paires,
    piece: rectangle(l, h, [p.marge, p.marge, p.ourlet > 2 ? 2 : p.ourlet, p.marge], { id: 'volant', titre: 'Volant', consigne: `Couper ${2 * paires} fois`, fois: paires, droitFil: [[3, 1], [3, h - 1]], texte: [4, Math.min(h * 0.4, 6)], petit: h < 9, notes: h < 9 ? [] : [`Froncer l’ensemble à ${fmt(tourBas, 0)} cm`] }),
  };
}
/** Quart de volant pour la 3D : le haut se fronce sur l'ourlet. */
export function quartVolant(ourlet, k, h, dos) {
  const l = longueur(ourlet) * k;
  return { zone: 'volant', dos, l, fronce: k, bords: [{ nom: 'haut', segs: [[[0, 0], [l, 0]]] }, { nom: 'cote', segs: [[[l, 0], [l, h]]] }, { nom: 'ourlet', segs: [[[l, h], [0, h]]] }, { nom: 'milieu', segs: [[[0, h], [0, 0]]] }] };
}
