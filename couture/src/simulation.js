// Tombé du tissu : dynamique par contraintes de position (petits pas de temps).

export const TISSUS = {
  popeline: { nom: 'Popeline de coton', pli: 0.035, biais: 0.55, etire: 0, frein: 0.9985, brillant: 0.05, rugueux: 0.85 },
  viscose: { nom: 'Viscose fluide', pli: 0.012, biais: 0.3, etire: 0, frein: 0.998, brillant: 0.25, rugueux: 0.6 },
  lainage: { nom: 'Lainage', pli: 0.09, biais: 0.5, etire: 0, frein: 0.997, brillant: 0.5, rugueux: 1 },
  denim: { nom: 'Denim', pli: 0.2, biais: 0.8, etire: 0, frein: 0.9975, brillant: 0, rugueux: 0.95 },
  jersey: { nom: 'Jersey', pli: 0.012, biais: 0.4, etire: 0.45, frein: 0.997, brillant: 0.1, rugueux: 0.8 },
};

const GRAVITE = -981, SOUS_PAS = 18, ITERATIONS = 3, DT = 1 / 60, EPAISSEUR = 0.12, FROTTEMENT = 0.35;

export function creerSimulation(m, corps, tissu) {
  const n = m.positions.length / 3;
  const x = Float64Array.from(m.positions), av = new Float64Array(3 * n), v = new Float64Array(3 * n);
  const nl = m.liens.length, np = m.plis.length;
  const li = new Int32Array(nl), lj = new Int32Array(nl), ll = new Float64Array(nl), lk = new Float64Array(nl);
  // Ordre mélangé (toujours le même) : évite que le calcul tire le tissu d'un côté.
  let graine = 7;
  const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
  const melanger = (t) => { const o = [...t]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  melanger(m.liens).forEach((o, k) => { li[k] = 3 * o.i; lj[k] = 3 * o.j; ll[k] = o.l; lk[k] = o.ceinture ? 1 : (1 - o.biais * (1 - tissu.biais)) * (1 - tissu.etire); });
  const pi = new Int32Array(np), pj = new Int32Array(np), pl = new Float64Array(np), pk = new Float64Array(np);
  melanger(m.plis).forEach((o, k) => { pi[k] = 3 * o.i; pj[k] = 3 * o.j; pl[k] = o.l; pk[k] = o.ceinture ? 0.3 : tissu.pli; });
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

  const sim = {
    x, n, vitesse: Infinity, images: 0,
    avancer() {
      const montee = Math.min(1, sim.images / 20); // la pesanteur arrive après l'assemblage
      const frein = sim.images < 25 ? 0.98 : tissu.frein;
      for (let s = 0; s < SOUS_PAS; s++) {
        for (let i = 0; i < 3 * n; i += 3) {
          v[i + 1] += GRAVITE * montee * h;
          for (let c = 0; c < 3; c++) { av[i + c] = x[i + c]; x[i + c] += v[i + c] * h; }
        }
        for (let r = 0; r < ITERATIONS; r++) resoudre(li, lj, ll, lk, nl);
        resoudre(pi, pj, pl, pk, np);
        for (const i of m.taille) if (x[i + 1] < corps.retenue) x[i + 1] = corps.retenue;
        for (let i = 0; i < 3 * n; i += 3) {
          for (let q = 0; q < (corps.bras ? 2 : 1); q++) {
            const d = q ? corps.repousserBras(x, i, EPAISSEUR, nor) : corps.repousser(x, i, EPAISSEUR, nor);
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
      }
      let somme = 0;
      for (let i = 0; i < 3 * n; i++) somme += v[i] * v[i];
      sim.vitesse = Math.sqrt(somme / n);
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
