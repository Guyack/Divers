// Un vêtement complet : on trace le haut et le bas, puis on ajoute les détails choisis.
import { longueur } from './geom.js';
import { bordCote, colDebout, jambes, maille, manteau, nettoyer, PATTE, sansTaille, tracerBas } from './jupe.js';
import { actives, corriger, nettoyerRetouches } from './retouches.js';
import { appliquerPincements, nettoyerPincements } from './pincer.js';
import { accorderTaille, appliquerDecoupes, appliquerEmpiecement, ouvrirPli, nettoyerLibre, vide } from './libre.js';
import { tracerPantalon } from './pantalon.js';
import { tracerCorsage, tracerLong } from './corsage.js';
import { ajoutsManteau, boutonsManteau, pansManteau, pocheRabat, tracerColTailleur } from './manteau.js';
import { faire, placerBoutons, quartVolant, tracerBande, tracerBordCote, tracerCapuche, tracerCol, tracerColDebout, tracerKangourou, tracerLien, tracerManche, tracerPatte, tracerPoches, tracerVolant } from './details.js';

/** Parties qu'on peut couper dans une autre couleur, et les pièces qu'elles regroupent. */
export const PARTIES = {
  col: ['Col', 'col', 'pied', 'bande', 'capuche'], manche: ['Manches', 'manche', 'manche-dessous'], poignet: ['Poignets', 'poignet', 'bracelet'], patte: ['Patte de boutonnage', 'patte'],
  empiecement: ['Empiècement', 'empiecement'], revers: ['Revers', 'revers'], poche: ['Poches', 'poche', 'rabat'], ceinture: ['Ceinture', 'ceinture'], lien: ['Ceinture à nouer', 'lien', 'passant'], bordcote: ['Bord-côte', 'bordcote'], volant: ['Volant', 'volant'], bas: ['Bas', 'devant', 'dos'],
};
/** Partie d'une pièce ; le bas ne se détache que s'il est coupé séparément du haut. */
export function partieDe(patron, id) {
  const entier = id.split('~')[0], k = Object.keys(PARTIES).find((q) => PARTIES[q].includes(entier, 1)); // une découpe garde la partie de sa pièce
  return k && (k !== 'bas' || patron.pieces.some((q) => q.id.startsWith('corsage-devant'))) && !(k === 'bas' && patron.demis.some((q) => q.zone === 'long')) ? k : null;
}
export const partiesPossibles = (patron) => [...new Set(patron.pieces.map((q) => partieDe(patron, q.id)).filter(Boolean))];

function base(p) {
  if (jambes(p.vetement)) {
    const c = tracerPantalon(p);
    return { bas: c, demis: [c.devant, c.dos], pieces: c.pieces, details: c.details, biais: 0, chiffres: { tourBas: c.tourBas, tourTaille: c.tourTaille, ceinture: c.pieces[2].l } };
  }
  if (sansTaille(p.vetement)) {
    const c = tracerLong(p);
    return { haut: c, bas: c, demis: [c.devant, c.dos], pieces: c.pieces, biais: c.biais, chiffres: { tourBas: c.tourBas, tourPoitrine: c.tourPoitrine } };
  }
  const seule = p.vetement === 'jupe', bas = tracerBas(p, seule);
  if (seule) return { bas, demis: [bas.devant, bas.dos], pieces: bas.pieces, biais: 0, chiffres: { tourBas: bas.tourBas, tourTaille: bas.tourTaille, ceinture: bas.pieces[2].l } };
  const c = tracerCorsage(p, ...bas.traces);
  // Les pinces de la jupe devant tombent dans le prolongement de celles du corsage.
  const jupe = tracerBas(p, false, c.placePince), haut = tracerCorsage(p, ...jupe.traces);
  accorderTaille([haut.devant, haut.dos], [jupe.devant, jupe.dos]);
  return {
    haut, bas: jupe, demis: [haut.devant, haut.dos, jupe.devant, jupe.dos], pieces: [...haut.pieces, ...jupe.pieces], biais: haut.biais,
    chiffres: { tourBas: jupe.tourBas, tourTaille: 2 * (jupe.devant.longTaille + jupe.dos.longTaille), tourPoitrine: haut.tourPoitrine },
  };
}

export function tracer(reglages) {
  const mesures = { ...nettoyer(reglages), retouches: nettoyerRetouches(reglages?.retouches) }, p = corriger(mesures), laize = Number(reglages?.laize) || 140;
  const libre = (p.libre = nettoyerLibre(reglages?.libre, p.vetement));
  // Le volant fait partie de la longueur demandée.
  const b = base({ ...p, longueur: p.longueur - p.volant - bordCote(p) }), { haut, bas } = b;
  const pincements = nettoyerPincements(reglages?.pincements, p.vetement), pinces = appliquerPincements(b, p, pincements);
  let plats = []; // col posé à plat
  const ajouts = [], boutons = [], traits = [], pieces = [...b.pieces, ...(b.details ?? [])], zone = bas.devant.zone;
  const r = { params: p, mesures, retouches: actives(mesures), lBas: p.longueur - p.volant - bordCote(p), demis: b.demis, pieces, ceinture: !haut, biais: b.biais, chiffres: b.chiffres, ajouts, boutons, traits, pincements: pinces, principales: b.pieces.filter((q) => q.id !== 'ceinture') };

  if (haut && p.manche !== 'sans') { r.manche = tracerManche(p, haut.devant, haut.dos); pieces.push(...r.manche.pieces); }
  if (p.col === 'tailleur') { r.col = tracerColTailleur(p, haut.devant, haut.dos, faire); pieces.push(...r.col.pieces); }
  else if (haut && colDebout(p)) { r.col = tracerColDebout(p, haut.devant, haut.dos); pieces.push(...r.col.pieces); }
  else if (p.col === 'capuche') { r.col = tracerCapuche(p, haut.devant, haut.dos); pieces.push(...r.col.pieces); }
  else if (haut && (p.col !== 'sans' || maille(p))) {
    const c = maille(p) ? tracerBande(p, haut.devant, haut.dos) : tracerCol(p, haut.devant, haut.dos);
    pieces.push(c.piece);
    plats = c.formes ?? []; for (const a of c.ajouts) ajouts.push({ zone: haut.devant.zone, id: 'col', ...a });
  }
  if (manteau(p)) {
    const [d, a] = b.pieces, c = pansManteau(p, haut.devant, haut.dos, d, a, faire);
    pieces.push(...c.pieces); r.doublures = c.doublures;
    if (p.doublure) r.doublures.push(...tracerManche({ ...p, longueurManche: p.longueurManche - 2 }, haut.devant, haut.dos).pieces.map((q) => ({ ...q, id: `dl-${q.id}`, titre: q.id === 'manche' && p.manche !== 'deux' ? 'Doublure manche' : `Doublure ${q.titre.toLowerCase().replace(' de ', ' ')}` })));
    ajouts.push(...ajoutsManteau(p, haut.devant)); boutons.push(...boutonsManteau(p, haut.devant));
  }
  if (p.poches === 'rabat') {
    const c = pocheRabat(p, haut.devant, faire);
    pieces.push(...c.pieces); (p.doublure ? r.doublures : pieces).push(c.sac);
    ajouts.push({ zone, ...c.ajout });
  } else if (p.poches !== 'sans') {
    const c = p.poches === 'kangourou' ? tracerKangourou(p, haut.devant) : tracerPoches(p, haut?.devant);
    pieces.push(c.piece);
    if (c.ajout) ajouts.push({ zone, ...c.ajout });
  }
  if (p.ouverture === 'devant' && !manteau(p)) {
    const devants = b.demis.filter((q) => !q.dos), h = b.pieces.flatMap((q) => q.bords).filter((o) => o.nom === 'milieu' && o.pts[0][0] === PATTE && o.pts[1][0] === PATTE).reduce((s, o) => s + longueur(o.pts), 0);
    pieces.push(tracerPatte(p, h));
    const yHaut = haut ? haut.devant.yMilieu : 0;
    for (const y of placerBoutons(yHaut, r.lBas)) boutons.push({ zone: haut && y <= 0 && haut.devant.zone === 'corsage' ? 'corsage' : zone, p: [0, y] });
    for (const q of devants) { const m = q.bords.find((o) => o.nom === 'milieu').segs[0]; traits.push({ zone: q.zone, pts: [[PATTE, m[0][1]], [PATTE, m[1][1]]] }); ajouts.push({ zone: q.zone, id: 'patte', dos: false, plat: true, contour: [[0, m[1][1]], [PATTE, m[1][1]], [PATTE, m[0][1]], [0, m[0][1]]] }); }
  }
  // Un pantalon se ferme par une braguette et un bouton de ceinture.
  if (jambes(p.vetement)) {
    const h = Math.min(18, p.montant - 7);
    traits.push({ zone, seul: true, pts: [[bas.devant.milieu[0] + 3.6, 0.2], [3.6, h * 0.6], [2.8, h * 0.85], [0.2, h]] });
    boutons.push({ zone: 'ceinture', p: [0, -p.ceinture / 2] });
  }
  if (p.volant) {
    r.volant = tracerVolant(p, b.chiffres.tourBas, laize);
    pieces.push(r.volant.piece);
    b.demis.push(...[bas.devant, bas.dos].map((q) => quartVolant(q.ourlet, p.ampleurVolant, p.volant, q.dos)));
    b.chiffres.tourBas = r.volant.tour;
  }
  if (bordCote(p)) { r.bordcote = tracerBordCote(p, b.chiffres.tourBas); pieces.push(r.bordcote.piece); }
  r.doublures ??= [];
  r.libre = libre;
  // Tout ce qui se dessine à la main : le corps, puis la manche, le col et le revers.
  r.dessin = [...b.demis.filter((q) => q.zone !== 'volant'), ...(r.manche ? [r.manche] : []), ...(r.manche?.sous ? [r.manche.sous] : []), ...(r.col?.formes ?? plats), ...(haut?.devant.revers ? [haut.devant.revers.forme] : [])];
  if (p.lien === 'nouer') { r.lien = tracerLien(p); pieces.push(...r.lien.pieces); }
  if (p.empiecement !== 'sans') r.empiecement = appliquerEmpiecement(pieces, haut.devant, haut.dos, p);
  if (r.empiecement) ajouts.push(...r.empiecement.ajouts);
  r.decoupes = appliquerDecoupes(pieces, r.dessin, p, libre.decoupes);
  if (r.empiecement && p.empiecement === 'pli') ouvrirPli(pieces, r.empiecement);
  r.principales = pieces.filter((q) => /^(corsage-)?(devant|dos)(~|$)/.test(q.id));
  // Le tracé d'avant retouches et dessin libre accompagne chaque pièce, pour voir ce qui a bougé.
  if (Object.keys(r.retouches).length || !vide(libre)) {
    const avant = tracer({ ...reglages, retouches: {}, libre: null });
    for (const q of pieces) { const o = avant.pieces.find((a) => a.id === q.id); if (o) q.avant = o.couture; }
  }
  return r;
}
