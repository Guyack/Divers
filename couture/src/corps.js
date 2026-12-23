// Buste de couture aux mesures. y = 0 à la taille, y vers le haut, z vers l'avant (cm).
// Chaque hauteur est une section ovale dont le périmètre suit les mesures.

const N = 2.25; // exposant de l'ovale : 2 = ellipse, plus grand = plus carré
const PAS = 0.5;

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

export function creerCorps({ taille: W, hanches: H, hautHanches: hh, poitrine: Bu, longueurDos, epaule, carrure, hauteurPoitrine, encolure }) {
  const forte = Math.max(W, H);
  const yE = longueurDos + 1;                                   // pointe d'épaule côté cou
  const cou = encolure / 6 + 0.3, bout = cou + (epaule - 0.3) * 0.95, k = Bu / 92;
  const yP = Math.min(yE - 21, Math.max(12, yE - hauteurPoitrine * 0.93)), r = encolure / 2 / Math.PI;
  // [hauteur, périmètre, profondeur avant / largeur, profondeur arrière / largeur]
  const tours = [
    [-hh - 15, forte * 0.86, 0.6, 0.72],
    [-hh - 9, forte * 0.965, 0.6, 0.76],
    [-hh, H, 0.62, 0.8],
    [-hh * 0.5, W + (H - W) * 0.66, 0.68, 0.72],
    [-3, W + (H - W) * 0.07, 0.72, 0.68],
    [0, W, 0.72, 0.66],
    [3, W + (Bu - W) * 0.08, 0.72, 0.66],
    [yP, Bu, 0.8, 0.64],
    [yE - 19.5, Bu * 0.965, 0.7, 0.64],
  ].map(([y, P, f, b]) => { const a = P / perimetre(1, f, b); return [y, a, a * f, a * b]; });
  // Au-dessus des bras : largeur, profondeur devant et derrière données directement.
  const cles = [...tours,
    [yE - 11, carrure / 2 + 0.2, 8.6 * k, 9.2 * k],
    [yE - 4.4, bout, 6.2 * k ** 0.5, 7.6 * k ** 0.5],
    [yE - 2.2, (bout + cou) / 2, 5.6 * k ** 0.5, 7 * k ** 0.5],
    [yE, cou, r * 0.95, r * 1.12],
    [yE + 2, r, r, r],
    [yE + 7, r * 0.95, r * 0.95, r * 0.95],
  ];
  const ys = cles.map((c) => c[0]);
  const fA = monotone(ys, cles.map((c) => c[1])), fF = monotone(ys, cles.map((c) => c[2])), fB = monotone(ys, cles.map((c) => c[3]));
  const bas = ys[0], haut = ys.at(-1), n = Math.round((haut - bas) / PAS);
  const A = new Float64Array(n + 2), F = new Float64Array(n + 2), B = new Float64Array(n + 2);
  for (let i = 0; i < n + 2; i++) { const y = bas + i * PAS; A[i] = fA(y); F[i] = fF(y); B[i] = fB(y); }

  const section = (y) => { const v = Math.min(haut, Math.max(bas, y)); return [fA(v), fF(v), fB(v)]; };

  return {
    bas, haut, section, yEpaule: yE, yPoitrine: yP,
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
