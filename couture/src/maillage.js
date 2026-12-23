// Transforme les pièces du patron en un maillage de tissu « cousu » :
// chaque pièce est triangulée à plat, puis les bords assemblés partagent les mêmes particules.
import cdt2d from '../vendor/cdt2d.js';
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
function trianguler(contour, pas) {
  const pts = contour.map((p) => [...p]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const dy = pas * 0.866, seuil = pas * 0.62;
  let rang = 0;
  for (let y = y0 + dy * 0.7; y < y1; y += dy, rang++) for (let x = x0 + (rang % 2 ? pas / 2 : 0); x < x1; x += pas) {
    const p = [x, y];
    if (dedans(p, contour) && contour.every((q) => dist(p, q) > seuil)) pts.push(p);
  }
  const bords = contour.map((_, i) => [i, (i + 1) % contour.length]);
  return { pts, tris: cdt2d(pts, bords, { exterior: false }) };
}

/** Répartit des points sur [0, 1] en gardant les repères imposés (pinces, angles). */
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
  return { ...trianguler(contour, pas), bord, info, pinces, nb: contour.length };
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
  const jupe = [demi('jupe', false), demi('jupe', true)].filter(Boolean), longs = [demi('long', false), demi('long', true)].filter(Boolean);
  const corsage = longs.length ? longs : [demi('corsage', false), demi('corsage', true)];
  const volants = [demi('volant', false), demi('volant', true)], lBas = patron.lBas, bas = jupe.length ? jupe : longs;
  // Un bord froncé ou soutenu garde les mêmes proportions que le bord qui le reçoit.
  const ourlets = [0, 1].map((k) => graduer([], longueurBord(bordDe(bas[k], 'ourlet')) * (volants[k]?.fronce ?? 1), pas));
  const cote = graduer(jupe[0] ? [] : reperes(bordDe(longs[0], 'cote')), longueurBord(bordDe(bas[0], 'cote')), pas);
  const tailles = jupe.map((_, k) => graduer([
    ...reperes(bordDe(jupe[k], 'taille')),
    ...(corsage[k] ? reperes(bordDe(corsage[k], 'taille')).map((v) => 1 - v) : []),
  ], jupe[k].largeTaille ?? jupe[k].longTaille, pas));

  // Jupe : départ en cône, chaque hauteur a déjà sa vraie largeur, donc le tissu ne se froisse pas.
  const tHanche = p.hanches + p.aisanceHanches, tourTaille = patron.chiffres.tourTaille, tourBas = bas.reduce((s, q) => s + 2 * longueurBord(bordDe(q, 'ourlet')), 0);
  const libre = lBas - p.hautHanches, rh = corps.section(-p.hautHanches);
  const pente = Math.min(0.92, Math.max(0, tourBas - tHanche) / (2 * Math.PI) / libre);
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
  const jupes = jupe.map((q, k) => {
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
      const [x, y, z] = cone(q.dos ? Math.PI - (uv[i][0] * Math.PI) / 2 : (uv[i][0] * Math.PI) / 2, uv[i][1]), f = q.fronce ? 1 + 0.035 * Math.sin(uv[i][0] * 40) * Math.min(1, -uv[i][1] / 8) : 1;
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
  const emmanchures = [0, 1].map((k) => corsage[k] && graduer([], M ? M.tete[k] : longueurBord(bordDe(corsage[k], 'emmanchure')), pas));
  let hauts = null;
  if (corsage[0]) {
    const ce = longs.length ? cote : graduer(reperes(bordDe(corsage[0], 'cote')), longueurBord(bordDe(corsage[0], 'cote')), pas);
    const ep = graduer([], longueurBord(bordDe(corsage[0], 'epaule')), pas), em = [0, 1].map((k) => emmanchures[k]);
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
        const a = (x / q.l) * (Math.PI / 2), t = q.dos ? Math.PI - a : a, w = 1 + (0.03 + 0.012 * y) * Math.min(1, y / 4) * (1 + 0.5 * Math.sin((x / q.l) * 40));
        const [u, h, z] = jupe.length ? cone(t, -lBas) : enveloppe(bas[k], (x / q.l) * largeurA(bas[k], lBas - 1), lBas - 1, -lBas);
        return [u * w, h - y * 0.96, z * w];
      }, [0, -lBas - 5]));
    });
  }

  // Manches : enroulées autour des bras, couture dessous.
  let bras = null;
  if (M) {
    const { A, d, n } = corps.bras, dessous = graduer([], longueur(M.bords[2].segs[0]), pas);
    const m = mailleDemi(M, { teteDos: emmanchures[1].map((v) => 1 - v).reverse(), teteDevant: emmanchures[0], dessous, dessousDos: dessous.map((v) => 1 - v).reverse() }, pas);
    bras = [1, -1].map((s) => {
      const pc = poser(m, 'manche', false, s, ([x, y]) => {
        const c = Math.max(0, y - M.h) / Math.max(1, M.L - M.h), W = M.W + (M.bas - M.W) * c, a = Math.max(-1, Math.min(1, x / (x > 0 ? M.l[0] * (W / M.W) : M.l[1] * (W / M.W)))) * Math.PI;
        const r = Math.max(W / 2 / Math.PI, corps.bras.rayon(y) + 0.5), u = Math.cos(a) * r;
        return [A[0] + d[0] * (y - 4) + n[0] * u, A[1] + d[1] * (y - 4) + n[1] * u, A[2] + Math.sin(a) * r];
      }, [58, (corsage[0].base ?? 40) - 6]);
      pc.sens = -1;
      if (M.serre < 1) pc.serre = { bord: new Set(m.bord.ourlet), k: M.serre };
      return pc;
    });
  }

  // Coutures : pinces, côtés, épaules, milieux, taille.
  for (const q of pieces) for (const d of q.pinces) d.gauche.forEach((g, i) => souder(q.base + g, q.base + (d.droite[i] ?? g)));
  const assembler = (a, b, nom, sauf) => a.bord[nom].forEach((g, i) => i !== sauf && souder(a.base + g, b.base + b.bord[nom][i]));
  for (const s of [0, 1]) {
    if (jupe.length) assembler(jupes[0][s], jupes[1][s], 'cote');
    if (vols) for (const k of [0, 1]) {
      const b = (jupe.length ? jupes : hauts)[k][s], v = vols[k][s];
      [...b.bord.ourlet].reverse().forEach((g, i) => souder(b.base + g, v.base + v.bord.haut[i]));
      if (!k) assembler(v, vols[1][s], 'cote');
    }
    if (hauts) {
      assembler(hauts[0][s], hauts[1][s], 'cote'); assembler(hauts[0][s], hauts[1][s], 'epaule');
      if (bras) {
        const b = bras[s], relier = (a, ids, o, jds) => ids.forEach((g, i) => souder(a.base + g, o.base + jds[i]));
        relier(hauts[0][s], hauts[0][s].bord.emmanchure, b, b.bord.teteDevant);
        relier(hauts[1][s], hauts[1][s].bord.emmanchure, b, [...b.bord.teteDos].reverse());
        relier(b, b.bord.dessous, b, [...b.bord.dessousDos].reverse());
      }
      if (jupe.length) for (const k of [0, 1]) { const h = hauts[k][s], j = jupes[k][s], t = [...h.bord.taille].reverse(); t.forEach((g, i) => souder(h.base + g, j.base + j.bord.taille[i])); }
    }
  }
  for (const g of [jupes, hauts, vols]) if (g?.length) for (const k of [0, 1]) assembler(g[k][0], g[k][1], 'milieu');

  // Ceinture : quatre bandes dont le bas reprend les points de la taille.
  const bandes = [];
  if (patron.ceinture) {
    const rangs = Math.max(2, Math.round(p.ceinture / pas));
    for (const [q, quart, t] of [0, 1].flatMap((k) => [0, 1].map((s) => [jupes[k][s], jupe[k], tailles[k]]))) {
      const pts = [], tris = [], larg = t.length;
      for (let r = 0; r <= rangs; r++) for (const v of t) pts.push([v * quart.longTaille, -(p.ceinture * r) / rangs]);
      for (let r = 0; r < rangs; r++) for (let i = 0; i < larg - 1; i++) {
        const a = r * larg + i, b = a + 1, c = a + larg, d = c + 1;
        if ((i + r) % 2) tris.push([a, b, d], [a, d, c]); else tris.push([a, b, c], [b, d, c]);
      }
      const b = poser({ pts, tris }, 'ceinture', q.dos, q.signe, ([x, y]) => { const u = (x / quart.longTaille) * (Math.PI / 2); return cone(q.dos ? Math.PI - u : u, -y); }, [0, 8]);
      q.bord.taille.forEach((g, i) => souder(b.base + i, q.base + g));
      bandes.push({ b, larg });
    }
    for (let r = 0; r <= rangs; r++) {
      const bout = (k) => bandes[k].b.base + r * bandes[k].larg + bandes[k].larg - 1, deb = (k) => bandes[k].b.base + r * bandes[k].larg;
      souder(bout(0), bout(2)); souder(bout(1), bout(3)); souder(deb(0), deb(1)); souder(deb(2), deb(3));
    }
  }
  // Traits de couture à dessiner.
  for (const q of pieces) {
    if (q.nom === 'ceinture') continue;
    for (const nom of ['cote', 'epaule', 'ourlet', 'encolure', 'emmanchure', 'taille', 'fente', 'dessous']) if (q.bord[nom]) q.lignes.push(q.bord[nom]);
    if (q.dos && q.nom !== 'volant' && p.ouverture !== 'devant') q.lignes.push(q.bord.milieu);
    for (const d of q.pinces) q.lignes.push(d.gauche);
  }

  // Pièces rapportées (col, poches), boutons et surpiqûres : posés sur le tissu, ils le suivent.
  const zones = { jupe: jupes, corsage: hauts, long: hauts }, ajouts = [], boutons = [];
  for (const a of patron.ajouts) {
    const m = trianguler(a.contour.filter((q, i, t) => dist(q, t[(i + 1) % t.length]) > 0.05), pas);
    for (const pc of zones[a.zone][a.dos ? 1 : 0]) ajouts.push({ pc, pts: m.pts, tris: m.tris, nb: m.pts.length, lies: attacher(pc, m.pts), contour: attacher(pc, reechantillonner([...a.contour, a.contour[0]], 90)) });
  }
  for (const b of patron.boutons) boutons.push(attacher(zones[b.zone][0][0], [b.p])[0]);
  const surpiqures = patron.traits.flatMap((t) => zones[t.zone][0].map((pc) => attacher(pc, reechantillonner(t.pts, 40))));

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

  // Triangles, arêtes (longueur au repos lue sur le patron) et plis entre triangles voisins.
  const tris = [], triPlat = [], aretes = new Map();
  for (const pc of pieces) for (const t of pc.tris) {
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
      const lpq = dist(P, Q) * (pc.serre && pc.serre.bord.has([a, b, c][e]) && pc.serre.bord.has([a, b, c][(e + 1) % 3]) ? pc.serre.k : 1);
      o.l += lpq; o.n++; o.min = Math.min(o.min ?? Infinity, lpq); o.max = Math.max(o.max ?? 0, lpq);
      o.ceinture ||= pc.nom === 'ceinture';
      const an = Math.atan2(Math.abs(Q[1] - P[1]), Math.abs(Q[0] - P[0]));
      o.biais = Math.max(o.biais, Math.sin(2 * an) ** 2);
      const [m, d1, d2] = i < j ? [P, dist(P, R), dist(Q, R)] : [Q, dist(Q, R), dist(P, R)];
      o.opp.push({ k: w[(e + 2) % 3], d1, d2, m });
      aretes.set(cle, o);
    }
  }
  const liens = [], plis = [];
  for (const o of aretes.values()) {
    const l = o.max > o.min * 1.12 ? o.min : o.l / o.n; // fronces : le bord le plus court commande
    liens.push({ i: o.i, j: o.j, l, biais: o.ceinture ? 0 : o.biais, ceinture: o.ceinture });
    if (o.opp.length === 2 && o.opp[0].k !== o.opp[1].k) {
      const c = o.opp.map(({ d1, d2 }) => { const u = (d1 * d1 - d2 * d2 + l * l) / (2 * l); return [u, Math.sqrt(Math.max(0, d1 * d1 - u * u))]; });
      plis.push({ i: o.opp[0].k, j: o.opp[1].k, l: Math.hypot(c[0][0] - c[1][0], c[0][1] + c[1][1]), ceinture: o.ceinture });
    }
  }
  const taille = [...new Set(bandes.flatMap(({ b, larg }) => Array.from({ length: larg }, (_, i) => 3 * particule[b.base + i])))];
  return { taille, ajouts, boutons, surpiqures, positions: Float64Array.from(x), particule, pieces, tris, triPlat, liens, plis };
}
