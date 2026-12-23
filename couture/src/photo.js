// Photo d'un vrai tissu : on égalise l'éclairage, on trouve le raccord, et on en fait une tuile sans couture.
// Les fonctions de calcul travaillent sur des pixels RVBA et ne dépendent pas de la page.

/** Efface l'ombre de la prise de vue : surface de lumière du second degré, ajustée aux moindres carrés. */
export function egaliser(p, l, h) {
  const N = 6, A = Array.from({ length: N }, () => new Float64Array(N + 1)), pas = Math.max(1, Math.floor(Math.min(l, h) / 96));
  const base = (x, y) => { const u = (2 * x) / l - 1, v = (2 * y) / h - 1; return [1, u, v, u * v, u * u, v * v]; }, clair = (i) => 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
  let moyenne = 0, n = 0;
  for (let y = 0; y < h; y += pas) for (let x = 0; x < l; x += pas) {
    const b = base(x, y), c = clair(4 * (y * l + x));
    moyenne += c; n++;
    for (let i = 0; i < N; i++) { for (let j = 0; j < N; j++) A[i][j] += b[i] * b[j]; A[i][N] += b[i] * c; }
  }
  moyenne /= n;
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) if (k !== i) { const f = A[k][i] / (A[i][i] || 1e-9); for (let j = i; j <= N; j++) A[k][j] -= f * A[i][j]; }
  const c = A.map((r, i) => r[N] / (r[i] || 1e-9));
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const v = base(x, y).reduce((s, b, i) => s + b * c[i], 0), g = Math.min(2.2, Math.max(0.5, moyenne / Math.max(8, v))), i = 4 * (y * l + x);
    for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, p[i + k] * g);
  }
}

const BANDE = 0.12; // part de la photo où les deux bords se fondent
/** Distance à laquelle l'image se ressemble le plus : le raccord d'un imprimé, ou à défaut presque toute la photo. */
function comparer(p, l, h, debout) {
  const L = debout ? h : l, H = debout ? l : h, b = Math.round(L * BANDE), max = L - b, min = Math.round(L * 0.4), saut = Math.max(1, Math.floor(H / 90));
  const lire = (s, t) => 4 * (debout ? s * l + t : t * l + s);
  const ecart = (d, fin) => {
    let e = 0, n = 0;
    for (let s = 0; s < b; s += fin) for (let t = 0; t < H; t += saut) { const i = lire(s, t), j = lire(s + d, t); for (let k = 0; k < 3; k++) e += Math.abs(p[i + k] - p[j + k]); n += 3; }
    return e / n;
  };
  return { min, max, ecart };
}
const courbe = (p, l, h, debout) => { const { min, max, ecart } = comparer(p, l, h, debout), r = []; for (let d = min; d <= max; d += 2) r.push(ecart(d, 4)); return r; };
export function trouverRaccord(p, l, h, debout) {
  const { min, max, ecart } = comparer(p, l, h, debout);
  const choisir = (de, a, cout) => { let mieux = de, bas = Infinity; for (let d = de; d <= a; d++) { const c = cout(d); if (c < bas) { bas = c; mieux = d; } } return mieux; };
  const gros = choisir(min, max, (d) => (ecart(d, 2) + 1.5) * (1 + 0.12 * (1 - d / max))); // à ressemblance égale, la plus grande tuile se répète moins
  return choisir(Math.max(min, gros - 4), Math.min(max, gros + 4), (d) => ecart(d, 1)); // puis au pixel près
}

/** Fond la fin de l'image dans son début, dans un sens. */
function fondre(p, l, h, d, debout) {
  const b = Math.round((debout ? h : l) * BANDE), L = debout ? l : d, H = debout ? d : h, r = new Uint8ClampedArray(4 * L * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    const s = debout ? y : x, i = 4 * (y * l + x), j = 4 * (debout ? (y + d) * l + x : y * l + x + d), o = 4 * (y * L + x), u = Math.min(1, (s + 0.5) / b), k = s < b ? u * u * (3 - 2 * u) : 1;
    for (let q = 0; q < 3; q++) r[o + q] = k < 1 ? p[i + q] * k + p[j + q] * (1 - k) : p[i + q];
    r[o + 3] = 255;
  }
  return [r, L, H];
}

/** Pixels d'une photo → tuile qui se répète sans couture. */
export function raccorder(p, l, h) {
  egaliser(p, l, h);
  const [a, la, ha] = fondre(p, l, h, trouverRaccord(p, l, h, false), false);
  return fondre(a, la, ha, trouverRaccord(a, la, ha, true), true);
}

const clair = (r, v, b) => 0.3 * r + 0.59 * v + 0.11 * b;
/** Moyenne glissante sur (2r+1)² pixels ; `c` canaux entrelacés, les bords se prolongent. */
function flouter(src, l, h, c, r) {
  let a = Float32Array.from(src);
  for (const [n, m, pn, pm] of [[l, h, c, c * l], [h, l, c * l, c]]) {
    const o = new Float32Array(a.length);
    for (let j = 0; j < m; j++) for (let q = 0; q < c; q++) {
      const lire = (i) => a[j * pm + Math.min(n - 1, Math.max(0, i)) * pn + q];
      let t = 0;
      for (let i = -r; i <= r; i++) t += lire(i);
      for (let i = 0; i < n; i++) { o[j * pm + i * pn + q] = t / (2 * r + 1); t += lire(i + r + 1) - lire(i - r); }
    }
    a = o;
  }
  return a;
}
const rang = (t, q) => t[Math.min(t.length - 1, Math.max(0, Math.floor(q * t.length)))];

/** Imprimé, ou tissu uni vu avec ses plis ? Un imprimé se répète, ou réunit des teintes éloignées. */
export function estImprime(p, l, h) {
  const teintes = new Float64Array(36);
  let n = 0;
  for (let i = 0; i < p.length; i += 4 * 97) {
    const [r, v, b] = [p[i], p[i + 1], p[i + 2]], M = Math.max(r, v, b), m = Math.min(r, v, b);
    n++;
    if (M < 45 || M - m < 0.28 * M) continue; // trop sombre ou trop gris pour avoir une teinte
    const t = M === r ? ((v - b) / (M - m) + 6) % 6 : M === v ? (b - r) / (M - m) + 2 : (r - v) / (M - m) + 4;
    teintes[Math.floor(t * 6) % 36]++;
  }
  const k = teintes.indexOf(Math.max(...teintes));
  let loin = 0;
  teintes.forEach((v, i) => { const d = Math.abs(i - k); if (Math.min(d, 36 - d) > 4) loin += v; });
  if (loin > 0.05 * n) return true;
  return [false, true].some((debout) => {
    const c = courbe(p, l, h, debout), t = [...c].sort((a, b) => a - b);
    return t[0] < 0.4 * rang(t, 0.5) && rang(t, 0.5) > 14;
  });
}

/**
 * Tissu uni ou texturé : garde sa couleur éclairée et son grain, efface plis, reflets, ombres et fond.
 * Le grain est recomposé en tuile avec des morceaux nets pris partout dans la photo. Renvoie [pixels, côté, côté].
 */
export function recomposer(p, l, h, N = 8) {
  const n = l * h, rgb = new Float32Array(3 * n), L = new Float32Array(n), cote = Math.min(l, h);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) rgb[3 * i + k] = p[4 * i + k]; L[i] = clair(p[4 * i], p[4 * i + 1], p[4 * i + 2]); }
  // Couleur : celle des zones bien éclairées, ni dans l'ombre, ni dans un reflet.
  const doux = flouter(flouter(rgb, l, h, 3, Math.round(cote / 60)), l, h, 3, Math.round(cote / 60)), D = (i) => clair(doux[3 * i], doux[3 * i + 1], doux[3 * i + 2]);
  const ech = Array.from({ length: Math.floor(n / 53) }, (_, i) => i * 53).sort((a, b) => D(a) - D(b)), belles = ech.slice(Math.floor(ech.length * 0.55), Math.floor(ech.length * 0.85));
  const base = [0, 1, 2].map((k) => rang(belles.map((i) => doux[3 * i + k]).sort((a, b) => a - b), 0.5)), clarte = clair(...base), norme = Math.hypot(...base);
  // Grain : ce qui reste une fois retirée la lumière locale.
  const g = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { const f = clarte / Math.max(12, D(i)); for (let k = 0; k < 3; k++) g[3 * i + k] = (rgb[3 * i + k] - doux[3 * i + k]) * f; }
  // Carrés utilisables : même teinte que le tissu, sans arête d'objet ni de pli, nets.
  const c = Math.max(8, Math.round(cote / 40)), nx = Math.floor(l / c), ny = Math.floor(h / c), force = new Float32Array(nx * ny), bon = new Uint8Array(nx * ny), sombre = D(ech[Math.floor(ech.length * 0.15)]);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    let e = 0, bas = Infinity, haut = 0, pire = 0;
    for (let j = 0; j < c; j += 2) for (let i = 0; i < c; i += 2) {
      const q = (y * c + j) * l + x * c + i, d = D(q);
      e += clair(g[3 * q], g[3 * q + 1], g[3 * q + 2]) ** 2; bas = Math.min(bas, d); haut = Math.max(haut, d);
      const nq = Math.hypot(doux[3 * q], doux[3 * q + 1], doux[3 * q + 2]) || 1;
      pire = Math.max(pire, 1 - (doux[3 * q] * base[0] + doux[3 * q + 1] * base[1] + doux[3 * q + 2] * base[2]) / (nq * norme));
    }
    force[y * nx + x] = Math.sqrt(e / (Math.ceil(c / 2) ** 2));
    bon[y * nx + x] = bas > Math.max(10, sombre) && haut < bas * 1.45 && pire < 0.06 ? 1 : 0;
  }
  const forces = [...force].filter((_, i) => bon[i]).sort((a, b) => a - b), nette = forces.length ? rang(forces, 0.6) : rang([...force].sort((a, b) => a - b), 0.5);
  const B = Math.round(cote / 8), S = Math.round(B * 0.68), R = B - S, T = N * S, places = [];
  const essai = (mini) => {
    for (let y = 0; y + B < h; y += Math.ceil(B / 7)) for (let x = 0; x + B < l; x += Math.ceil(B / 7)) {
      let ok = 0, tout = 0, f = 0;
      for (let j = Math.floor(y / c); j <= Math.min(ny - 1, Math.floor((y + B - 1) / c)); j++) for (let i = Math.floor(x / c); i <= Math.min(nx - 1, Math.floor((x + B - 1) / c)); i++) { const q = j * nx + i; tout++; f += force[q]; if (bon[q] && force[q] > 0.5 * nette && force[q] < 2.2 * nette) ok++; }
      if (ok >= mini * tout) places.push([x, y, Math.min(1.8, Math.max(0.6, nette / (f / tout || 1)))]);
    }
  };
  for (const m of [1, 0.85, 0.6, 0]) { places.length = 0; essai(m); if (places.length >= 12) break; }
  let graine = 17;
  const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const o = new Float32Array(3 * T * T), plein = new Uint8Array(T * T), lisse = (t) => t * t * (3 - 2 * t);
  for (let by = 0; by < N; by++) for (let bx = 0; bx < N; bx++) {
    const X = bx * S, Y = by * S, cible = (i, j) => ((Y + j) % T) * T + ((X + i) % T), pts = [];
    for (let j = 0; j < B; j += 3) for (let i = 0; i < B; i += 3) if (plein[cible(i, j)]) pts.push([i, j, 3 * cible(i, j)]);
    // Le morceau qui prolonge le mieux ses voisins.
    let choix = places[0], mieux = Infinity;
    for (let t = 0; t < 160; t++) {
      const q = places[Math.floor(hasard() * places.length)];
      let e = 0;
      for (const [i, j, k] of pts) { const u = 3 * ((q[1] + j) * l + q[0] + i); e += (g[u] * q[2] - o[k]) ** 2 + (g[u + 1] * q[2] - o[k + 1]) ** 2 + (g[u + 2] * q[2] - o[k + 2]) ** 2; if (e > mieux) break; }
      if (e < mieux) { mieux = e; choix = q; }
      if (!pts.length) break;
    }
    // Ressemblance des deux grains là où ils se superposent : elle dit de combien le fondu les affadit.
    let ab = 0, aa = 0, bb = 0;
    for (const [i, j, k] of pts) for (let v = 0; v < 3; v++) { const w = g[3 * ((choix[1] + j) * l + choix[0] + i) + v] * choix[2]; ab += w * o[k + v]; aa += w * w; bb += o[k + v] ** 2; }
    const ro = Math.max(0, ab / (Math.sqrt(aa * bb) || 1)), cotes = [bx > 0, bx === N - 1, by > 0, by === N - 1];
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const k = cible(i, j), u = 3 * ((choix[1] + j) * l + choix[0] + i);
      let w = 1;
      if (plein[k]) {
        if (cotes[0]) w *= lisse(Math.min(1, (i + 0.5) / R));
        if (cotes[1]) w *= lisse(Math.min(1, (B - i - 0.5) / R));
        if (cotes[2]) w *= lisse(Math.min(1, (j + 0.5) / R));
        if (cotes[3]) w *= lisse(Math.min(1, (B - j - 0.5) / R));
      }
      const z = Math.sqrt(w * w + (1 - w) ** 2 + 2 * w * (1 - w) * ro);
      for (let v = 0; v < 3; v++) o[3 * k + v] = (w * g[u + v] * choix[2] + (1 - w) * o[3 * k + v]) / z;
    }
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) plein[cible(i, j)] = 1;
  }
  const r = new Uint8ClampedArray(4 * T * T);
  for (let i = 0; i < T * T; i++) { for (let k = 0; k < 3; k++) r[4 * i + k] = base[k] + o[3 * i + k]; r[4 * i + 3] = 255; }
  return [r, T, T];
}

/** Relief du tissage lu dans l'image : les fils clairs sont en saillie. */
export function lireGrain(p, t) {
  const c = new Float32Array(t * t), r = 3;
  for (let i = 0; i < t * t; i++) c[i] = 0.3 * p[4 * i] + 0.59 * p[4 * i + 1] + 0.11 * p[4 * i + 2];
  const flou = (src, dx, dy) => { const o = new Float32Array(t * t); for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) { let s = 0; for (let k = -r; k <= r; k++) s += src[((y + k * dy + t) % t) * t + ((x + k * dx + t) % t)]; o[y * t + x] = s / (2 * r + 1); } return o; };
  const f = flou(flou(c, 1, 0), 0, 1);
  return c.map((v, i) => Math.max(-22, Math.min(22, (v - f[i]) * 0.9)));
}

const CLE = 'atelier-photo', COTE = 900;
const toile = (l, h) => { const c = document.createElement('canvas'); c.width = l; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/**
 * Photo en cours : { source, large, cm, imprime, toile, moyenne, reflet }.
 * `source` est l'image réduite, `large` le nombre de ses pixels qui couvrent `cm` cm ; `toile` est la tuile qui se répète.
 */
export let photo = null;
/** Taille réelle de la tuile, en cm. */
export const tailleTuile = () => [photo.toile.width, photo.toile.height].map((v) => (v * photo.cm) / photo.large);

function moyenne(c) { const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, s = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4 * 31) { n++; for (let k = 0; k < 3; k++) s[k] += d[i + k]; } return hex(s.map((v) => v / n)); }
/** Couleur du tissu là où il accroche la lumière. */
function reflet(c) {
  const [, g] = toile(48, 48);
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 48, 48);
  const d = g.getImageData(0, 0, 48, 48).data, t = Array.from({ length: 48 * 48 }, (_, i) => [d[4 * i], d[4 * i + 1], d[4 * i + 2]]).sort((a, b) => clair(...a) - clair(...b)).slice(-140, -20);
  return hex([0, 1, 2].map((k) => t.reduce((s, v) => s + v[k], 0) / t.length));
}

const garder = () => {
  const { source, large, cm, imprime, toile: t } = photo, o = { large, cm, imprime, url: t.toDataURL('image/jpeg', 0.9), source: source.toDataURL('image/jpeg', 0.84) };
  try { localStorage.setItem(CLE, JSON.stringify(o)); return true; } catch { return false; }
};
/** Refait la tuile, en tissu uni ou en imprimé ; sans précision, la photo décide. */
function traiter(imprime) {
  const { source } = photo, l = source.width, h = source.height, g = source.getContext('2d', { willReadFrequently: true }), c = Math.min(l, h);
  const carre = g.getImageData((l - c) >> 1, (h - c) >> 1, c, c).data; // le carré du milieu
  if (imprime === undefined) { const e = carre.slice(); egaliser(e, c, c); imprime = estImprime(e, c, c); }
  const [p, a, b] = imprime ? raccorder(carre, c, c) : recomposer(g.getImageData(0, 0, l, h).data, l, h), [t, gt] = toile(a, b);
  gt.putImageData(new ImageData(p, a, b), 0, 0);
  Object.assign(photo, { imprime, toile: t, moyenne: moyenne(t), reflet: reflet(source) });
}
export function mesurerPhoto(cm) { photo.cm = cm; return garder(); }
export function changerSorte(imprime) { traiter(imprime); return garder(); }

const ouvrir = async (url) => { const im = new Image(); im.src = url; await im.decode(); return im; };
/** Lit un fichier image choisi par la personne. Renvoie faux si l'appareil ne peut pas garder la photo. */
export async function prendrePhoto(fichier, cm = 20) {
  const url = URL.createObjectURL(fichier);
  try {
    const im = await ouvrir(url), L = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, COTE / Math.min(L, H), 2400 / Math.max(L, H));
    if (Math.min(L, H) * k < 64) throw new Error('image trop petite');
    const [source, g] = toile(Math.round(L * k), Math.round(H * k)), avant = photo;
    g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, source.width, source.height);
    photo = { source, large: source.width, cm };
    try { traiter(); } catch (e) { photo = avant; throw e; }
    return garder();
  } finally { URL.revokeObjectURL(url); }
}

/** Retrouve la photo gardée sur cet appareil. */
export async function retrouverPhoto() {
  try {
    const o = JSON.parse(localStorage.getItem(CLE)) ?? {}, image = (u) => typeof u === 'string' && /^data:image\/jpeg;/.test(u);
    if (!image(o.url) || !(o.cm > 0)) return;
    const peindre = async (u) => { const im = await ouvrir(u), [c, g] = toile(im.naturalWidth, im.naturalHeight); g.drawImage(im, 0, 0); return c; }, t = await peindre(o.url);
    if (image(o.source) && o.large > 0) {
      const source = await peindre(o.source);
      photo = { source, large: o.large, cm: o.cm, imprime: !!o.imprime, toile: t, moyenne: moyenne(t), reflet: reflet(source) };
    } else if (o.part?.[0] > 0) { // photo prise avec la première version : on la retraite
      photo = { source: t, large: t.width / o.part[0], cm: o.cm };
      traiter(); garder();
    }
  } catch { photo = null; /* photo illisible : on s'en passe */ }
}
export function oublierPhoto() { photo = null; try { localStorage.removeItem(CLE); } catch { /* stockage indisponible */ } }
