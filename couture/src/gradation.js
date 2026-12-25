// Gradation : le même modèle retracé dans d'autres tailles. Rien n'est agrandi au dessin, tout repart des mesures.
import { GENRES, enBas, mesuresStandard } from './jupe.js';
import { tracer } from './modele.js';
import { plansDeCoupe } from './coupe.js';

/** Au-delà, les lignes emboîtées ne se lisent plus. */
export const TAILLES_MAX = 6;

/** Taille standard la plus proche des mesures : le buste compte pour un haut, les hanches pour un bas. */
export function tailleProche(p) {
  const cle = enBas(p.vetement) ? 'hanches' : 'poitrine', ecart = (t) => Math.abs(mesuresStandard(t, p.genre)[cle] - p[cle]);
  return GENRES[p.genre].tailles.reduce((m, t) => (ecart(t) < ecart(m) ? t : m));
}
export const estStandard = (p, t) => Object.entries(mesuresStandard(t, p.genre)).every(([k, v]) => Math.abs(p[k] - v) < 0.01);

/** Mesures d'une autre taille : celles de la personne, plus l'écart entre les deux tailles standard. */
export function graduer(p, t) {
  const de = mesuresStandard(tailleProche(p), p.genre), vers = mesuresStandard(t, p.genre), r = { ...p };
  for (const k in vers) r[k] = p[k] + vers[k] - de[k];
  r.largeurBas = p.largeurBas + (vers.cuisse - de.cuisse) * 0.4; // le bas de jambe s'élargit moins que la cuisse
  return r;
}

/** Tailles demandées, dans l'ordre, celle de la personne toujours comprise. */
export function nettoyerTailles(l, p) {
  const base = tailleProche(p), autres = [...new Set(Array.isArray(l) ? l.map(Number) : [])].filter((t) => t !== base && GENRES[p.genre].tailles.includes(t));
  // Trop de tailles : on garde les plus proches.
  return [base, ...autres.sort((a, b) => Math.abs(a - base) - Math.abs(b - base)).slice(0, TAILLES_MAX - 1)].sort((a, b) => a - b);
}

/** Le modèle dans chaque taille, avec son métrage. `perdu` : le dessin libre, une découpe ou un pincement n'y tient plus. */
export function graderPatron(etat, patron, contraste = []) {
  const p = { ...etat }, base = tailleProche(p);
  return nettoyerTailles(etat.tailles, p).map((t) => {
    const q = t === base ? patron : tracer(graduer(p, t)), plans = plansDeCoupe(q, +etat.laize || 140, etat.sens, contraste);
    return {
      nom: String(t), mienne: t === base, surMesure: t === base && !estStandard(p, t), patron: q,
      metrage: plans.principal?.metrage ?? null, metrage2: plans.contraste?.metrage ?? 0,
      perdu: q.dessin.some((d) => d.refus) || q.decoupes.some((d) => !d) || q.pincements.some((d) => !d),
    };
  });
}
