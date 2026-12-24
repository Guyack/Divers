// Les calculs derrière les figures du cours. Aucun affichage ici : tout est testé dans tests/.
export const rad = (d) => (d * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;
const G = 9.81, RHO = 1.2, KAPPA = 0.4;
export const coriolis = (lat) => 2 * 7.292e-5 * Math.sin(rad(lat));
/** Vent géostrophique (m/s) pour un gradient en hPa pour 100 km. */
export const geostrophique = (hpa, lat) => (hpa * 1e-3) / (RHO * coriolis(lat));
export const suite = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
export const cloche = (x, c, l) => Math.exp(-(((x - c) / l) ** 2));
export function hasard(g) { return () => (g = (g * 16807) % 2147483647) / 2147483647; }
export const normale = (h) => Math.sqrt(-2 * Math.log(h() || 1e-9)) * Math.cos(2 * Math.PI * h());
/** Direction météorologique (d'où vient le vent) et composantes. */
export const versUV = (v, dir) => [-v * Math.sin(rad(dir)), -v * Math.cos(rad(dir))];
export const versDir = (u, v) => [Math.hypot(u, v), (deg(Math.atan2(-u, -v)) + 360) % 360];
export const ecartAngle = (a, b) => ((b - a + 540) % 360) - 180;

// Couche de surface. `inv` = 1/L (m⁻¹).
export function psi(z, inv) {
  if (inv >= 0) return -5 * z * inv;
  const x = (1 - 16 * z * inv) ** 0.25;
  return 2 * Math.log((1 + x) / 2) + Math.log((1 + x * x) / 2) - 2 * Math.atan(x) + Math.PI / 2;
}
export const ventMO = (z, z0, inv) => (Math.log(z / z0) - psi(z, inv)) / KAPPA;
export const alpha = (z0, inv, a = 40, b = 120) => Math.log(ventMO(b, z0, inv) / ventMO(a, z0, inv)) / Math.log(b / a);

/** Rafales simulées : processus corrélé, une valeur par seconde. */
export function serieVent({ n = 600, u = 9, sigma = 1.7, ti = 8, graine = 77 } = {}) {
  const h = hasard(graine), r = Math.exp(-1 / ti), s = [];
  let e = 0; for (let i = 0; i < n; i++) { e = r * e + Math.sqrt(1 - r * r) * normale(h); s.push(u + sigma * e); }
  return s;
}
export const glissante = (s, k) => s.slice(0, s.length - k + 1).map((_, i) => s.slice(i, i + k).reduce((a, b) => a + b, 0) / k);

// Spectre d'un lidar hétérodyne : fréquence intermédiaire 80 MHz, vitesse positive en éloignement.
export const MHZ = 2 / 1.55;
export function spectre(v, cnr, graine = 5) {
  const h = hasard(graine), f = suite(40, 120, 321), c = 80 - MHZ * v, l = 1.7, haut = (10 ** (cnr / 10) * 100) / (l * Math.sqrt(2 * Math.PI));
  const y = f.map((x) => (1 + haut * Math.exp(-0.5 * ((x - c) / l) ** 2)) * (1 + 0.014 * normale(h)));
  const lisse = y.map((_, i) => { const w = y.slice(Math.max(0, i - 5), i + 6); return w.reduce((a, b) => a + b, 0) / w.length; });
  return { f, y, estime: (80 - f[lisse.indexOf(Math.max(...lisse))]) / MHZ };
}

/** Profil vu à travers un volume de longueur `long` (pondération triangulaire), visée à l'élévation `elev`. */
export function vuParPorte(profil, long, elev = 75) {
  const demi = long * Math.sin(rad(elev));
  return (z) => { let s = 0, p = 0; for (let i = -20; i <= 20; i++) { const w = 1 - Math.abs(i) / 21; s += w * profil(z + (i / 20) * demi); p += w; } return s / p; };
}
export const jetEtroit = (z) => 6 + 0.006 * z + 9 * cloche(z, 220, 55);

/** Balayage conique : `gradW` = ∂w/∂x (s⁻¹), `h` = hauteur. */
export function balayer({ v, dir, w = 0, elev = 75, bruit = 0, gradW = 0, h = 100, n = 24, secteur = 360, graine = 11 }) {
  const [u, vn] = versUV(v, dir), al = hasard(graine), e = rad(elev), pts = [];
  for (let i = 0; i < n; i++) {
    const az = (360 * i) / n, t = rad(az), x = (h * Math.sin(t)) / Math.tan(e), b = normale(al);
    if (az < secteur) pts.push([az, u * Math.sin(t) * Math.cos(e) + vn * Math.cos(t) * Math.cos(e) + (w + gradW * x) * Math.sin(e) + bruit * b]);
  }
  return pts;
}
/** Moindres carrés : (azimut, radiale) → u, v, w et résidu quadratique moyen. */
export function ajuster(pts, elev) {
  const e = rad(elev), A = pts.map(([az]) => [Math.sin(rad(az)) * Math.cos(e), Math.cos(rad(az)) * Math.cos(e), Math.sin(e)]);
  const M = [0, 1, 2].map((i) => [...[0, 1, 2].map((j) => A.reduce((s, a) => s + a[i] * a[j], 0)), A.reduce((s, a, k) => s + a[i] * pts[k][1], 0)]);
  for (let i = 0; i < 3; i++) {
    let p = i; for (let k = i + 1; k < 3; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = 0; k < 3; k++) if (k !== i) { const c = M[k][i] / M[i][i]; for (let j = i; j < 4; j++) M[k][j] -= c * M[i][j]; }
  }
  const [u, v, w] = M.map((l, i) => l[3] / l[i]);
  const radiale = (az) => u * Math.sin(rad(az)) * Math.cos(e) + v * Math.cos(rad(az)) * Math.cos(e) + w * Math.sin(e);
  const residu = Math.sqrt(pts.reduce((s, [az, r]) => s + (r - radiale(az)) ** 2, 0) / pts.length), [vit, dir] = versDir(u, v);
  return { u, v, w, vit, dir, residu, radiale };
}

/** Oscillation d'inertie autour de l'équilibre (10, 0) ; départ (7, 3), heures après le découplage. */
export function inertie(heures, lat = 48) {
  const a = -coriolis(lat) * heures * 3600, dx = -3, dy = 3;
  return [10 + dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}

/** Vent thermique entre deux niveaux. `contraste` en K pour 100 km, `cap` : azimut vers lequel il fait plus chaud. */
export function thermique([u, v], contraste, cap, { dz = 1000, lat = 48, T = 280 } = {}) {
  const k = (G * dz) / (coriolis(lat) * T), g = contraste * 1e-5, tx = g * Math.sin(rad(cap)), ty = g * Math.cos(rad(cap));
  const haut = [u - k * ty, v + k * tx], [v1, d1] = versDir(u, v), [v2, d2] = versDir(...haut), rotation = ecartAngle(d1, d2);
  return { haut, v2, d2, rotation, cisaillement: k * g, advection: (v1 * v2 * Math.sin(rad(rotation)) * 3600) / k };
}

/** Vitesse radiale simulée dans une coupe vers une montagne ; x en km depuis le lidar, z en m. null sous le relief. */
export const relief = (x) => 1500 * cloche(x, 6.6, 1.5);
export function coupe(x, z) {
  const sol = relief(x); if (z < sol) return null;
  const saut = 1 / (1 + Math.exp((x - 3.7) / 0.22)), axe = sol + 230 * (1 - saut) + saut * (620 + 330 * cloche(x, 2.4, 1));
  const u = -(7 + 13 * cloche(z, axe, 330)) * Math.min(1, 0.45 + (z - sol) / 400) + 17 * cloche(x, 2.5, 0.75) * cloche(z, 130, 280);
  return u * Math.cos(Math.atan2(z, x * 1000));
}

/** Repliement dans la bande ± vmax. */
export const replier = (v, vmax) => ((((v + vmax) % (2 * vmax)) + 2 * vmax) % (2 * vmax)) - vmax;
export const bande = (mhz, lambda = 1.55) => (lambda * mhz) / 4;
/** Analyse à une variable : [valeur, écart type, poids de l'observation]. */
export function analyser(xb, sb, y, so) { const k = (sb * sb) / (sb * sb + so * so); return [xb + k * (y - xb), Math.sqrt((1 - k) * sb * sb), k]; }
/** Droite des moindres carrés : pente, ordonnée, R², biais moyen (%). */
export function regression(pts) {
  const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  let xx = 0, yy = 0, xy = 0; for (const [x, y] of pts) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
  return { pente: xy / xx, r2: (xy * xy) / (xx * yy), biais: 100 * (my / mx - 1), my, mx };
}
/** Front de rafales : t en minutes (0 au passage), z en m. */
export function frontRafales(t, z) {
  const tete = t < 0 ? 0 : 1500 * cloche(t, 5, 6) + 750 * (1 - Math.exp(-t / 6)), dans = 1 / (1 + Math.exp((z - tete) / 70)) * (t < 0 ? 0 : 1);
  const vent = 5 + 1.5 * Math.log(1 + z / 60) / 2;
  return vent * (1 - dans) + dans * (7 + 14 * Math.exp(-t / 14) * (0.55 + 0.45 * cloche(z, 260, 330)) * Math.min(1, 0.5 + z / 160));
}

/** Cycle diurne schématique ; heure de 12 à 36, z en m. */
export const convective = (t) => (t < 18.5 ? 700 + 900 * Math.min(1, (t - 11) / 4) : t > 31 ? 120 + 1300 * Math.min(1, ((t - 31) / 5) ** 1.4) : null);
export const stable = (t) => (t > 18.5 && t < 34 ? 60 + 190 * Math.min(1, Math.sqrt((t - 18.5) / 10)) : null);
export function cycle(t, z) {
  const c = convective(t), nuit = Math.min(1, Math.max(0, (t - 18.5) / 3)) * Math.min(1, Math.max(0, (33.5 - t) / 2.5));
  const jour = z < (c ?? 1600) ? 6.5 * Math.min(1, 0.62 + 0.09 * Math.log(1 + z / 20)) : 6.5 + Math.min(3, (z - (c ?? 1600)) / 150);
  const st = stable(t) ?? 60, force = Math.max(0, Math.sin(rad(((t - 18.5) / 12.1) * 180)));
  const noir = 9 * (1 - Math.exp(-z / (st * 0.55))) + 5 * force * cloche(z, st * 1.15, 200) - (z > 1650 ? 0 : 0.6);
  return jour * (1 - nuit) + noir * nuit;
}

/** Épisode de vent sur 24 h et ses deux prévisions. */
export const episode = (t) => 6 + 9 * cloche(t, 13, 2.2);
export const lissee = (t) => 6.6 + 2.6 * cloche(t, 13, 6);
export function erreur(prevu, vrai = episode) { const h = suite(0, 24, 145); return Math.sqrt(h.reduce((s, t) => s + (prevu(t) - vrai(t)) ** 2, 0) / h.length); }
