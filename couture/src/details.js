// Détails ajoutés au vêtement : manches, col, patte de boutonnage, poches et volant.
import { bezier, courbeTangente, cranEmmanchure, decaler, lerp, longueur, pointA, rogner, unitaire } from './geom.js';
import { modifier } from './libre.js';
import { auPli, bordCote, contourCoupe, fmt, jambes, manteau, PATTE, veste } from './jupe.js';

const segments = (q, nom) => q.bords.find((b) => b.nom === nom).segs;
const total = (segs) => segs.reduce((s, t) => s + longueur(t), 0);
/** Applique le dessin libre à une pièce rapportée ; les bords « verrou » sont cousus et ne bougent pas. */
export function dessinerForme(zone, bords, p, dos = false) { const q = { zone, dos, bords }; modifier([q], p); return q; }
/** Écarts dessinés le long d'un bord, relevés à pas régulier pour la 3D. */
export const releve = (q, nom, n = 40) => { const e = q.bords.find((b) => b.nom === nom)?.ecart; return Array.from({ length: n + 1 }, (_, i) => e?.(i / n) ?? [0, 0]); };
const net = (q) => q.bords.map((b) => ({ nom: b.nom, pts: b.segs.flatMap((s, i) => (i ? s.slice(1) : s)) }));

/** Pièce simple : bords cousus dans le sens horaire, chacun avec sa marge. */
export function faire({ bords, ...reste }) {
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
  const E = [devant, dos].map((q) => total(segments(q, 'emmanchure'))), ballon = p.manche === 'ballon', chemise = p.manche === 'poignet', cotes = p.manche === 'cotes';
  const k = ballon ? 1.45 : 1.05, largeur = (h, i) => {
    let a = 2, b = 110;
    for (let n = 0; n < 40; n++) { const m = (a + b) / 2; if (longueur(demiTete(m, h, i === 1)) < E[i] * k) a = m; else b = m; }
    return a;
  };
  // La tête s'abaisse tant que la manche est trop étroite pour le bras.
  let h = (E[0] + E[1]) * 0.33 + (ballon ? 2 : 0), l, W, bas, L;
  for (;;) { l = [largeur(h, 0), largeur(h, 1)]; if (l[0] + l[1] >= p.bras + (manteau(p) ? 10 : 5) || h < 6) break; h -= 0.3; }
  const hp = chemise || cotes ? 6 : ballon ? 3 : 0; // hauteur finie du poignet, comprise dans la longueur
  L = Math.max(p.longueurManche - hp, h + (p.manche === 'deux' ? 6 : 3)); W = l[0] + l[1];
  const t = (L - h) / (60 - h);
  bas = p.manche === 'cloche' ? W * (1.12 + 0.5 * t) : ballon ? W * 1.04 : cotes ? Math.min(W, Math.max(tourBras(p, L + hp) + 7, W * (1 - 0.36 * Math.min(1, t)))) : chemise ? Math.min(W, Math.max((tourBras(p, L + hp) + 5) * 1.25, W * (1 - 0.42 * Math.min(1, t)))) : W + (Math.min(W, Math.max(p.poignet + (p.manche === 'deux' ? (veste(p) ? 10 : 13) : manteau(p) ? 14 : 8), tourBras(p, L) + 3)) - W) * Math.min(1, t * 1.05);
  if (p.manche === 'deux') return deuxPieces(p, [devant, dos], E, { l, h, L, W, bas });
  const d = (W - bas) / 2, pente = Math.hypot(d, L - h), evase = d < 0 ? Math.min((-d / (L - h)) * (W - 2 * d) / 4, (L - h) * (1 - (L - h) / pente) + 1.5) : 0, yb = L - evase;
  const xa = l[0] - d, xr = -(l[1] - d), v = unitaire([0, 0], [1, (2 * evase) / Math.abs(xa)]);
  let tete = [demiTete(l[0], h, false), demiTete(l[1], h, true).map(([x, y]) => [-x, y]).reverse()];
  const ourlet = d < 0 ? courbeTangente([{ p: [xa, yb], t: [-v[0], v[1]] }, { p: [0, L], t: [-1, 0] }, { p: [xr, yb], t: [-v[0], -v[1]] }], 12) : [[xa, yb], [xr, yb]];
  const creux = [['milieu', 0.5]], coude = L - h > 10 ? creux : [], q = dessinerForme('manche', [
    { nom: 'teteDos', segs: [tete[1]], reperes: creux }, { nom: 'teteDevant', segs: [tete[0]], reperes: creux },
    { nom: 'dessous', segs: [[[l[0], h], [xa, yb]]], reperes: coude }, { nom: 'ourlet', segs: [ourlet], reperes: creux }, { nom: 'dessousDos', segs: [[[xr, yb], [-l[1], h]]], reperes: coude },
  ], p), { bords } = q;
  if (q.modifie) {
    const de = (nom) => bords.find((b) => b.nom === nom).segs[0], o = de('ourlet'), a = de('dessous')[0], z = de('teteDos')[0];
    tete = [de('teteDevant'), de('teteDos')]; l = [a[0], -z[0]]; h = (a[1] + z[1]) / 2; W = l[0] + l[1]; bas = o[0][0] - o.at(-1)[0]; L = Math.max(...o.map((v) => v[1]));
  }
  const poignet = ballon ? tourBras(p, L) + 3 : chemise ? tourBras(p, L + hp) + 5 : cotes ? tourBras(p, L + hp) + 1.5 : 0, crans = [{ p: [...tete[0][0]], d: [0, -1], l: Math.max(0.5, p.marge) }];
  // Mêmes crans que sur les emmanchures, à la même distance du dessous de bras.
  [devant, dos].forEach((q, i) => {
    const s = cranEmmanchure(segments(q, 'emmanchure')).reste * (longueur(tete[i]) / E[i]);
    const c = i ? tete[1] : [...tete[0]].reverse(), a = pointA(c, s), b = pointA(c, s + 0.2), v = unitaire(a, b), g = i ? 1 : -1;
    crans.push({ p: a, d: [v[1] * g, -v[0] * g], l: Math.max(0.5, p.marge), double: i === 1 });
  });
  const plats = bords.map((b) => ({ nom: b.nom, pts: b.segs[0], marge: b.nom === 'ourlet' && !hp ? (manteau(p) ? 4 : 2.5) : p.marge, ourlet: b.nom === 'ourlet' && !hp }));
  const pieces = [faire({ id: 'manche', titre: 'Manche', consigne: 'Couper 2 fois, en miroir', bords: plats, crans, droitFil: [[0, h * 0.45], [0, L - 1.5]], texte: [1.2, h * 0.7],
    notes: ballon ? [`Froncer la tête à ${fmt((E[0] + E[1]))} cm`, `Froncer le bas à ${fmt(poignet)} cm`] : chemise ? [`Froncer ou plisser le bas à ${fmt(poignet)} cm`, 'Fente de 10 cm au bas, côté dos'] : cotes ? [`Répartir le bas sur un poignet de ${fmt(poignet)} cm`, 'Un cran devant, deux crans dos'] : ['Un cran devant, deux crans dos', ...(longueur(tete[0]) + longueur(tete[1]) > (E[0] + E[1]) * 1.09 ? [`Froncer la tête à ${fmt(E[0] + E[1])} cm`] : [])] })];
  if (chemise) pieces.push(rectangle(2 * hp, poignet + 2, [p.marge, p.marge, p.marge, p.marge], { id: 'poignet', titre: 'Poignet', consigne: 'Couper 2 fois, entoiler', droitFil: [[1.4, 2], [1.4, poignet - 1]], pliure: [[hp, 0], [hp, poignet + 2]], texte: [hp + 3, poignet / 2 + 6], vertical: true }));
  if (cotes) pieces.push(rectangle(2 * hp, poignet, [p.marge, p.marge, p.marge, p.marge], { id: 'poignet', titre: 'Poignet', consigne: 'Couper 2 fois', droitFil: [[1.4, 2], [1.4, poignet - 2]], pliure: [[hp, 0], [hp, poignet]], texte: [hp + 3, poignet / 2 + 5], vertical: true, notes: ['En bord-côte'] }));
  if (ballon) pieces.push(rectangle(6, poignet, [p.marge, p.marge, p.marge, p.marge], { id: 'bracelet', titre: 'Bracelet', consigne: 'Couper 2 fois', droitFil: [[1.2, 2], [1.2, poignet - 2]], pliure: [[3, 0], [3, poignet]], texte: [2.6, poignet / 2 + 5], vertical: true }));
  return { ...q, tourBas: tourBras(p, L), bords, h, L, l, W, bas, pieces, poignet, hp, emmanchure: E, tete: tete.map(longueur) };
}

const AVANCE = 2.5; // décalage des coutures devant vers le dessous
/** Partage une moitié de tête de manche à la distance x du sommet. */
function partager(tete, x) {
  const i = tete.findIndex((v) => v[0] >= x), a = tete[i - 1], b = tete[i], m = lerp(a, b, (x - a[0]) / (b[0] - a[0]));
  return [[...tete.slice(0, i), m], [m, ...tete.slice(i).filter((v) => v[0] > x + 1e-6)]];
}
/** Largeur d'un contour à la hauteur y. */
function envergure(q, y) {
  const xs = [], c = q.bords.flatMap((b) => b.segs[0]);
  c.forEach((a, i) => { const b = c[(i + 1) % c.length]; if (a[1] > y !== b[1] > y) xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])); });
  return xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
}

/**
 * Manche tailleur. La manche est pliée en deux sur ses lignes devant et dos, coudée, puis partagée :
 * le dessus déborde un peu sous le bras, le dessous est plus étroit, et leurs coutures ne se voient pas de face.
 * Le dessous est vu de l'extérieur, le devant à gauche ; il porte la marque `dos`.
 */
function deuxPieces(p, demis, E, { l, h, L, W, bas }) {
  const force = Math.min(1, Math.max(0, (L - h - 12) / 25)), yc = h + (L - h) * 0.45, xF = l[0] / 2, xB = -l[1] / 2;
  const coude = [xF - 1.1 * force, xB + ((W - bas) / 2) * 0.25], pied = [xF - 0.2 * force, xF - 0.2 * force - bas / 2];
  const pente = Math.min(0.18, (pied[0] + pied[1] - coude[0] - coude[1]) / 2 / (L - yc)), yBas = (x) => L - (x - (pied[0] + pied[1]) / 2) * pente; // l'ourlet est d'équerre avec l'avant-bras
  const biais = Math.max(0, (pied[1] - xB) / (L - h)), RECUL = [1.5, 1, 0].map((v) => v * Math.min(1, 0.2 / (biais || 1))); // plus la couture dos est en biais, moins on la décale
  const couture = (a, b, c) => { const u = unitaire(a, b), v = unitaire(b, c); return courbeTangente([{ p: a, t: u }, { p: b, t: unitaire([0, 0], [u[0] + v[0], u[1] + v[1]]) }, { p: c, t: v }], 12); };
  const tF = partager(demiTete(l[0], h, false), xF + AVANCE), tB = partager(demiTete(l[1], h, true), -xB + RECUL[0]), haut = [tF[0].at(-1)[1], tB[0].at(-1)[1]];
  const en = (x, y) => [x, y ?? yBas(x)], miroir = (pts) => pts.map(([x, y]) => [-x, y]), milieu = [['milieu', 0.5]], plie = L - h > 10 ? milieu : [];
  const avant = (s) => couture([xF + s, haut[0]], [coude[0] + s, yc], en(pied[0] + s)), arriere = (s) => couture([xB + s * RECUL[0], haut[1]], [coude[1] + s * RECUL[1], yc], en(pied[1] + s * RECUL[2]));
  const [dF, dB, sF, sB] = [avant(AVANCE), arriere(-1), miroir(avant(-AVANCE)), miroir(arriere(1))], retour = (t) => [...t].reverse();
  const q = dessinerForme('manche', [
    { nom: 'teteDos', segs: [retour(miroir(tB[0]))], reperes: milieu }, { nom: 'teteDevant', segs: [tF[0]], reperes: milieu },
    { nom: 'saignee', segs: [dF], reperes: plie }, { nom: 'ourlet', segs: [[dF.at(-1), dB.at(-1)]], reperes: milieu }, { nom: 'coude', segs: [retour(dB)], reperes: plie },
  ], p), sous = dessinerForme('manche', [
    { nom: 'teteDevant', segs: [tF[1].map(([x, y]) => [x - l[0], y])], reperes: milieu }, { nom: 'teteDos', segs: [retour(tB[1].map(([x, y]) => [l[1] - x, y]))], reperes: milieu },
    { nom: 'coude', segs: [sB], reperes: plie }, { nom: 'ourlet', segs: [[sB.at(-1), sF.at(-1)]], reperes: milieu }, { nom: 'saignee', segs: [retour(sF)], reperes: plie },
  ], p, true);
  const lg = (o, nom) => longueur(segments(o, nom)[0]), noms = ['teteDevant', 'teteDos'], tete = noms.map((n) => lg(q, n) + lg(sous, n)), part = noms.map((n, i) => lg(q, n) / tete[i]);
  const modifie = !!(q.modifie || sous.modifie), jeu = { saignee: longueur(dF) - longueur(sF), coude: longueur(dB) - longueur(sB) }, m = Math.max(0.5, p.marge);
  const cran = (o, nom, s, double) => { const c = segments(o, nom)[0], a = pointA(c, s), v = unitaire(pointA(c, Math.max(0, s - 0.1)), pointA(c, s + 0.1)); return { p: a, d: [v[1], -v[0]], l: m, double }; };
  const crans = [[{ p: [...segments(q, 'teteDevant')[0][0]], d: [0, -1], l: m }], []];
  // Crans des emmanchures : selon l'endroit, ils tombent sur le dessus ou sur le dessous.
  demis.forEach((o, i) => {
    const s = cranEmmanchure(segments(o, 'emmanchure')).reste * (tete[i] / E[i]), bout = lg(sous, noms[i]), bas = s < bout, piece = bas ? sous : q, reste = bas ? s : s - bout;
    crans[+bas].push(cran(piece, noms[i], i ? reste : lg(piece, noms[i]) - reste, i === 1));
  });
  // Crans au coude, à la même proportion des deux côtés de chaque couture.
  if (force) for (const nom of ['saignee', 'coude']) [q, sous].forEach((o, i) => crans[i].push(cran(o, nom, lg(o, nom) * ((nom === 'saignee') === !i ? 0.42 : 0.58), nom === 'coude')));
  const plats = (o) => o.bords.map((b) => ({ nom: b.nom, pts: b.segs[0], marge: b.nom === 'ourlet' ? (L - h < 12 ? 2 : 4) : p.marge, ourlet: b.nom === 'ourlet' }));
  const dire = ['saignee', 'coude'].flatMap((nom) => { const e = lg(q, nom) - lg(sous, nom), lieu = nom === 'coude' ? 'Couture dos' : 'Couture devant'; return Math.abs(e) < 0.15 ? [] : [`${lieu} : ${e > 0 ? 'soutenir' : 'étirer'} de ${fmt(Math.abs(e))} cm au coude`]; });
  const fil = xB * 0.55, wSous = -xF * 0.5, aise = Math.min(3, (L - h) * 0.2), pieces = [
    faire({ id: 'manche', titre: 'Dessus de manche', consigne: 'Couper 2 fois, en miroir', bords: plats(q), crans: crans[0], droitFil: [[fil, h * 0.75], [fil, yc + (L - yc) * 0.4]], texte: [fil + 1.2, Math.min(h + 6, L - 4)], notes: ['Un cran devant, deux crans dos', ...dire] }),
    faire({ id: 'manche-dessous', titre: 'Dessous de manche', consigne: 'Couper 2 fois, en miroir', bords: plats(sous), crans: crans[1], droitFil: [[wSous, h + aise], [wSous, L - aise]], texte: [wSous + 0.9, Math.min(h + 8, (h + L) / 2 + 1)], petit: true }),
  ];
  const nb = 3, manchette = veste(p) && force === 1 ? Array.from({ length: nb }, (_, i) => { const c = segments(q, 'coude')[0], a = pointA(c, 3.5 + 1.9 * i); return [a[0] + 1.3, a[1]]; }) : [];
  // En 3D : lignes devant et dos de la manche pliée, à chaque hauteur.
  const tube = (y) => { const t = y < yc ? Math.max(0, (y - h) / (yc - h)) : Math.min(1.2, (y - yc) / (L - yc)); return y < yc ? [xF + (coude[0] - xF) * t, xB + (coude[1] - xB) * t] : [coude[0] + (pied[0] - coude[0]) * t, coude[1] + (pied[1] - coude[1]) * t]; };
  return { ...q, modifie, sous, part, jeu, tube, manchette, tourBas: tourBras(p, L), h, L, l, W: modifie ? envergure(q, h + 0.5) + envergure(sous, h + 0.5) : W, bas: lg(q, 'ourlet') + lg(sous, 'ourlet'), pieces, poignet: 0, hp: 0, emmanchure: E, tete };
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
  const pli = auPli(p, true), tE = longueur(a.ext) / longueur(ext);
  const q = dessinerForme('col', [{ nom: 'encolure', segs: [int], verrou: true }, { nom: 'exterieur', segs: [[...ext].reverse()], reperes: [['devant', tE * 0.4], ['epaule', tE]] }, { nom: 'milieu', segs: [[b.ext[0], b.int[0]]] }], p);
  const [, dehors] = net(q), bords = net(q).map((o) => ({ ...o, marge: o.nom === 'exterieur' ? 0.7 : o.nom === 'milieu' && pli ? 0 : p.marge })), bout = dehors.pts.at(-1);
  const y = (b.int[0][1] + bout[1]) / 2;
  // Dessiné, le col se partage à l'épaule pour se poser sur le devant et sur le dos.
  const cote = ([x, y]) => ub[0] * (y - dos.haut[1]) - ub[1] * (x - dos.haut[0]), rendre = ([x, y]) => {
    const v = [x - dos.haut[0], y - dos.haut[1]], s = v[0] * ub[0] + v[1] * ub[1], n = v[0] * ub[1] - v[1] * ub[0];
    return [Math.max(0, devant.haut[0] + s * uf[0] - n * uf[1]), devant.haut[1] + s * uf[1] + n * uf[0]];
  };
  const contour = [...int, ...dehors.pts], poses = q.modifie ? [rogner(contour, (v) => -cote(v)).map(rendre), rogner(contour, cote)] : [ajout(a), ajout(b)];
  return {
    formes: [q], ajouts: poses.map((contour, i) => ({ dos: i === 1, contour })),
    piece: faire({ id: 'col', titre: 'Col', consigne: pli ? 'Couper 2 fois au pli' : 'Couper 4 fois', fois: 2, bords, pli: pli ? [[0, b.int[0][1] + 0.6], [0, bout[1] - 0.6]] : null, petit: true,
      droitFil: [[1.6, b.int[0][1] + 0.9], [1.6, bout[1] - 0.6]], texte: [2.1, y] }),
  };
}

/** Col debout : pied de col, et tombant à pointes pour le col chemise. */
export function tracerColDebout(p, devant, dos) {
  const n = total(segments(devant, 'encolure')) + total(segments(dos, 'encolure')), epais = manteau(p), h = epais ? 3.6 : 3, e = epais ? 0 : PATTE, N = n + e, mg = p.marge;
  // Le pied se courbe vers le haut au devant pour suivre le cou ; son bord bas mesure l'encolure.
  let l = N;
  const bas = () => bezier([0, 0], [l * 0.5, 0], [l * 0.8, -0.2], [l, -1.6], 24);
  for (let i = 0; i < 6; i++) l += N - longueur(bas());
  const b = bas(), long = bezier([0, -h], [l * 0.5, -h], [l * 0.78, -h - 0.2], [l - 1.4, -h - 1.1], 22), haut = [...long, ...bezier([l - 1.4, -h - 1.1], [l - 0.4, -h - 1.2], [l + 0.1, -h - 0.6], [l, -1.6], 8).slice(1)];
  // Sous un tombant, le pied garde sa hauteur : c'est le tombant qui se dessine.
  const formes = [], tP = longueur(long) / longueur(haut), pied = p.col === 'chemise' ? null : dessinerForme('pied', [{ nom: 'haut', segs: [haut], reperes: [['milieu', tP * 0.55], ['devant', tP * 0.98]] }, { nom: 'encolure', segs: [[...b].reverse()], verrou: true }, { nom: 'milieu', segs: [[[0, 0], [0, -h]]] }], p);
  if (pied) formes.push(pied);
  const hP = pied?.modifie ? -net(pied)[0].pts[0][1] : h;
  const pieces = [faire({ id: 'pied', titre: 'Pied de col', consigne: 'Couper 2 fois au pli', fois: 2, petit: true, bords: pied ? net(pied).map((o) => ({ ...o, marge: o.nom === 'milieu' ? 0 : mg })) : [{ nom: 'haut', pts: haut, marge: mg }, { nom: 'encolure', pts: [...b].reverse(), marge: mg }, { nom: 'milieu', pts: [[0, 0], [0, -h]], marge: 0 }],
    pli: [[0, -hP + 0.4], [0, -0.4]], droitFil: [[3.5, -1.5], [8, -1.5]], texte: [9, -1.5], notes: ['Cran : couture d’épaule'], crans: [{ p: pointA(b, total(segments(dos, 'encolure'))), d: [0, 1], l: Math.max(0.5, mg) }] })];
  let tombant = null;
  if (p.col === 'chemise') {
    const lt = l - e - 0.4, a = epais ? 6 : 4.4, b = epais ? 9 : 7.2;
    const q = dessinerForme('col', [{ nom: 'dehors', segs: [[[0, 0], [lt * 0.55, 0], [lt + 1.8, 0.6]]], reperes: [['milieu', 0.5]] }, { nom: 'pointe', segs: [[[lt + 1.8, 0.6], [lt, b]]], reperes: [['milieu', 0.5]] }, { nom: 'pied', segs: [bezier([lt, b], [lt * 0.75, b - 1.2], [lt * 0.5, a], [0, a], 22)], verrou: true }, { nom: 'milieu', segs: [[[0, a], [0, 0]]] }], p);
    formes.push(q);
    tombant = { arriere: epais ? 6 : 4.4, pointe: epais ? 9 : 7, ...(q.modifie ? { ecarts: releve(q, 'dehors') } : {}) };
    pieces.push(faire({ id: 'col', titre: 'Tombant de col', consigne: 'Couper 2 fois au pli', fois: 2, petit: true,
      bords: net(q).map((o) => ({ ...o, marge: o.nom === 'milieu' ? 0 : mg })),
      pli: [[0, net(q)[0].pts[0][1] + 0.5], [0, a - 0.5]], droitFil: [[3.5, 2.2], [8, 2.2]], texte: [9, 2] }));
  }
  return { formes, pieces, h, tombant, ...(pied?.modifie ? { hauteurs: releve(pied, 'haut').map(([, y]) => Math.max(1, h - y)) } : {}) };
}

/** Bande d'encolure en maille, plus courte que l'encolure pour qu'elle plaque. */
export function tracerBande(p, devant, dos) {
  const n = total(segments(devant, 'encolure')) + total(segments(dos, 'encolure')), l = n * 0.87, large = 1.8;
  const ajout = (q) => { const c = segments(q, 'encolure').flat(), pts = Array.from({ length: 31 }, (_, i) => pointA(c, (longueur(c) * i) / 30)), d = decaler(pts, -large); d[0] = [0, pts[0][1] + large * (p.formeEncolure === 'v' && !q.dos ? 1.3 : 1)]; const u = unitaire(q.haut, q.tip); d[30] = [q.haut[0] + u[0] * large, q.haut[1] + u[1] * large]; return [...pts, ...d.reverse()]; };
  return {
    ajouts: [{ dos: false, contour: ajout(devant) }, { dos: true, contour: ajout(dos) }],
    piece: rectangle(l, 2 * large, [p.marge, p.marge, p.marge, 0], { id: 'bande', titre: 'Bande d’encolure', consigne: 'Couper 1 fois au pli, dans la largeur', pli: [[0, 0.4], [0, 2 * large - 0.4]], pliure: [[0, large], [l, large]], droitFil: [[2, 0.6], [2, 3]], texte: [3, 1.4], petit: true }),
  };
}

/** Ceinture à nouer : cousue en tube, taillée en deux moitiés qui se joignent au milieu dos, avec ses passants. */
export function tracerLien(p) {
  const h = 5, tour = p.taille + p.serrage + 3, l = Math.round((tour + (manteau(p) ? 95 : 80)) / 2), m = [p.marge, p.marge, p.marge, p.marge];
  return { h, tour, pieces: [
    rectangle(2 * h, l, m, { id: 'lien', titre: 'Ceinture à nouer', consigne: 'Couper 2 fois', droitFil: [[1.5, 6], [1.5, 40]], pliure: [[h, 0], [h, l]], texte: [h - 0.6, 40], vertical: true, notes: [`Finie : ${fmt(2 * l)} × ${h} cm`] }),
    rectangle(4, h + 2.5, m, { id: 'passant', titre: 'Passant', consigne: 'Couper 2 fois', petit: true, droitFil: [[0.7, 1], [0.7, h + 1.5]], texte: [2.6, h + 1.2], vertical: true }),
  ] };
}

/** Bord-côte du bas : plus court que l'ourlet, il se pose en l'étirant. */
export function tracerBordCote(p, tour) {
  const h = bordCote(p), l = Math.min(tour, Math.max(tour * 0.86, p.hanches * 0.94));
  return { tour: l, h, piece: rectangle(l / 2, 2 * h, [p.marge, p.marge, p.marge, 0], { id: 'bordcote', titre: 'Bord-côte du bas', consigne: 'Couper 1 fois au pli, dans la largeur', pli: [[0, 0.6], [0, 2 * h - 0.6]], pliure: [[0, h], [l / 2, h]], droitFil: [[2, 1], [2, h - 1]], texte: [4, 3], petit: true, notes: [`Fermé en rond : ${fmt(l)} cm, à étirer sur ${fmt(tour)} cm`] }) };
}

/**
 * Capuche en deux moitiés. Le bas mesure la demi-encolure ; l'arrière monte, s'arrondit sur la tête et revient au bord du visage.
 * En 3D, seules comptent la profondeur et la hauteur : elle est rabattue dans le dos.
 */
export function tracerCapuche(p, devant, dos) {
  const n = total(segments(devant, 'encolure')) + total(segments(dos, 'encolure')), k = p.encolure - 38, H = 35 + 0.35 * k, epais = manteau(p);
  let l = n;
  const bas = () => bezier([0, 0], [l * 0.3, 1.6], [l * 0.65, 1.2], [l, -2.4], 24);
  for (let i = 0; i < 8; i++) l += n - longueur(bas());
  const large = Math.max(25.5 + 0.3 * k, l + 1.5), b = bas(), fond = [...bezier([0, -H], [large * 0.62, -H - 0.6], [large, -H * 0.86], [large, -H * 0.55], 24), ...bezier([large, -H * 0.55], [large, -H * 0.32], [l + 1.6, -9], [l, -2.4], 18).slice(1)];
  const q = dessinerForme('col', [{ nom: 'fond', segs: [fond], reperes: [['milieu', 0.35], ['dos', 0.7]] }, { nom: 'encolure', segs: [[...b].reverse()], verrou: true }, { nom: 'visage', segs: [[[0, 0], [0, -H]]], reperes: [['milieu', 0.5]] }], p);
  const bords = net(q).map((o) => ({ ...o, marge: o.nom === 'visage' ? 3 : p.marge, ourlet: o.nom === 'visage' })), pts = bords[0].pts, s = total(segments(dos, 'encolure')), r = [...b].reverse(), a = pointA(r, s);
  return {
    formes: [q], capuche: { profondeur: Math.max(...pts.map((v) => v[0])) - Math.min(...bords[2].pts.map((v) => v[0])), hauteur: -Math.min(...pts.map((v) => v[1])) },
    pieces: [faire({ id: 'capuche', titre: 'Capuche', consigne: epais ? 'Couper 4 fois' : 'Couper 2 fois, en miroir', ...(epais ? { fois: 2 } : {}), sobre: false, etroit: true, bords, droitFil: [[5, -H * 0.72], [5, -4]], texte: [7, -H * 0.55], crans: [{ p: a, d: [0, 1], l: Math.max(0.5, p.marge) }],
      notes: ['Cran : couture d’épaule', ...(epais ? ['Dessus et doublure'] : ['Bord du visage : coulisse de 2,5 cm pour le cordon'])] })],
  };
}

/** Poche kangourou : un seul morceau, posé au milieu devant juste au-dessus du bord-côte. */
export function tracerKangourou(p, devant) {
  const L = p.longueur - bordCote(p), h = Math.min(18, L - 2), haut = 10, large = Math.min(16, devant.hancheCote[0] - 5), y = L - h, forme = [[0, 0], [haut, 0], [large, h * 0.62], [large, h], [0, h]];
  const bords = [['haut', 2], ['ouverture', 2], ['cote', p.marge], ['bas', p.marge], ['milieu', 0]].map(([nom, marge], i) => ({ nom, marge, pts: [forme[i], forme[(i + 1) % 5]] }));
  return {
    ajout: { dos: false, id: 'poche', contour: forme.map(([a, b]) => [a, b + y]), piqures: [{ pts: [[0, y], [haut, y]], d: [0.25] }, { pts: [[haut, y], [large, y + h * 0.62]], d: [0.25, 1.6] }, { pts: [[large, y + h * 0.62], [large, y + h]], d: [0.25] }] },
    piece: faire({ id: 'poche', titre: 'Poche kangourou', consigne: 'Couper 1 fois au pli', bords, pli: [[0, 1.5], [0, h - 1.5]], droitFil: [[2.6, 2.5], [2.6, h - 3]], texte: [4, h * 0.45], petit: true, notes: ['Milieu sur milieu, bas pris dans la couture du bord-côte'] }),
  };
}

/** Parementure et sous-patte d'une braguette. */
export function tracerBraguette(p) {
  const h = Math.min(18, p.montant - 7), mg = p.marge;
  return [
    faire({ id: 'parementure', titre: 'Parementure', consigne: 'Couper 1 fois', unique: true, petit: true, bords: [{ nom: 'haut', pts: [[0, 0], [4.5, 0]], marge: mg }, { nom: 'tour', pts: bezier([4.5, 0], [4.5, h * 0.75], [3.6, h * 0.95], [0, h], 14), marge: mg }, { nom: 'bord', pts: [[0, h], [0, 0]], marge: mg }], droitFil: [[0.8, 2], [0.8, h - 3]], texte: [1.3, 5], notes: ['Braguette, côté gauche'] }),
    rectangle(8, h + 1, [mg, mg, mg, mg], { id: 'souspatte', titre: 'Sous-patte', consigne: 'Couper 1 fois', unique: true, petit: true, pliure: [[4, 0], [4, h + 1]], droitFil: [[0.8, 2], [0.8, h - 3]], texte: [1.4, 5], notes: ['À plier en deux'] }),
  ];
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

/** Poche plaquée : sur le devant d'une jupe, au dos d'un pantalon, sur la poitrine d'une chemise. */
export function tracerPoches(p, corsage) {
  if (p.poches === 'plaquees') {
    const dos = jambes(p.vetement), poitrine = !!corsage && ['chemise', 'tshirt'].includes(p.vetement);
    const large = manteau(p), x0 = p.boutonnage === 'croise' ? 10 : 7, l = large ? Math.max(Math.min(10, corsage.hancheCote[0] - x0 - 1), Math.min(17, corsage.hancheCote[0] - x0 - 2.5)) : poitrine ? 11 : 14, h = large ? Math.min(19, p.longueur - p.hautHanches * 0.3 - 6) : poitrine ? 13 : dos ? 15 : 16, y = large ? p.hautHanches * 0.3 : poitrine ? corsage.P[1] - 1.5 : dos ? 7 : p.hautHanches * 0.6, x = large ? x0 : poitrine ? Math.max(4.5, corsage.P[0] * 0.27) : dos ? 7 : 6, c = 2.5;
    const forme = [[0, 0], [l, 0], [l, h - c], [l - c, h], [c, h], [0, h - c]];
    const bords = forme.map((a, i) => ({ nom: i ? 'tour' : 'haut', pts: [a, forme[(i + 1) % 6]], marge: i ? p.marge : 3, ourlet: !i }));
    const lieu = poitrine ? [`Une seule, à gauche : à ${fmt(x)} cm du milieu devant`, `Haut à la hauteur du dessous de bras`] : [`À ${fmt(x)} cm du milieu ${dos ? 'dos' : 'devant'}, ${fmt(y)} cm sous la taille`];
    return {
      ajout: { dos, seul: poitrine, id: 'poche', contour: forme.map(([a, b]) => [a + x, b + y]) },
      piece: faire({ id: 'poche', titre: 'Poche', consigne: poitrine ? 'Couper 1 fois' : 'Couper 2 fois', unique: poitrine, bords, droitFil: [[1.8, 2], [1.8, h - 3.5]], texte: [2.4, 6], notes: lieu, petit: true }),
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
