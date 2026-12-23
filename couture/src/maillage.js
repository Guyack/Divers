// Transforme les pièces du patron en un maillage de tissu « cousu » :
// chaque pièce est triangulée à plat, puis les bords assemblés partagent les mêmes particules.
import cdt2d from '../vendor/cdt2d.js';
import { dist, longueur, reechantillonner } from './geom.js';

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

/** Construit les quatre quarts de jupe et la ceinture. */
export function mailler(patron, corps, pas = 2) {
  const { devant, dos, params: p } = patron;
  const nCote = Math.max(8, Math.round(longueur(devant.cote) / pas));
  const nFente = p.fente > 0 ? Math.max(2, Math.round(p.fente / pas)) : 0;
  const pieces = [];
  const parent = [];
  const trouver = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const souder = (a, b) => { parent[trouver(a)] = trouver(b); };
  const tourHanches = (h) => corps.tour(Math.max(h, corps.bas));

  // Maillage d'un quart, calculé une fois puis reflété à gauche et à droite.
  function modele(q) {
    const contour = [], ids = { taille: [], cote: [], ourlet: [], milieu: [], pinces: [] };
    const h = []; // hauteur et angle de départ des points du bord
    const ajout = (pt, u, y) => { contour.push(pt); h.push([u, y]); return contour.length - 1; };
    const total = q.longTaille;
    let fait = 0;
    q.taille.forEach((seg, k) => {
      const l = longueur(seg), n = Math.max(2, Math.round(l / pas)), pts = reechantillonner(seg, n);
      const P = q.pinces[k];
      const jambe = P ? Math.max(3, Math.round(P.longueur / pas)) : 0;
      const debut = k ? 1 : 0; // le premier point d'un segment suivant est déjà posé par la pince
      for (let i = debut; i <= n; i++) ids.taille.push(ajout(pts[i], (fait + (l * i) / n) / total, 0));
      fait += l;
      if (P) {
        const gauche = [contour.length - 1], droite = [];
        for (let i = 1; i <= jambe; i++) gauche.push(ajout([P.A[0] + (P.T[0] - P.A[0]) * i / jambe, P.A[1] + (P.T[1] - P.A[1]) * i / jambe], fait / total, -(P.longueur * i) / jambe));
        for (let i = jambe - 1; i >= 0; i--) droite.unshift(ajout([P.B[0] + (P.T[0] - P.B[0]) * i / jambe, P.B[1] + (P.T[1] - P.B[1]) * i / jambe], fait / total, -(P.longueur * i) / jambe));
        ids.pinces.push({ gauche, droite });
        // B appartient aussi à la taille : il est soudé à A.
      }
    });
    const lc = longueur(q.cote), cote = reechantillonner(q.cote, nCote);
    ids.cote.push(contour.length - 1);
    for (let i = 1; i <= nCote; i++) ids.cote.push(ajout(cote[i], 1, 1 - ((lc - 0) * i) / nCote));
    const no = Math.max(4, Math.round(longueur(q.ourlet) / pas)), our = reechantillonner(q.ourlet, no).reverse();
    ids.ourlet.push(contour.length - 1);
    for (let i = 1; i <= no; i++) ids.ourlet.push(ajout(our[i], 1 - i / no, -p.longueur));
    const [mh, mb] = q.milieu, nf = q.dos ? nFente : 0;
    const coupe = [mb[0], mb[1] - (nf ? p.fente : 0)];
    const nm = Math.max(4, Math.round(dist(coupe, mh) / pas));
    ids.milieu.push({ i: contour.length - 1, cousu: !nf });
    for (let i = 1; i <= nf; i++) { const y = mb[1] - (p.fente * i) / nf; ids.milieu.push({ i: ajout([0, y], 0, -y), cousu: i === nf }); }
    for (let i = 1; i < nm; i++) { const y = coupe[1] + ((mh[1] - coupe[1]) * i) / nm; ids.milieu.push({ i: ajout([0, y], 0, -y), cousu: true }); }
    ids.milieu.push({ i: 0, cousu: true });
    const { pts, tris } = trianguler(contour, pas);

    // Position de départ (angle, hauteur) des points intérieurs : moyenne des voisins.
    const nb = contour.length, uv = pts.map((_, i) => (i < nb ? h[i] : [0.5, -pts[i][1]]));
    const voisins = pts.map(() => new Set());
    for (const [a, b, c] of tris) { voisins[a].add(b).add(c); voisins[b].add(a).add(c); voisins[c].add(a).add(b); }
    for (let k = 0; k < 250; k++) for (let i = nb; i < pts.length; i++) {
      let u = 0, v = 0;
      for (const j of voisins[i]) { u += uv[j][0]; v += uv[j][1]; }
      uv[i] = [u / voisins[i].size, v / voisins[i].size];
    }
    return { pts, tris, ids, uv };
  }

  const tourHaut = patron.chiffres.tourTaille, tourBas = patron.chiffres.tourBas;
  const tHanche = p.hanches + p.aisanceHanches;
  // Départ en cône : à chaque hauteur le tissu a déjà sa vraie largeur, donc il ne se froisse pas.
  const libre = p.longueur - p.hautHanches, rh = corps.section(-p.hautHanches);
  const pente = Math.min(0.92, Math.max(0, tourBas - tHanche) / (2 * Math.PI) / libre);
  const place = (angle, y) => {
    const s = Math.max(0, -y - p.hautHanches), t = s / libre;
    if (!s) {
      const voulu = tourHaut + (tHanche - tourHaut) * Math.sqrt(Math.max(0, -y / p.hautHanches));
      const [x, z] = corps.surface(y, angle, Math.max(voulu / tourHanches(y), 1.02) + 0.03);
      return [x, y, z];
    }
    const k = 1.05 + (s * pente) / ((rh[0] + rh[1]) / 2) + 0.012 * t * Math.sin(angle * 8 + 0.4);
    const [x, z] = corps.surface(-p.hautHanches, angle, k);
    return [x, -p.hautHanches - s * Math.sqrt(1 - pente * pente), z];
  };

  const pos = [];
  function poser(m, nom, versDos, signe) {
    const base = parent.length;
    m.uv.forEach(([u, y]) => {
      const angle = signe * (versDos ? Math.PI - (u * Math.PI) / 2 : (u * Math.PI) / 2);
      pos.push(...place(angle, y));
      parent.push(parent.length);
    });
    const pc = { nom, dos: versDos, signe, base, pts: m.pts, tris: m.tris, ids: m.ids };
    pieces.push(pc);
    return pc;
  }
  const mav = modele(devant), mar = modele(dos);
  const av = [poser(mav, 'devant', false, 1), poser(mav, 'devant', false, -1)];
  const ar = [poser(mar, 'dos', true, 1), poser(mar, 'dos', true, -1)];

  for (const q of [...av, ...ar]) for (const d of q.ids.pinces) d.gauche.forEach((g, i) => souder(q.base + g, q.base + (d.droite[i] ?? g)));
  for (let s = 0; s < 2; s++) av[s].ids.cote.forEach((c, i) => souder(av[s].base + c, ar[s].base + ar[s].ids.cote[i]));
  av[0].ids.milieu.forEach((m) => souder(av[0].base + m.i, av[1].base + m.i));
  ar[0].ids.milieu.forEach((m) => m.cousu && souder(ar[0].base + m.i, ar[1].base + m.i));

  // Ceinture : quatre bandes dont le bas reprend les points de la taille.
  const rangs = Math.max(2, Math.round(p.ceinture / pas));
  const bandes = [];
  for (const [q, quart] of [[av[0], devant], [av[1], devant], [ar[0], dos], [ar[1], dos]]) {
    // Abscisses cumulées le long de la taille, pinces cousues.
    const t = q.ids.taille, xs = [0];
    for (let i = 1; i < t.length; i++) {
      let a = t[i - 1];
      const d = q.ids.pinces.find((o) => o.gauche[0] === a);
      if (d) a = d.droite[0];
      xs.push(xs.at(-1) + dist(q.pts[a], q.pts[t[i]]));
    }
    const pts = [], tris = [], ids = [], larg = xs.length;
    for (let r = 0; r <= rangs; r++) for (let i = 0; i < larg; i++) { pts.push([xs[i], -(p.ceinture * r) / rangs]); ids.push(r * larg + i); }
    for (let r = 0; r < rangs; r++) for (let i = 0; i < larg - 1; i++) {
      const a = r * larg + i, b = a + 1, c = a + larg, d = c + 1;
      if ((i + r) % 2) tris.push([a, b, d], [a, d, c]); else tris.push([a, b, c], [b, d, c]);
    }
    const uv = pts.map(([x, y]) => [x / quart.longTaille, -y]);
    const b = poser({ pts, tris, uv, ids: {} }, 'ceinture', q.dos, q.signe);
    t.forEach((g, i) => souder(b.base + i, q.base + g));
    bandes.push({ b, larg });
  }
  for (let r = 0; r <= rangs; r++) {
    const bout = (k) => bandes[k].b.base + r * bandes[k].larg + bandes[k].larg - 1, deb = (k) => bandes[k].b.base + r * bandes[k].larg;
    souder(bout(0), bout(2)); souder(bout(1), bout(3)); souder(deb(0), deb(1)); souder(deb(2), deb(3));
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

  // Triangles, arêtes (longueur au repos lue sur le patron) et plis entre triangles voisins.
  const tris = [], triPlat = [], aretes = new Map();
  for (const pc of pieces) for (const t of pc.tris) {
    // Orientation : normale vers l'extérieur du vêtement.
    let [a, b, c] = t;
    const A = pc.pts[a], B = pc.pts[b], Cc = pc.pts[c];
    const s = ((B[0] - A[0]) * (Cc[1] - A[1]) - (B[1] - A[1]) * (Cc[0] - A[0])) * pc.signe * (pc.dos ? -1 : 1);
    if (s > 0) [b, c] = [c, b];
    const g = [a, b, c].map((i) => pc.base + i), w = g.map((i) => particule[i]);
    if (w[0] === w[1] || w[1] === w[2] || w[0] === w[2]) continue;
    const n = tris.length;
    tris.push(w); triPlat.push(g);
    const loc = [a, b, c].map((i) => pc.pts[i]);
    for (let e = 0; e < 3; e++) {
      const i = w[e], j = w[(e + 1) % 3], cle = i < j ? i * 1e6 + j : j * 1e6 + i;
      const P = loc[e], Q = loc[(e + 1) % 3], R = loc[(e + 2) % 3];
      const o = aretes.get(cle) ?? { i: Math.min(i, j), j: Math.max(i, j), l: 0, n: 0, opp: [], ceinture: false, biais: 0 };
      o.l += dist(P, Q); o.n++;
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
    const l = o.l / o.n;
    liens.push({ i: o.i, j: o.j, l, biais: o.ceinture ? 0 : o.biais, ceinture: o.ceinture });
    if (o.opp.length === 2 && o.opp[0].k !== o.opp[1].k) {
      const c = o.opp.map(({ d1, d2 }) => { const u = (d1 * d1 - d2 * d2 + l * l) / (2 * l); return [u, Math.sqrt(Math.max(0, d1 * d1 - u * u))]; });
      plis.push({ i: o.opp[0].k, j: o.opp[1].k, l: Math.hypot(c[0][0] - c[1][0], c[0][1] + c[1][1]), ceinture: o.ceinture });
    }
  }
  const taille = [...new Set(bandes.flatMap(({ b, larg }) => Array.from({ length: larg }, (_, i) => 3 * particule[b.base + i])))];
  return { taille, positions: Float64Array.from(x), particule, pieces, tris, triPlat, liens, plis };
}
