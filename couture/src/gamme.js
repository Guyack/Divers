// Fournitures et ordre de montage du vêtement en cours.
import { auPli, colDebout, court, fmt, jambes, manteau, sansPince, sansTaille, veste } from './jupe.js';
import { FENTE_COU } from './corsage.js';
import { planDeCoupe } from './coupe.js';
import { PLACE_SAC } from './details.js';
import { MATIERES } from './outils.js';
import { TISSUS } from './tissus.js';

const poignets = (p) => ['ballon', 'poignet'].includes(p.manche);
export const hauteurBraguette = (p) => Math.round(Math.min(18, p.montant - 7));
const zipVers = (l) => Math.ceil(l / 5) * 5;
const parTete = (p) => p.vetement === 'top' && p.ouverture !== 'devant';

export function longueurZip(patron) {
  const p = patron.params, dos = patron.demis.find((q) => q.zone !== 'jupe' && q.dos && q.yMilieu !== undefined);
  return zipVers((dos ? -dos.yMilieu : 0) + Math.min(p.hautHanches, p.longueur));
}

/** Tissu de doublure en 140 cm : les pièces principales, sans les détails. */
export const metrageDoublure = (patron) => planDeCoupe({ ceinture: false, pieces: patron.doublures.length ? patron.doublures : patron.principales }, 140)?.metrage ?? null;

export function fournitures(patron, plan, tissu, contraste = null) {
  const p = patron.params, m = MATIERES[tissu], l = [], devant = p.ouverture === 'devant';
  l.push(plan ? `${fmt(plan.metrage / 100, 2)} m de ${m.nom.toLowerCase()} en ${plan.laize} cm de large` : `${m.nom} : largeur de tissu à revoir`);
  if (contraste) l.push(`${fmt(contraste.metrage / 100, 2)} m du tissu contrasté en ${contraste.laize} cm de large`);
  if (p.doublure) { const d = metrageDoublure(patron); l.push(d ? `${fmt(d / 100, 2)} m de doublure en 140 cm de large` : 'Doublure : prévoir une grande largeur'); }
  if (manteau(p)) {
    const n = patron.boutons.length, v = veste(p), mm = v ? 20 : 25;
    l.push(p.boutonnage === 'croise' ? `${n} boutons de ${mm} mm, et un bouton plat de ${v ? 15 : 18} mm pour l’intérieur` : `${n} boutons de ${mm} mm`,
      `Entoilage thermocollant tissé : ${v ? '1' : '1,5'} m en 90 cm de large, pour les parementures, ${['sans', 'capuche'].includes(p.col) ? '' : 'le col, '}le haut des devants et les ourlets`,
      `Une paire d’épaulettes fines et deux bandes de ${v ? 'flanelle' : 'lainage'} de 4 × 25 cm pour soutenir les têtes de manche`, 'Ruban de coton de 1 cm : 1,5 m, pour les épaules et la cassure des revers',
      ...(patron.manche?.manchette?.length ? [`${2 * patron.manche.manchette.length} boutons de 15 mm pour les bas de manche`] : []),
      'Une bobine de fil assorti et du fil à boutonnière', `Aiguille ${m.aiguille}`, 'Toile à patron ou coton épais pour l’essai : essayez-la par-dessus ' + (v ? 'une chemise' : 'un pull'));
    return l;
  }
  if (p.vetement === 'sweat') {
    const cm = Math.ceil(((patron.bordcote ? 14 : 0) + (p.manche === 'cotes' ? 14 : 0) + (p.col === 'capuche' ? 0 : 6)) / 5) * 5;
    l.push(`Bord-côte : ${cm} cm en 140 cm de large, déjà compris dans le métrage si vous le coupez dans le même tissu`);
    if (p.col === 'capuche') l.push('1,4 m de cordon et deux œillets, avec deux ronds d’entoilage pour les renforcer');
    l.push('Ruban de coton de 1 cm : 50 cm, pour les épaules et l’encolure', 'Une bobine de fil assorti', 'Une aiguille jersey, et une aiguille double pour les surpiqûres', 'Un tissu de même élasticité pour l’essai');
    return l;
  }
  const petits = (colDebout(p) ? 1 : 0) + (p.manche === 'poignet' ? 2 : 0);
  if (devant) l.push(`${patron.boutons.length + petits} boutons de ${p.vetement === 'chemise' ? 11 : 15} mm${petits ? `, dont ${petits} pour ${colDebout(p) && p.manche === 'poignet' ? 'le col et les poignets' : colDebout(p) ? 'le col' : 'les poignets'}` : ''}`);
  else if (jambes(p.vetement)) l.push(`Fermeture à glissière de pantalon de ${hauteurBraguette(p)} cm`);
  else if (p.vetement === 'tshirt') l.push('Une aiguille double jersey pour les ourlets, si vous en avez une');
  else if (parTete(p)) l.push('Un petit bouton et une bride pour le dos');
  else l.push(`Fermeture à glissière de ${longueurZip(patron)} cm`);
  if (patron.ceinture) l.push(`Entoilage thermocollant : ${fmt(patron.chiffres.ceinture + 3, 0)} × ${fmt(p.ceinture * 2 + 3, 0)} cm pour la ceinture`, 'Un bouton ou une agrafe pour la ceinture');
  else if (p.vetement !== 'tshirt') {
    l.push(`Biais : ${fmt(Math.ceil((patron.biais + 12) / 10) / 10)} m pour ${p.manche === 'sans' ? 'l’encolure et les emmanchures' : 'l’encolure'}`);
    if (colDebout(p)) l.pop();
    if (!devant && !parTete(p)) l.push('Une petite agrafe pour le haut du dos');
  }
  if (devant) l.push('Entoilage thermocollant : deux bandes de la taille des pattes de boutonnage');
  if (p.col !== 'sans') l.push(`Entoilage ${colDebout(p) ? 'pour le col et le pied de col' : 'léger pour le dessus du col'}`);
  if (p.manche === 'poignet') l.push('Entoilage pour les deux poignets');
  l.push('Une bobine de fil assorti', `Aiguille ${m.aiguille}`, 'Toile à patron ou coton bon marché pour l’essai');
  return l;
}

export function etapes(patron, tissu) {
  const d = patron.decoupes.filter(Boolean), haut = (z) => z === 'corsage' || z === 'long';
  // Une pince avalée par une découpe ne se coud plus à part ; une pince tournée vers le haut se couche vers le milieu.
  const reste = (o) => patron.pieces.some((q) => (haut(o) ? /^corsage-/ : o === 'jupe' ? /^jupe-/ : /^(devant|dos)(~|$)/).test(q.id) && q.pinces.length);
  const e = etapesPinces(patron, tissu).flatMap(([t, s, ...x]) => {
    if (!/^Coudre les pinces(?! en losange)/.test(t)) return [[t, s, ...x]];
    const z = /poitrine|corsage/.test(t) ? 'corsage' : /pinces de la/.test(t) ? 'jupe' : 'jambe';
    if (d.length && !reste(z)) return [];
    const montee = z === 'corsage' && patron.demis.some((q) => haut(q.zone) && q.bords.some((b) => ['epaule', 'encolure'].includes(b.nom) && b.pinces?.some(Boolean)));
    return [[t, montee ? `${s} Une pince qui part de l’épaule ou de l’encolure se couche vers le milieu.` : s, ...x]];
  });
  if (!d.length) return e;
  const i = e.findLastIndex(([t]) => /pinces/.test(t)), noms = [...new Set(d.map((o) => `${{ jupe: patron.ceinture ? 'jupe' : 'bas', jambe: 'jambe', corsage: 'corsage', long: 'vêtement', manche: 'manches' }[o.zone]}${o.zone === 'manche' ? '' : o.dos ? ' dos' : ' devant'}`))], cache = d.some((o) => o.a.pince || o.b.pince);
  e.splice(i >= 0 ? i + 1 : e[1]?.[0] === 'Entoiler' ? 2 : 1, 0, ['Assembler les découpes', `Recomposer chaque pièce avant de fermer les côtés : ${noms.join(', ')}. Épingler endroit contre endroit, cran sur cran, en commençant par les bouts, piquer${MATIERES[tissu].surfiler ? ', surfiler' : ''} et ouvrir ou coucher la couture au fer.${cache ? ' Les pinces prises dans une découpe se ferment avec elle ; dans une courbe creuse, cranter la marge.' : ''}`]);
  return e;
}

function etapesPinces(patron, tissu) {
  const e = etapesDe(patron, tissu), l = patron.demis.flatMap((d) => d.losanges ?? []), i = e.findIndex(([t]) => /pinces/.test(t)), apres = i >= 0 ? i + 1 : e[1]?.[0] === 'Entoiler' ? 2 : 1;
  if (!l.length) return e;
  const forte = l.some((o) => o.droite[0] - o.gauche[0] > 2.5);
  e.splice(apres, 0, ['Coudre les pinces en losange', `Reporter le losange au fil de bâti. Plier la pièce sur la ligne du milieu, endroit contre endroit, piquer d’une pointe à l’autre et nouer les fils aux deux bouts.${forte ? ' Donner un coup de ciseaux au plus large, à 0,5 cm de la piqûre, pour que la pince se couche à plat.' : ''} Coucher vers le milieu au fer.${patron.params.doublure ? ' Coudre les mêmes dans la doublure.' : ''}`]);
  return e;
}

function etapesDe(patron, tissu) {
  if (jambes(patron.params.vetement)) return etapesPantalon(patron, tissu);
  if (patron.params.vetement === 'tshirt') return etapesTshirt(patron, tissu);
  if (patron.params.vetement === 'sweat') return etapesSweat(patron, tissu);
  if (manteau(patron.params)) return etapesManteau(patron, tissu);
  const p = patron.params, m = MATIERES[tissu], jupe = patron.ceinture, long = sansTaille(p.vetement), devant = p.ouverture === 'devant', manches = p.manche !== 'sans';
  const bas = p.vetement === 'haut' ? 'basque' : 'jupe', mg = `${fmt(p.marge)} cm`;
  const pinces = (z) => patron.demis.filter((q) => q.zone === z).some((q) => q.bords.some((b) => (b.pinces ?? []).some(Boolean)));
  const homme = p.genre === 'homme', e = [], dire = (t, d) => e.push([t, d]);
  dire('Préparer', `Laver et repasser le tissu avant de couper. Couper les pièces, reporter les crans et les pinces.${m.surfiler ? ' Surfiler les bords.' : ''}`);
  if (jupe) dire('Entoiler la ceinture', 'Coller l’entoilage sur l’envers, puis marquer la pliure au fer.');
  if (devant) dire('Préparer les pattes de boutonnage', 'Entoiler les deux bandes, les plier en deux dans la longueur, envers contre envers, et marquer au fer.');
  if (!jupe && !(long && sansPince(p))) dire(long ? 'Coudre les pinces de poitrine' : 'Coudre les pinces du corsage', `Piquer du bord vers la pointe et nouer les fils. Coucher les pinces de poitrine vers le bas${long ? '' : ', les pinces de taille vers le milieu'}.`);
  if (p.vetement === 'chemise' && p.poches === 'plaquees') dire('Poser la poche de poitrine', 'Replier le haut de 3 cm et surpiquer, rentrer les autres bords au fer. La placer sur le devant gauche aux mesures notées sur la pièce, surpiquer le tour.');
  else if (long && p.poches === 'plaquees') poser();
  function poser() { dire('Poser les poches plaquées', 'Replier le haut de 3 cm et surpiquer, rentrer les autres bords au fer. Placer aux mesures notées sur la pièce, surpiquer le tour et renforcer les angles.'); }
  const sacs = () => dire('Placer les sacs de poche', `Piquer chaque sac sur une marge de côté, endroit contre endroit, le haut du sac à ${PLACE_SAC} cm sous la taille. Au moment de fermer les côtés, laisser ouvert entre les crans et piquer le tour des sacs.`);
  if (long && p.poches === 'couture') sacs();
  if (long && !auPli(p, true)) dire('Fermer le milieu dos', parTete(p) ? `Du cran jusqu’à l’ourlet. Au-dessus, sur ${FENTE_COU} cm, replier et surpiquer les bords.` : `Du cran des hanches ${p.fente ? 'au cran de fente' : 'à l’ourlet'}. Le haut attend la fermeture.`);
  const dos2 = patron.empiecement;
  if (dos2) dire('Monter l’empiècement', `${dos2.pli ? 'Former le pli creux : amener les deux crans du haut du dos l’un contre l’autre au milieu, aplatir le dessous de part et d’autre et bâtir. ' : ''}Prendre le bas du dos entre les deux empiècements, endroit contre endroit, et piquer à ${mg}. Rabattre vers le haut et surpiquer.${dos2.avance ? ' Piquer l’empiècement intérieur sur les devants, puis rabattre celui du dessus, rentré à la marge, et le surpiquer : toutes les coutures sont enfermées.' : ''}`);
  if (!jupe) {
    if (dos2?.avance) dire('Fermer les côtés', `Endroit contre endroit, à ${mg}. Ouvrir les coutures au fer.`);
    else dire(`Fermer les épaules et les côtés${long ? '' : ' du corsage'}`, `Endroit contre endroit, à ${mg}. Ouvrir les coutures au fer.`);
    if (p.col === 'claudine') dire('Monter le col', `Assembler dessus et dessous sur le bord extérieur à 0,7 cm, cranter, retourner, repasser. Bâtir le col sur l’endroit de l’encolure, ${auPli(p, true) ? 'milieu dos sur milieu dos' : 'les deux moitiés se rejoignent au milieu devant'}.`);
    if (!(devant && p.manche !== 'sans') && !colDebout(p)) dire(manches ? 'Finir l’encolure' : 'Finir l’encolure et les emmanchures', 'Poser le biais endroit contre endroit, cranter les arrondis, retourner sur l’envers et surpiquer.');
    if (manches) {
      const b = p.manche === 'ballon';
      if (p.manche === 'poignet') dire('Préparer le bas des manches', 'Ouvrir une fente de 10 cm côté dos et la border d’une bande de biais ou d’une patte.');
      dire(b ? 'Froncer et fermer les manches' : 'Fermer les manches', b ? 'Passer deux fils de fronce sur la tête, entre les crans, et deux sur le bas. Fermer le dessous.' : 'Soutenir la tête avec un fil de fronce entre les crans, sans faire de plis. Fermer le dessous de bras.');
      dire('Monter les manches', (dos2?.avance ? 'Cran du haut sur le cran d’épaule de l’empiècement' : 'Cran du haut sur l’épaule') + ', un cran devant, deux crans dos, coutures de dessous l’une sur l’autre. Répartir l’ampleur et piquer côté manche.');
      if (b) dire('Poser les bracelets', 'Fermer chaque bracelet en rond, resserrer le bas de la manche dessus, piquer, plier en deux et rabattre à l’intérieur.');
      if (p.manche === 'poignet') dire('Poser les poignets', 'Entoiler, plier endroit contre endroit et fermer les bouts, retourner. Froncer ou plisser le bas de la manche à la largeur du poignet, piquer, rabattre l’intérieur et surpiquer.');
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
    dire('Poser les pattes de boutonnage', `Piquer une bande sur chaque bord devant, à ${mg}, rabattre et surpiquer. La patte ${homme ? 'gauche recouvre la droite' : 'droite recouvre la gauche'}.`);
    if (colDebout(p)) dire(p.col === 'chemise' ? 'Monter le col chemise' : 'Monter le col officier', `${p.col === 'chemise' ? 'Assembler les deux tombants sur le bord extérieur, retourner, surpiquer. Prendre le tombant entre les deux pieds de col et piquer le haut.' : 'Assembler les deux pieds de col par le haut et les bouts, cranter, retourner.'} Piquer le pied extérieur sur l’encolure, milieu dos sur milieu dos, bouts au ras des pattes, puis rabattre l’intérieur et surpiquer.`);
    else if (!jupe && manches) dire('Finir l’encolure', 'Poser le biais jusqu’au bord des pattes, cranter les arrondis, retourner sur l’envers et surpiquer.');
    if (jupe) dire('Poser la ceinture', `Épingler en suivant les crans, bouts au ras des pattes. Piquer à ${mg}.`);
  } else if (!parTete(p)) {
    const cran = p.hautHanches < p.longueur - 2;
    dire('Poser la fermeture au dos', `${cran ? 'Du haut jusqu’au cran.' : 'Sur toute la hauteur du dos : prendre une fermeture séparable.'}${cran && !long ? ` Fermer ensuite le milieu dos ${p.fente ? 'jusqu’au cran de fente' : 'jusqu’au bas'}.` : ''}`);
  } else dire('Fermer le haut du dos', 'Coudre la bride d’un côté, le bouton de l’autre.');
  if (jupe) dire('Finir la ceinture', 'Plier sur la ligne, fermer les bouts, rabattre l’intérieur à la main ou dans le sillon. Poser le bouton ou l’agrafe.');
  if (devant) dire('Boutonnières et boutons', `${patron.boutons.length} boutonnières verticales au milieu de la patte ${homme ? 'gauche' : 'droite'}, environ tous les ${court(p.vetement) ? '8' : '9'} cm. Un bouton tombe à la taille.${colDebout(p) ? ' Une boutonnière horizontale au pied de col.' : ''}${p.manche === 'poignet' ? ' Une à chaque poignet.' : ''}`);
  if (patron.lien) dire('Faire la ceinture et les passants', 'Joindre les deux moitiés au milieu dos. Plier dans la longueur, endroit contre endroit, piquer en laissant 10 cm ouverts, couper les angles, retourner, repasser, fermer à la main. Coudre chaque passant en tube et le fixer sur la couture de côté, à cheval sur la taille.');
  if (p.fente) dire('Finir la fente', 'Replier les bords de 4 cm, les fixer, et renforcer le haut par quelques points.');
  dire(manches && !poignets(p) ? 'Faire les ourlets' : 'Faire l’ourlet', p.pan !== 'droit' ? `Égaliser le bas, puis ${p.pan === 'arrondi' ? 'passer un fil de fronce à 0,5 cm du bord dans les arrondis pour les résorber, replier deux fois 0,5 cm au fer et surpiquer.' : 'cranter l’angle des pointes, replier 1 cm et coudre à la main ou surpiquer.'}${manches && !poignets(p) ? ' Aux manches, replier 2,5 cm.' : ''}` : `Laisser pendre une nuit${p.evasement > 20 && p.bas !== 'fronce' ? ', indispensable ici car le biais s’allonge' : ''}. Égaliser, replier ${fmt(p.volant ? Math.min(2, p.ourlet) : p.ourlet)} cm et coudre.${manches && !poignets(p) ? ' Aux manches, replier 2,5 cm.' : ''}`);
  return e;
}

function etapesPantalon(patron, tissu) {
  const p = patron.params, mg = `${fmt(p.marge)} cm`, nom = p.vetement === 'short' ? 'short' : 'pantalon', h = hauteurBraguette(p), gauche = p.genre === 'homme', e = [], dire = (t, d) => e.push([t, d]);
  dire('Préparer', `Laver et repasser le tissu avant de couper. Couper les pièces, reporter les crans et les pinces.${MATIERES[tissu].surfiler ? ' Surfiler les bords.' : ''}`);
  dire('Entoiler', 'Coller l’entoilage sur l’envers de la ceinture et de la parementure de braguette. Marquer la pliure de la ceinture au fer.');
  if (patron.demis.some((q) => q.pinces.some(Boolean))) dire('Coudre les pinces', 'Piquer du bord vers la pointe, nouer les fils, coucher vers le milieu.');
  if (p.poches === 'plaquees') dire('Poser les poches au dos', 'Replier le haut de 3 cm et surpiquer, rentrer les autres bords au fer. Placer aux mesures notées sur la pièce, surpiquer le tour et renforcer les angles.');
  if (p.poches === 'couture') dire('Placer les sacs de poche', `Piquer chaque sac sur une marge de côté, le haut du sac à ${PLACE_SAC} cm sous la taille. Au moment de fermer les côtés, laisser ouvert entre les crans et piquer le tour des sacs.`);
  dire('Commencer la fourche devant', 'Assembler les deux devants endroit contre endroit, du cran de braguette jusqu’à 3 cm de l’entrejambe.');
  dire('Monter la braguette', `Piquer la parementure sur le devant ${gauche ? 'gauche' : 'droit'}, retourner, repasser. Plier la sous-patte en deux, piquer la fermeture de ${h} cm dessus, puis l’ensemble sur l’autre devant. Fermer, fixer l’autre ruban sur la parementure et surpiquer l’arrondi.`);
  dire('Fermer les côtés', `Endroit contre endroit, à ${mg}, en faisant coïncider les crans de hanches${p.vetement === 'pantalon' ? ' et de genoux' : ''}. Ouvrir au fer.`);
  dire('Fermer l’entrejambe', 'Une couture par jambe, de l’ourlet vers la fourche.');
  dire('Fermer la fourche', 'Glisser une jambe dans l’autre, endroit contre endroit. Piquer du devant jusqu’à la taille dos, deux fois l’une sur l’autre dans la courbe.');
  dire('Poser la ceinture', `Épingler en suivant les crans, la croisure de 3 cm dépasse côté sous-patte. Piquer à ${mg}, plier, fermer les bouts, rabattre l’intérieur. Poser le bouton.`);
  dire('Faire les ourlets', `Essayer le ${nom} avec les chaussures prévues. Replier ${fmt(p.ourlet)} cm et coudre.`);
  return e;
}

function etapesTshirt(patron, tissu) {
  const p = patron.params, e = [], dire = (t, d) => e.push([t, d]);
  dire('Préparer', `Laver le tissu avant de couper. Couper les pièces sans l’étirer, reporter les crans.${TISSUS[tissu].etire ? '' : ' Attention : ce t-shirt n’a pas d’ouverture, il lui faut un tissu extensible comme le jersey ou le molleton.'}`);
  if (p.poches === 'plaquees') dire('Poser la poche', 'Replier le haut de 3 cm et surpiquer, rentrer les autres bords au fer. La placer sur le devant gauche aux mesures notées sur la pièce.');
  dire('Fermer les épaules', 'Au point extensible ou à la surjeteuse, avec un ruban dans la couture pour qu’elle ne s’allonge pas.');
  dire('Poser la bande d’encolure', 'Fermer la bande en rond, la plier en deux dans la longueur, envers contre envers. Marquer les quarts de la bande et de l’encolure, les faire coïncider et piquer en étirant seulement la bande.');
  if (p.manche !== 'sans') {
    dire('Monter les manches à plat', 'Cran du haut sur l’épaule, un cran devant, deux crans dos. Piquer sans tirer.');
    dire('Fermer côtés et dessous de bras', 'Une seule couture, de l’ourlet du corps au bas de la manche.');
    if (poignets(p)) dire('Poser les poignets', 'Fermer chaque poignet en rond, le plier en deux, répartir le bas de la manche dessus et piquer.');
  } else dire('Fermer les côtés', 'Puis border les emmanchures d’une bande, comme l’encolure.');
  dire('Faire les ourlets', `Replier ${fmt(p.ourlet)} cm en bas${p.manche !== 'sans' && !poignets(p) ? ' et 2,5 cm aux manches' : ''}, piquer à l’aiguille double ou au point extensible.`);
  return e;
}

function etapesSweat(patron, tissu) {
  const p = patron.params, capuche = p.col === 'capuche', e = [], dire = (t, d) => e.push([t, d]);
  dire('Préparer', `Laver le tissu et le bord-côte avant de couper. Couper les pièces sans les étirer, reporter les crans.${TISSUS[tissu].etire ? '' : ' Attention : ce sweat s’enfile par la tête, il lui faut un tissu extensible comme le molleton.'} Toutes les coutures se font au point extensible ou à la surjeteuse.`);
  if (p.poches === 'kangourou') dire('Poser la poche kangourou', 'Replier les deux ouvertures de 2 cm et les surpiquer, puis rentrer le haut et les petits côtés. Placer milieu sur milieu, le bas au ras du devant, surpiquer le haut et les petits côtés. Renforcer les angles des ouvertures.');
  dire('Fermer les épaules', 'Avec un ruban de coton dans la couture pour qu’elle ne s’allonge pas.');
  if (capuche) {
    dire('Assembler la capuche', 'Renforcer deux ronds à 2 cm du bord du visage, à 3 cm du bas, et y poser les œillets. Piquer les deux moitiés endroit contre endroit par l’arrière. Replier 3 cm sur le bord du visage et surpiquer à 2,5 cm : c’est la coulisse.');
    dire('Monter la capuche', 'Endroit contre endroit, la couture de la capuche sur le milieu dos, les crans aux épaules, les deux bords au milieu devant. Piquer, cacher la couture du dos sous le ruban de coton, passer le cordon.');
  } else dire('Poser la bande d’encolure', 'Fermer la bande en rond, la plier en deux dans la longueur, envers contre envers. Marquer les quarts, les faire coïncider et piquer en étirant seulement la bande.');
  if (p.manche !== 'sans') {
    dire('Monter les manches à plat', 'Cran du haut sur l’épaule, un cran devant, deux crans dos. Piquer sans tirer.');
    dire('Fermer côtés et dessous de bras', 'Une seule couture, du bas du corps au bas de la manche.');
  } else dire('Fermer les côtés', 'Puis border les emmanchures d’une bande, comme une encolure.');
  if (p.manche === 'cotes') dire('Poser les poignets', 'Fermer chaque poignet en rond, le plier en deux envers contre envers. Marquer les quarts du poignet et de la manche, piquer en étirant seulement le poignet.');
  dire('Poser le bord-côte du bas', 'Fermer en rond, plier en deux envers contre envers. Couture sur un côté, quarts sur les milieux et l’autre côté, piquer en étirant seulement le bord-côte. Surpiquer à l’aiguille double pour coucher la marge.');
  if (p.manche !== 'cotes' && p.manche !== 'sans') dire('Faire les ourlets de manche', 'Replier 2,5 cm et piquer à l’aiguille double ou au point extensible.');
  return e;
}

function etapesManteau(patron, tissu) {
  const p = patron.params, mg = `${fmt(p.marge)} cm`, revers = p.col === 'tailleur', croise = p.boutonnage === 'croise', dessus = p.genre === 'homme' ? 'gauche' : 'droit', e = [], dire = (t, d) => e.push([t, d]);
  dire('Préparer', `Passer le tissu à la vapeur avant de couper : une laine rétrécit. Couper tout dans le même sens s’il a du poil. Reporter les crans, le milieu devant${revers ? ', la cassure des revers' : ''} et la place des boutons au fil de bâti.${MATIERES[tissu].surfiler ? ' Surfiler les bords.' : ''}`);
  dire('Entoiler', `Coller l’entoilage sur les parementures${['sans', 'capuche'].includes(p.col) ? '' : ', le col'}, le haut des devants, le haut du dos et les ourlets. ${revers ? 'Poser un ruban de coton juste derrière la cassure, en le tirant de 0,5 cm : le revers se rabattra tout seul.' : 'Poser un ruban de coton sur les épaules du dos pour qu’elles ne s’allongent pas.'}`);
  if (!sansPince(p)) dire('Coudre les pinces de poitrine', 'Piquer du bord vers la pointe et nouer les fils. Dans un tissu épais, fendre la pince jusqu’à 2 cm de la pointe et l’ouvrir au fer.');
  if (p.poches === 'plaquees') dire('Poser les poches plaquées', 'Doubler chaque poche, replier le haut de 3 cm, rentrer les bords au fer. Placer aux mesures notées sur la pièce, coudre à la main par-dessous ou surpiquer.');
  if (p.poches === 'rabat') dire('Monter les poches à rabat', 'Coudre les rabats deux par deux sur trois côtés, retourner, repasser. Piquer le passepoil à la place notée sur la pièce, fendre, retourner, glisser le rabat dans l’ouverture, puis assembler les sacs sur l’envers. À faire d’abord sur une chute.');
  if (p.poches === 'couture') dire('Placer les sacs de poche', `Piquer chaque sac sur une marge de côté, le haut du sac à ${PLACE_SAC} cm sous la taille. Au moment de fermer les côtés, laisser ouvert entre les crans et piquer le tour des sacs.`);
  dire('Fermer le milieu dos', p.fente ? `De l’encolure au cran de fente, à ${fmt(p.margeDos)} cm. Coucher les deux bords de la fente du même côté et fixer le haut en biais.` : `De l’encolure à l’ourlet, à ${fmt(p.margeDos)} cm. Ouvrir au fer.`);
  dire('Fermer les épaules et les côtés', `Endroit contre endroit, à ${mg}. Ouvrir les coutures à la vapeur, avec un bloc de bois pour bien les aplatir.`);
  if (revers) dire('Monter le dessous de col', 'Le piquer sur l’encolure, milieu dos sur milieu dos, cran sur la couture d’épaule, jusqu’au point où le revers commence. Cranter l’encolure dans l’angle.');
  if (p.col === 'claudine') dire('Préparer le col', 'Assembler dessus et dessous sur le bord extérieur à 0,7 cm, cranter, retourner, repasser. Bâtir sur l’encolure, les deux moitiés se rejoignent au milieu devant.');
  if (colDebout(p)) dire('Préparer le col', `${p.col === 'chemise' ? 'Assembler les deux tombants, retourner, les prendre entre les deux pieds de col.' : 'Assembler les deux pieds de col par le haut et les bouts, cranter, retourner.'} Bâtir le pied extérieur sur l’encolure ; les bouts se rejoignent au milieu devant.`);
  if (p.col === 'capuche') dire('Préparer la capuche', 'Assembler les deux moitiés du dessus par l’arrière, cranter la courbe, ouvrir au fer. Faire de même pour la doublure, puis les coudre ensemble sur le bord du visage et retourner. Bâtir sur l’encolure, couture sur le milieu dos, crans aux épaules ; les bords se rejoignent au milieu devant.');
  dire('Assembler les parementures', `Fermer les épaules des parementures devant et dos.${revers ? ' Piquer le dessus de col sur leur encolure, comme le dessous.' : ''}`);
  dire(revers ? 'Coudre col, revers et bords devant' : 'Coudre la parementure', `${revers ? 'Endroit contre endroit, piquer le tour du col d’un cran à l’autre, puis chaque revers et bord devant du cran à l’ourlet. S’arrêter exactement au cran.' : `Endroit contre endroit, piquer l’encolure et les bords devant, ${p.col === 'sans' ? 'd’un ourlet à l’autre' : p.col === 'capuche' ? 'la capuche prise entre les deux' : 'le col pris entre les deux'}.`} Dégarnir les marges en escalier, cranter, retourner et repasser${revers ? ' en roulant la couture vers l’envers : sous le revers en haut, à l’intérieur en bas' : ''}.`);
  dire('Fermer et monter les manches', (patron.manche.sous ? 'Assembler dessus et dessous, d’abord la couture devant : étirer le dessus au fer, au creux du coude, pour que les crans se rejoignent. Fermer ensuite la couture dos en soutenant le dessus entre les crans du coude. Ouvrir les coutures à la vapeur. ' : 'Fermer le dessous de bras. ') + 'Soutenir la tête avec deux fils de fronce, la réduire à la vapeur, sans pli. Cran du haut sur l’épaule, un cran devant, deux crans dos. Coudre ensuite la bande de lainage dans la marge de la tête, puis l’épaulette.');
  dire('Faire les ourlets', `Laisser pendre une nuit. Replier ${fmt(p.ourlet)} cm en bas et 4 cm aux manches, fixer à la main sur l’entoilage.`);
  if (p.doublure) {
    dire('Assembler la doublure', `Mêmes coutures que ${veste(p) ? 'la veste' : 'le manteau'}${!sansPince(p) ? ', pinces comprises' : ''}. Plier 2 cm au milieu dos sur toute la hauteur et ne fixer ce pli qu’en haut : il laisse bouger les épaules. Laisser une ouverture de 25 cm dans une manche.`);
    dire('Monter la doublure', 'La piquer sur le bord intérieur des parementures, endroit contre endroit, en s’arrêtant à 8 cm de l’ourlet. Fixer les marges d’emmanchure ensemble aux épaules et sous les bras. Glisser les manches, coudre les bas de manche et l’ourlet : la doublure s’arrête 2 cm plus haut. Retourner par la manche et refermer.');
  } else dire('Finir l’intérieur', 'Border d’un biais les marges et le bord des parementures, puis fixer les parementures aux épaules à la main.');
  dire('Boutonnières et boutons', croise ? `Boutonnières horizontales sur le devant ${dessus}, au bord. Coudre l’autre rang en décor, et un bouton plat à l’intérieur pour tenir le devant du dessous.` : `${patron.boutons.length} boutonnières horizontales sur le devant ${dessus}, partant 0,3 cm au-delà du milieu vers le bord. Coudre les boutons avec une tige de l’épaisseur du tissu.`);
  if (patron.manche.manchette?.length) dire('Boutons des manches', `${patron.manche.manchette.length} petits boutons à chaque bas de manche, le long de la couture dos, cousus en décor à travers le dessus seulement.`);
  if (patron.lien) dire('Faire la ceinture et les passants', 'Joindre les deux moitiés au milieu dos. Plier dans la longueur, endroit contre endroit, piquer en laissant 10 cm ouverts, couper les angles, retourner, repasser, fermer à la main. Coudre chaque passant en tube et le fixer sur la couture de côté, à cheval sur la taille.');
  dire('Dernier coup de fer', 'À la vapeur avec une pattemouille, sans appuyer. Laisser sécher sur un cintre large.');
  return e;
}
