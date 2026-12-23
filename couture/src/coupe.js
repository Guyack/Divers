// Plan de coupe : range les pièces sur le tissu en épousant leur contour, et en déduit le métrage.
import { boite } from './geom.js';
import { partieDe } from './modele.js';

const PAS = 0.5, JEU = 0.6;

/** Profil haut et bas d'une forme, colonne par colonne. */
function profil(pts) {
  const b = boite(pts), n = Math.max(1, Math.ceil(b.l / PAS)), haut = new Float64Array(n).fill(Infinity), bas = new Float64Array(n).fill(-Infinity);
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length], k = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (PAS / 2)));
    for (let j = 0; j <= k; j++) {
      const x = x0 + ((x1 - x0) * j) / k - b.x0, y = y0 + ((y1 - y0) * j) / k - b.y0, c = Math.min(n - 1, Math.floor(x / PAS));
      haut[c] = Math.min(haut[c], y); bas[c] = Math.max(bas[c], y);
    }
  }
  return { b, n, haut, bas };
}

function placer(formes, largeur) {
  const cols = Math.floor(largeur / PAS), ciel = new Float64Array(cols), poses = [];
  for (const f of formes) {
    let best = null;
    for (const v of f.variantes) {
      const { n, haut, bas, b } = v.profil;
      if (n > cols) continue;
      const fin = f.pli ? 0 : cols - n;
      for (let x = 0; x <= fin; x++) {
        let y = 0;
        for (let i = 0; i < n; i++) y = Math.max(y, ciel[x + i] - haut[i]);
        // On préfère finir le plus tôt possible, puis perdre le moins de tissu dessous.
        let perte = 0;
        for (let i = 0; i < n; i++) perte += y + haut[i] - ciel[x + i];
        const note = (y + b.h) * 1000 + perte;
        if (!best || note < best.note) best = { note, x, y, v, n, bas };
      }
    }
    if (!best) return null;
    for (let i = Math.max(0, best.x - 1); i < Math.min(cols, best.x + best.n + 1); i++) {
      const j = Math.min(best.n - 1, Math.max(0, i - best.x));
      ciel[i] = Math.max(ciel[i], best.y + best.bas[j] + JEU);
    }
    const dx = best.x * PAS - best.v.profil.b.x0, dy = best.y - best.v.profil.b.y0;
    poses.push({ titre: f.titre, pts: best.v.pts.map(([x, y]) => [x + dx, y + dy]) });
  }
  return { longueur: Math.max(...poses.flatMap((q) => q.pts.map((p) => p[1]))), poses };
}

function* permutations(t, n = t.length) {
  if (n <= 1) yield [...t];
  else for (let i = 0; i < n; i++) { yield* permutations(t, n - 1); const j = n % 2 ? 0 : i; [t[n - 1], t[j]] = [t[j], t[n - 1]]; }
}

/** Meilleur plan pour une laize donnée, ou null si une pièce ne passe pas. `sens` interdit le tête-bêche. */
export function planDeCoupe(patron, laize, sens = false) {
  const variantes = (pts, x, y) => {
    const v = [];
    for (const a of x ? [1, -1] : [1]) for (const c of y ? [1, -1] : [1]) { const q = pts.map(([u, w]) => [u * a, w * c]); v.push({ pts: q, profil: profil(q) }); }
    return v;
  };
  const rect = (l, h) => [[0, 0], [l, 0], [l, h], [0, h]];
  const essais = [];
  for (const plie of [true, false]) for (const enTravers of patron.ceinture ? [false, true] : [false]) {
    const formes = [];
    for (const q of patron.pieces) for (let fois = 0; fois < (q.fois ?? 1); fois++) {
      const pli = !!q.pli;
      if (q.id === 'ceinture') {
        const b = boite(q.coupe);
        if (plie && enTravers) formes.push({ titre: q.titre, pli: true, variantes: variantes(rect(b.l / 2, b.h)) });
        else formes.push({ titre: q.titre, variantes: variantes(enTravers ? rect(b.l, b.h) : rect(b.h, b.l)) });
      } else if (plie) formes.push({ titre: q.titre, pli, variantes: variantes(q.coupe, !pli, !sens) });
      else if (pli) {
        // Pièce entière, dépliée : contour reflété autour du milieu.
        const n = q.coupe.length, i0 = q.coupe.findIndex(([x], i) => Math.abs(x) < 0.01 && Math.abs(q.coupe[(i + n - 1) % n][0]) < 0.01);
        const demi = [...q.coupe.slice(i0), ...q.coupe.slice(0, i0)];
        formes.push({ titre: q.titre, variantes: variantes([...demi, ...demi.slice().reverse().map(([x, y]) => [-x, y])], false, !sens) });
      } else for (const s of q.unique ? [1] : [1, -1]) formes.push({ titre: q.titre, variantes: variantes(q.coupe.map(([x, y]) => [x * s, y]), false, false).concat(sens ? [] : variantes(q.coupe.map(([x, y]) => [-x * s, -y]), false, false)) });
    }
    const largeur = plie ? laize / 2 - 1 : laize - 2;
    const aire = (f) => { const b = f.variantes[0].profil.b; return b.l * b.h; };
    formes.sort((a, b) => aire(b) - aire(a));
    const ordres = formes.length <= 5 ? permutations(formes) : [formes, [...formes].sort((a, b) => b.variantes[0].profil.b.h - a.variantes[0].profil.b.h)];
    for (const o of ordres) { const r = placer(o, largeur); if (r) essais.push({ ...r, plie, largeur: plie ? laize / 2 : laize }); }
  }
  // Tissu déplié : plus long à couper, on ne le propose que s'il fait gagner 10 cm.
  const court = (t) => t.reduce((a, b) => (!a || b.longueur < a.longueur - 1e-6 ? b : a), null);
  const p = court(essais.filter((e) => e.plie)), o = court(essais.filter((e) => !e.plie));
  const plan = p && (!o || p.longueur <= o.longueur + 10) ? p : o;
  return plan && { ...plan, laize, metrage: Math.ceil((plan.longueur * 1.03 + 4) / 10) * 10 };
}

/** Un plan pour le tissu principal, un autre pour les parties d'une autre couleur (null s'il n'y en a pas). */
export function plansDeCoupe(patron, laize, sens, contraste = []) {
  const autre = (q) => contraste.includes(partieDe(patron, q.id)), plan = (pieces) => (pieces.length ? planDeCoupe({ pieces, ceinture: pieces.some((q) => q.id === 'ceinture') }, laize, sens) : null);
  const choisies = patron.pieces.filter(autre);
  return { principal: plan(patron.pieces.filter((q) => !autre(q))), contraste: plan(choisies), coupes: choisies.length };
}
