// Géométrie 2D du patron. Unités : centimètres, axe y vers le bas.

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function longueur(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
}

/** Point situé à la distance d le long d'une ligne brisée. */
export function pointA(pts, d) {
  if (d <= 0) return [...pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const s = dist(pts[i - 1], pts[i]);
    if (d <= s) return lerp(pts[i - 1], pts[i], s ? d / s : 0);
    d -= s;
  }
  return [...pts.at(-1)];
}

/** n segments de même longueur, extrémités conservées. */
export function reechantillonner(pts, n) {
  const l = longueur(pts);
  return Array.from({ length: n + 1 }, (_, i) => (i === n ? [...pts.at(-1)] : pointA(pts, (l * i) / n)));
}

/** Coupe une ligne brisée à la distance d : [avant, après]. */
export function couper(pts, d) {
  const avant = [pts[0]];
  let reste = d;
  for (let i = 1; i < pts.length; i++) {
    const s = dist(pts[i - 1], pts[i]);
    if (reste <= s) {
      const p = lerp(pts[i - 1], pts[i], s ? reste / s : 0);
      const apres = pts.slice(i);
      if (dist(p, avant.at(-1)) > 1e-9) avant.push(p);
      return [avant, dist(p, apres[0]) > 1e-9 ? [p, ...apres] : apres];
    }
    reste -= s;
    avant.push(pts[i]);
  }
  return [avant, [pts.at(-1)]];
}

export function bezier(p0, p1, p2, p3, n = 24) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
  });
}

/** Courbe lisse passant par des points dont on connaît la tangente : [{p, t:[tx,ty]}]. */
export function courbeTangente(noeuds, n = 10) {
  const out = [noeuds[0].p];
  for (let i = 1; i < noeuds.length; i++) {
    const a = noeuds[i - 1], b = noeuds[i], k = dist(a.p, b.p) / 3;
    if (k < 1e-6) continue;
    out.push(...bezier(a.p, [a.p[0] + a.t[0] * k, a.p[1] + a.t[1] * k],
      [b.p[0] - b.t[0] * k, b.p[1] - b.t[1] * k], b.p, n).slice(1));
  }
  return out;
}

// Transformations rigides, notées {c, s, x, y}.
// Un angle positif ouvre le patron vers le côté (le bas part à droite).
export const IDENTITE = { c: 1, s: 0, x: 0, y: 0 };
export const appliquer = (m, p) => [m.c * p[0] + m.s * p[1] + m.x, -m.s * p[0] + m.c * p[1] + m.y];
export const tourner = (m, v) => [m.c * v[0] + m.s * v[1], -m.s * v[0] + m.c * v[1]];
export function pivot(centre, angle) {
  const m = { c: Math.cos(angle), s: Math.sin(angle), x: 0, y: 0 };
  const q = appliquer(m, centre);
  return { ...m, x: centre[0] - q[0], y: centre[1] - q[1] };
}
export function composer(a, b) { // a ∘ b
  const o = appliquer(a, [b.x, b.y]);
  return { c: a.c * b.c - a.s * b.s, s: a.s * b.c + a.c * b.s, x: o[0], y: o[1] };
}

export const unitaire = (a, b) => {
  const l = dist(a, b) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

/** Intersection des droites (p, direction u) et (q, direction v), ou null si parallèles. */
export function croiser(p, u, q, v) {
  const det = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(det) < 1e-6) return null;
  const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / det;
  return [p[0] + u[0] * t, p[1] + u[1] * t];
}

/** Symétrique du vecteur v par rapport à la direction u (unitaire). */
export function refleter(v, u) {
  const k = 2 * (v[0] * u[0] + v[1] * u[1]);
  return [k * u[0] - v[0], k * u[1] - v[1]];
}

/** Décale une ligne vers la gauche du sens de parcours (extérieur d'un contour horaire à l'écran). */
export function decaler(pts, d) {
  if (!d) return pts.map((p) => [...p]);
  const n = pts.length;
  return pts.map((p, i) => {
    const u = i > 0 ? unitaire(pts[i - 1], p) : unitaire(p, pts[1]);
    const v = i < n - 1 ? unitaire(p, pts[i + 1]) : u;
    let nx = u[1] + v[1], ny = -u[0] - v[0];
    const l = Math.hypot(nx, ny) || 1;
    nx /= l; ny /= l;
    const k = d / Math.max(0.5, nx * u[1] - ny * u[0]);
    return [p[0] + nx * k, p[1] + ny * k];
  });
}

export function aire(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  return a / 2;
}

export function boite(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, l: x1 - x0, h: y1 - y0 };
}

/** Retire les petites boucles qu'un décalage crée dans les creux d'un contour fermé. */
export function sansBoucles(contour) {
  let p = contour;
  for (let tour = 0; tour < 60; tour++) {
    let trouve = false;
    const n = p.length;
    for (let i = 0; i < n && !trouve; i++) for (let j = i + 2; j < n && !trouve; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = p[i], b = p[i + 1], c = p[j], d = p[(j + 1) % n];
      if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) < Math.min(a[0], b[0])) continue;
      const o = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
      if (o(a, b, c) * o(a, b, d) >= 0 || o(c, d, a) * o(c, d, b) >= 0) continue;
      // Deux segments presque confondus se croisent aussi : on place alors le point par les aires.
      const X = croiser(a, unitaire(a, b), c, unitaire(c, d)) ?? lerp(a, b, o(c, d, a) / (o(c, d, a) - o(c, d, b)));
      const boucle = p.slice(i + 1, j + 1), reste = [...p.slice(0, i + 1), X, ...p.slice(j + 1)];
      p = Math.abs(aire(boucle)) < Math.abs(aire(reste)) ? reste : [X, ...boucle];
      trouve = true;
    }
    if (!trouve) break;
  }
  return p;
}

/** Cran de montage de l'emmanchure, sur son dernier morceau assez long : { e, n, reste } (reste : longueur jusqu'au bout). */
export function cranEmmanchure(segs) {
  let k = segs.length - 1;
  while (k > 0 && (segs[k].length < 5 || longueur(segs[k]) < 6)) k--;
  if (segs[k].length < 3) k = segs.reduce((m, s, i) => (longueur(s) > longueur(segs[m]) ? i : m), 0);
  const e = segs[k], n = Math.min(e.length - 2, Math.round(e.length * 0.6));
  return { e, n, reste: longueur(e.slice(n)) + segs.slice(k + 1).reduce((t, s) => t + longueur(s), 0) };
}

/** Garde la partie d'un polygone du bon côté d'une droite : f(point) ≥ 0. */
export function rogner(poly, f) {
  const o = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    if (fa >= 0) o.push(a);
    if (fa >= 0 !== fb >= 0) o.push(lerp(a, b, fa / (fa - fb)));
  });
  return o;
}
