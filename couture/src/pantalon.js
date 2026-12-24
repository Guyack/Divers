// Pantalon et short : devant et dos par jambe, taille, côté, entrejambe et fourche.
import { bezier, courbeTangente, longueur, unitaire } from './geom.js';
import { contourCoupe, fmt, pieceCeinture } from './jupe.js';
import { modifier } from './libre.js';
import { tailleLisse } from './corsage.js';
import { PLACE_SAC, tracerBraguette } from './details.js';

const somme = (segs) => segs.reduce((s, t) => s + longueur(t), 0);

/** Un quart de pantalon. `cible` donne les longueurs du devant, que le dos doit retrouver. */
function quart(p, dos, cible) {
  const H = p.hanches + p.aisanceHanches, W = p.taille + p.aisanceTaille, hh = p.hautHanches, M = p.montant, L = p.longueur;
  const r = p.retouche ?? {}, Hq = H / 4 + (dos ? 0.5 : -0.5), Wq = W / 4 + (dos ? -0.5 : 0.5) + ((dos ? -1 : 1) * (r.baille ?? 0)) / 4;
  // Pointe de fourche : la cuisse garde au moins 6 cm d'aisance.
  const pointe = (dos ? Math.max(0.105 * H - (r.plates ?? 0), p.cuisse + 6 - (r.plates ?? 0) / 2 - H * 0.548) : 0.048 * H) + (r.pointe ?? 0) * (dos ? 0.65 : 0.35);
  const ecart = Hq - Wq, xm = dos ? Math.min(2.6, Math.max(0.6, ecart * 0.35)) : Math.min(1, Math.max(0, ecart * 0.2)), ym = dos ? -2.3 + (r.dos ?? 0) : -(r.devant ?? 0);
  const supp = ecart - xm, avecPince = supp - 3 > 0.8, cote = avecPince ? 3 : supp;
  const xc = (Hq - pointe) / 2, moitie = (tour) => (tour / 2 + (dos ? 1 : -1)) / 2;
  const yG = M + 31, long = L > yG + 12, genou = Math.max(p.largeurBas + (62 - p.largeurBas) * 0.3, p.cuisse * 0.65 + 4);
  let xh = xc; // milieu de l'ourlet
  const bas = moitie(p.largeurBas), g = moitie(genou);
  const direction = (y) => (y - ym) / (hh - ym); // milieu incliné, prolongé sous la hanche au dos
  const xMilieu = (y) => (dos ? xm * (1 - direction(y)) : Math.max(0, xm * (1 - y / hh)));

  const jambe = (depart, tDepart, signe) => { // du haut vers l'ourlet
    const fin = [xh + signe * bas, L];
    if (!long) return courbeTangente([{ p: depart, t: tDepart }, { p: fin, t: unitaire(depart, fin) }], 20);
    const k = [xc + signe * g, yG];
    return [...courbeTangente([{ p: depart, t: tDepart }, { p: k, t: unitaire(k, fin) }], 22), fin];
  };
  // Entrejambe : au dos, la pointe de fourche descend un peu pour retrouver la longueur du devant.
  // Sur un short très court cela ne suffit pas : l'ourlet se décale alors un peu.
  let d = 0, entre;
  const tracerEntre = () => {
    const C = [-pointe, M + d], but = long ? [xc - g, yG] : [xh - bas, L];
    entre = jambe(C, unitaire([0, 0], [but[0] - C[0], (but[1] - C[1]) * 0.7]), -1);
    return cible ? longueur(entre) - cible.entrejambe : 0;
  };
  const dichotomie = (min, max, essai) => { for (let i = 0; i < 40; i++) { const m = (min + max) / 2; if (essai(m) > 0) min = m; else max = m; } return (min + max) / 2; };
  if (cible) {
    d = dichotomie(-2, Math.min(3, (L - M) * 0.4), (v) => { d = v; return tracerEntre(); });
    const reste = tracerEntre();
    if (Math.abs(reste) > 0.01) {
      const x0 = xh, ecartBas = x0 - bas + pointe, raccourcir = reste > 0;
      const v = dichotomie(0, raccourcir ? ecartBas : ecartBas > 0 ? -15 : 15, (q) => { xh = x0 - q; return raccourcir ? tracerEntre() : -tracerEntre(); });
      xh = x0 - v;
    }
  }
  tracerEntre();
  // Côté : la hauteur du dos s'ajuste pour que les deux coutures aient la même longueur.
  let S = [Hq - cote, -0.8], coteP;
  const tracerCote = () => { const s = Hq - S[0]; coteP = [...bezier(S, [S[0] + s * 0.45, S[1] + (hh - S[1]) * 0.35], [Hq, hh * 0.6], [Hq, hh], 20), ...jambe([Hq, hh], [0, 1], 1).slice(1)]; };
  // Taille lissée pince fermée, dans un repère posé sur le milieu incliné.
  const c = unitaire([xm, ym], [0, hh]), ex = [c[1], -c[0]];
  const monde = ([x, y]) => [xm + x * ex[0] - y * c[0], ym + x * ex[1] - y * c[1]], local = ([x, y]) => { const v = [x - xm, y - ym]; return [v[0] * ex[0] + v[1] * ex[1], -(v[0] * c[0] + v[1] * c[1])]; };
  let t;
  for (let i = 0; i < 12; i++) {
    tracerCote();
    if (cible) { S[1] += longueur(coteP) - cible.cote; tracerCote(); }
    const s = local(S), u = local([S[0] + coteP[1][0] - coteP[0][0], S[1] + coteP[1][1] - coteP[0][1]]);
    t = tailleLisse(s[0], s[1], [Wq * 0.5, avecPince ? (dos ? -11 : -8) : -11], Wq, unitaire(s, u));
    if (t.pinces.length && !avecPince) S[0] -= t.pinces[0].profondeur;
    else if (!t.pinces.length) S[0] -= somme(t.segs) - Wq;
  }
  const taille = t.segs.map((q) => q.map(monde)), pinces = t.pinces.map((q) => ({ ...q, A: monde(q.A), B: monde(q.B), T: monde(q.T), cap: monde(q.cap) }));
  const C = entre[0], yJ = M - (dos ? 4.5 : 5), J = [xMilieu(yJ), yJ], uJ = unitaire([xMilieu(yJ + 1), yJ + 1], J);
  const fourche = [...bezier(C, [-pointe * 0.42, C[1] + (dos ? 0.2 : 0)], [J[0] - uJ[0] * 3, J[1] - uJ[1] * 3], J, 18), ...(yJ > hh && !dos ? [[0, hh]] : []), [xm, ym]];
  return {
    zone: 'jambe', dos, pinces, longTaille: somme(taille), hancheCote: [Hq, hh], xc, yG: long ? yG : null, milieu: [xm, ym],
    longueurs: { cote: longueur(coteP), entrejambe: longueur(entre) }, cuisse: Hq + pointe,
    bords: [{ nom: 'taille', segs: taille, pinces }, { nom: 'cote', segs: [coteP] }, { nom: 'ourlet', segs: [[[xh + bas, L], [xh - bas, L]]] }, { nom: 'entrejambe', segs: [[...entre].reverse()] }, { nom: 'fourche', segs: [fourche] }],
  };
}

function piece(q, p) {
  const nom = p.vetement === 'short' ? 'Short' : 'Pantalon', bords = q.bords.map((b) => ({
    nom: b.nom, marge: b.nom === 'ourlet' ? p.ourlet : p.marge, ourlet: b.nom === 'ourlet', pts: b.segs.flatMap((s, i) => (b.pinces?.[i] ? [...s, b.pinces[i].cap] : s)),
  }));
  const crans = [], cote = q.bords[1].segs[0], entre = q.bords[3].segs[0], l = Math.max(0.5, p.marge);
  const cran = (pts, y, sens) => { const i = pts.findIndex((a, k) => k && (pts[k - 1][1] - y) * (a[1] - y) <= 0); if (i < 1) return; const a = pts[i - 1], b = pts[i], f = (y - a[1]) / (b[1] - a[1] || 1), u = unitaire(a, b); crans.push({ p: [a[0] + (b[0] - a[0]) * f, y], d: [u[1] * sens, -u[0] * sens], l, double: q.dos }); };
  cran(cote, p.hautHanches, 1);
  if (q.yG) { cran(cote, q.yG, 1); cran(entre, q.yG, 1); }
  if (!q.dos) crans.push({ p: [0, Math.min(18, p.montant - 7)], d: [-1, 0], l });
  return {
    id: q.dos ? 'dos' : 'devant', titre: `${nom} ${q.dos ? 'dos' : 'devant'}`, consigne: 'Couper 2 fois, en miroir', bords, couture: bords.flatMap((b) => b.pts), coupe: contourCoupe(bords), pinces: q.pinces, crans,
    droitFil: [[q.xc, Math.min(p.montant - 5, p.longueur - 20)], [q.xc, p.longueur - 4]], pli: null, texte: [q.xc + 1.4, Math.min(p.montant + 4, p.longueur - 9)], quart: q,
    notes: [...(q.dos ? [] : ['Braguette du haut au cran']), ...(p.poches === 'couture' ? [`Poche au côté, à ${fmt(PLACE_SAC)} cm de la taille`] : [])],
  };
}

export function tracerPantalon(p) {
  const devant = quart(p, false), dos = quart(p, true, devant.longueurs);
  modifier([devant, dos], p);
  const ceinture = pieceCeinture({ ...p, ouverture: 'devant' }, devant.longTaille, dos.longTaille);
  return { devant, dos, pieces: [piece(devant, p), piece(dos, p), ceinture], details: tracerBraguette(p), tourBas: [devant, dos].reduce((s, q) => s + longueur(q.bords[2].segs[0]), 0), tourTaille: 2 * (devant.longTaille + dos.longTaille) };
}
