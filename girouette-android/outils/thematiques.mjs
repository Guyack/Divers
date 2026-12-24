// Le découpage des contenus en thématiques. Chaque dossier et chaque fiche en a une, et une seule ; l'exportateur le vérifie.
// [identifiant, cours, nom, but, dossiers, fiches]. L'ordre est celui de l'apprentissage.
const mots = (s) => s.trim().split(/\s+/);
export const THEMATIQUES = [
  ['equilibres', 'vent', 'Équilibres et circulation', 'Ce qui met l’air en mouvement, du gradient de pression aux grandes cellules.', 'forces',
    'v-pression v-isobare v-coriolis v-anticyclone v-depression v-jet v-alizes v-pot-au-noir v-hadley v-ferrel v-mousson v-geostrophique v-rossby v-ondes-rossby vq-serrees vq-dep-nord vq-anti-nord vq-buys vq-soleil vq-equateur vq-geo-reel vq-gradient-courbe vq-cyclostrophique'],
  ['couche', 'vent', 'Couche limite et stabilité', 'Le cycle du jour et de la nuit, et le profil vertical qui en résulte.', 'couche profil',
    'v-couche v-convection v-ekman v-inversion v-adiabatique v-rugosite v-m-obukhov v-m-ustar v-m-residuelle v-m-brunt v-m-richardson vq-nuit'],
  ['turbulence', 'vent', 'Turbulence, rafales et énergie', 'Moyennes, fluctuations, et ce que le vent transporte.', 'turbulence',
    'v-rafale v-turbulence v-cisaillement v-betz v-m-tke v-m-integrale vq-double vq-puissance v-t-intensite v-t-facteur v-t-taylor v-t-inertielle v-t-dissipation v-t-puissance'],
  ['signal', 'vent', 'Le signal lidar', 'Du photon rétrodiffusé à la vitesse radiale.', 'doppler volume', 'v-m-cnr v-m-speckle v-m-aom v-m-porte v-s-heterodyne v-s-doppler v-s-fi v-s-retrodiffusion v-s-prf v-s-aveugle v-s-focale v-s-longueur v-s-disponibilite'],
  ['restitution', 'vent', 'Restituer et valider le vent', 'Balayages, biais, incertitudes, installation.', 'vad limites precision installation', 'v-m-vad v-m-dbs v-m-ppi v-m-rhi v-m-nyquist v-r-radiale v-r-homogeneite v-r-residu v-r-relief v-r-contamination v-r-cramer v-r-aplomb v-r-biais'],
  ['locaux', 'vent', 'Jets, brises et relief', 'Les vents que fabriquent la nuit, la côte et la montagne.', 'jet locaux',
    'v-brise-mer v-brise-terre v-foehn v-catabatique v-anabatique v-venturi v-ondes-relief v-m-llj v-m-inertie v-m-ressaut v-m-rotor v-m-densite'],
  ['fronts', 'vent', 'Fronts, orages et tempêtes', 'Masses d’air, hodographes et vents violents.', 'hodo orages',
    'v-grain v-front-froid v-front-chaud v-occlusion v-talweg v-advection v-thermique v-subsidence v-barocline v-bombe v-sting v-cape v-microrafale v-tornade v-cyclone v-oeil vq-veering vq-tonnerre'],
  ['prevision', 'vent', 'Modèles et prévision', 'Assimiler des observations, puis juger une prévision.', 'chaine modele', 'v-m-ebauche v-m-omb v-m-representativite v-m-fss v-m-crps v-m-dispersion v-p-assimilation v-p-resolution v-p-double v-p-operateur v-p-rampe v-p-parametrisation v-p-phase v-p-covariances'],
  ['observer', 'vent', 'Observer et lire une carte', 'L’échelle de Beaufort, les barbules, les unités.', '',
    'v-anemometre v-girouette v-manche v-ressenti v-noeud v-hpa v-rose vq-ouest vq-1013 vq-ms vq-dixm vq-barbule bf-0 bf-1 bf-2 bf-3 bf-4 bf-5 bf-6 bf-7 bf-8 bf-9 bf-10 bf-11 bf-12'],

  ['periodes', 'epoques', 'Périodes et méthode', 'Comment on découpe le passé, et pourquoi.', 'decouper', 'n-antiquite n-moyen-age n-temps-modernes n-contemporaine n-longue-duree n-periodisation n-historiographie n-source n-anachronisme n-teleologie n-microhistoire n-prosopographie'],
  ['antiquite', 'epoques', 'Antiquité', 'De l’écriture à la fin de l’Empire d’Occident.', 'rome',
    'n-neolithique n-hellenistique n-pax n-evergetisme e-ecriture e-gizeh e-hammurabi e-olympie e-clisthene e-marathon e-salamine e-alexandrie e-ashoka e-qin e-carthage e-alesia e-cesar e-auguste e-vesuve e-caracalla e-milan e-theodose e-rome-chute'],
  ['moyen-age', 'epoques', 'Moyen Âge', 'Seigneurs, Églises et empires, de l’Hégire à Gutenberg.', 'an-mil',
    'n-feodalite n-croisades n-investitures n-iconoclasme e-hegire e-poitiers e-charlemagne e-verdun e-capet e-schisme e-hastings e-canossa e-jerusalem e-notre-dame e-sac-1204 e-gengis e-magna e-bagdad e-etats e-mansa e-cent-ans e-peste e-zheng e-jeanne e-constantinople e-gutenberg'],
  ['modernes', 'epoques', 'Temps modernes', 'Un monde relié, des Églises divisées, des États plus forts.', 'atlantique',
    'n-renaissance n-humanisme n-reforme n-cuius n-absolutisme n-ancien-regime n-fronde n-mercantilisme n-traite n-physiocratie n-lumieres e-colomb e-italie e-luther e-tenochtitlan e-villers e-copernic e-augsbourg e-barthelemy e-nantes e-edo e-westphalie e-versailles e-newton e-utrecht e-encyclopedie e-paris-1763'],
  ['revolutions', 'epoques', 'Révolutions et XIXe siècle', 'Politique et industrie, de Watt à 1905.', 'revolution industrie',
    'n-thermidor n-industrie n-concert n-realpolitik n-belle-epoque e-watt e-independance e-bastille e-louis16 e-sacre e-waterloo e-trois-glorieuses e-abolition e-deux-decembre e-meiji e-commune e-berlin e-eiffel e-laicite'],
  ['vingtieme', 'epoques', 'Le XXe siècle', 'Guerres mondiales, guerre froide, décolonisation.', 'guerres',
    'n-guerre-froide n-endiguement n-decolonisation n-glorieuses e-guerre14 e-octobre e-versailles-1919 e-krach e-hitler e-front-pop e-vichy e-wannsee e-vote e-mai45 e-inde e-chine e-bandung e-rome-traite e-cinquieme e-algerie e-lune e-mur e-urss'],

  ['argumenter', 'anglais', 'Argumenter et nuancer', 'Doser une affirmation, relier et contester des idées.', 'nuancer',
    'a-albeit a-whereas a-nonetheless a-insofar a-by-large a-begs a-moot a-spurious a-compelling a-corroborate a-undermine a-belie a-preclude a-disingenuous a-err a-m-caveat a-m-tentative a-m-sound'],
  ['donnees', 'anglais', 'Données, courbes et mesure', 'Le vocabulaire des graphiques, des écarts et des causes.', 'courbes',
    'a-yield a-reliable a-thorough a-m-outperform a-m-tradeoff a-m-onset a-m-lull a-m-pick-up a-m-die-down a-m-level-off a-m-outlier a-m-skew a-m-hinge a-m-stem a-m-account a-m-prone a-m-lag a-m-proxy a-m-drawback a-m-tease a-m-ballpark a-m-rule-thumb a-m-shortcoming a-m-overshoot'],
  ['faux-amis', 'anglais', 'Faux amis et calques', 'Les mots qui ressemblent au français et trompent.', 'pieges',
    'a-actually a-eventually a-sensible a-consistent a-pretend a-resent a-comprehensive a-deceive a-f-attend a-f-assume a-f-achieve a-f-demand a-f-actual a-f-hazard a-f-issue a-f-evidence'],
  ['expressions', 'anglais', 'Discuter et expressions', 'Réunions, désaccords, tournures imagées.', 'echanger',
    'a-wind-of a-caution a-windfall a-second-wind a-tailwind a-take-wind a-ice a-fence a-corners a-bullet a-dark a-benefit a-long-run a-hedge a-mince a-blunt a-convey a-grasp a-overlook'],
  ['particules', 'anglais', 'Verbes à particule', 'Boil down to, rule out, stave off : le sens tient à la particule.', '',
    'a-brush-off a-come-across a-put-up a-boil a-live-up a-rule-out a-phase-out a-dwell a-tamper a-crack-down a-iron-out a-stave-off'],
  ['soutenu', 'anglais', 'Vocabulaire soutenu', 'Verbes et adjectifs de la presse et des essais.', '',
    'a-bleak a-thrive a-hinder a-foster a-curb a-subtle a-daunting a-shallow a-leeway a-eschew a-exacerbate a-thwart a-relinquish a-tacit a-stark a-dire a-conundrum a-unwitting a-quell'],
].map(([id, cours, nom, but, dossiers, fiches]) => ({ id, cours, nom, but, dossiers: dossiers ? mots(dossiers) : [], fiches: mots(fiches) }));

/** Table identifiant → thématique. S'arrête si un élément manque, est en double ou n'existe pas. */
export function classer(cle, ids) {
  const table = {}, fautes = [];
  for (const t of THEMATIQUES) for (const id of t[cle]) { if (table[id]) fautes.push(`${id} : en double`); if (!ids.includes(id)) fautes.push(`${id} : inconnu`); table[id] = t.id; }
  for (const id of ids) if (!table[id]) fautes.push(`${id} : sans thématique`);
  if (fautes.length) throw new Error(`Classement des ${cle} :\n` + fautes.join('\n'));
  return table;
}
