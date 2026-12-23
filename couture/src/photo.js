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
export function trouverRaccord(p, l, h, debout) {
  const L = debout ? h : l, H = debout ? l : h, b = Math.round(L * BANDE), max = L - b, min = Math.round(L * 0.4), saut = Math.max(1, Math.floor(H / 90));
  const lire = (s, t) => 4 * (debout ? s * l + t : t * l + s);
  const ecart = (d, fin) => {
    let e = 0, n = 0;
    for (let s = 0; s < b; s += fin) for (let t = 0; t < H; t += saut) { const i = lire(s, t), j = lire(s + d, t); for (let k = 0; k < 3; k++) e += Math.abs(p[i + k] - p[j + k]); n += 3; }
    return e / n;
  };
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
/** Photo en cours : { toile, part: [largeur, hauteur] de la tuile rapportées au côté photographié, cm, moyenne }. */
export let photo = null;
const moyenne = (c) => { const [, g] = toile(1, 1); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 1, 1); return '#' + [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join(''); };

const ranger = () => { try { localStorage.setItem(CLE, JSON.stringify({ url: photo.toile.toDataURL('image/jpeg', 0.86), part: photo.part, cm: photo.cm })); return true; } catch { return false; } };
/** Largeur réelle du carré photographié, en cm. */
export function mesurerPhoto(cm) { photo.cm = cm; return ranger(); }

/** Lit un fichier image choisi par la personne. Renvoie faux si l'appareil ne peut pas garder la photo. */
export async function prendrePhoto(fichier, cm = 20) {
  const url = URL.createObjectURL(fichier);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const c = Math.min(im.naturalWidth, im.naturalHeight), n = Math.min(COTE, c);
    if (n < 64) throw new Error('image trop petite');
    const [, g] = toile(n, n);
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, (im.naturalWidth - c) / 2, (im.naturalHeight - c) / 2, c, c, 0, 0, n, n); // le carré du milieu
    const [p, l, h] = raccorder(g.getImageData(0, 0, n, n).data, n, n), [t, gt] = toile(l, h);
    gt.putImageData(new ImageData(p, l, h), 0, 0);
    photo = { toile: t, part: [l / n, h / n], cm };
    photo.moyenne = moyenne(t);
    return ranger();
  } finally { URL.revokeObjectURL(url); }
}

/** Retrouve la photo gardée sur cet appareil. */
export async function retrouverPhoto() {
  try {
    const { url, part, cm } = JSON.parse(localStorage.getItem(CLE)) ?? {};
    if (!/^data:image\/jpeg;/.test(url) || !part?.every((v) => v > 0 && v <= 1) || !(cm > 0)) return;
    const im = new Image(); im.src = url; await im.decode();
    const [c, g] = toile(im.naturalWidth, im.naturalHeight);
    g.drawImage(im, 0, 0);
    photo = { toile: c, part, cm, moyenne: moyenne(c) };
  } catch { /* photo illisible : on s'en passe */ }
}
export function oublierPhoto() { photo = null; try { localStorage.removeItem(CLE); } catch { /* stockage indisponible */ } }
