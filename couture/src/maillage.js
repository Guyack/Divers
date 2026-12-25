// Transforme les pièces du patron en un maillage de tissu « cousu » :
// chaque pièce est triangulée à plat, puis les bords assemblés partagent les mêmes particules.
import cdt2d from '../vendor/cdt2d.js';
import { maille as enMaille, manteau } from './jupe.js';
import { dist, lerp, longueur, pointA, reechantillonner } from './geom.js';

function dedans(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Triangule un contour ; ajoute des points intérieurs en quinconce tous les `pas` cm. */
function trianguler(contour, pas, trous = []) {
  const pts = [...contour, ...trous.flat()].map((p) => [...p]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const dy = pas * 0.866, seuil = pas * 0.62;
  let rang = 0;
  for (let y = y0 + dy * 0.7; y < y1; y += dy, rang++) for (let x = x0 + (rang % 2 ? pas / 2 : 0); x < x1; x += pas) {
    const p = [x, y];
    if (dedans(p, contour) && trous.every((t) => !dedans(p, t) && t.every((q) => dist(p, q) > seuil)) && contour.every((q) => dist(p, q) > seuil)) pts.push(p);
  }
  let base = 0;
  const bords = [contour, ...trous].flatMap((c) => { const b = base; base += c.length; return c.map((_, i) => [b + i, b + ((i + 1) % c.length)]); });
  return { pts, tris: cdt2d(pts, bords, { exterior: false }) };
}

/** Répartit des points sur [0, 1] en gardant les repères imposés (pinces, angles). */
/** Fraction où un ourlet en pointe est au plus bas : la maille doit y avoir un sommet. */
function creuxBas(b) {
  const s = b.segs.flat(), i = s.reduce((m, v, k) => (v[1] > s[m][1] ? k : m), 0);
  return longueur(s.slice(0, i + 1)) / longueur(s);
}
function graduer(reperes, l, pas) {
  const r = [...new Set([0, ...reperes, 1].map((v) => +v.toFixed(6)))].sort((a, b) => a - b), out = [0];
  for (let i = 1; i < r.length; i++) {
    const n = Math.max(1, Math.round(((r[i] - r[i - 1]) * l) / pas));
    for (let k = 1; k <= n; k++) out.push(r[i - 1] + ((r[i] - r[i - 1]) * k) / n);
  }
  return out;
}
const longueurBord = (b) => b.segs.reduce((s, q) => s + longueur(q), 0);
/** Repères d'un bord : jonctions entre segments, entre 0 et 1. */
function reperes(b) {
  const l = longueurBord(b), r = [];
  let s = 0;
  for (const q of b.segs.slice(0, -1)) r.push((s += longueur(q)) / l);
  return r;
}

/** Triangule une demi-pièce ; `points[nom]` impose les abscisses (0 à 1) d'un bord. */
function mailleDemi(q, points, pas) {
  const contour = [], bord = {}, info = [], pinces = [];
  const ajout = (pt, nom, s, creux = 0) => { contour.push([...pt]); info.push({ nom, s, creux }); return contour.length - 1; };
  q.bords.forEach((b, ib) => {
    const l = longueurBord(b), abs = points[b.nom] ?? graduer(reperes(b), l, b.nom === 'encolure' ? pas * 0.6 : pas);
    const ids = (bord[b.nom] = [ib ? contour.length - 1 : ajout(b.segs[0][0], b.nom, 0)]);
    let s0 = 0;
    b.segs.forEach((seg, k) => {
      const ls = longueur(seg), s1 = s0 + ls;
      for (const a of abs) if (a * l > s0 + 1e-3 && a * l <= s1 + 1e-3) ids.push(ajout(a * l > s1 - 1e-3 ? seg.at(-1) : pointA(seg, a * l - s0), b.nom, a));
      const P = b.pinces?.[k];
      if (P) {
        const n = Math.max(3, Math.round(P.longueur / pas)), gauche = [contour.length - 1], droite = [];
        for (let i = 1; i <= n; i++) gauche.push(ajout(lerp(P.A, P.T, i / n), b.nom, s1 / l, (P.longueur * i) / n));
        for (let i = n - 1; i >= 0; i--) droite.unshift(ajout(lerp(P.B, P.T, i / n), b.nom, s1 / l, (P.longueur * i) / n));
        pinces.push({ gauche, droite });
      }
      s0 = s1;
    });
  });
  // Le dernier point referme le contour sur le premier.
  const der = q.bords.at(-1).nom;
  contour.pop(); info.pop();
  bord[der][bord[der].length - 1] = 0;
  // Pinces en losange : un trou dont les deux lèvres se cousent.
  const trous = (q.losanges ?? []).map(({ haut, droite, bas, gauche }) => {
    const n = Math.max(2, Math.round(dist(haut, droite) / pas)), levre = (c) => [...Array.from({ length: n }, (_, i) => lerp(haut, c, (i + 1) / n)), ...Array.from({ length: n - 1 }, (_, i) => lerp(c, bas, (i + 1) / n))], d = levre(droite);
    return { n: d.length, pts: [haut, ...d, bas, ...levre(gauche).reverse()] };
  });
  let depart = contour.length;
  for (const t of trous) {
    const h = depart, k = t.n, suite = (f) => [h, ...Array.from({ length: k }, (_, i) => f(i)), h + k + 1];
    pinces.push({ droite: suite((i) => h + 1 + i), gauche: suite((i) => h + 2 * k + 1 - i) });
    depart += t.pts.length;
  }
  return { ...trianguler(contour, pas, trous.map((t) => t.pts)), bord, info, pinces, nb: contour.length };
}

/** Largeur d'un quart à la hauteur y, lue sur la couture de côté. */
function largeurA(q, y) {
  for (const s of q.bords.find((b) => b.nom === 'cote').segs) for (let i = 1; i < s.length; i++) {
    const a = s[i - 1], b = s[i];
    if (y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1])) return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1);
  }
  return y > 0 ? q.bords.find((b) => b.nom === 'ourlet').segs[0][0][0] : q.P[0];
}

/** Attache des points à plat aux triangles d'une pièce : [i, j, k, u, v, w] par point. */
function attacher(pc, pts) {
  return pts.map((p) => {
    let best = null;
    for (const [i, j, k] of pc.tris) {
      const [a, b, c] = [pc.pts[i], pc.pts[j], pc.pts[k]], d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(d) < 1e-9) continue;
      const v = ((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) / d, w = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / d, u = 1 - v - w;
      const e = Math.min(u, v, w);
      if (!best || e > best.e) best = { e, r: [pc.base + i, pc.base + j, pc.base + k, u, v, w] };
      if (e >= 0) break;
    }
    return best.r;
  });
}

/**
 * Garde le tombé en cours quand un réglage change : chaque point reprend le déplacement qu'avait le tissu au même endroit du patron.
 * x : positions actuelles, dont les premières sont celles de `ancienne`. Rend faux si les pièces ne sont plus les mêmes.
 */
export function reprendre(neuve, ancienne, x) {
  const paires = neuve.pieces.map((pc) => [pc, ancienne.pieces.find((q) => q.nom === pc.nom && q.dos === pc.dos && q.signe === pc.signe)]);
  if (neuve.pieces.length !== ancienne.pieces.length || paires.some(([, q]) => !q)) return false;
  const { positions } = neuve, d = new Float64Array(positions.length), nb = new Uint8Array(positions.length / 3), avant = ancienne.positions;
  for (const [pc, vieille] of paires) attacher(vieille, pc.pts).forEach(([i, j, k, ...poids], n) => {
    const p = neuve.particule[pc.base + n], w = poids.map((v) => Math.max(0, v)), s = w[0] + w[1] + w[2];
    [i, j, k].forEach((g, e) => { const o = 3 * ancienne.particule[g]; for (let c = 0; c < 3; c++) d[3 * p + c] += ((x[o + c] - avant[o + c]) * w[e]) / s; });
    nb[p]++;
  });
  for (let i = 0; i < d.length; i++) positions[i] += d[i] / (nb[(i / 3) | 0] || 1);
  neuve.repris = true;
  return true;
}

/** Premier tissu touché par un rayon : la pièce et l'endroit du patron, ou null. */
export function toucher(m, x, o, d) {
  let loin = Infinity, r = null;
  m.tris.forEach(([a, b, c], n) => {
    const e = [0, 1, 2].map((k) => x[3 * b + k] - x[3 * a + k]), f = [0, 1, 2].map((k) => x[3 * c + k] - x[3 * a + k]), t = [0, 1, 2].map((k) => o[k] - x[3 * a + k]);
    const h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
    if (Math.abs(det) < 1e-9) return;
    const u = (t[0] * h[0] + t[1] * h[1] + t[2] * h[2]) / det, q = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det, l = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det;
    if (u < 0 || v < 0 || u + v > 1 || l <= 0 || l >= loin) return;
    loin = l; r = [n, u, v];
  });
  if (!r) return null;
  const [n, u, v] = r, [i, j, k] = m.triPlat[n], pc = m.pieces.find((q) => i >= q.base && i < q.base + q.pts.length), [A, B, C] = [i, j, k].map((g) => pc.pts[g - pc.base]);
  return { pc, loin, p: [0, 1].map((c) => A[c] * (1 - u - v) + B[c] * u + C[c] * v) };
}

/** Points d'un fil du col tailleur, de l'encolure au bord. */
export const RANGS_COL = 9;

/** Construit le vêtement cousu selon le patron. */
export function mailler(patron, corps, pas = 2) {
  const p = patron.params;
  const demi = (zone, dos) => patron.demis.find((q) => q.zone === zone && q.dos === dos);
  const bordDe = (q, nom) => q.bords.find((b) => b.nom === nom);
  const pieces = [], parent = [], pos = [];
  const trouver = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const souder = (a, b) => { parent[trouver(a)] = trouver(b); };
  const poser = (m, nom, dos, signe, depart, decal = [0, 0]) => {
    const base = parent.length;
    m.pts.forEach((pt, i) => { const [x, y, z] = depart(pt, i); pos.push(signe * x, y, z); parent.push(parent.length); });
    const pc = { nom, dos, signe, base, pts: m.pts, tris: m.tris, bord: m.bord ?? {}, pinces: m.pinces ?? [], lignes: [], decal };
    pieces.push(pc);
    return pc;
  };

  // Points communs aux bords à assembler.
  const enJambes = !!demi('jambe', false), zoneBas = enJambes ? 'jambe' : 'jupe';
  const jupe = [demi(zoneBas, false), demi(zoneBas, true)].filter(Boolean), longs = [demi('long', false), demi('long', true)].filter(Boolean);
  const corsage = longs.length ? longs : [demi('corsage', false), demi('corsage', true)];
  const volants = [demi('volant', false), demi('volant', true)], lBas = patron.lBas, bas = jupe.length ? jupe : longs;
  // Un bord froncé ou soutenu garde les mêmes proportions que le bord qui le reçoit.
  const ourlets = [0, 1].map((k) => graduer(p.pan === 'pointes' && !k ? [creuxBas(bordDe(bas[k], 'ourlet'))] : [], longueurBord(bordDe(bas[k], 'ourlet')) * (volants[k]?.fronce ?? 1), pas));
  /** Repères des deux côtés d'une couture : chaque pince y trouve un point en face. */
  const enFace = (l, nom) => l.flatMap((q) => reperes(bordDe(q, nom)));
  const cote = graduer(jupe[0] ? [] : enFace(longs, 'cote'), longueurBord(bordDe(bas[0], 'cote')), pas);
  const tailles = jupe.map((_, k) => graduer([
    ...reperes(bordDe(jupe[k], 'taille')),
    ...(corsage[k] ? reperes(bordDe(corsage[k], 'taille')).map((v) => 1 - v) : []),
  ], jupe[k].largeTaille ?? jupe[k].longTaille, pas));

  // Jupe : départ en cône, chaque hauteur a déjà sa vraie largeur, donc le tissu ne se froisse pas.
  const tHanche = p.hanches + p.aisanceHanches, tourTaille = patron.chiffres.tourTaille, tourBas = bas.reduce((s, q) => s + 2 * longueurBord(bordDe(q, 'ourlet')), 0);
  // Froncé : la jupe part moins ouverte, l'ampleur est rangée en plis réguliers.
  const ondes = bas[0].fronce ? Math.max(3, Math.round(tHanche / 4 / 6.5)) : 0, tourCone = ondes ? Math.max(tHanche, tourBas * 0.7) : tourBas;
  /** Amplitude d'un pli de longueur l qui absorbe f fois sa largeur en tissu. */
  const godet = (l, f) => (l * 1.43 * Math.sqrt(Math.max(0, f * f - 1))) / 2 / Math.PI;
  const libre = lBas - p.hautHanches, rh = corps.section(-p.hautHanches);
  const pente = Math.min(0.92, Math.max(0, tourCone - tHanche) / (2 * Math.PI) / libre);
  const cone = (angle, y) => {
    const s = Math.max(0, -y - p.hautHanches), t = s / libre;
    if (!s) {
      const voulu = tourTaille + (tHanche - tourTaille) * Math.sqrt(Math.max(0, -y / p.hautHanches));
      const [x, z] = corps.surface(y, angle, Math.max(voulu / corps.tour(y), 1.02) + 0.03);
      return [x, y, z];
    }
    const k = 1.05 + (s * pente) / ((rh[0] + rh[1]) / 2) + 0.012 * t * Math.sin(angle * 8 + 0.4);
    const [x, z] = corps.surface(-p.hautHanches, angle, k);
    return [x, -p.hautHanches - s * Math.sqrt(1 - pente * pente), z];
  };
  const lc = longueurBord(bordDe(bas[0], 'cote'));
  // Pantalon : chaque pièce s'enroule sur le bassin, puis autour de sa jambe.
  const entre = enJambes && graduer([], longueurBord(bordDe(jupe[0], 'entrejambe')), pas), gf = jupe.map((q) => enJambes && graduer([], longueurBord(bordDe(q, 'fourche')), pas));
  const bordA = (q, noms, y) => {
    let proche = null;
    for (const nom of noms) for (const s of bordDe(q, nom).segs) for (let i = 1; i < s.length; i++) {
      const [a, b] = [s[i - 1], s[i]], f = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1] || 1e-9))), e = Math.abs(a[1] + (b[1] - a[1]) * f - y);
      if (!proche || e < proche.e - 1e-6) proche = { e, x: a[0] + (b[0] - a[0]) * f };
    }
    return proche.x;
  };
  // Un pantalon s'arrête là où le bassin remplit sa taille : partir de là évite qu'il se tasse en glissant.
  let descente = 0;
  if (enJambes) while (descente < 9 && corps.tour(-descente) < 2 * jupe.reduce((s, q) => s + q.longTaille, 0)) descente += 0.25;
  const surJambe = (q, x, y) => {
    const dedans = (d) => bordA(d, y < p.montant ? ['fourche'] : ['entrejambe'], y), dehors = (d) => bordA(d, ['cote'], y);
    const xi = dedans(q), t = Math.min(1, Math.max(0, (x - xi) / Math.max(1, dehors(q) - xi))), tour = jupe.reduce((s, d) => s + dehors(d) - dedans(d), 0), h = -y - descente;
    const u = (t * Math.PI) / 2, S = corps.surface(Math.max(h, -p.montant), q.dos ? Math.PI - u : u, Math.max(1.04, (2 * tour) / corps.tour(Math.max(h, -p.montant))));
    const hj = Math.min(h, -p.montant - 0.01), tj = y < p.montant ? jupe.reduce((s, d) => s + d.cuisse, 0) : tour;
    const R = Math.max(corps.jambe.rayon(hj) + 0.35, tj / 2 / Math.PI), [ea, eb] = corps.jambe.forme(hj), cx = Math.max(corps.jambe.cx(hj), R * ea + 0.15);
    const J = [cx - Math.cos(t * Math.PI) * R * ea, Math.sin(t * Math.PI) * R * eb * (q.dos ? -1 : 1)], w = Math.min(1, Math.max(0, (y - p.hautHanches) / (p.montant - p.hautHanches)));
    return [S[0] * (1 - w) + J[0] * w, h, S[1] * (1 - w) + J[1] * w];
  };
  const jupes = jupe.map((q, k) => {
    if (enJambes) {
      const m = mailleDemi(q, { taille: tailles[k], cote, ourlet: ourlets[k], entrejambe: entre, fourche: gf[k] }, pas);
      return [1, -1].map((s) => poser(m, 'jambe', q.dos, s, ([x, y]) => surJambe(q, x, y), [q.dos ? 14 : 7, 0]));
    }
    const m = mailleDemi(q, { taille: tailles[k], cote, ourlet: ourlets[k] }, pas);
    // Position (fraction milieu-côté, hauteur) : connue au bord, moyennée à l'intérieur.
    const uv = m.pts.map((pt, i) => {
      if (i >= m.nb) return [0.5, -pt[1]];
      const { nom, s, creux } = m.info[i];
      if (nom === 'taille') return [s, -creux];
      if (nom === 'cote') return [1, 1 - lc * s];
      if (nom === 'ourlet') return [1 - s, -lBas];
      return [0, -pt[1]];
    });
    const voisins = m.pts.map(() => new Set());
    for (const [a, b, c] of m.tris) { voisins[a].add(b).add(c); voisins[b].add(a).add(c); voisins[c].add(a).add(b); }
    for (let n = 0; n < 250; n++) for (let i = m.nb; i < m.pts.length; i++) {
      let u = 0, v = 0;
      for (const j of voisins[i]) { u += uv[j][0]; v += uv[j][1]; }
      uv[i] = [u / voisins[i].size, v / voisins[i].size];
    }
    return [1, -1].map((s) => poser(m, 'jupe', q.dos, s, (_, i) => {
      const [x, y, z] = cone(q.dos ? Math.PI - (uv[i][0] * Math.PI) / 2 : (uv[i][0] * Math.PI) / 2, uv[i][1]), r = Math.hypot(x, z), tour = 2 * Math.PI * r;
      const f = q.fronce ? 1 + (godet(tour / 4 / ondes, tourBas / tour) * Math.min(1, -uv[i][1] / 5) * (1 + Math.cos(2 * Math.PI * ondes * uv[i][0]))) / r : 1;
      return [x * f, y, z * f];
    }));
  });

  // Vêtement droit : chaque hauteur s'enroule autour du buste à sa vraie largeur.
  const enveloppe = (q, x, y, h) => {
    const l = largeurA(q, y) + (q.dos ? 1 : -1), a = Math.min(1, x / Math.max(1, l)) * (Math.PI / 2);
    const [u, z] = corps.surface(h, q.dos ? Math.PI - a : a, Math.max(1.05, (4 * l) / corps.tour(h)));
    return [u, h, z];
  };
  const M = patron.manche;
  const partage = M?.part?.map((v) => +v.toFixed(6)); // où une manche en deux pièces coupe l'emmanchure
  const emmanchures = [0, 1].map((k) => corsage[k] && graduer([...reperes(bordDe(corsage[k], 'emmanchure')), ...(partage ? [partage[k]] : [])], M ? M.tete[k] : longueurBord(bordDe(corsage[k], 'emmanchure')), pas));
  let hauts = null;
  if (corsage[0]) {
    const ce = longs.length ? cote : graduer(enFace(corsage, 'cote'), longueurBord(bordDe(corsage[0], 'cote')), pas);
    const ep = graduer(enFace(corsage, 'epaule'), longueurBord(bordDe(corsage[0], 'epaule')), pas), em = [0, 1].map((k) => emmanchures[k]);
    hauts = corsage.map((q, k) => {
      const m = mailleDemi(q, { ...(tailles[k] ? { taille: tailles[k].map((v) => 1 - v).reverse() } : { ourlet: ourlets[k] }), cote: ce, epaule: ep, emmanchure: em[k] }, pas);
      const e = corps.yEpaule / q.base;
      return [1, -1].map((s) => poser(m, 'corsage', q.dos, s, ([x, y]) => {
        if (tailles[k] || y < q.P[1]) { const h = Math.max(-1, -y * e), [a, z] = corps.aplati(h, x, q.dos, 1.07); return [a, h + 0.4, z]; }
        return enveloppe(q, x, y, y < 0 ? -y * e : -y);
      }, [0, tailles[k] ? 8 : 0]));
    });
  }

  // Volant : prolonge le bas du vêtement en s'ouvrant.
  let vols = null;
  if (volants[0]) {
    const cv = graduer([], p.volant, pas);
    vols = volants.map((q, k) => {
      const m = mailleDemi(q, { haut: ourlets[k], cote: cv, milieu: cv.map((v) => 1 - v).reverse() }, pas);
      return [1, -1].map((s) => poser(m, 'volant', q.dos, s, ([x, y]) => {
        const a = (x / q.l) * (Math.PI / 2), t = q.dos ? Math.PI - a : a, quart = q.l / p.ampleurVolant, nb = Math.max(2, Math.round(quart / 6.5));
        const [u, h, z] = jupe.length ? cone(t, -lBas) : enveloppe(bas[k], (x / q.l) * largeurA(bas[k], lBas - 1), lBas - 1, -lBas);
        const w = 1 + (0.006 * y + (godet(quart / nb, p.ampleurVolant) * Math.min(1, y / 5) * (1 + Math.cos((2 * Math.PI * nb * x) / q.l))) / Math.hypot(u, z));
        return [u * w, h - y * 0.96, z * w];
      }, [0, -lBas - 5]));
    });
  }

  // Manches : enroulées autour des bras, couture dessous.
  let bras = null, sousBras = null;
  if (M?.sous) {
    // Manche tailleur : dessus et dessous s'enroulent chacun de leur côté des lignes devant et dos.
    const inverse = (l) => l.map((v) => 1 - v).reverse(), dessus = (k) => emmanchures[k].filter((v) => v <= partage[k] + 1e-9).map((v) => v / partage[k]), dessous = (k) => emmanchures[k].filter((v) => v >= partage[k] - 1e-9).map((v) => (v - partage[k]) / (1 - partage[k]));
    const [saignee, coude] = ['saignee', 'coude'].map((nom) => graduer([], longueurBord(bordDe(M, nom)), pas));
    const haut = mailleDemi(M, { teteDos: inverse(dessus(1)), teteDevant: dessus(0), saignee, coude: inverse(coude) }, pas), bas = mailleDemi(M.sous, { teteDevant: dessous(0), teteDos: inverse(dessous(1)), coude, saignee: inverse(saignee) }, pas);
    const autour = (sous) => ([x, y]) => {
      const [f, b] = M.tube(y), w = (f - b) / 2, a = (((sous ? -x : x) - (f + b) / 2) / w) * (Math.PI / 2);
      return corps.bras.lieu(y - 4, sous ? Math.PI - a : a, Math.max((2 * w) / Math.PI, corps.bras.rayon(y) + 0.5));
    };
    [bras, sousBras] = [[haut, false], [bas, true]].map(([m, sous]) => [1, -1].map((s) => Object.assign(poser(m, 'manche', sous, s, autour(sous), [58, (corsage[0].base ?? 40) - 6]), { sens: -1 })));
  } else if (M) {
    const dessous = graduer([], longueur(M.bords[2].segs[0]), pas);
    const m = mailleDemi(M, { teteDos: emmanchures[1].map((v) => 1 - v).reverse(), teteDevant: emmanchures[0], dessous, dessousDos: dessous.map((v) => 1 - v).reverse() }, pas);
    // Manche dessinée : sa largeur à chaque hauteur se lit sur les coutures de dessous.
    const largeurs = (y) => [Math.max(1, bordA(M, ['dessous'], Math.max(y, M.h))), Math.max(1, -bordA(M, ['dessousDos'], Math.max(y, M.h)))];
    bras = [1, -1].map((s) => {
      const pc = poser(m, 'manche', false, s, ([x, y]) => {
        if (M.modifie) { const [a, b] = largeurs(y), W = a + b; return corps.bras.lieu(y - 4, Math.max(-1, Math.min(1, x / (x > 0 ? a : b))) * Math.PI, Math.max(W / 2 / Math.PI, corps.bras.rayon(y) + 0.5)); }
        const c = Math.max(0, y - M.h) / Math.max(1, M.L - M.h), W = M.W + (M.bas - M.W) * c, a = Math.max(-1, Math.min(1, x / (x > 0 ? M.l[0] * (W / M.W) : M.l[1] * (W / M.W)))) * Math.PI;
        const r = Math.max(W / 2 / Math.PI, corps.bras.rayon(y) + 0.5), u = y - 4;
        return corps.bras.lieu(u, a, r);
      }, [58, (corsage[0].base ?? 40) - 6]);
      pc.sens = -1;
      return pc;
    });
  }

  // Coutures : pinces, côtés, épaules, milieux, taille.
  for (const q of pieces) for (const d of q.pinces) d.gauche.forEach((g, i) => souder(q.base + g, q.base + (d.droite[i] ?? g)));
  const assembler = (a, b, nom, sauf) => a.bord[nom].forEach((g, i) => i !== sauf && souder(a.base + g, b.base + b.bord[nom][i]));
  for (const s of [0, 1]) {
    if (jupe.length) assembler(jupes[0][s], jupes[1][s], 'cote');
    if (enJambes) assembler(jupes[0][s], jupes[1][s], 'entrejambe');
    if (vols) for (const k of [0, 1]) {
      const b = (jupe.length ? jupes : hauts)[k][s], v = vols[k][s];
      [...b.bord.ourlet].reverse().forEach((g, i) => souder(b.base + g, v.base + v.bord.haut[i]));
      if (!k) assembler(v, vols[1][s], 'cote');
    }
    if (hauts) {
      assembler(hauts[0][s], hauts[1][s], 'cote'); assembler(hauts[0][s], hauts[1][s], 'epaule');
      if (bras) {
        const b = bras[s], relier = (a, ids, o, jds) => ids.forEach((g, i) => souder(a.base + g, o.base + jds[i]));
        if (sousBras) {
          const d = sousBras[s];
          [['teteDevant', (l) => l], ['teteDos', (l) => [...l].reverse()]].forEach(([nom, sens], k) => {
            const h = hauts[k][s], e = h.bord.emmanchure, n = b.bord[nom].length;
            relier(h, e.slice(0, n), b, sens(b.bord[nom])); relier(h, e.slice(n - 1), d, sens(d.bord[nom]));
          });
          for (const nom of ['saignee', 'coude']) relier(b, b.bord[nom], d, [...d.bord[nom]].reverse());
        } else {
          relier(hauts[0][s], hauts[0][s].bord.emmanchure, b, b.bord.teteDevant);
          relier(hauts[1][s], hauts[1][s].bord.emmanchure, b, [...b.bord.teteDos].reverse());
          relier(b, b.bord.dessous, b, [...b.bord.dessousDos].reverse());
        }
      }
      if (jupe.length) for (const k of [0, 1]) { const h = hauts[k][s], j = jupes[k][s], t = [...h.bord.taille].reverse(); t.forEach((g, i) => souder(h.base + g, j.base + j.bord.taille[i])); }
    }
  }
  for (const g of [jupes, hauts, vols]) if (g?.length) for (const k of [0, 1]) assembler(g[k][0], g[k][1], enJambes ? 'fourche' : 'milieu');

  // Ceinture : quatre bandes dont le bas reprend les points de la taille.
  const bandes = [], rubans = {};
  if (patron.ceinture) {
    const rangs = Math.max(2, Math.round(p.ceinture / pas));
    for (const [q, quart, t] of [0, 1].flatMap((k) => [0, 1].map((s) => [jupes[k][s], jupe[k], tailles[k]]))) {
      const pts = [], tris = [], larg = t.length;
      for (let r = 0; r <= rangs; r++) for (const v of t) pts.push([v * quart.longTaille, -(p.ceinture * r) / rangs]);
      for (let r = 0; r < rangs; r++) for (let i = 0; i < larg - 1; i++) {
        const a = r * larg + i, b = a + 1, c = a + larg, d = c + 1;
        if ((i + r) % 2) tris.push([a, b, d], [a, d, c]); else tris.push([a, b, c], [b, d, c]);
      }
      const b = poser({ pts, tris }, 'ceinture', q.dos, q.signe, ([x, y]) => { const u = (x / quart.longTaille) * (Math.PI / 2); return cone(q.dos ? Math.PI - u : u, -y - descente); }, [q.nom === 'jambe' ? (q.dos ? 14 : 7) : 0, 8]);
      b.raide = true;
      for (const r of [0, rangs]) b.lignes.push(Object.assign(t.map((_, i) => r * larg + i), { nom: 'bande' }));
      q.bord.taille.forEach((g, i) => souder(b.base + i, q.base + g));
      bandes.push({ b, larg });
    }
    rubans.ceinture = [bandes.slice(0, 2).map((v) => v.b), bandes.slice(2).map((v) => v.b)];
    for (let r = 0; r <= rangs; r++) {
      const bout = (k) => bandes[k].b.base + r * bandes[k].larg + bandes[k].larg - 1, deb = (k) => bandes[k].b.base + r * bandes[k].larg;
      souder(bout(0), bout(2)); souder(bout(1), bout(3)); souder(deb(0), deb(1)); souder(deb(2), deb(3));
    }
  }
  // Ruban droit cousu sur une suite de points : pied de col et poignets.
  const ruban = (nom, dos, signe, ids, abs, large, rangs, depart, decal, base) => {
    const n = ids.length, pts = [], tris = [], lieu = ids.map((g) => [pos[3 * g] * signe, pos[3 * g + 1], pos[3 * g + 2]]);
    for (let r = 0; r <= rangs; r++) abs.forEach((v, i) => pts.push([v, ((large[i] ?? large) * r) / rangs]));
    for (let r = 0; r < rangs; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i, b = a + 1, c = a + n, d = c + 1; if ((i + r) % 2) tris.push([a, b, d], [a, d, c]); else tris.push([a, b, c], [b, d, c]); }
    const pc = poser({ pts, tris }, nom, dos, signe, (_, i) => depart(lieu[i % n], Math.floor(i / n) / rangs, i % n), decal);
    const rang = (r) => Array.from({ length: n }, (_, i) => pc.base + r * n + i);
    ids.forEach((g, i) => souder(g, pc.base + i));
    pc.raide = true;
    pc.lignes.push(Object.assign(rang(0).map((g) => g - pc.base), { nom: 'bande' }), Object.assign(rang(rangs).map((g) => g - pc.base), { nom: 'bande' }));
    return { pc, rang, n, rangs };
  };
  let tombant = null;
  if (patron.col?.tailleur) {
    // Col tailleur : des fils posés sur le vêtement, du devant gauche au devant droit en passant par le dos.
    const { dos, devant } = patron.col.tailleur, cotes = [0, 1].map((s) => [...dos.map((f) => ({ ...f, pc: hauts[1][s] })), ...devant.slice(1).map((f) => ({ ...f, pc: hauts[0][s] }))]);
    const fils = [...cotes[0]].reverse().concat(cotes[1].slice(1)), colonnes = [fils[0], ...fils, fils.at(-1)]; // les bouts sont repliés
    tombant = { colonnes: colonnes.length, pieds: colonnes.map((f) => f.h), lies: colonnes.flatMap((f) => attacher(f.pc, Array.from({ length: RANGS_COL }, (_, j) => lerp(f.a, f.b, j / (RANGS_COL - 1))))) };
  } else if (patron.col?.capuche) {
    // Capuche rabattue : une surface qui part de l'encolure, du devant droit au devant gauche en passant par le dos.
    const cotes = [0, 1].map((s) => { const d = hauts[1][s], a = hauts[0][s]; return [...d.bord.encolure.map((g) => d.base + g), ...[...a.bord.encolure].reverse().slice(1).map((g) => a.base + g)]; });
    tombant = { capuche: patron.col.capuche, bord: [...cotes[0]].reverse().concat(cotes[1].slice(1)) };
  } else if (patron.col) {
    // Du milieu dos au milieu devant, en suivant l'encolure cousue.
    const { hauteurs: H, h: h0 } = patron.col, cols = [0, 1].map((s) => {
      const d = hauts[1][s], a = hauts[0][s], ids = [...d.bord.encolure.map((g) => d.base + g), ...[...a.bord.encolure].reverse().slice(1).map((g) => a.base + g)];
      const abs = [0], loc = [...d.bord.encolure.map((g) => d.pts[g])], loc2 = [...a.bord.encolure].reverse().map((g) => a.pts[g]);
      for (const l of [loc, loc2]) for (let i = 1; i < l.length; i++) abs.push(abs.at(-1) + dist(l[i - 1], l[i]));
      // Un col droit dessiné à la main n'a plus la même hauteur partout.
      const haut = abs.map((v) => { if (!H) return h0; const k = (v / abs.at(-1)) * (H.length - 1), i = Math.min(H.length - 2, Math.floor(k)); return H[i] + (H[i + 1] - H[i]) * (k - i); });
      const r = ruban('pied', true, d.signe, ids, abs, haut, 3, ([x, y, z], v, i) => [x * (1 - 0.04 * v), y + haut[i] * v, z * (1 - 0.04 * v)], [0, (corsage[0].base ?? 40) + 12]);
      r.pc.sens = 1; // le haut du ruban est compté vers le bas de la feuille
      return r;
    });
    for (let v = 0; v <= 3; v++) for (const i of [0, cols[0].n - 1]) souder(cols[0].rang(v)[i], cols[1].rang(v)[i]);
    // Le tombant part du bord haut, du devant droit au devant gauche en passant par le dos.
    if (patron.col.tombant) tombant = { ...patron.col.tombant, bord: [...cols[0].rang(3)].reverse().concat(cols[1].rang(3).slice(1)) };
  }
  if (bras && M.poignet) for (const q of bras) {
    const B = corps.bras, ids = q.bord.ourlet.map((g) => q.base + g), n = ids.length, abs = q.bord.ourlet.map((_, i) => (M.poignet * i) / (n - 1) - M.poignet / 2), rp = M.poignet / 2 / Math.PI;
    const r = ruban('poignet', false, q.signe, ids, abs, M.hp, M.hp > 4 ? 3 : 2, ([x, y, z], v) => {
      const o = y < B.C[1] ? B.C : B.A, d = o === B.C ? B.d2 : B.d, s = (x - o[0]) * d[0] + (y - o[1]) * d[1] + (z - o[2]) * d[2], c = o.map((v, k) => v + d[k] * s), e = [x - c[0], y - c[1], z - c[2]], l = Math.hypot(...e) || 1;
      return [0, 1, 2].map((k) => c[k] + (e[k] / l) * rp + d[k] * M.hp * v);
    }, [58, (corsage[0].base ?? 40) - 6 - M.L - 3]);
    r.pc.sens = 1;
    for (let v = 0; v <= r.rangs; v++) souder(r.rang(v)[0], r.rang(v)[n - 1]);
  }

  // Bord-côte du bas : quatre rubans cousus sur l'ourlet. Sur le buste, il s'étire jusqu'aux hanches.
  if (patron.bordcote) {
    const { h } = patron.bordcote, tour = Math.max(patron.bordcote.tour, p.hanches + 1.5), k = tour / patron.chiffres.tourBas;
    const r = [0, 1].map((d) => [0, 1].map((s) => {
      const q = hauts[d][s], loc = [...q.bord.ourlet].reverse(), abs = [0];
      for (let i = 1; i < loc.length; i++) abs.push(abs.at(-1) + dist(q.pts[loc[i - 1]], q.pts[loc[i]]) * k);
      return ruban('bordcote', q.dos, q.signe, loc.map((g) => q.base + g), abs, h, 3, ([x, y, z], v) => [x * (1 - 0.05 * v), y - h * v, z * (1 - 0.05 * v)], [0, -patron.lBas - 3]);
    }));
    for (let v = 0; v <= 3; v++) for (const s of [0, 1]) { souder(r[0][s].rang(v).at(-1), r[1][s].rang(v).at(-1)); souder(r[s][0].rang(v)[0], r[s][1].rang(v)[0]); }
  }

  // Traits de couture à dessiner.
  const nommer = (l, nom) => Object.assign([...l], { nom });
  for (const q of pieces) {
    if (['ceinture', 'pied', 'poignet', 'bordcote'].includes(q.nom)) continue;
    for (const nom of ['cote', 'epaule', 'ourlet', 'encolure', 'emmanchure', 'taille', 'fente', 'dessous', 'saignee', 'coude', 'entrejambe', 'fourche']) if (q.bord[nom]) q.lignes.push(nommer(q.bord[nom], nom));
    if (q.dos && q.bord.milieu && q.nom !== 'volant' && (p.ouverture !== 'devant' || manteau(p)) && !enMaille(p)) q.lignes.push(nommer(q.bord.milieu, 'milieu'));
    for (const d of q.pinces) q.lignes.push(nommer(d.gauche, 'pince'), nommer(d.droite, 'pince'));
  }

  // Pièces rapportées (col, poches), boutons et surpiqûres : posés sur le tissu, ils le suivent.
  const zones = { jupe: jupes, jambe: jupes, corsage: hauts, long: hauts, ceinture: rubans.ceinture }, ajouts = [], boutons = [];
  for (const a of patron.ajouts) {
    const seuls = (t) => (a.cotes ? a.cotes.map((s) => t[s]) : a.seul ? t.slice(0, 1) : t);
    // Le bord est découpé au pas du tissu : la pièce suit les plis, et aucun point intérieur ne tombe dessus.
    const net = a.contour.filter((q, i, t) => dist(q, t[(i + 1) % t.length]) > 0.05), fin = Math.min(pas, 1.5);
    const m = trianguler(net.flatMap((q, i) => { const s = net[(i + 1) % net.length], k = Math.ceil(dist(q, s) / fin); return Array.from({ length: k }, (_, j) => [q[0] + ((s[0] - q[0]) * j) / k, q[1] + ((s[1] - q[1]) * j) / k]); }), fin);
    for (const pc of seuls(zones[a.zone][a.dos ? 1 : 0])) ajouts.push({ pc, id: a.id, plat: !!a.plat, fil: a.fil, piqures: a.piqures, fentes: a.fentes, bord: a.bord ?? [...a.contour, a.contour[0]], cote: a.cotes, niveaux: m.pts.map((q) => a.niveau?.(q) ?? 1), pts: m.pts, tris: m.tris, nb: m.pts.length, lies: attacher(pc, m.pts), contour: attacher(pc, reechantillonner([...a.contour, a.contour[0]], 90)) });
  }
  for (const b of patron.boutons) boutons.push(attacher(zones[b.zone][0][b.cote ?? 0], [b.p])[0]);
  const manchettes = bras && M.manchette ? bras.flatMap((pc) => attacher(pc, M.manchette)) : []; // petits boutons du bas de manche
  const surpiqures = patron.traits.flatMap((t) => (t.seul ? zones[t.zone][0].slice(0, 1) : zones[t.zone][0]).map((pc) => attacher(pc, reechantillonner(t.pts, 40))));

  // Ceinture nouée : elle serre le tissu dans une bande à la taille, sans le comprimer plus que d'un cinquième.
  let serre = null;
  if (patron.lien) {
    const corpsT = corps.tour(0), tour = Math.max(corpsT + (manteau(p) ? 11 : 3), corsage.reduce((s, q) => s + 2 * q.S[0], 0) * 0.82), k = tour / corpsT, n = 180;
    serre = { h: patron.lien.h / 2, k, rayons: Array.from({ length: n + 1 }, (_, i) => Math.hypot(...corps.surface(0, (i / n) * Math.PI))), tour };
  }

  // Numérotation compacte des particules.
  const num = new Map(), particule = new Int32Array(parent.length), x = [], cpt = [];
  for (let i = 0; i < parent.length; i++) {
    const r = trouver(i);
    if (!num.has(r)) { num.set(r, num.size); x.push(0, 0, 0); cpt.push(0); }
    const k = (particule[i] = num.get(r));
    for (let c = 0; c < 3; c++) x[3 * k + c] += pos[3 * i + c];
    cpt[k]++;
  }
  for (let k = 0; k < cpt.length; k++) for (let c = 0; c < 3; c++) x[3 * k + c] /= cpt[k];

  if (tombant?.bord) tombant.bord = tombant.bord.map((g) => 3 * particule[g]);
  // La ceinture s'arrête là où le corps la remplit.
  let retenue = 0;
  while (retenue > corps.retenue && corps.tour(retenue) + 0.75 < patron.chiffres.tourTaille) retenue -= 0.25;
  return tisser({ pas, finesse: 1, retenue: Math.max(corps.retenue, retenue - 1), tombant, serre, ajouts, boutons: [...boutons, ...manchettes], petits: boutons.length, niveaux: [...patron.boutons.map((b) => b.niveau ?? 0), ...manchettes.map(() => 0)], surpiqures, positions: Float64Array.from(x), particule, pieces });
}

/** Triangles, arêtes (longueur au repos lue sur le patron) et plis entre triangles voisins. */
function tisser(m) {
  const { pieces, particule } = m;
  const tris = [], triPlat = [], aretes = new Map();
  for (const pc of pieces) { pc.debut = 3 * triPlat.length; for (const t of pc.tris) {
    // Orientation : normale vers l'extérieur du vêtement.
    let [a, b, c] = t;
    const A = pc.pts[a], B = pc.pts[b], Cc = pc.pts[c];
    const s = ((B[0] - A[0]) * (Cc[1] - A[1]) - (B[1] - A[1]) * (Cc[0] - A[0])) * pc.signe * (pc.sens ?? (pc.dos ? -1 : 1));
    if (s > 0) [b, c] = [c, b];
    const g = [a, b, c].map((i) => pc.base + i), w = g.map((i) => particule[i]);
    if (w[0] === w[1] || w[1] === w[2] || w[0] === w[2]) continue;
    const n = tris.length;
    tris.push(w); triPlat.push(g);
    const loc = [a, b, c].map((i) => pc.pts[i]);
    for (let e = 0; e < 3; e++) {
      const i = w[e], j = w[(e + 1) % 3], cle = i < j ? i * 1e6 + j : j * 1e6 + i;
      const P = loc[e], Q = loc[(e + 1) % 3], R = loc[(e + 2) % 3];
      const o = aretes.get(cle) ?? { i: Math.min(i, j), j: Math.max(i, j), l: 0, n: 0, opp: [], ceinture: false, biais: 0, zone: pc.nom };
      const lpq = dist(P, Q);
      o.l += lpq; o.n++; o.min = Math.min(o.min ?? Infinity, lpq); o.max = Math.max(o.max ?? 0, lpq);
      o.ceinture ||= !!pc.raide;
      const an = Math.atan2(Math.abs(Q[1] - P[1]), Math.abs(Q[0] - P[0]));
      o.biais = Math.max(o.biais, Math.sin(2 * an) ** 2);
      const [m, d1, d2] = i < j ? [P, dist(P, R), dist(Q, R)] : [Q, dist(Q, R), dist(P, R)];
      o.opp.push({ k: w[(e + 2) % 3], d1, d2, m });
      aretes.set(cle, o);
    }
  } pc.nombre = 3 * triPlat.length - pc.debut; }
  const liens = [], plis = [];
  for (const o of aretes.values()) {
    const l = o.max > o.min * 1.12 ? o.min : o.l / o.n; // fronces : le bord le plus court commande
    liens.push({ i: o.i, j: o.j, l, biais: o.ceinture ? 0 : o.biais, ceinture: o.ceinture });
    if (o.opp.length === 2 && o.opp[0].k !== o.opp[1].k) {
      const c = o.opp.map(({ d1, d2 }) => { const u = (d1 * d1 - d2 * d2 + l * l) / (2 * l); return [u, Math.sqrt(Math.max(0, d1 * d1 - u * u))]; });
      plis.push({ i: o.opp[0].k, j: o.opp[1].k, l: Math.hypot(c[0][0] - c[1][0], c[0][1] + c[1][1]), ceinture: o.ceinture });
    }
  }
  const taille = [...new Set(pieces.filter((q) => q.nom === 'ceinture').flatMap((q) => q.lignes[0].map((i) => 3 * particule[q.base + i])))];
  // Une couture et ses marges se plient moins que le tissu seul : on la raidit dans sa longueur.
  const raides = new Map();
  for (const pc of pieces) for (const nom of ['cote', 'entrejambe']) {
    const b = pc.bord?.[nom];
    if (b) for (const saut of [2 * m.finesse, 5 * m.finesse]) for (let i = 0; i + saut < b.length; i++) {
      const u = particule[pc.base + b[i]], w = particule[pc.base + b[i + saut]], cle = Math.min(u, w) * 1e6 + Math.max(u, w), l = dist(pc.pts[b[i]], pc.pts[b[i + saut]]), o = raides.get(cle);
      if (o) { o.l = (o.l * o.nb + l) / (o.nb + 1); o.nb++; } else raides.set(cle, { i: u, j: w, l, nb: 1, couture: true });
    }
  }
  plis.push(...raides.values());
  if (m.serre) m.serre = { ...m.serre, ids: [...new Set(pieces.filter((q) => q.nom === 'corsage').flatMap((q) => q.pts.flatMap((v, i) => (Math.abs(v[1]) < 14 ? [3 * particule[q.base + i]] : []))))] };
  return Object.assign(m, { taille, tris, triPlat, liens, plis });
}

/** Coupe chaque triangle en quatre, à partir du vêtement déjà tombé (positions x). */
export function raffiner(m, x) {
  const milieux = new Map(), pos = Array.from(x), particule = [], anciens = new Map(), pieces = [];
  const milieu = (a, b) => {
    const cle = a < b ? a * 1e6 + b : b * 1e6 + a;
    let k = milieux.get(cle);
    if (k === undefined) { milieux.set(cle, (k = pos.length / 3)); for (let c = 0; c < 3; c++) pos.push((x[3 * a + c] + x[3 * b + c]) / 2); }
    return k;
  };
  for (const pc of m.pieces) {
    const base = particule.length, pts = pc.pts.map((p) => p), mil = new Map(), cousu = new Map(), P = (i) => m.particule[pc.base + i], tris = [];
    pc.pts.forEach((_, i) => particule.push(P(i)));
    const entre = (i, j) => {
      const cle = i < j ? i * 1e6 + j : j * 1e6 + i;
      let k = mil.get(cle);
      if (k !== undefined) return k;
      mil.set(cle, (k = pts.length));
      pts.push([(pts[i][0] + pts[j][0]) / 2, (pts[i][1] + pts[j][1]) / 2]);
      const a = P(i), b = P(j), g = a === b ? a : milieu(a, b);
      particule.push(g); cousu.set(g, k);
      return k;
    };
    for (const [i, j, k] of pc.tris) { const a = entre(i, j), b = entre(j, k), c = entre(k, i); tris.push([i, a, c], [a, j, b], [c, b, k], [a, b, c]); }
    // Une suite de points de bord reçoit ses milieux ; au passage d'une pince, on suit la couture.
    const suivre = (l) => Object.assign(l.flatMap((i, q) => {
      if (!q) return [i];
      const j = l[q - 1], k = mil.get(i < j ? i * 1e6 + j : j * 1e6 + i) ?? (P(i) === P(j) ? undefined : cousu.get(milieu(P(i), P(j))));
      return k === undefined ? [i] : [k, i];
    }), l.nom ? { nom: l.nom } : {});
    const n = { ...pc, base, pts, tris, bord: Object.fromEntries(Object.entries(pc.bord).map(([c, l]) => [c, suivre(l)])), lignes: pc.lignes.map(suivre) };
    anciens.set(pc, n); n.source = { pc, entre }; pieces.push(n);
  }
  // Un point posé dans un triangle retombe dans l'un des quatre petits.
  const placer = ([a, b, c, u, v, w]) => {
    const n = pieces.find((q) => a >= q.source.pc.base && a < q.source.pc.base + q.source.pc.pts.length), o = n.source.pc.base, [i, j, k] = [a - o, b - o, c - o], B = n.base, { entre } = n.source;
    const ij = entre(i, j), jk = entre(j, k), ki = entre(k, i);
    if (u >= 0.5) return [B + i, B + ij, B + ki, 2 * u - 1, 2 * v, 2 * w];
    if (v >= 0.5) return [B + ij, B + j, B + jk, 2 * u, 2 * v - 1, 2 * w];
    if (w >= 0.5) return [B + ki, B + jk, B + k, 2 * u, 2 * v, 2 * w - 1];
    return [B + jk, B + ki, B + ij, 1 - 2 * u, 1 - 2 * v, 1 - 2 * w];
  };
  const r = {
    pas: m.pas / 2, retenue: m.retenue, finesse: 2 * m.finesse, pieces, serre: m.serre,
    tombant: m.tombant && { ...m.tombant, ...(m.tombant.lies ? { lies: m.tombant.lies.map(placer) } : { bord: m.tombant.bord.flatMap((a, q, t) => (q ? [3 * milieu(t[q - 1] / 3, a / 3), a] : [a])) }) },
    ajouts: m.ajouts.map((a) => ({ ...a, pc: anciens.get(a.pc), lies: a.lies.map(placer), contour: a.contour.map(placer) })),
    boutons: m.boutons.map(placer), niveaux: m.niveaux, petits: m.petits, surpiqures: m.surpiqures.map((l) => l.map(placer)),
  };
  for (const n of pieces) delete n.source;
  return tisser(Object.assign(r, { particule: Int32Array.from(particule), positions: Float64Array.from(pos) }));
}
