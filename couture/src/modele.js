// Un vêtement complet : on trace le haut et le bas, puis on ajoute les détails choisis.
import { longueur } from './geom.js';
import { PATTE, nettoyer, sansTaille, tracerBas } from './jupe.js';
import { tracerCorsage, tracerLong } from './corsage.js';
import { placerBoutons, quartVolant, tracerCol, tracerManche, tracerPatte, tracerPoches, tracerVolant } from './details.js';

function base(p) {
  if (sansTaille(p.vetement)) {
    const c = tracerLong(p);
    return { haut: c, bas: c, demis: [c.devant, c.dos], pieces: c.pieces, biais: c.biais, chiffres: { tourBas: c.tourBas, tourPoitrine: c.tourPoitrine } };
  }
  const seule = p.vetement === 'jupe', bas = tracerBas(p, seule);
  if (seule) return { bas, demis: [bas.devant, bas.dos], pieces: bas.pieces, biais: 0, chiffres: { tourBas: bas.tourBas, tourTaille: bas.tourTaille, ceinture: bas.pieces[2].l } };
  const c = tracerCorsage(p, bas.devant.longTaille, bas.dos.longTaille);
  // Les pinces de la jupe devant tombent dans le prolongement de celles du corsage.
  const jupe = tracerBas(p, false, c.placePince), haut = tracerCorsage(p, jupe.devant.longTaille, jupe.dos.longTaille);
  return {
    haut, bas: jupe, demis: [haut.devant, haut.dos, jupe.devant, jupe.dos], pieces: [...haut.pieces, ...jupe.pieces], biais: haut.biais,
    chiffres: { tourBas: jupe.tourBas, tourTaille: jupe.tourTaille, tourPoitrine: haut.tourPoitrine },
  };
}

export function tracer(reglages) {
  const p = nettoyer(reglages), laize = Number(reglages?.laize) || 140;
  // Le volant fait partie de la longueur demandée.
  const b = base({ ...p, longueur: p.longueur - p.volant }), { haut, bas } = b;
  const ajouts = [], boutons = [], traits = [], pieces = [...b.pieces], zone = bas.devant.zone;
  const r = { params: p, lBas: p.longueur - p.volant, demis: b.demis, pieces, ceinture: p.vetement === 'jupe', biais: b.biais, chiffres: b.chiffres, ajouts, boutons, traits, principales: b.pieces.filter((q) => q.id !== 'ceinture') };

  if (haut && p.manche !== 'sans') { r.manche = tracerManche(p, haut.devant, haut.dos); pieces.push(...r.manche.pieces); }
  if (haut && p.col !== 'sans') {
    const c = tracerCol(p, haut.devant, haut.dos);
    pieces.push(c.piece);
    for (const a of c.ajouts) ajouts.push({ zone: haut.devant.zone, ...a });
  }
  if (p.poches !== 'sans') {
    const c = tracerPoches(p);
    pieces.push(c.piece);
    if (c.ajout) ajouts.push({ zone, dos: false, contour: c.ajout });
  }
  if (p.ouverture === 'devant') {
    const devants = b.demis.filter((q) => !q.dos), h = b.pieces.flatMap((q) => q.bords).filter((o) => o.nom === 'milieu' && o.pts[0][0] === PATTE && o.pts[1][0] === PATTE).reduce((s, o) => s + longueur(o.pts), 0);
    pieces.push(tracerPatte(p, h));
    const yHaut = haut ? haut.devant.yMilieu : 0;
    for (const y of placerBoutons(yHaut, r.lBas)) boutons.push({ zone: haut && y <= 0 && haut.devant.zone === 'corsage' ? 'corsage' : zone, p: [0, y] });
    for (const q of devants) { const m = q.bords.find((o) => o.nom === 'milieu').segs[0]; traits.push({ zone: q.zone, pts: [[PATTE, m[0][1]], [PATTE, m[1][1]]] }); }
  }
  if (p.volant) {
    r.volant = tracerVolant(p, b.chiffres.tourBas, laize);
    pieces.push(r.volant.piece);
    b.demis.push(...[bas.devant, bas.dos].map((q) => quartVolant(q.ourlet, p.ampleurVolant, p.volant, q.dos)));
    b.chiffres.tourBas = r.volant.tour;
  }
  return r;
}
