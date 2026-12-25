// Tombé du tissu : dynamique par contraintes de position (petits pas de temps).

export { TISSUS } from './tissus.js';

const GRAVITE = -981, SOUS_PAS = 18, ITERATIONS = 3, DT = 1 / 60, EPAISSEUR = 0.12, FROTTEMENT = 0.35;

/** Paires de points trop proches pour deux épaisseurs de tissu, sauf voisins dans la maille. */
function rencontres(n, tris, marge) {
  const proches = Array.from({ length: n }, () => new Set());
  for (const [a, b, c] of tris) { proches[a].add(b).add(c); proches[b].add(a).add(c); proches[c].add(a).add(b); }
  const exclus = proches.map((s) => { const r = new Set(s); for (const i of s) for (const j of proches[i]) r.add(j); return r; });
  const T = 1 << 15, tete = new Int32Array(T), suite = new Int32Array(n);
  const cle = (a, b, c) => ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) & (T - 1);
  return (x, sortie) => {
    const c = (v) => Math.floor(v / marge);
    let k = 0;
    tete.fill(-1);
    for (let i = 0; i < n; i++) {
      const X = x[3 * i], Y = x[3 * i + 1], Z = x[3 * i + 2], cx = c(X), cy = c(Y), cz = c(Z);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) for (let j = tete[cle(cx + a, cy + b, cz + d)]; j >= 0; j = suite[j]) {
        const dx = x[3 * j] - X, dy = x[3 * j + 1] - Y, dz = x[3 * j + 2] - Z;
        if (dx * dx + dy * dy + dz * dz < marge * marge && !exclus[i].has(j)) { sortie[k++] = 3 * i; sortie[k++] = 3 * j; }
      }
      const h = cle(cx, cy, cz);
      suite[i] = tete[h]; tete[h] = i;
    }
    sortie.length = k;
    return k;
  };
}

/** Couche de tissu tenue à distance d'elle-même : un peu plus que le vide au milieu d'un triangle de la maille. */
const ECART = 0.58;

export function creerSimulation(m, corps, tissu) {
  const n = m.positions.length / 3, depuis = m.finesse > 1; // maille raffinée : le vêtement est déjà en place
  const x = Float64Array.from(m.positions), debut = new Float64Array(3 * n), av = new Float64Array(3 * n), v = new Float64Array(3 * n);
  const nl = m.liens.length, np = m.plis.length;
  const li = new Int32Array(nl), lj = new Int32Array(nl), ll = new Float64Array(nl), lk = new Float64Array(nl);
  // Ordre mélangé (toujours le même) : évite que le calcul tire le tissu d'un côté.
  let graine = 7;
  const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
  const melanger = (t) => { const o = [...t]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  melanger(m.liens).forEach((o, k) => { li[k] = 3 * o.i; lj[k] = 3 * o.j; ll[k] = o.l; lk[k] = o.ceinture ? 1 : (1 - o.biais * (1 - tissu.biais)) * (1 - tissu.etire); });
  const pi = new Int32Array(np), pj = new Int32Array(np), pl = new Float64Array(np), pk = new Float64Array(np);
  melanger(m.plis).forEach((o, k) => { pi[k] = 3 * o.i; pj[k] = 3 * o.j; pl[k] = o.l; pk[k] = o.ceinture ? 0.3 : o.couture ? 0.3 : tissu.pli; });
  const nor = [0, 0, 0], h = DT / SOUS_PAS;

  function resoudre(ia, ib, long, raideur, nb) {
    for (let k = 0; k < nb; k++) {
      const a = ia[k], b = ib[k];
      const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 1e-9) continue;
      const c = (0.5 * raideur[k] * (d - long[k])) / d;
      x[a] += dx * c; x[a + 1] += dy * c; x[a + 2] += dz * c;
      x[b] -= dx * c; x[b + 1] -= dy * c; x[b + 2] -= dz * c;
    }
  }

  const appuis = corps.appuis, ecart = ECART * m.pas, chercher = rencontres(n, m.tris, ecart * 1.5), paires = [];
  let etape = 0, nq = 0;
  const sim = {
    x, n, vitesse: Infinity, images: m.repris ? 20 : 0, // un vêtement repris est déjà assemblé
    /** Une image entière. */
    avancer() { do sim.pas(); while (etape); },
    /** Un petit pas de temps : l'affichage peut reprendre la main entre deux. */
    pas() {
      if (!etape) { debut.set(x); nq = depuis || sim.images >= 25 ? chercher(x, paires) : 0; }
      const montee = depuis ? 1 : Math.min(1, sim.images / 20); // la pesanteur arrive après l'assemblage
      const frein = !depuis && sim.images < 25 ? 0.98 : tissu.frein;
      for (let i = 0; i < 3 * n; i += 3) {
        v[i + 1] += GRAVITE * montee * h;
        for (let c = 0; c < 3; c++) { av[i + c] = x[i + c]; x[i + c] += v[i + c] * h; }
      }
      for (let r = 0; r < ITERATIONS; r++) resoudre(li, lj, ll, lk, nl);
      resoudre(pi, pj, pl, pk, np);
      for (let q = 0; q < nq; q += 2) {
        const a = paires[q], b = paires[q + 1], dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= ecart * ecart || d2 < 1e-9) continue;
        const d = Math.sqrt(d2), c = (0.25 * (d - ecart)) / d;
        x[a] += dx * c; x[a + 1] += dy * c; x[a + 2] += dz * c;
        x[b] -= dx * c; x[b + 1] -= dy * c; x[b + 2] -= dz * c;
      }
      for (const i of m.taille) if (x[i + 1] < m.retenue) x[i + 1] = m.retenue;
      if (m.serre) {
        const { ids, h: demi, k, rayons } = m.serre, large = depuis ? k : k + 0.4 * Math.max(0, 1 - sim.images / 40), nr = rayons.length - 1; // elle se serre peu à peu
        for (const i of ids) {
          const loin = Math.max(0, Math.abs(x[i + 1]) - demi); // au bord, le tissu s'échappe en douceur
          if (loin > 2.5) continue;
          const r = Math.hypot(x[i], x[i + 2]), t = (Math.atan2(Math.abs(x[i]), x[i + 2]) / Math.PI) * nr, j = Math.min(nr - 1, Math.floor(t)), R = large * (1 + 0.05 * loin * loin) * (rayons[j] + (rayons[j + 1] - rayons[j]) * (t - j));
          if (r <= R) continue;
          const f = 0.6 / (1 + loin); // la ceinture retient ce qu'elle presse
          x[i] *= R / r; x[i + 2] *= R / r;
          for (let c = 0; c < 3; c++) x[i + c] -= (x[i + c] - av[i + c]) * f;
        }
      }
      for (let i = 0; i < 3 * n; i += 3) {
        for (let q = 0; q < appuis.length; q++) {
          const d = appuis[q](x, i, EPAISSEUR, nor);
          if (d <= 0) continue;
          // Frottement : le glissement est freiné en proportion de l'appui.
          const dx = x[i] - av[i], dy = x[i + 1] - av[i + 1], dz = x[i + 2] - av[i + 2];
          const dn = dx * nor[0] + dy * nor[1] + dz * nor[2];
          const tx = dx - dn * nor[0], ty = dy - dn * nor[1], tz = dz - dn * nor[2];
          const lt = Math.sqrt(tx * tx + ty * ty + tz * tz);
          const k = lt > 1e-12 ? Math.min(1, (FROTTEMENT * d) / lt) : 0;
          x[i] -= tx * k; x[i + 1] -= ty * k; x[i + 2] -= tz * k;
        }
        for (let c = 0; c < 3; c++) v[i + c] = ((x[i + c] - av[i + c]) / h) * frein;
      }
      if ((etape = (etape + 1) % SOUS_PAS)) return;
      // Déplacement réel sur l'image : un point coincé entre bras et buste vibre sans avancer.
      let somme = 0;
      for (let i = 0; i < 3 * n; i++) somme += (x[i] - debut[i]) ** 2;
      sim.vitesse = Math.sqrt(somme / n) / DT;
      sim.images++;
    },
    /** Tension par particule : 0.03 = tissu étiré de 3 %. */
    tension() {
      const t = new Float32Array(n), p = new Float32Array(n);
      for (let k = 0; k < nl; k++) {
        if (ll[k] < 0.8) continue; // arête trop courte pour une mesure fiable
        const a = li[k], b = lj[k], e = Math.hypot(x[b] - x[a], x[b + 1] - x[a + 1], x[b + 2] - x[a + 2]) / ll[k] - 1;
        t[a / 3] += e; t[b / 3] += e; p[a / 3]++; p[b / 3]++;
      }
      for (let i = 0; i < n; i++) t[i] /= p[i] || 1;
      return t;
    },
  };
  return sim;
}
