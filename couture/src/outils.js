// Calculs et repères de la boîte à outils. Aucune dépendance à l'écran.
import { fmt } from './jupe.js';

export const MATIERES = {
  popeline: { nom: 'Popeline de coton', aiguille: 'universelle 80', point: '2,5 mm', conseil: 'Laver avant de couper, repasser au fer chaud.', surfiler: true },
  oxford: { nom: 'Oxford', aiguille: 'universelle 80', point: '2,5 mm', conseil: 'Laver avant de couper. Se tient bien, facile à piquer.', surfiler: true },
  lin: { nom: 'Lin', aiguille: 'universelle 80 ou 90', point: '2,5 mm', conseil: 'Laver deux fois, il rétrécit. S’effiloche vite : surfiler tout de suite.', surfiler: true },
  viscose: { nom: 'Viscose fluide', aiguille: 'microtex 70', point: '2 à 2,5 mm', conseil: 'Glisse beaucoup : épingler dans les marges, couper à plat sur une seule épaisseur.', surfiler: true },
  crepe: { nom: 'Crêpe', aiguille: 'microtex 70', point: '2,5 mm', conseil: 'Repasser sur l’envers, à la pattemouille, sans appuyer.', surfiler: true },
  satin: { nom: 'Satin', aiguille: 'microtex 60 ou 70', point: '2 mm', conseil: 'Marque à chaque piqûre : épingler dans les marges, ne pas découdre. Le brillant change avec le sens.', surfiler: true },
  mousseline: { nom: 'Mousseline', aiguille: 'microtex 60', point: '2 mm', conseil: 'Papier de soie sous la couture, coutures anglaises. Transparente : prévoir un fond.', surfiler: true },
  gabardine: { nom: 'Gabardine', aiguille: 'universelle 90', point: '3 mm', conseil: 'Repasser à la pattemouille pour éviter de la lustrer.', surfiler: true },
  denim: { nom: 'Denim', aiguille: 'jeans 100', point: '3 mm', conseil: 'Laver deux fois : retrait et couleur. Aplatir les surépaisseurs.', surfiler: true },
  velours: { nom: 'Velours', aiguille: 'universelle 80 ou 90', point: '3 mm', conseil: 'Tout couper dans le même sens, ne pas écraser au fer.', surfiler: true },
  simili: { nom: 'Simili cuir', aiguille: 'cuir 90 ou 100', point: '3,5 à 4 mm', conseil: 'Pinces plutôt qu’épingles : les trous restent. Pas de fer direct.', surfiler: false },
  lainage: { nom: 'Lainage', aiguille: 'universelle 90', point: '3 mm', conseil: 'Décatir à la vapeur, repasser avec une pattemouille.', surfiler: true },
  flanelle: { nom: 'Flanelle', aiguille: 'universelle 80', point: '2,5 mm', conseil: 'Laver avant de couper, elle rétrécit.', surfiler: true },
  minky: { nom: 'Minky, peluche', aiguille: 'jersey 90', point: '3 mm, double entraînement', conseil: 'Couper à l’envers, poil vers le bas, sans entamer le poil. Beaucoup d’épingles : il glisse. Jamais de fer.', surfiler: false },
  tweed: { nom: 'Tweed', aiguille: 'universelle 90 ou 100', point: '3 mm', conseil: 'Tissage lâche : surfiler aussitôt coupé, thermocoller les pièces qui portent.', surfiler: true },
  jersey: { nom: 'Jersey', aiguille: 'jersey 80', point: 'zigzag étroit ou point extensible', conseil: 'Ne pas tirer en piquant. Ne s’effiloche pas.', surfiler: false },
  molleton: { nom: 'Molleton', aiguille: 'jersey 90', point: 'point extensible', conseil: 'Laver avant de couper. Ne pas tirer en piquant.', surfiler: false },
};
export const AUTRES_MATIERES = [
  { nom: 'Soie', aiguille: 'microtex 60 ou 70', point: '2 mm', conseil: 'Papier de soie sous la couture, épingles fines.' },
  { nom: 'Dentelle', aiguille: 'universelle 70', point: 'zigzag étroit', conseil: 'Suivre les motifs pour cacher les coutures.' },
  { nom: 'Cuir', aiguille: 'cuir 90 ou 100', point: '3,5 à 4 mm', conseil: 'Pinces plutôt qu’épingles : les trous restent.' },
];

/** Équivalences courantes ; elles varient d'une marque à l'autre. */
export const EQUIVALENCES = [34, 36, 38, 40, 42, 44, 46, 48].map((f) => ({ fr: f, de: f - 2, it: f + 4, uk: f - 28, us: f - 32 }));
export const EQUIVALENCES_HOMME = [44, 46, 48, 50, 52, 54, 56, 58].map((f, i) => ({ fr: f, uk: f - 10, col: 37 + i, lettre: ['XS', 'S', 'S', 'M', 'L', 'XL', 'XL', 'XXL'][i] }));

const cm = (v, d = 1) => `${fmt(v, d)} cm`;
const m = (v) => `${fmt(Math.ceil(v / 5) / 20, 2)} m`; // arrondi aux 5 cm supérieurs

export const OUTILS = [
  {
    id: 'cercle', nom: 'Jupe cercle', but: 'Les deux rayons à tracer sur le tissu.',
    champs: [['taille', 'Tour de taille', 72, 40, 160], ['longueur', 'Longueur', 55, 10, 120], ['ourlet', 'Ourlet', 1.5, 0, 6], ['part', 'Ampleur', '0.5', { 0.25: 'Quart de cercle', 0.5: 'Demi-cercle', 0.75: 'Trois quarts', 1: 'Cercle entier' }]],
    calcul({ taille, longueur, ourlet, part }) {
      const f = +part, r = taille / (2 * Math.PI * f), R = r + longueur + ourlet;
      return { resultats: [['Rayon de taille', cm(r)], ['Rayon du bas', cm(R)], ['Tour du bas', cm(2 * Math.PI * f * (r + longueur), 0)]],
        note: f === 1 ? `Il faut un carré de ${cm(2 * R, 0)} de côté, ou deux demi-cercles.` : f === 0.75 ? `Trois quarts de cercle : trois quartiers de ${cm(R, 0)} de côté.` : f === 0.5 ? `Il faut ${cm(2 * R, 0)} sur ${cm(R, 0)}.` : `Il faut un carré de ${cm(R, 0)} de côté.`,
        dessin: { type: 'cercle', r, R, f } };
    },
  },
  {
    id: 'plis', nom: 'Plis', but: 'La largeur de tissu à couper et le marquage.',
    champs: [['largeur', 'Largeur finie', 72, 5, 400], ['nombre', 'Nombre de plis', 12, 1, 120], ['profondeur', 'Profondeur d’un pli', 3, 0.5, 15], ['type', 'Type', 'plat', { plat: 'Plis plats', creux: 'Plis creux' }]],
    calcul({ largeur, nombre, profondeur, type }) {
      const n = Math.round(nombre), par = (type === 'creux' ? 4 : 2) * profondeur, pas = largeur / n, max = type === 'creux' ? pas / 2 : pas;
      return { resultats: [['Tissu à couper', cm(largeur + n * par)], ['Un pli tous les', cm(pas)], ['Tissu par pli', cm(par)]],
        note: profondeur > max + 1e-9 ? `Les plis se chevauchent : à ${n} plis, ne pas dépasser ${cm(max)} de profondeur.` : 'Ajouter les marges de couture sur les côtés.', alerte: profondeur > max + 1e-9,
        dessin: { type: 'plis', pas, profondeur, creux: type === 'creux' } };
    },
  },
  {
    id: 'fronces', nom: 'Fronces et volants', but: 'La longueur à couper et le nombre de lés.',
    champs: [['fini', 'Longueur une fois froncé', 143, 5, 2000], ['hauteur', 'Hauteur coupée du volant', 15, 1, 150], ['ratio', 'Effet', '1.5', { 1.3: 'Léger', 1.5: 'Normal', 2: 'Généreux', 2.5: 'Très froncé' }], ['laize', 'Largeur du tissu', 140, 50, 300]],
    calcul({ fini, hauteur, ratio, laize }) {
      const total = fini * ratio, utile = laize - 4, n = Math.ceil(total / utile - 1e-9);
      return { resultats: [['Longueur à froncer', cm(total, 0)], ['Lés à couper', String(n)], ['Tissu', m(n * hauteur)]], note: `Lés coupés d’une lisière à l’autre, 4 cm retirés pour les lisières et les marges.` };
    },
  },
  {
    id: 'boutons', nom: 'Boutonnières', but: 'La place de chaque bouton, à écart égal.',
    champs: [['longueur', 'Longueur de la patte', 60, 5, 200], ['nombre', 'Nombre de boutons', 6, 2, 40], ['haut', 'Premier bouton à', 1.5, 0, 30], ['bas', 'Dernier bouton à, depuis le bas', 8, 0, 60], ['diametre', 'Diamètre du bouton', 1.8, 0.5, 6], ['epaisseur', 'Épaisseur du bouton', 0.3, 0.1, 3]],
    calcul({ longueur, nombre, haut, bas, diametre, epaisseur }) {
      const n = Math.round(nombre), utile = longueur - haut - bas, e = utile / (n - 1), pos = Array.from({ length: n }, (_, i) => haut + e * i);
      if (utile <= 0) return { resultats: [], note: 'La patte est trop courte pour ces distances.', alerte: true };
      return { resultats: [['Écart entre boutons', cm(e, 2)], ['Boutonnière', cm(diametre + epaisseur)]], note: `Depuis le haut : ${pos.map((v) => fmt(v)).join(' · ')} cm.`,
        alerte: e < diametre, dessin: { type: 'boutons', longueur, pos, diametre } };
    },
  },
  {
    id: 'biais', nom: 'Biais maison', but: 'Le carré de tissu à couper pour un biais continu.',
    champs: [['longueur', 'Longueur de biais voulue', 200, 10, 3000], ['largeur', 'Largeur coupée', 4, 1, 15]],
    calcul({ longueur, largeur }) {
      const c = Math.ceil(Math.sqrt(longueur * largeur * 1.1));
      return { resultats: [['Carré à couper', `${c} × ${c} cm`], ['Biais plié en deux', cm(largeur / 2)], ['Biais plié en quatre', cm(largeur / 4)]], note: '10 % de perte comptés pour les raccords.' };
    },
  },
  {
    id: 'retrait', nom: 'Retrait au lavage', but: 'Mesurer un échantillon, puis savoir combien acheter.',
    champs: [['avant', 'Échantillon avant lavage', 20, 5, 200], ['apres', 'Échantillon après lavage', 19, 1, 200], ['besoin', 'Métrage nécessaire (cm)', 150, 5, 3000]],
    calcul({ avant, apres, besoin }) {
      const r = 1 - apres / avant;
      return { resultats: [['Retrait', `${fmt(r * 100)} %`], ['À acheter', m(besoin * Math.max(1, avant / apres))]], note: r < 0 ? 'L’échantillon s’est allongé : le mesurer à plat, sans tirer.' : 'Laver tout le tissu avant de couper.', alerte: r < 0 };
    },
  },
  {
    id: 'conversion', nom: 'Pouces et yards', but: 'Pour suivre un patron anglais ou américain.',
    champs: [['valeur', 'Valeur', 5, 0, 10000], ['unite', 'Unité', 'huitiemes', { huitiemes: 'Huitièmes de pouce', pouces: 'Pouces', yards: 'Yards', cm: 'Centimètres' }]],
    calcul({ valeur, unite }) {
      const c = valeur * { huitiemes: 0.3175, pouces: 2.54, yards: 91.44, cm: 1 }[unite];
      return { resultats: [['Centimètres', cm(c, 2)], ['Pouces', fmt(c / 2.54, 2)], ['Yards', fmt(c / 91.44, 2)]], note: 'Une marge de 5/8 de pouce vaut 1,6 cm.' };
    },
  },
];
