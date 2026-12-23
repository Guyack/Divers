// Retouches après essayage : ce qu'on voit sur la toile, et ce que l'atelier corrige dans le tracé.
// Chaque valeur est en cm, mesurée sur la toile en pinçant le pli ou en ouvrant ce qui tire.
import { enBas, jambes, sansPince, sansTaille } from './jupe.js';

const haut = (p) => !enBas(p.vetement), taille = (p) => !sansTaille(p.vetement), lisse = (p) => taille(p) && (jambes(p.vetement) || p.bas !== 'fronce');
const manches = (p) => haut(p) && p.manche !== 'sans';

export const ZONES = { epaules: 'Épaules et encolure', buste: 'Poitrine, dos et emmanchures', bas: 'Taille et hanches', fourche: 'Fourche' };

/**
 * cm : [valeur proposée, maximum]. mesure : comment trouver la valeur sur la toile. fait : ce qui change.
 * contre : la retouche opposée, qu'elle remplace. vue, plis : petit croquis du défaut.
 */
export const RETOUCHES = {
  tombantes: { zone: 'epaules', nom: 'Des plis en biais partent du cou vers l’aisselle', cause: 'Épaules tombantes', cm: [1, 2.5], si: haut, contre: ['carrees'],
    mesure: 'Épinglez le trop-plein au bout de l’épaule : sa hauteur.', fait: 'Le bout de l’épaule et l’emmanchure descendent.', vue: 'devant', plis: 'M15 9L9 19M17 11L11 23M29 9L35 19M27 11L33 23' },
  carrees: { zone: 'epaules', nom: 'Un bourrelet se forme à la base du cou, le bout de l’épaule tire', cause: 'Épaules hautes', cm: [1, 2], si: haut, contre: ['tombantes'],
    mesure: 'Décousez l’épaule : l’écart qui s’ouvre au bout.', fait: 'Le bout de l’épaule et l’emmanchure remontent.', vue: 'dos', plis: 'M13 9Q22 14 31 9M15 13Q22 17 29 13' },
  longue: { zone: 'epaules', nom: 'La couture d’épaule tombe sur le bras', cause: 'Épaule trop longue', cm: [1, 3], si: haut, contre: ['courte'],
    mesure: 'De la couture à l’os du bout de l’épaule.', fait: 'La couture d’épaule raccourcit, l’emmanchure rentre.', vue: 'devant', plis: 'M4 12L8 20M40 12L36 20M7 8L1 11M37 8L43 11' },
  courte: { zone: 'epaules', nom: 'L’emmanchure mord sur l’épaule et tire vers le cou', cause: 'Épaule trop courte', cm: [1, 3], si: haut, contre: ['longue'],
    mesure: 'De la couture à l’os du bout de l’épaule.', fait: 'La couture d’épaule s’allonge, l’emmanchure s’écarte.', vue: 'devant', plis: 'M8 13H15M9 16H15M36 13H29M35 16H29' },
  dosRond: { zone: 'epaules', nom: 'Le dos remonte et l’encolure recule', cause: 'Dos rond', cm: [1, 2.5], si: haut,
    mesure: 'Coupez la toile à hauteur des omoplates : l’écart qui s’ouvre.', fait: 'Le dos s’allonge au-dessus de l’emmanchure.', vue: 'dos', plis: 'M12 15H32M12 18H32M22 13V8M20 10L22 8L24 10' },
  encolure: { zone: 'epaules', nom: 'L’encolure devant bâille', cause: 'Trop de longueur à l’encolure', cm: [1, 3], si: (p) => haut(p) && !sansPince(p),
    mesure: 'Pincez l’encolure à plat sur la peau : la largeur du pli entier, d’un seul côté.', fait: 'L’excédent passe de l’encolure à la pince de poitrine.', vue: 'devant', plis: 'M19 11L20 18M25 11L24 18M16 7L18 14M28 7L26 14' },

  poitrine: { zone: 'buste', nom: 'Des plis en étoile tirent autour de la poitrine', cause: 'Poitrine forte', cm: [2, 8], si: haut,
    mesure: 'Fendez la toile à la verticale : la largeur ouverte, des deux côtés réunis.', fait: 'Le devant s’élargit ; avec une pince de poitrine, il s’allonge et la pince se creuse.', vue: 'devant', plis: 'M22 22L12 17M22 22L32 17M22 22L12 27M22 22L32 27M12 22H32' },
  carrure: { zone: 'buste', nom: 'Le dos tire entre les épaules quand les bras avancent', cause: 'Dos large', cm: [1, 4], si: haut,
    mesure: 'Bras en avant, fendez le milieu dos : la largeur ouverte.', fait: 'Le dos s’élargit entre les emmanchures.', vue: 'dos', plis: 'M11 16H33M11 20H33M12 24H32' },
  emmHaute: { zone: 'buste', nom: 'L’emmanchure scie sous le bras', cause: 'Emmanchure trop haute', cm: [1, 3], si: haut, contre: ['emmBasse'],
    mesure: 'Crantez sous le bras jusqu’à ne plus être gêné·e : la profondeur du cran.', fait: 'Le dessous de bras descend, la manche suit.', vue: 'devant', plis: 'M8 20L14 21M9 23L14 24M36 20L30 21M35 23L30 24' },
  emmBasse: { zone: 'buste', nom: 'Tout le vêtement monte quand un bras se lève', cause: 'Emmanchure trop basse', cm: [1, 2.5], si: haut, contre: ['emmHaute'],
    mesure: 'De l’aisselle au bas de l’emmanchure, moins 2 cm.', fait: 'Le dessous de bras remonte, la manche suit.', vue: 'devant', plis: 'M8 34V24M6 27L8 24L10 27M36 34V24M34 27L36 24L38 27' },
  bras: { zone: 'buste', nom: 'La manche serre le haut du bras', cause: 'Bras forts', cm: [2, 6], si: manches,
    mesure: 'Fendez la manche dans la longueur : la largeur ouverte.', fait: 'La manche s’élargit et sa tête s’aplatit, l’emmanchure ne change pas.', vue: 'manche', plis: 'M10 20H34M10 25H33M11 30H33' },

  cambrure: { zone: 'bas', nom: 'Un pli en travers se forme au creux des reins', cause: 'Dos cambré', cm: [1, 2.5], si: lisse, contre: ['fesses'],
    mesure: 'Épinglez le pli au milieu dos : sa hauteur totale.', fait: 'La taille se creuse au milieu dos.', vue: 'jupeDos', plis: 'M14 14Q22 18 30 14M13 18Q22 22 31 18' },
  fesses: { zone: 'bas', nom: 'L’ourlet remonte derrière', cause: 'Fesses rebondies', cm: [1, 2.5], si: lisse, contre: ['cambrure'],
    mesure: 'La hauteur qui manque à l’ourlet, au milieu dos.', fait: 'La taille remonte au milieu dos.', vue: 'jupeDos', plis: 'M8 46Q22 36 36 46M22 34V26M20 29L22 26L24 29' },
  ventre: { zone: 'bas', nom: 'L’ourlet remonte devant', cause: 'Ventre rond', cm: [1, 2.5], si: lisse,
    mesure: 'La hauteur qui manque à l’ourlet, au milieu devant.', fait: 'La taille remonte au milieu devant.', vue: 'jupe', plis: 'M8 46Q22 36 36 46M22 34V26M20 29L22 26L24 29' },
  baille: { zone: 'bas', nom: 'La taille bâille dans le dos', cause: 'Taille creuse derrière', cm: [2, 6], si: taille,
    mesure: 'Pincez la taille au milieu dos : la largeur totale retirée.', fait: 'La taille se resserre au dos seulement.', vue: 'jupeDos', plis: 'M19 5L21 14M25 5L23 14M17 6L18 11M27 6L26 11' },
  serre: { zone: 'bas', nom: 'La taille serre', cause: 'Tour de taille trop court', cm: [2, 8], si: taille,
    mesure: 'Ouvrez la taille : l’écart entre les deux bords.', fait: 'La taille s’élargit tout autour.', vue: 'jupe', plis: 'M12 8H32M13 12H31M13 16H31' },
  hanches: { zone: 'bas', nom: 'Des plis en travers tirent aux hanches', cause: 'Hanches fortes', cm: [2, 8], si: () => true,
    mesure: 'Ouvrez les côtés : la largeur gagnée, des deux côtés réunis.', fait: 'Les hanches s’élargissent aux côtés.', vue: 'jupe', plis: 'M11 20Q22 24 33 20M10 25H34M10 30Q22 26 34 30' },

  sourire: { zone: 'fourche', nom: 'Des plis en sourire partent de l’entrejambe', cause: 'Fourche trop courte', cm: [1.5, 4], si: (p) => jambes(p.vetement), contre: ['plates'],
    mesure: 'Ouvrez l’entrejambe : la largeur qui manque, devant et dos réunis.', fait: 'Les pointes de fourche s’allongent, surtout au dos.', vue: 'pantalon', plis: 'M22 22L12 17M22 22L32 17M21 24L12 22M23 24L32 22' },
  haute: { zone: 'fourche', nom: 'La fourche remonte et gêne assis', cause: 'Montant trop court', cm: [1, 4], si: (p) => jambes(p.vetement), contre: ['basse'],
    mesure: 'Ce qu’il faut descendre la ceinture pour être à l’aise.', fait: 'La fourche descend.', vue: 'pantalon', plis: 'M22 22V12M20 15L22 12L24 15' },
  basse: { zone: 'fourche', nom: 'La fourche pend entre les cuisses', cause: 'Montant trop long', cm: [1, 4], si: (p) => jambes(p.vetement), contre: ['haute'],
    mesure: 'Remontez la ceinture jusqu’au bon niveau : la hauteur gagnée.', fait: 'La fourche remonte.', vue: 'pantalon', plis: 'M22 14V26M20 23L22 26L24 23M16 25Q22 30 28 25' },
  plates: { zone: 'fourche', nom: 'Le tissu fait une poche sous les fesses', cause: 'Fesses plates', cm: [1, 3], si: (p) => jambes(p.vetement), contre: ['sourire'],
    mesure: 'Pincez l’excédent à la verticale, sur une jambe.', fait: 'La pointe de fourche dos raccourcit.', vue: 'pantalonDos', plis: 'M12 24Q16 28 20 24M12 28Q16 32 19 28M24 24Q28 28 32 24M25 28Q28 32 32 28' },
};

const BUSTE = 'M15 4L10 6L4 12L8 20L11 18V46H33V18L36 20L40 12L34 6L29 4', BAS = 'M13 5H31L37 46H7ZM13 9H31', JAMBES = 'M12 4H32L35 48H25L22 22L19 48H9ZM12 8H32';
const VUES = { devant: BUSTE + 'Q22 15 15 4Z', dos: BUSTE + 'Q22 8 15 4ZM22 7V46', jupe: BAS, jupeDos: BAS + 'M22 9V46', pantalon: JAMBES + 'M22 8V22', pantalonDos: JAMBES + 'M22 8V22M15 8V13M29 8V13', manche: 'M7 15Q22 0 37 15L31 46H13Z' };
export const croquis = (k) => { const r = RETOUCHES[k]; return `<svg viewBox="0 0 44 50" aria-hidden="true"><path d="${VUES[r.vue]}"/><path class="pli" d="${r.plis}"/></svg>`; };

/** Garde les retouches connues, dans leurs limites. De deux retouches opposées, la première l'emporte. */
export function nettoyerRetouches(o) {
  const r = {};
  if (o && typeof o === 'object') for (const k in RETOUCHES) {
    const v = Number(o[k]), { cm, contre } = RETOUCHES[k];
    if (Number.isFinite(v) && v > 0 && !contre?.some((c) => r[c])) r[k] = Math.max(0.5, Math.min(cm[1], v));
  }
  return r;
}
/** Retouches qui ont un effet sur ce vêtement. */
export const actives = (p) => Object.fromEntries(Object.entries(nettoyerRetouches(p.retouches)).filter(([k]) => RETOUCHES[k].si(p)));

/**
 * Réglages retouchés. Une mesure fausse est corrigée pour le tracé comme pour le buste ;
 * le reste (`retouche`) déplace des points précis du tracé.
 */
export function corriger(p) {
  const a = actives(p), r = (k) => a[k] ?? 0, q = { ...p };
  q.taille += r('serre') - r('baille');
  q.hanches += r('hanches');
  q.poitrine += r('poitrine');
  if (!sansPince(p)) { q.longueurDevant += r('poitrine') * 0.35; q.hauteurPoitrine += r('poitrine') * 0.35; }
  q.epaule += r('courte') - r('longue');
  q.carrure += r('carrure');
  q.bras += r('bras');
  q.montant = Math.max(p.hautHanches + 4, p.montant + r('haute') - r('basse'));
  if (jambes(p.vetement)) q.longueur = Math.max(p.longueur, q.montant + 7);
  q.retouche = {
    epaule: r('tombantes') - r('carrees'), emmanchure: r('emmHaute') - r('emmBasse'), dosRond: r('dosRond'), encolure: r('encolure'), poitrine: r('poitrine'), carrure: r('carrure'),
    dos: r('cambrure') - r('fesses'), devant: r('ventre'), baille: r('baille'), pointe: r('sourire'), plates: r('plates'),
  };
  return q;
}
