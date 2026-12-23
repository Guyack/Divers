// Buste de couture aux mesures. y = 0 à la taille, y vers le haut, z vers l'avant (cm).
// Chaque hauteur est une section ovale dont le périmètre suit les mesures.

import { jambes } from './jupe.js';

const N = 2.25; // exposant de l'ovale : 2 = ellipse, plus grand = plus carré
const PAS = 0.5;
const RELAIS = 3; // cm de cuisse au-dessus de la fourche
const PLAT = 0.86; // en haut, une cuisse est plus profonde que large

const rayonSection = (a, b, x, z) => (Math.abs(x / a) ** N + Math.abs(z / b) ** N) ** (1 / N);

function perimetre(a, bf, bb) {
  let l = 0, px, pz;
  for (let i = 0; i <= 120; i++) {
    const t = (i / 120) * 2 * Math.PI, x = Math.sin(t), z = Math.cos(t);
    const f = rayonSection(a, z > 0 ? bf : bb, x, z);
    if (i) l += Math.hypot(x / f - px, z / f - pz);
    px = x / f; pz = z / f;
  }
  return l;
}

/** Interpolation cubique monotone : pas de bosse entre deux mesures. */
function monotone(xs, ys) {
  const n = xs.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = Math.min(1, Math.max(0, (x - xs[i]) / h)), u = 1 - t;
    return ys[i] * (1 + 2 * t) * u * u + ys[i + 1] * t * t * (3 - 2 * t) + h * m[i] * t * u * u - h * m[i + 1] * t * t * u;
  };
}

export function creerCorps({ taille: W, hanches: H, hautHanches: hh, poitrine: Bu, longueurDos, epaule, carrure, hauteurPoitrine, encolure, bras: tb, poignet: tp, manche, genre, vetement, montant: M, cuisse, retouche }) {
  const chute = retouche?.epaule ?? 0; // épaules tombantes ou hautes
  const forte = Math.max(W, H), homme = genre === 'homme', assis = jambes(vetement), rc = cuisse / 2 / Math.PI;
  const yE = longueurDos + 1;                                   // pointe d'épaule côté cou
  const cou = encolure / 6 + 0.3, bout = cou + (epaule - 0.3) * 0.95, k = Bu / 92;
  const yP = Math.min(yE - 21, Math.max(12, yE - hauteurPoitrine * 0.93)), r = encolure / 2 / Math.PI;
  // [hauteur, périmètre, profondeur avant / largeur, profondeur arrière / largeur]
  const tours = [
    ...(assis ? [] : [[-hh - 15, forte * 0.86, 0.6, 0.72], [-hh - 9, forte * 0.965, 0.6, 0.76]]),
    [-hh, H, homme ? 0.67 : 0.62, homme ? 0.86 : 0.8],
    [-hh * 0.5, W + (H - W) * (homme ? 0.55 : 0.66), homme ? 0.7 : 0.68, homme ? 0.8 : 0.72],
    [-3, W + (H - W) * 0.07, 0.72, 0.68],
    [0, W, 0.72, 0.66],
    [3, W + (Bu - W) * 0.08, 0.72, 0.66],
    ...(homme ? [[yP, Bu, 0.62, 0.66], [yE - 19.5, Bu * 0.985, 0.6, 0.66]] : [[yP, Bu, 0.8, 0.64], [yE - 19.5, Bu * 0.965, 0.7, 0.64]]),
  ].map(([y, P, f, b]) => { const a = P / perimetre(1, f, b); return [y, a, a * f, a * b]; });
  // Au-dessus des bras : largeur, profondeur devant et derrière données directement.
  const cles = [...(assis ? [[-M, 2 * rc * PLAT + 0.2, rc * 1.08, rc * 1.16]] : []), ...tours,
    [yE - 11, carrure / 2 + 0.2, 8.6 * k, 9.2 * k],
    [yE - 4.4 - chute, bout, 6.2 * k ** 0.5, 7.6 * k ** 0.5],
    [yE - 2.2 - chute / 2, (bout + cou) / 2, 5.6 * k ** 0.5, 7 * k ** 0.5],
    [yE, cou, r * 0.95, r * 1.12],
    [yE + 2, r, r, r],
    [yE + 7, r * 0.95, r * 0.95, r * 0.95],
  ];
  const ys = cles.map((c) => c[0]);
  const fA = monotone(ys, cles.map((c) => c[1])), fF = monotone(ys, cles.map((c) => c[2])), fB = monotone(ys, cles.map((c) => c[3]));
  const bas = ys[0], haut = ys.at(-1), n = Math.round((haut - bas) / PAS);
  /** Avec des jambes, le bassin s'arrondit vers la fourche ; les cuisses prennent le relais sur les côtés. */
  const rond = (y) => (assis ? 1 - 0.5 * Math.max(0, 1 - Math.max(0, y - bas) / 4) ** 2 : 1);
  const A = new Float64Array(n + 2), F = new Float64Array(n + 2), B = new Float64Array(n + 2);
  for (let i = 0; i < n + 2; i++) { const y = bas + i * PAS; const k = rond(y); A[i] = fA(y) * k; F[i] = fF(y) * k; B[i] = fB(y) * k; }

  const section = (y) => { const v = Math.min(haut, Math.max(bas, y)); return [fA(v), fF(v), fB(v)]; };

  // Bras de toile, seulement avec des manches : un cône arrondi, écarté du corps.
  let bras = null;
  if (manche && manche !== 'sans') {
    const r0 = tb / 2 / Math.PI, r1 = tp / 2 / Math.PI, long = 55, A = [bout - r0 * 0.75, yE - 4.8 - chute - r0, -0.7 * k];
    // On ouvre le bras jusqu'à ce qu'il passe à côté du buste sous l'aisselle.
    const libre = (a) => [-21, -24, -28].every((d) => { const y = yE + d, sy = (A[1] - y) / Math.cos(a); return A[0] + Math.sin(a) * sy - r0 / Math.cos(a) > fA(y) + 0.5; });
    let inc = (26 * Math.PI) / 180;
    while (inc < 0.9 && !libre(inc)) inc += 0.02;
    // Le coude est souple : l'avant-bras retombe presque droit et part un peu vers l'avant.
    const d = [Math.sin(inc), -Math.cos(inc), 0], n = [Math.cos(inc), Math.sin(inc), 0], avant = 0.3, i2 = inc * 0.35, coude = 29;
    const d2 = [Math.sin(i2) * Math.cos(avant), -Math.cos(i2) * Math.cos(avant), Math.sin(avant)], C = A.map((v, k) => v + d[k] * coude);
    const unir = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, scal = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const repere = (s) => {
      const t = Math.min(1, Math.max(0, (s - coude + 5) / 10)), u = t * t * (3 - 2 * t), e = unir(d.map((v, k) => v + (d2[k] - v) * u)), p = scal(n, e), m = unir(n.map((v, k) => v - p * e[k]));
      return [e, m, [e[1] * m[2] - e[2] * m[1], e[2] * m[0] - e[0] * m[2], e[0] * m[1] - e[1] * m[0]]];
    };
    const axe = (s) => (s < coude ? A.map((v, k) => v + d[k] * s) : C.map((v, k) => v + d2[k] * (s - coude)));
    bras = { A, C, d, d2, coude, long, axe, repere,
      /** Point à la distance s de l'épaule, tourné de a autour du bras (0 = dehors), à r de son axe. */
      lieu(s, a, r) { const c = axe(s), [, m, b] = repere(s), x = Math.cos(a) * r, z = Math.sin(a) * r; return c.map((v, k) => v + m[k] * x + b[k] * z); },
      rayon: (s) => r0 + (r1 - r0) * Math.min(1, Math.max(0, (s - 10) / (long - 10))) };
  }

  // Jambes de toile pour le pantalon : cuisse, genou, mollet, cheville.
  let jambe = null;
  if (assis) {
    const ys = [-M - 74, -M - 64, -M - 42, -M - 31, -M - 14, -M], fr = monotone(ys, [0.41, 0.44, 0.63, 0.65, 0.84, 1].map((k) => k * rc));
    const bas = ys[0], rayon = (y) => fr(Math.max(bas, Math.min(-M, y)));
    jambe = { bas, haut: -M, rayon,
      /** Largeur et profondeur de la section, rapportées au rayon : même tour qu'un cercle. */
      forme(y) { const t = Math.min(1, Math.max(0, (y + M + 42) / 42)), e = 1 - (1 - PLAT) * t * t * (3 - 2 * t); return [e, Math.sqrt(2 - e * e)]; },
      cx: (y) => rc * PLAT + 0.2 + (1 - Math.min(1, Math.max(0, (y - bas) / 74))) * (rc * 0.42) }; // pieds un peu écartés
  }
  const mainJambe = (pos, i, epaisseur, sortie) => {
    const y = pos[i + 1];
    if (y > -M + RELAIS || y < jambe.bas) return 0;
    const g = pos[i] < 0 ? -1 : 1, x = pos[i] - g * jambe.cx(y), z = pos[i + 2], l = Math.sqrt(x * x + z * z), [ea, eb] = jambe.forme(y), r = jambe.rayon(y);
    if (l < 1e-6) return 0;
    const nx = x / (ea * ea), nz = z / (eb * eb), ln = Math.sqrt(nx * nx + nz * nz), radial = (nx * x + nz * z) / (ln * l);
    const manque = ((r * l) / Math.sqrt((x / ea) ** 2 + (z / eb) ** 2) - l) * radial + epaisseur;
    if (manque <= 0) return 0;
    sortie[0] = nx / ln; sortie[1] = 0; sortie[2] = nz / ln;
    pos[i] += sortie[0] * manque; pos[i + 2] += sortie[2] * manque;
    return manque;
  };

  return {
    /** Tous les appuis du tissu, à appliquer l'un après l'autre. */
    get appuis() { return [this.repousser, ...(bras ? [this.repousserBras] : []), ...(jambe ? [mainJambe] : [])]; },
    jambe, repousserJambes: mainJambe, bras, bas, haut, rond, section, yEpaule: yE, yPoitrine: yP,
    // Une ceinture un peu large descend vers les hanches ; sans creux de taille, on la tient en place.
    retenue: H - W > 8 ? -hh * 0.6 : -1.5,
    tour: (y) => perimetre(...section(y)),
    /** Point de la surface à l'angle t (0 = devant, π/2 = côté), écarté de k. */
    surface(y, t, k = 1) {
      const [a, f, b] = section(y), x = Math.sin(t), z = Math.cos(t);
      const r = k / rayonSection(a, z > 0 ? f : b, x, z);
      return [x * r, z * r];
    },
    /** Point de la surface à la distance d du milieu devant (ou dos), mesurée le long du corps. */
    aplati(y, d, dos, k = 1) {
      let l = 0, p = null;
      for (let i = 0; i <= 40; i++) {
        const t = (i / 40) * (Math.PI / 2), q = this.surface(y, dos ? Math.PI - t : t, k);
        if (p) { const s = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l + s >= d) { const u = (d - l) / s; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; } l += s; }
        p = q;
      }
      return p;
    },
    /** Même chose pour les bras. */
    repousserBras(pos, i, epaisseur, sortie) {
      const g = pos[i] < 0 ? -1 : 1, { A, C, d, d2, coude, long } = bras;
      // Bras puis avant-bras : on retient le plus proche.
      let manque = -Infinity, X = 0, Y = 0, Z = 0, l = 0;
      for (let q = 0; q < 2; q++) {
        const o = q ? C : A, e = q ? d2 : d, px = pos[i] * g - o[0], py = pos[i + 1] - o[1], pz = pos[i + 2] - o[2];
        const s = Math.min(q ? long - coude : coude, Math.max(0, px * e[0] + py * e[1] + pz * e[2]));
        const x = px - e[0] * s, y = py - e[1] * s, z = pz - e[2] * s, h = Math.sqrt(x * x + y * y + z * z), m = bras.rayon(q ? s + coude : s) + epaisseur - h;
        if (m > manque) { manque = m; X = x; Y = y; Z = z; l = h; }
      }
      if (manque <= 0 || l < 1e-6) return 0;
      sortie[0] = (g * X) / l; sortie[1] = Y / l; sortie[2] = Z / l;
      for (let c = 0; c < 3; c++) pos[i + c] += sortie[c] * manque;
      return manque;
    },
    /** Repousse un point hors du buste. Écrit la normale dans `sortie`, renvoie la profondeur corrigée. */
    repousser(pos, i, epaisseur, sortie) {
      const y = pos[i + 1];
      if (y <= bas || y >= haut) return 0;
      const q = (y - bas) / PAS, k = q | 0, t = q - k, u = 1 - t;
      const x = pos[i], z = pos[i + 2];
      const T = z > 0 ? F : B;
      const a = A[k] * u + A[k + 1] * t, b = T[k] * u + T[k + 1] * t;
      const ax = Math.abs(x / a), az = Math.abs(z / b);
      const px = ax ** (N - 1), pz = az ** (N - 1);
      const f = (px * ax + pz * az) ** (1 / N);
      if (f < 1e-4) return 0;
      const rho = Math.hypot(x, z), r = rho / f, manque = r + epaisseur - rho;
      if (manque <= 0) return 0;
      let nx = Math.sign(x) * px / a, nz = Math.sign(z) * pz / b;
      const lh = Math.hypot(nx, nz) || 1; nx /= lh; nz /= lh;
      const radial = (nx * x + nz * z) / rho;
      const pente = ((x / rho) ** 2 * (A[k + 1] - A[k]) / a + (z / rho) ** 2 * (T[k + 1] - T[k]) / b) / PAS * r * radial;
      const l = Math.hypot(1, pente), ny = -pente / l; nx /= l; nz /= l;
      const d = (manque * radial) / l;
      pos[i] += nx * d; pos[i + 1] += ny * d; pos[i + 2] += nz * d;
      sortie[0] = nx; sortie[1] = ny; sortie[2] = nz;
      return d;
    },
  };
}
