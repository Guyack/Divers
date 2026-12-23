// Surface affichée : le maillage du calcul est affiné et arrondi, et ses bords libres reçoivent une épaisseur.

const LARGE = 1.1; // largeur du rentré visible à l'intérieur, en cm

/** Prépare la surface d'un maillage cousu. Les sommets : ceux du maillage, les milieux d'arêtes, puis les bords. */
export function affiner(m) {
  const nb = m.particule.length, parents = [], cles = new Map(), index = [], groupes = [], usages = new Map();
  const cle = (a, b) => (a < b ? a * nb + b : b * nb + a);
  for (const [a, b, c] of m.tris) for (const k of [cle(a, b), cle(b, c), cle(c, a)]) usages.set(k, (usages.get(k) ?? 0) + 1);
  const milieu = (a, b) => { const k = cle(a, b); let v = cles.get(k); if (v === undefined) { cles.set(k, (v = nb + parents.length)); parents.push([a, b]); } return v; };
  const plat = new Float32Array(2 * nb);
  for (const pc of m.pieces) pc.pts.forEach((p, i) => { plat[2 * (pc.base + i)] = p[0]; plat[2 * (pc.base + i) + 1] = p[1]; });

  const libres = []; // demi-arêtes de bord, l'intérieur à gauche
  let t = 0;
  for (const pc of m.pieces) {
    const debut = index.length, bords = [];
    for (; 3 * t < pc.debut + pc.nombre; t++) {
      const [a, b, c] = m.triPlat[t], ab = milieu(a, b), bc = milieu(b, c), ca = milieu(c, a);
      index.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      for (const [u, uv, v, w] of [[a, ab, b, c], [b, bc, c, a], [c, ca, a, b]]) if (usages.get(cle(m.particule[u], m.particule[v])) === 1) bords.push([u, uv, w], [uv, v, w]);
    }
    groupes.push({ debut, bords });
  }
  const n1 = nb + parents.length, sources = [], voisins = new Map();
  const P = new Float32Array(2 * n1); P.set(plat);
  parents.forEach(([a, b], i) => { P[2 * (nb + i)] = (P[2 * a] + P[2 * b]) / 2; P[2 * (nb + i) + 1] = (P[2 * a + 1] + P[2 * b + 1]) / 2; });
  const rebord = (k) => { let v = voisins.get(k); if (!v) { v = { i: sources.length, x: 0, y: 0 }; voisins.set(k, v); sources.push(k); } return v; };
  // Les triangles du bord suivent ceux de leur pièce, pour garder une étoffe par pièce.
  const final = [];
  const sorties = groupes.map(({ debut, bords }, g) => {
    const d = final.length, fin = groupes[g + 1]?.debut ?? index.length;
    for (let i = debut; i < fin; i++) final.push(index[i]);
    for (const [a, b, w] of bords) {
      const A = rebord(a), B = rebord(b), r = (v, j) => (j ? n1 + 3 * v.i + j - 1 : sources[v.i]);
      const ex = P[2 * b] - P[2 * a], ey = P[2 * b + 1] - P[2 * a + 1], l = Math.hypot(ex, ey) || 1, s = Math.sign(ex * (P[2 * w + 1] - P[2 * a + 1]) - ey * (P[2 * w] - P[2 * a])) || 1;
      for (const v of [A, B]) { v.x -= (ey / l) * s; v.y += (ex / l) * s; }
      libres.push(a, b);
      for (let j = 0; j < 3; j++) final.push(r(A, j), r(A, j + 1), r(B, j), r(B, j), r(A, j + 1), r(B, j + 1));
    }
    return { debut: d, nombre: final.length - d };
  });
  const n = n1 + 3 * sources.length, uv = new Float32Array(2 * n);
  uv.set(P);
  sources.forEach((k, i) => {
    const v = voisins.get(k), l = Math.hypot(v.x, v.y) || 1;
    for (let j = 0; j < 3; j++) for (let c = 0; c < 2; c++) uv[2 * (n1 + 3 * i + j) + c] = P[2 * k + c] + ((c ? v.y : v.x) / l) * [0.05, 0.1, LARGE][j];
  });
  return { n, nb, n1, particule: m.particule, index: Uint32Array.from(final), groupes: sorties, parents: Int32Array.from(parents.flat()), sources: Int32Array.from(sources), libres: Int32Array.from(libres), plat: uv, dedans: new Float32Array(3 * sources.length) };
}

/** Écart entre la corde d'une arête et la surface courbe qui passe par ses deux bouts. */
function bombe(P, N, a, b, c) {
  const ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2];
  const u = ex * N[a] + ey * N[a + 1] + ez * N[a + 2], v = ex * N[b] + ey * N[b + 1] + ez * N[b + 2];
  return (v * N[b + c] - u * N[a + c]) / 8;
}

/** Complète positions, normales et creux à partir des sommets du maillage. `epais` : épaisseur du tissu en cm. */
export function completer(s, P, N, C, epais) {
  const { nb, n1, parents, sources, libres, dedans } = s;
  for (let i = 0; i < n1 - nb; i++) {
    const a = 3 * parents[2 * i], b = 3 * parents[2 * i + 1], k = 3 * (nb + i);
    let l = 0;
    for (let c = 0; c < 3; c++) { P[k + c] = (P[a + c] + P[b + c]) / 2 + bombe(P, N, a, b, c); N[k + c] = N[a + c] + N[b + c]; l += N[k + c] ** 2; }
    l = Math.sqrt(l) || 1;
    for (let c = 0; c < 3; c++) N[k + c] /= l;
    C[k / 3] = (C[a / 3] + C[b / 3]) / 2;
  }
  // Direction vers l'intérieur de la pièce, le long de chaque bord libre.
  const rang = (s.rang ??= new Map([...sources].map((k, i) => [k, i])));
  dedans.fill(0);
  for (let i = 0; i < libres.length; i += 2) {
    const a = 3 * libres[i], b = 3 * libres[i + 1], ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], l = Math.hypot(ex, ey, ez) || 1;
    for (const k of [a, b]) {
      const r = 3 * rang.get(k / 3), x = N[k], y = N[k + 1], z = N[k + 2];
      dedans[r] += (y * ez - z * ey) / l; dedans[r + 1] += (z * ex - x * ez) / l; dedans[r + 2] += (x * ey - y * ex) / l;
    }
  }
  sources.forEach((q, i) => {
    const k = 3 * q, r = 3 * i, o = 3 * (n1 + 3 * i), l = Math.hypot(dedans[r], dedans[r + 1], dedans[r + 2]) || 1;
    for (let c = 0; c < 3; c++) {
      const d = dedans[r + c] / l, n = N[k + c], p = P[k + c];
      P[o + c] = p - n * epais * 0.5 - d * epais * 0.3; N[o + c] = -d;
      P[o + 3 + c] = p - n * epais; N[o + 3 + c] = -n;
      P[o + 6 + c] = p - n * (epais + 0.3) + d * LARGE; N[o + 6 + c] = -n;
    }
    C[o / 3] = C[q]; C[o / 3 + 1] = C[o / 3 + 2] = 0.8;
  });
}

/** Point de la surface courbe porté par un triangle : `l` = [i, j, k, u, v, w]. Écrit dans p et n. */
export function porter(P, N, [i, j, k, u, v, w], h, p, n) {
  const a = 3 * i, b = 3 * j, c = 3 * k;
  let l = 0;
  for (let e = 0; e < 3; e++) { n[e] = u * N[a + e] + v * N[b + e] + w * N[c + e]; l += n[e] * n[e]; }
  l = Math.sqrt(l) || 1;
  for (let e = 0; e < 3; e++) {
    n[e] /= l;
    p[e] = u * P[a + e] + v * P[b + e] + w * P[c + e] + 4 * (u * v * bombe(P, N, a, b, e) + v * w * bombe(P, N, b, c, e) + w * u * bombe(P, N, c, a, e)) + n[e] * h;
  }
}

/** Normales moyennes d'un maillage. */
export function normales(tris, x) {
  const nor = new Float32Array(x.length);
  for (const [a, b, c] of tris) {
    const i = 3 * a, j = 3 * b, k = 3 * c;
    const ux = x[j] - x[i], uy = x[j + 1] - x[i + 1], uz = x[j + 2] - x[i + 2], vx = x[k] - x[i], vy = x[k + 1] - x[i + 1], vz = x[k + 2] - x[i + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const q of [i, j, k]) { nor[q] += nx; nor[q + 1] += ny; nor[q + 2] += nz; }
  }
  for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  return nor;
}

/** Plis pincés : points dont les facettes regardent dans des directions contradictoires. */
export function pinces(tris, x) {
  const n = x.length / 3, som = new Float32Array(3 * n), aire = new Float32Array(n), r = new Uint8Array(n);
  for (const [a, b, c] of tris) {
    const i = 3 * a, j = 3 * b, k = 3 * c;
    const ux = x[j] - x[i], uy = x[j + 1] - x[i + 1], uz = x[j + 2] - x[i + 2], vx = x[k] - x[i], vy = x[k + 1] - x[i + 1], vz = x[k + 2] - x[i + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
    for (const p of [a, b, c]) { som[3 * p] += nx; som[3 * p + 1] += ny; som[3 * p + 2] += nz; aire[p] += l; }
  }
  for (let i = 0; i < n; i++) r[i] = Math.hypot(som[3 * i], som[3 * i + 1], som[3 * i + 2]) < 0.6 * aire[i] ? 1 : 0;
  return r;
}

/** Lisse les positions affichées sans rétrécir (un pas vers les voisins, un pas en arrière) ; les bords libres ne bougent pas.
 * Le déplacement suit la normale : les coutures restent droites. */
export function lisser(s, tris, x, nor, tours = 10) {
  const pince = pinces(tris, x);
  const n = x.length / 3, y = Float32Array.from(x), som = new Float32Array(3 * n);
  if (!s.poids) {
    s.poids = new Float32Array(n); s.fixe = new Uint8Array(n);
    for (const t of tris) for (const i of t) s.poids[i] += 2;
    for (const k of s.libres) if (k < s.nb) s.fixe[s.particule[k]] = 1;
  }
  for (let t = 0; t < 2 * tours; t++) {
    const pas = t % 2 ? -0.53 : 0.5;
    som.fill(0);
    for (const [i, j, k] of tris) for (let c = 0; c < 3; c++) {
      const a = y[3 * i + c], b = y[3 * j + c], d = y[3 * k + c];
      som[3 * i + c] += b + d; som[3 * j + c] += d + a; som[3 * k + c] += a + b;
    }
    for (let i = 0; i < n; i++) if (!s.fixe[i] && s.poids[i]) {
      const k = 3 * i, w = s.poids[i], dx = som[k] / w - y[k], dy = som[k + 1] / w - y[k + 1], dz = som[k + 2] / w - y[k + 2];
      if (pince[i]) { // sa normale ne veut plus rien dire : il rentre dans le rang
        y[k] += dx * 0.5; y[k + 1] += dy * 0.5; y[k + 2] += dz * 0.5;
        continue;
      }
      const d = (dx * nor[k] + dy * nor[k + 1] + dz * nor[k + 2]) * pas;
      y[k] += d * nor[k]; y[k + 1] += d * nor[k + 1]; y[k + 2] += d * nor[k + 2];
    }
  }
  return y;
}

/** Adoucit les normales : la trame du calcul fait de petites rides qu'un vrai tissu n'a pas. */
export function adoucir(tris, nor, tours = 3) {
  for (let t = 0; t < tours; t++) {
    const a = Float32Array.from(nor);
    for (const [i, j, k] of tris) for (let c = 0; c < 3; c++) {
      const u = a[3 * i + c], v = a[3 * j + c], w = a[3 * k + c];
      nor[3 * i + c] += (v + w) * 0.25; nor[3 * j + c] += (w + u) * 0.25; nor[3 * k + c] += (u + v) * 0.25;
    }
    for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  }
  return nor;
}

/** Creux des plis, de 0 (plat ou bombé) à 1 : ils reçoivent moins de lumière. */
export function creuser(tris, x, nor, sortie) {
  const n = sortie.length, som = new Float32Array(n), nb = new Uint16Array(n);
  for (const t of tris) for (let e = 0; e < 3; e++) {
    const a = t[e], b = t[(e + 1) % 3], i = 3 * a, j = 3 * b, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], l = Math.hypot(dx, dy, dz) || 1;
    som[a] += (dx * nor[i] + dy * nor[i + 1] + dz * nor[i + 2]) / l; nb[a]++;
    som[b] -= (dx * nor[j] + dy * nor[j + 1] + dz * nor[j + 2]) / l; nb[b]++;
  }
  // Moyenne avec les voisins : l'ombre suit le pli, pas la trame.
  for (let i = 0; i < n; i++) som[i] /= nb[i] || 1;
  const v = Float32Array.from(som), p = new Float32Array(n).fill(1);
  for (const [i, j, k] of tris) { v[i] += (som[j] + som[k]) * 0.5; v[j] += (som[k] + som[i]) * 0.5; v[k] += (som[i] + som[j]) * 0.5; p[i]++; p[j]++; p[k]++; }
  for (let i = 0; i < n; i++) sortie[i] = Math.min(1, Math.max(0, (4 * v[i]) / p[i] - 0.04));
}
