// Un vêtement complet : jupe seule, robe ou haut à basque (corsage + jupe courte).
import { nettoyer, tracerBas } from './jupe.js';
import { tracerCorsage } from './corsage.js';

export function tracer(reglages) {
  const p = nettoyer(reglages), seule = p.vetement === 'jupe';
  const bas = tracerBas(p, seule);
  if (seule) return {
    params: p, demis: [bas.devant, bas.dos], pieces: bas.pieces, ceinture: true, biais: 0,
    chiffres: { tourBas: bas.tourBas, tourTaille: bas.tourTaille, ceinture: bas.pieces[2].l },
  };
  const c = tracerCorsage(p, bas.devant.longTaille, bas.dos.longTaille);
  // Les pinces de la jupe devant tombent dans le prolongement de celles du corsage.
  const jupe = tracerBas(p, false, c.placePince);
  const corsage = tracerCorsage(p, jupe.devant.longTaille, jupe.dos.longTaille);
  return {
    params: p, demis: [corsage.devant, corsage.dos, jupe.devant, jupe.dos], pieces: [...corsage.pieces, ...jupe.pieces],
    ceinture: false, biais: corsage.biais,
    chiffres: { tourBas: jupe.tourBas, tourTaille: jupe.tourTaille, tourPoitrine: corsage.tourPoitrine },
  };
}
