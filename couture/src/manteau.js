// Manteau : croisure, col à revers, parementures, doublure et boutonnage.
// Le devant est tracé comme les autres ; tout ce qui dépasse du milieu devant est ajouté ici, vers les x négatifs.
import { aire, bezier, croiser, decaler, dist, lerp, longueur, pointA, reechantillonner, refleter, rogner, unitaire } from './geom.js';
import { dessinerForme, releve } from './details.js';
import { fmt, veste } from './jupe.js';

/** Largeur qui dépasse du milieu devant, de chaque côté. */
export const croisure = (p) => (p.boutonnage === 'croise' ? 8 : 3);
/** Ce qu'un manteau ajoute au tracé pour passer sur d'autres vêtements. */
export const parDessus = (p) => { const k = veste(p) ? 0.5 : 1; return { ...p, epaule: p.epaule + 0.8 * k, carrure: p.carrure + 2 * k, encolure: p.encolure + 2 * k, retouche: { ...p.retouche, emmanchure: (p.retouche?.emmanchure ?? 0) + 2 * k } }; };
const plus = (a, u, k) => [a[0] + u[0] * k, a[1] + u[1] * k];

const STYLES = {
  classique: ['Droit', { boutonnage: 'droit', col: 'tailleur', evasement: 6, poches: 'rabat', cassure: 14 }, 62],
  caban: ['Caban', { boutonnage: 'croise', col: 'tailleur', evasement: 2, poches: 'couture', cassure: 12, fente: 0 }, 38],
  croise: ['Croisé long', { boutonnage: 'croise', col: 'tailleur', evasement: 8, poches: 'rabat', cassure: 8, fente: 30 }, 85],
  trapeze: ['Trapèze', { boutonnage: 'droit', col: 'claudine', evasement: 20, poches: 'plaquees', fente: 0 }, 50],
  ceinture: ['Ceinturé', { boutonnage: 'croise', col: 'tailleur', evasement: 8, poches: 'couture', cassure: 10, fente: 0, lien: 'nouer' }, 66],
  officier: ['Col officier', { boutonnage: 'croise', col: 'officier', evasement: 6, poches: 'couture', fente: 0 }, 62],
  capuche: ['À capuche', { boutonnage: 'droit', col: 'capuche', evasement: 4, poches: 'plaquees', fente: 0 }, 58],
};
const STYLES_VESTE = {
  droite: ['Droite', { boutonnage: 'droit', col: 'tailleur', evasement: 4, poches: 'rabat', cassure: 4 }, 28],
  croisee: ['Croisée', { boutonnage: 'croise', col: 'tailleur', evasement: 2, poches: 'rabat', cassure: 6 }, 28],
  longue: ['Longue', { boutonnage: 'droit', col: 'tailleur', evasement: 4, poches: 'plaquees', cassure: 0 }, 42],
  sanscol: ['Sans col', { boutonnage: 'droit', col: 'sans', evasement: 5, poches: 'plaquees' }, 26],
  officier: ['Col officier', { boutonnage: 'droit', col: 'officier', evasement: 4, poches: 'rabat' }, 28],
};
export const stylesDe = (p) => (veste(p) ? STYLES_VESTE : STYLES);

/**
 * Revers et ligne de cassure. H : encolure à l'épaule ; dE : direction de l'épaule.
 * Les points « vus » sont ceux du revers rabattu sur le devant ; leur miroir par la cassure donne le patron.
 */
export function tracerRevers(p, H, dE) {
  const c = croisure(p), pic = p.boutonnage === 'croise', k = Math.min(1.12, Math.max(0.88, p.poitrine / 96));
  const yb = Math.max(-p.cassure, H[1] + 21), B = [-c, yb], R = plus(H, dE, -2.2), u = unitaire(B, R), n = [-u[1], u[0]];
  const loc = (O, a, b) => [O[0] + n[0] * a + u[0] * b, O[1] + n[1] * a + u[1] * b]; // a : vers le côté, b : vers le haut
  const miroir = (P) => { const v = refleter([P[0] - B[0], P[1] - B[1]], u); return [B[0] + v[0], B[1] + v[1]]; };
  const C = plus(R, u, -9), g = pic ? [0.985, 0.17] : [1, 0];
  const N = loc(C, g[0] * 4.6 * k, g[1] * 4.6 * k), Q = pic ? loc(N, 3.9 * k, 3.6 * k) : loc(C, 8.6 * k, 0), T = pic ? loc(N, 1.5, 3.1) : loc(N, 1.7, 3.2);
  const bord = bezier(B, loc(lerp(B, Q, 0.33), 0.9, 0), loc(lerp(B, Q, 0.72), 1, 0), Q, 20);
  const y0 = B[1] + (u[1] * c) / u[0], Np = miroir(N), K = croiser(C, unitaire(C, Np), H, u);
  return { c, yb, y0, B, C, K, H, u, vu: { bord, N, Q, T }, plat: { bord: bord.map(miroir), N: Np, Q: miroir(Q), T: miroir(T) } };
}

/** Revers dessiné à la main : bord et pointe bougent, la cassure et le départ du col restent. */
export function dessinerRevers(r, p) {
  const { bord, N, Q } = r.plat, miroir = (P) => { const v = refleter([P[0] - r.B[0], P[1] - r.B[1]], r.u); return [r.B[0] + v[0], r.B[1] + v[1]]; };
  const q = dessinerForme('revers', [{ nom: 'bord', segs: [bord], reperes: [['milieu', 0.5]] }, { nom: 'cran', segs: [[Q, N]] }, { nom: 'anglaise', segs: [[N, r.C]], verrou: true }, { nom: 'cassure', segs: [[r.C, r.B]], verrou: true }], p);
  if (!q.modifie) return { ...r, forme: q };
  const [b, cran] = q.bords.map((o) => o.segs[0]);
  return { ...r, forme: q, plat: { ...r.plat, bord: b, Q: b.at(-1), cran }, vu: { ...r.vu, bord: b.map(miroir), Q: miroir(b.at(-1)), cran: cran.map(miroir) } };
}

/** Bords du devant, croisure et revers compris. */
export function bordsDevant(plats, q, p) {
  const c = croisure(p), L = plats.find((b) => b.nom === 'ourlet').pts.at(-1)[1], r = q.revers, de = (nom) => plats.find((b) => b.nom === nom), mg = p.marge;
  const fixes = ['epaule', 'emmanchure', 'cote'].map(de), ourlet = { ...de('ourlet'), pts: [...de('ourlet').pts, [-c, L]] };
  if (!r) return [de('encolure'), ...fixes, ourlet, { nom: 'milieu', pts: [[-c, L], [-c, q.yMilieu]], marge: mg }, { nom: 'croisure', pts: [[-c, q.yMilieu], [0, q.yMilieu]], marge: mg }];
  const net = [...(r.plat.cran ?? [r.plat.Q, ...(p.boutonnage === 'croise' ? [r.plat.N] : [])]), r.K];
  return [{ nom: 'encolure', pts: [r.K, r.H], marge: mg }, ...fixes, ourlet, { nom: 'milieu', pts: [[-c, L], r.B], marge: mg }, { nom: 'revers', pts: r.plat.bord, marge: mg }, { nom: 'anglaise', pts: net, marge: mg }];
}

const yOurlet = (q, x) => { for (let i = 1; i < q.ourlet.length; i++) if (q.ourlet[i][0] >= x) return lerp(q.ourlet[i - 1], q.ourlet[i], (x - q.ourlet[i - 1][0]) / (q.ourlet[i][0] - q.ourlet[i - 1][0] || 1))[1]; return q.ourlet.at(-1)[1]; };

/** Croisure et revers vus en 3D. Côté 0 : gauche de la personne. La femme croise droite sur gauche, l'homme l'inverse. */
export function ajoutsManteau(p, q) {
  const c = croisure(p), dessous = p.genre === 'homme' ? 1 : 0, dessus = 1 - dessous, r = q.revers, monte = (x) => Math.min(1, (x - 1) / 1.5), bas = [];
  for (let i = 0; i <= 4; i++) bas.push([(c * (4 - i)) / 4, yOurlet(q, (c * (4 - i)) / 4)]);
  const haut = r ? [[0, r.y0], [c, r.yb]] : [[0, q.yMilieu], [c, q.yMilieu]], commun = { zone: q.zone, dos: false, plat: true };
  const o = [{ ...commun, id: 'croisure', cotes: [dessous], contour: [...haut, ...bas], fil: [], bord: [...haut, ...bas], fentes: boutonsManteau(p, q).filter((b) => b.cote === dessous).map((b) => [[b.p[0] - 0.3, b.p[1]], [Math.min(c - 0.5, b.p[0] + 1.9), b.p[1]]]), niveau: ([x]) => monte(x) }];
  if (r) {
    const forme = [...r.vu.bord, ...(r.vu.cran?.slice(1) ?? [r.vu.N]), r.C], d = [c, r.yb - r.y0];
    o.push({ ...commun, id: 'revers', cotes: [dessus], contour: rogner(forme, ([x]) => x), fil: [], niveau: () => 1 });
    o.push({ ...commun, id: 'revers', cotes: [dessous], contour: rogner(forme, ([x]) => -x).map(([x, y]) => [-x, y]), fil: [], niveau: ([x]) => 1 + Math.max(0, monte(x)) });
    // L'autre revers passe sous la croisure : on ne garde que ce qui en dépasse.
    o.push({ ...commun, id: 'revers', cotes: [dessous], contour: rogner(rogner(forme, ([x]) => x), ([x, y]) => d[1] * x - d[0] * (y - r.y0)), fil: [], niveau: () => 1 });
  }
  return o;
}

export function boutonsManteau(p, q) {
  const pic = p.boutonnage === 'croise', y1 = q.revers ? q.revers.yb + 1 : q.yMilieu + 3, fin = Math.max(y1 + 9, Math.min(p.longueur - 14, veste(p) ? y1 + 10 : pic ? 14 : 26)), n = Math.max(1, Math.round((fin - y1) / (pic ? 12 : 11)));
  const x = croisure(p) - 2.2, dessous = p.genre === 'homme' ? 1 : 0;
  return Array.from({ length: n + 1 }, (_, i) => y1 + ((fin - y1) * i) / n).flatMap((y) => (pic ? [{ p: [x, y], cote: dessous, niveau: 1 }, { p: [x, y], cote: 1 - dessous, niveau: 0 }] : [{ p: [0, y], cote: dessous, niveau: 0.4 }]).map((b) => ({ zone: q.zone, ...b })));
}

const encolure = (q) => q.bords.find((b) => b.nom === 'encolure').segs.flat();
/** Col tailleur : la pièce, et ses fils du pied au bord tombant pour la 3D. */
export function tracerColTailleur(p, devant, dos, faire) {
  const r = devant.revers, nb = longueur(encolure(dos)), pied = 3, tombe = 5.4;
  // Pièce : posée sur l'encolure du devant, le reste s'enroule en s'écartant pour donner de l'aisance au bord.
  const tour = 0.34, arc = [r.H];
  let d = Math.atan2(r.u[1], r.u[0]);
  for (let i = 0; i < 12; i++) { d += tour / 12; arc.push(plus(arc.at(-1), [Math.cos(d), Math.sin(d)], nb / 12)); }
  const v = [Math.cos(d), Math.sin(d)], E0 = arc.at(-1), E1 = plus(E0, [v[1], -v[0]], pied + tombe), T = r.plat.T;
  const dehors = bezier(E1, plus(E1, v, -dist(E1, T) * 0.35), plus(T, unitaire(T, E1), dist(E1, T) * 0.3), T, 24);
  const couture = [r.plat.N, r.K, ...arc];
  // Le milieu dos devient la pliure : à x = 0, la pièce part vers la droite.
  const poser = (P) => { const w = [P[0] - E0[0], P[1] - E0[1]]; return [-(w[0] * v[0] + w[1] * v[1]), w[0] * -v[1] + w[1] * v[0]]; };
  const q = dessinerForme('col', [{ nom: 'encolure', segs: [couture.map(poser)], verrou: true }, { nom: 'milieu', segs: [[E0, E1].map(poser)] }, { nom: 'tour', segs: [dehors.map(poser)], reperes: [['milieu', 0.5]] }, { nom: 'bout', segs: [[T, r.plat.N].map(poser)], reperes: [['milieu', 0.5]] }], p), haut = q.bords[2].segs[0][0][1];
  const piece = faire({
    id: 'col', titre: 'Col tailleur', consigne: 'Couper 2 fois au pli', fois: 2, petit: true,
    bords: q.bords.map((b) => ({ nom: { tour: 'dehors', bout: 'pointe' }[b.nom] ?? b.nom, pts: b.segs[0], marge: b.nom === 'milieu' ? 0 : p.marge })),
    pli: [[0, haut + 0.6], [0, -0.6]], droitFil: [[2, -2], [6, -2]], texte: [2.2, -4.6], notes: ['Dessous de col : coupé dans le biais si le tissu le permet', 'Cran : couture d’épaule'],
    crans: [{ p: poser(r.H), d: [0, 1], l: Math.max(0.5, p.marge) }], pliure: [[0, -pied], ...[0.35, 0.6].map((t) => { const P = poser(pointA([...arc].reverse(), nb * t / 0.6)); return [P[0], P[1] - pied]; })],
  });
  if (aire(piece.couture) > 0 !== aire([[0, 0], [1, 0], [1, 1], [0, 1]]) > 0) throw new Error('col à l’envers');
  // 3D : chaque fil va de l'encolure (a) au bord tombant (b) ; h est la hauteur du pied à cet endroit.
  const echantillon = (pts, n) => reechantillonner(pts, n), eD = encolure(dos), uD = unitaire(dos.haut, dos.tip), uF = unitaire(devant.haut, devant.tip), large = 3.6, mD = 9, mF = 14;
  const a1 = echantillon(eD, mD), hors = decaler(a1, -1), arriere = a1.map((a, i) => {
    const f = Math.max(0, i / mD - 0.5) * 2, o = i ? unitaire(a, hors[i]) : [0, 1], w = unitaire([0, 0], [o[0] * (1 - f) + uD[0] * f, o[1] * (1 - f) + uD[1] * f]);
    return { a, b: plus(a, w, 2.9 + (large - 2.9) * (i / mD)), h: pied };
  });
  const S = plus(devant.haut, uF, large), a2 = echantillon([devant.haut, r.C, r.vu.N], mF), b2 = echantillon(bezier(S, plus(S, [-uF[1], uF[0]], 1.6), plus(r.vu.T, unitaire(r.vu.T, S), 1.6), r.vu.T, 20), mF), lc = dist(devant.haut, r.C);
  let l = 0;
  const avant = a2.map((a, i) => { if (i) l += dist(a2[i - 1], a); const t = Math.max(0, 1 - l / lc); return { a, b: b2[i], h: pied * t * t * (3 - 2 * t) }; });
  if (q.modifie) {
    // Le bord dessiné à plat se reporte sur les fils : l'écart vers l'extérieur partout, l'écart exact à la pointe.
    const e = releve(q, 'tour'), n = e.length - 1, base = dehors.map(poser), lb = longueur(arriere.map((f) => f.b)), ts = lb / (lb + longueur(avant.map((f) => f.b)));
    const ecart = (t) => { const k = Math.min(n - 1, Math.floor(t * n)), d = lerp(e[k], e[k + 1], t * n - k), l = longueur(base), g = unitaire(pointA(base, Math.max(0, t * l - 0.2)), pointA(base, Math.min(l, t * l + 0.2))); return { d, s: d[0] * g[1] - d[1] * g[0] }; };
    arriere.forEach((f, i) => { const l = dist(f.a, f.b); f.b = plus(f.a, unitaire(f.a, f.b), Math.max(1, l + ecart((ts * i) / mD).s)); });
    avant.forEach((f, i) => {
      const g = i / mF, k = g * g * (3 - 2 * g), { d, s } = ecart(ts + (1 - ts) * g), w = refleter([-(d[0] * v[0] + d[1] * v[1]), -d[0] * v[1] + d[1] * v[0]], r.u), o = unitaire(f.a, f.b);
      f.b = [f.b[0] + o[0] * s * (1 - k) + w[0] * k, f.b[1] + o[1] * s * (1 - k) + w[1] * k];
    });
  }
  return { formes: [q], pieces: [piece], h: pied, tailleur: { dos: arriere, devant: avant } };
}

/** Rabat d'une poche passepoilée. */
export function pocheRabat(p, devant, faire) {
  const x = p.boutonnage === 'croise' ? 10.5 : 8, y = p.hautHanches * 0.32, l = Math.max(9, Math.min(16, devant.hancheCote[0] - x - 2.5)), h = 6, c = 1.6, mg = p.marge;
  const forme = [[0, 0], [l, 0], ...bezier([l, h - c], [l, h - c * 0.4], [l - c * 0.4, h], [l - c, h], 6), ...bezier([c, h], [c * 0.4, h], [0, h - c * 0.4], [0, h - c], 6)];
  const rect = (id, titre, consigne, a, b, notes, reste) => { const q = [[0, 0], [a, 0], [a, b], [0, b]]; return faire({ id, titre, consigne, petit: true, bords: q.map((v, i) => ({ nom: 'tour', pts: [v, q[(i + 1) % 4]], marge: mg })), droitFil: [[1.2, 1], [1.2, b - 1]], texte: [2, b * 0.4], notes, ...reste }); };
  return {
    ajout: { dos: false, id: 'poche', contour: forme.map(([a, b]) => [a + x, b + y + (a / l) * 0.8]) },
    pieces: [
      faire({ id: 'rabat', titre: 'Rabat', consigne: 'Couper 4 fois', fois: 2, petit: true, bords: [{ nom: 'haut', pts: [forme[0], forme[1]], marge: mg }, { nom: 'tour', pts: [...forme.slice(1), forme[0]], marge: mg }], droitFil: [[1.2, 0.9], [1.2, h - 2]], texte: [2.2, 2.4], notes: [`À ${fmt(x)} cm du milieu devant, ${fmt(y)} cm sous la taille`] }),
      rect('passepoil', 'Passepoil', 'Couper 2 fois', l + 4, 7, ['Entoiler']),
    ],
    sac: rect('sac', 'Sac de poche', 'Couper 4 fois', l + 3, 20, ['En doublure'], { fois: 2 }),
  };
}

const REPLI = 2; // la doublure s'arrête 2 cm au-dessus de l'ourlet, et garde un pli d'aisance de 2 cm au dos
/** Parementures, et pièces de doublure qui les prolongent. */
export function pansManteau(p, devant, dos, pieceDevant, pieceDos, faire) {
  const c = croisure(p), mg = p.marge, uF = unitaire(devant.haut, devant.tip), uD = unitaire(dos.haut, dos.tip), S = plus(devant.haut, uF, 4), Sd = plus(dos.haut, uD, 4), xi = c + 5;
  const bord = (o, nom) => o.bords.find((b) => b.nom === nom), yo = yOurlet(devant, xi), yp = Math.min(-6, devant.P[1] + 14);
  const interieur = [...bezier(S, [S[0] + 0.6, S[1] + 12], [xi, yp - 10], [xi, yp], 20), [xi, yo]], coin = bord(pieceDevant, 'ourlet').pts, bas = [[xi, yo], ...coin.filter(([x]) => x < xi - 0.2)];
  const tailleur = !!devant.revers, suite = pieceDevant.bords.filter((b) => ['milieu', 'croisure', 'revers', 'anglaise'].includes(b.nom));
  const par = faire({
    id: tailleur ? 'revers' : 'pardevant', titre: 'Parementure devant', consigne: 'Couper 2 fois, en miroir, entoiler',
    bords: [bord(pieceDevant, 'encolure'), { nom: 'epaule', pts: [devant.haut, S], marge: mg }, { nom: 'interieur', pts: interieur, marge: mg }, { nom: 'ourlet', pts: bas, marge: p.ourlet, ourlet: true }, ...suite],
    droitFil: [[xi - 5, 2], [xi - 5, p.longueur - 6]], texte: [xi - 2.6, Math.min(42, p.longueur - 4)], vertical: true, lignes: pieceDevant.lignes,
  });
  const yb = dos.yMilieu + 7, courbe = bezier(Sd, plus(Sd, [-uD[1], uD[0]], 3.4), [Sd[0] * 0.45, yb], [0, yb], 18), enc = bord(pieceDos, 'encolure').pts;
  const pardos = faire({
    id: 'pardos', titre: 'Parementure dos', consigne: 'Couper 1 fois au pli, entoiler', petit: true,
    bords: [{ nom: 'encolure', pts: enc, marge: mg }, { nom: 'epaule', pts: [dos.haut, Sd], marge: mg }, { nom: 'bas', pts: courbe, marge: mg }, { nom: 'milieu', pts: [[0, yb], enc[0]], marge: 0 }],
    pli: [[0, enc[0][1] + 0.6], [0, yb - 0.6]], droitFil: [[1.8, enc[0][1] + 1], [1.8, yb - 1]], texte: [2.4, enc[0][1] + 1.7],
  });
  const pieces = [par, pardos];
  if (!p.doublure) return { pieces, doublures: [] };
  // Le bas remonte ; le côté garde sa direction.
  const remonter = (q, b) => { const E = q.ourlet.at(-1), v = q.dirCote; return b.map(([x, y]) => { const t = Math.max(0, Math.min(1, x / E[0])); return [x - v[0] * REPLI * t, y - REPLI * (1 - t + v[1] * t)]; }); };
  const cotes = (q, o) => { const b = bord(o, 'cote'), h = remonter(q, bord(o, 'ourlet').pts.slice(0, 1))[0]; return { ...b, pts: [...b.pts.slice(0, -1), h] }; };
  const oF = remonter(devant, bord(pieceDevant, 'ourlet').pts.filter(([x]) => x > xi + 0.2)), yF = remonter(devant, [[xi, yo]])[0];
  const dl = [faire({
    id: 'dl-devant', titre: 'Doublure devant', consigne: 'Couper 2 fois, en miroir', sobre: false, etroit: true, pinces: pieceDevant.pinces, losanges: (pieceDevant.losanges ?? []).filter((o) => o.gauche[0] > xi + 1), crans: pieceDevant.crans.filter((k) => k.p[0] > xi + 1),
    bords: [{ nom: 'epaule', pts: [S, devant.tip], marge: mg }, bord(pieceDevant, 'emmanchure'), cotes(devant, pieceDevant), { nom: 'ourlet', pts: [...oF, yF], marge: 2, ourlet: true }, { nom: 'interieur', pts: [yF, ...[...interieur].reverse().slice(1)], marge: mg }],
    droitFil: [[xi + 3, 4], [xi + 3, p.longueur - 8]], texte: [xi + 4.4, 9],
  })];
  const dec = (pts) => pts.map(([x, y]) => [x + REPLI, y]), oD = remonter(dos, bord(pieceDos, 'ourlet').pts), yD = oD.at(-1)[1];
  dl.push(faire({
    id: 'dl-dos', titre: 'Doublure dos', consigne: 'Couper 1 fois au pli', sobre: false, etroit: true, losanges: (pieceDos.losanges ?? []).map((o) => Object.fromEntries(Object.entries(o).map(([k, [x, y]]) => [k, [x + REPLI, y]]))), crans: [...pieceDos.crans.filter((k) => k.p[0] > 1).map((k) => ({ ...k, p: [k.p[0] + REPLI, k.p[1]] })), { p: [REPLI, yb], d: [0, -1], l: Math.max(0.5, mg) }],
    bords: [{ nom: 'haut', pts: [[0, yb], ...dec([...courbe].reverse())], marge: mg }, { nom: 'epaule', pts: dec([Sd, dos.tip]), marge: mg }, { ...bord(pieceDos, 'emmanchure'), pts: dec(bord(pieceDos, 'emmanchure').pts) }, { ...bord(pieceDos, 'cote'), pts: dec(cotes(dos, pieceDos).pts) },
      { nom: 'ourlet', pts: [...dec(oD), [0, yD]], marge: 2, ourlet: true }, { nom: 'milieu', pts: [[0, yD], [0, yb]], marge: 0 }],
    pli: [[0, yb + 3], [0, p.longueur - 8]], droitFil: [[5.4, 4], [5.4, p.longueur - 8]], texte: [6.8, 9], notes: [`Pli d’aisance de ${REPLI} cm au milieu dos`, ...(p.fente ? [`Fente : ouvrir la pliure sur ${fmt(p.fente)} cm`] : [])],
  }));
  return { pieces, doublures: dl };
}

/** Repères portés sur le devant : milieu, cassure du revers, boutons. */
export function lignesDevant(p, q) {
  const x = croisure(p) - 2.2, pic = p.boutonnage === 'croise';
  return [
    { pts: [[0, q.yMilieu], [0, p.longueur]], tirets: true }, ...(q.revers ? [{ pts: [q.revers.B, plus(q.revers.C, q.revers.u, 0)], tirets: true }] : []),
    ...boutonsManteau(p, q).filter((b, i) => !pic || i % 2 === 0).flatMap((b) => (pic ? [x, -x] : [0]).flatMap((v) => [{ pts: [[v - 0.5, b.p[1]], [v + 0.5, b.p[1]]] }, { pts: [[v, b.p[1] - 0.5], [v, b.p[1] + 0.5]] }])),
  ];
}
