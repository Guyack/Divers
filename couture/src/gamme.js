// Fournitures et ordre de montage du vêtement en cours.
import { fmt } from './jupe.js';
import { MATIERES } from './outils.js';

const zipVers = (l) => Math.ceil(l / 5) * 5;

export function longueurZip(patron) {
  const p = patron.params, dos = patron.demis.find((q) => q.zone === 'corsage' && q.dos);
  return zipVers((dos ? -dos.yMilieu : 0) + Math.min(p.hautHanches, p.longueur));
}

export function fournitures(patron, plan, tissu) {
  const p = patron.params, m = MATIERES[tissu], l = [];
  l.push(plan ? `${fmt(plan.metrage / 100, 2)} m de ${m.nom.toLowerCase()} en ${plan.laize} cm de large` : `${m.nom} : largeur de tissu à revoir`);
  l.push(`Fermeture à glissière de ${longueurZip(patron)} cm`);
  if (patron.ceinture) l.push(`Entoilage thermocollant : ${fmt(patron.chiffres.ceinture + 3, 0)} × ${fmt(p.ceinture * 2 + 3, 0)} cm`, 'Un bouton ou une agrafe pour la ceinture');
  else l.push(`Biais : ${fmt(Math.ceil((patron.biais + 12) / 10) / 10)} m pour l'encolure et les emmanchures`, 'Une petite agrafe pour le haut du dos');
  l.push('Une bobine de fil assorti', `Aiguille ${m.aiguille}`, 'Toile à patron ou coton bon marché pour l’essai');
  return l;
}

export function etapes(patron, tissu) {
  const p = patron.params, m = MATIERES[tissu], robe = !patron.ceinture, bas = p.vetement === 'haut' ? 'basque' : 'jupe';
  const pinces = (z) => patron.demis.filter((q) => q.zone === z).some((q) => q.bords.some((b) => (b.pinces ?? []).some(Boolean)));
  const e = [['Préparer', `Laver et repasser le tissu avant de couper. Couper les pièces, reporter les crans et les pinces.${m.surfiler ? ' Surfiler les bords.' : ''}`]];
  if (patron.ceinture) e.push(['Entoiler la ceinture', 'Coller l’entoilage sur l’envers, puis marquer la pliure au fer.']);
  if (robe) {
    e.push(['Coudre les pinces du corsage', 'Piquer du bord vers la pointe et nouer les fils. Coucher les pinces de poitrine vers le bas, les pinces de taille vers le milieu.']);
    e.push(['Fermer les épaules et les côtés du corsage', `Endroit contre endroit, à ${fmt(p.marge)} cm. Ouvrir les coutures au fer.`]);
    e.push(['Finir l’encolure et les emmanchures', 'Poser le biais endroit contre endroit, cranter les arrondis, retourner sur l’envers et surpiquer.']);
  }
  if (pinces('jupe')) e.push([`Coudre les pinces de la ${bas}`, 'Piquer du bord vers la pointe, nouer les fils, coucher vers le milieu.']);
  e.push([`Fermer les côtés de la ${bas}`, 'Faire coïncider les crans des hanches, puis ouvrir les coutures au fer.']);
  if (robe) e.push([`Assembler le corsage et la ${bas}`, 'Épingler les côtés et les pinces l’un sur l’autre, piquer la taille, coucher les marges vers le haut.']);
  else e.push(['Poser la ceinture', `Épingler en suivant les crans, la croisure de 3 cm dépasse au dos. Piquer à ${fmt(p.marge)} cm.`]);
  const cran = p.hautHanches < p.longueur - 2;
  e.push(['Poser la fermeture au dos', `${cran ? 'Du haut jusqu’au cran.' : 'Sur toute la hauteur du dos : prendre une fermeture séparable.'}${cran ? ` Fermer ensuite le milieu dos ${p.fente ? 'jusqu’au cran de fente' : 'jusqu’à l’ourlet'}.` : ''}`]);
  if (!robe) e.push(['Finir la ceinture', 'Plier sur la ligne, fermer les bouts, rabattre l’intérieur à la main ou dans le sillon. Poser le bouton ou l’agrafe.']);
  if (p.fente) e.push(['Finir la fente', 'Replier les bords de 4 cm, les fixer, et renforcer le haut par quelques points.']);
  e.push(['Faire l’ourlet', `Laisser pendre une nuit${p.evasement > 20 ? ', indispensable ici car le biais s’allonge' : ''}. Égaliser, replier ${fmt(p.ourlet)} cm et coudre.`]);
  return e;
}
