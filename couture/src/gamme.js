// Fournitures et ordre de montage du vêtement en cours.
import { auPli, court, fmt, sansTaille } from './jupe.js';
import { FENTE_COU } from './corsage.js';
import { planDeCoupe } from './coupe.js';
import { PLACE_SAC } from './details.js';
import { MATIERES } from './outils.js';

const zipVers = (l) => Math.ceil(l / 5) * 5;
const parTete = (p) => p.vetement === 'top' && p.ouverture !== 'devant';

export function longueurZip(patron) {
  const p = patron.params, dos = patron.demis.find((q) => q.zone !== 'jupe' && q.dos && q.yMilieu !== undefined);
  return zipVers((dos ? -dos.yMilieu : 0) + Math.min(p.hautHanches, p.longueur));
}

/** Tissu de doublure en 140 cm : les pièces principales, sans les détails. */
export const metrageDoublure = (patron) => planDeCoupe({ ceinture: false, pieces: patron.principales }, 140)?.metrage ?? null;

export function fournitures(patron, plan, tissu) {
  const p = patron.params, m = MATIERES[tissu], l = [], devant = p.ouverture === 'devant';
  l.push(plan ? `${fmt(plan.metrage / 100, 2)} m de ${m.nom.toLowerCase()} en ${plan.laize} cm de large` : `${m.nom} : largeur de tissu à revoir`);
  if (p.doublure) { const d = metrageDoublure(patron); l.push(d ? `${fmt(d / 100, 2)} m de doublure en 140 cm de large` : 'Doublure : prévoir une grande largeur'); }
  if (devant) l.push(`${patron.boutons.length} boutons de 15 mm`);
  else if (parTete(p)) l.push('Un petit bouton et une bride pour le dos');
  else l.push(`Fermeture à glissière de ${longueurZip(patron)} cm`);
  if (patron.ceinture) l.push(`Entoilage thermocollant : ${fmt(patron.chiffres.ceinture + 3, 0)} × ${fmt(p.ceinture * 2 + 3, 0)} cm pour la ceinture`, 'Un bouton ou une agrafe pour la ceinture');
  else {
    l.push(`Biais : ${fmt(Math.ceil((patron.biais + 12) / 10) / 10)} m pour ${p.manche === 'sans' ? 'l’encolure et les emmanchures' : 'l’encolure'}`);
    if (!devant && !parTete(p)) l.push('Une petite agrafe pour le haut du dos');
  }
  if (devant) l.push('Entoilage thermocollant : deux bandes de la taille des pattes de boutonnage');
  if (p.col !== 'sans') l.push('Entoilage léger pour le dessus du col');
  l.push('Une bobine de fil assorti', `Aiguille ${m.aiguille}`, 'Toile à patron ou coton bon marché pour l’essai');
  return l;
}

export function etapes(patron, tissu) {
  const p = patron.params, m = MATIERES[tissu], jupe = patron.ceinture, long = sansTaille(p.vetement), devant = p.ouverture === 'devant', manches = p.manche !== 'sans';
  const bas = p.vetement === 'haut' ? 'basque' : 'jupe', mg = `${fmt(p.marge)} cm`;
  const pinces = (z) => patron.demis.filter((q) => q.zone === z).some((q) => q.bords.some((b) => (b.pinces ?? []).some(Boolean)));
  const e = [], dire = (t, d) => e.push([t, d]);
  dire('Préparer', `Laver et repasser le tissu avant de couper. Couper les pièces, reporter les crans et les pinces.${m.surfiler ? ' Surfiler les bords.' : ''}`);
  if (jupe) dire('Entoiler la ceinture', 'Coller l’entoilage sur l’envers, puis marquer la pliure au fer.');
  if (devant) dire('Préparer les pattes de boutonnage', 'Entoiler les deux bandes, les plier en deux dans la longueur, envers contre envers, et marquer au fer.');
  if (!jupe) dire(long ? 'Coudre les pinces de poitrine' : 'Coudre les pinces du corsage', `Piquer du bord vers la pointe et nouer les fils. Coucher les pinces de poitrine vers le bas${long ? '' : ', les pinces de taille vers le milieu'}.`);
  if (long && p.poches === 'plaquees') poser();
  function poser() { dire('Poser les poches plaquées', 'Replier le haut de 3 cm et surpiquer, rentrer les autres bords au fer. Placer aux mesures notées sur la pièce, surpiquer le tour et renforcer les angles.'); }
  const sacs = () => dire('Placer les sacs de poche', `Piquer chaque sac sur une marge de côté, endroit contre endroit, le haut du sac à ${PLACE_SAC} cm sous la taille. Au moment de fermer les côtés, laisser ouvert entre les crans et piquer le tour des sacs.`);
  if (long && p.poches === 'couture') sacs();
  if (long && !auPli(p, true)) dire('Fermer le milieu dos', parTete(p) ? `Du cran jusqu’à l’ourlet. Au-dessus, sur ${FENTE_COU} cm, replier et surpiquer les bords.` : `Du cran des hanches ${p.fente ? 'au cran de fente' : 'à l’ourlet'}. Le haut attend la fermeture.`);
  if (!jupe) {
    dire(`Fermer les épaules et les côtés${long ? '' : ' du corsage'}`, `Endroit contre endroit, à ${mg}. Ouvrir les coutures au fer.`);
    if (p.col !== 'sans') dire('Monter le col', `Assembler dessus et dessous sur le bord extérieur à 0,7 cm, cranter, retourner, repasser. Bâtir le col sur l’endroit de l’encolure, ${auPli(p, true) ? 'milieu dos sur milieu dos' : 'les deux moitiés se rejoignent au milieu devant'}.`);
    if (!(devant && p.manche !== 'sans')) dire(manches ? 'Finir l’encolure' : 'Finir l’encolure et les emmanchures', 'Poser le biais endroit contre endroit, cranter les arrondis, retourner sur l’envers et surpiquer.');
    if (manches) {
      const b = p.manche === 'ballon';
      dire(b ? 'Froncer et fermer les manches' : 'Fermer les manches', b ? 'Passer deux fils de fronce sur la tête, entre les crans, et deux sur le bas. Fermer le dessous.' : 'Soutenir la tête avec un fil de fronce entre les crans, sans faire de plis. Fermer le dessous de bras.');
      dire('Monter les manches', 'Cran du haut sur l’épaule, un cran devant, deux crans dos, coutures de dessous l’une sur l’autre. Répartir l’ampleur et piquer côté manche.');
      if (b) dire('Poser les bracelets', 'Fermer chaque bracelet en rond, resserrer le bas de la manche dessus, piquer, plier en deux et rabattre à l’intérieur.');
    }
  }
  if (!long) {
    if (p.poches === 'plaquees') poser();
    if (p.poches === 'couture') sacs();
    if (pinces('jupe')) dire(`Coudre les pinces de la ${bas}`, 'Piquer du bord vers la pointe, nouer les fils, coucher vers le milieu.');
    dire(`Fermer les côtés de la ${bas}`, 'Faire coïncider les crans des hanches, puis ouvrir les coutures au fer.');
    if (p.bas === 'fronce') dire(`Froncer la ${bas}`, 'Deux fils de fronce à grands points, à 0,5 et 1,5 cm du bord. Tirer jusqu’à la largeur notée sur chaque pièce et répartir.');
    if (!jupe) dire(`Assembler le corsage et la ${bas}`, `Épingler les côtés${pinces('jupe') ? ' et les pinces' : ''} l’un sur l’autre, piquer la taille, coucher les marges vers le haut.`);
  }
  if (p.volant) dire('Froncer et poser le volant', `Assembler les ${patron.volant.les} lés en rond, froncer le haut, répartir sur le bas du vêtement et piquer à ${mg}. Coucher les marges vers le haut.`);
  if (p.doublure) dire('Monter la doublure', `Couper les mêmes pièces principales, ${p.volant ? 'arrêtées à la couture du volant' : '2 cm plus courtes'}, et les assembler de la même façon. La glisser envers contre envers et la fixer ${jupe ? 'à la taille avant la ceinture' : 'à l’encolure et le long de l’ouverture'}.`);
  if (jupe && !devant) dire('Poser la ceinture', `Épingler en suivant les crans, la croisure de 3 cm dépasse au dos. Piquer à ${mg}.`);
  if (devant) {
    dire('Poser les pattes de boutonnage', `Piquer une bande sur chaque bord devant, à ${mg}, rabattre et surpiquer. La patte droite recouvre la gauche.`);
    if (!jupe && manches) dire('Finir l’encolure', 'Poser le biais jusqu’au bord des pattes, cranter les arrondis, retourner sur l’envers et surpiquer.');
    if (jupe) dire('Poser la ceinture', `Épingler en suivant les crans, bouts au ras des pattes. Piquer à ${mg}.`);
  } else if (!parTete(p)) {
    const cran = p.hautHanches < p.longueur - 2;
    dire('Poser la fermeture au dos', `${cran ? 'Du haut jusqu’au cran.' : 'Sur toute la hauteur du dos : prendre une fermeture séparable.'}${cran && !long ? ` Fermer ensuite le milieu dos ${p.fente ? 'jusqu’au cran de fente' : 'jusqu’au bas'}.` : ''}`);
  } else dire('Fermer le haut du dos', 'Coudre la bride d’un côté, le bouton de l’autre.');
  if (jupe) dire('Finir la ceinture', 'Plier sur la ligne, fermer les bouts, rabattre l’intérieur à la main ou dans le sillon. Poser le bouton ou l’agrafe.');
  if (devant) dire('Boutonnières et boutons', `${patron.boutons.length} boutonnières verticales au milieu de la patte droite, environ tous les ${court(p.vetement) ? '8' : '9'} cm. Un bouton tombe à la taille.`);
  if (p.fente) dire('Finir la fente', 'Replier les bords de 4 cm, les fixer, et renforcer le haut par quelques points.');
  dire(manches && p.manche !== 'ballon' ? 'Faire les ourlets' : 'Faire l’ourlet', `Laisser pendre une nuit${p.evasement > 20 && p.bas !== 'fronce' ? ', indispensable ici car le biais s’allonge' : ''}. Égaliser, replier ${fmt(p.volant ? Math.min(2, p.ourlet) : p.ourlet)} cm et coudre.${manches && p.manche !== 'ballon' ? ' Aux manches, replier 2,5 cm.' : ''}`);
  return e;
}
