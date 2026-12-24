// Fiches propres à l'app Android : elles étoffent les thématiques qui en avaient trop peu. Même format que contenu.js.
// Les identifiants servent à la mémoire de révision : ne jamais les renommer.
const f = (th, l) => l.map(([id, t, s, x, ex]) => ({ id, th, t, s, ...(ex ? { ex } : {}), x }));
export const FICHES_APP = [
  ...f('vent', [
    // Le signal lidar
    ['v-s-heterodyne', 'Détection hétérodyne', 'Mélange de l’écho avec un oscillateur local issu du même laser', 'Le détecteur ne voit que le battement, dans une bande radiofréquence facile à numériser. On parle aussi de détection cohérente.'],
    ['v-s-doppler', 'Décalage Doppler', 'Écart de fréquence proportionnel à la vitesse le long du faisceau', 'Il vaut 2 V / λ en valeur absolue, soit 1,29 MHz pour 1 m/s à 1,55 µm.'],
    ['v-s-fi', 'Fréquence intermédiaire', 'Fréquence du signal reçu quand le vent radial est nul', 'Elle est fixée par le modulateur acousto-optique, souvent à 80 MHz. L’éloignement apparaît d’un côté, le rapprochement de l’autre.'],
    ['v-s-retrodiffusion', 'Rétrodiffusion', 'Part de la lumière que les aérosols renvoient vers l’instrument', 'Elle dépend de leur nombre, de leur taille et de leur nature. L’air très propre en renvoie peu, d’où une portée réduite.'],
    ['v-s-prf', 'Fréquence de répétition', 'Nombre d’impulsions émises chaque seconde', 'PRF en anglais. Elle fixe la distance sans ambiguïté, c / (2 PRF) : 15 km à 10 kHz.'],
    ['v-s-aveugle', 'Zone aveugle', 'Premières dizaines de mètres, perdues le temps que l’impulsion quitte l’optique', 'Un vent catabatique mince peut s’y loger entièrement sans être vu.'],
    ['v-s-focale', 'Focalisation', 'Réglage optique qui concentre la sensibilité autour d’une distance', 'Un lidar continu s’en sert pour choisir sa hauteur de mesure. Un lidar à impulsions trie les distances par le temps d’aller-retour.'],
    ['v-s-longueur', 'Longueur sondée', 'Étendue, le long du faisceau, qui contribue à une même vitesse', 'Elle combine la durée de l’impulsion et la fenêtre d’analyse. Des portes plus serrées qu’elle se recouvrent sans rien ajouter.'],
    ['v-s-disponibilite', 'Disponibilité', 'Part de mesures valides, à une hauteur et sur une période données', 'Elle baisse quand l’air est propre. Si l’air propre accompagne certains vents, la moyenne des mesures valides est biaisée.'],
    // Restituer et valider le vent
    ['v-r-radiale', 'Vitesse radiale', 'Composante du vent le long du faisceau', 'C’est la seule grandeur que le lidar mesure directement. Le vecteur vent s’en déduit sous hypothèses.'],
    ['v-r-homogeneite', 'Homogénéité horizontale', 'Hypothèse d’un vent identique sur tout le cercle sondé', 'À 500 m de hauteur, ce cercle a un diamètre de 270 m pour une élévation de 75°, et de 580 m à 60°.'],
    ['v-r-residu', 'Résidu d’ajustement', 'Écart entre les radiales mesurées et la sinusoïde ajustée', 'Un grand résidu signale turbulence, hétérogénéité ou valeurs aberrantes. Un petit résidu ne prouve pas que le vent est juste.'],
    ['v-r-relief', 'Erreur de relief', 'Biais dû à une vitesse verticale qui varie le long du vent', 'Elle vaut h ∂w/∂x. Changer l’angle du cône ne la corrige pas, et le résidu ne la montre pas.'],
    ['v-r-contamination', 'Contamination croisée', 'Fluctuations de w comptées à tort dans la variance horizontale', 'Elle vient de la combinaison de faisceaux éloignés, surtout en régime instable. Le lissage par le volume sondé agit en sens inverse.'],
    ['v-r-cramer', 'Borne de Cramér-Rao', 'Meilleure précision théorique d’un estimateur sans biais', 'Un estimateur réel de vitesse radiale s’en approche à fort signal, sans la dépasser.'],
    ['v-r-aplomb', 'Défaut d’aplomb', 'Inclinaison de l’appareil qui projette du vent horizontal dans w', 'Pour 1° et 10 m/s, l’erreur sur w est de 0,17 m/s. Elle change de signe quand le vent s’inverse.'],
    ['v-r-biais', 'Biais', 'Écart moyen qui persiste quand on accumule les mesures', 'Un R² élevé ne l’exclut pas : il mesure l’alignement des points, pas l’exactitude.'],
    // Turbulence, rafales et énergie
    ['v-t-intensite', 'Intensité de turbulence', 'Écart type de la vitesse du vent, divisé par sa moyenne', 'TI en anglais. Elle diverge par vent faible, où elle perd son intérêt.'],
    ['v-t-facteur', 'Facteur de rafale', 'Rapport entre la rafale maximale et le vent moyen', 'Il n’a de sens qu’avec les deux durées de moyenne, par exemple 3 s et 10 min.'],
    ['v-t-taylor', 'Hypothèse de Taylor', 'Tourbillons emportés par le vent moyen sans avoir le temps de changer', 'Dite de turbulence figée. Elle convertit une durée en longueur : L = U T.'],
    ['v-t-inertielle', 'Zone inertielle', 'Échelles où l’énergie passe aux tourbillons plus petits, sans gain ni perte', 'La densité spectrale y décroît comme le nombre d’onde à la puissance −5/3.'],
    ['v-t-dissipation', 'Taux de dissipation', 'Énergie turbulente changée en chaleur, par unité de masse et de temps', 'Noté ε, en m²/s³. On peut l’estimer à partir du niveau du spectre dans la zone inertielle.'],
    ['v-t-puissance', 'Densité de puissance', 'Énergie cinétique du vent qui traverse un mètre carré chaque seconde', 'Elle vaut ½ ρ U³, en W/m². La moyenne des cubes dépasse le cube de la moyenne : un vent moyen seul la sous-estime.'],
    // Modèles et prévision
    ['v-p-assimilation', 'Assimilation', 'Correction d’une prévision récente par les observations disponibles', 'Chaque source pèse selon l’erreur qu’on lui suppose. Le résultat s’appelle l’analyse.'],
    ['v-p-resolution', 'Résolution effective', 'Plus petite échelle qu’un modèle représente réellement', 'Souvent de cinq à dix mailles : un modèle à 1,3 km ne résout pas 1,3 km.'],
    ['v-p-double', 'Double pénalité', 'Phénomène bien prévu mais décalé, puni comme deux erreurs', 'Une fois pour l’avoir annoncé au mauvais moment, une fois pour l’avoir manqué au bon. Une prévision lisse y échappe à tort.'],
    ['v-p-operateur', 'Opérateur d’observation', 'Calcul de ce que l’instrument aurait mesuré dans l’air du modèle', 'Il permet de comparer directement des vitesses radiales au modèle, sans supposer le vent homogène.'],
    ['v-p-rampe', 'Rampe', 'Forte variation du vent ou de la production éolienne en peu de temps', 'On la juge en séparant l’erreur de phase et l’erreur d’amplitude.'],
    ['v-p-parametrisation', 'Paramétrisation', 'Effet moyen d’un processus trop fin pour la maille du modèle', 'La turbulence de couche limite en est l’exemple classique : le modèle n’en calcule que l’effet moyen.'],
    ['v-p-phase', 'Erreur de phase', 'Bon phénomène, annoncé trop tôt ou trop tard', 'À distinguer de l’erreur d’amplitude : le phénomène arrive à l’heure, mais trop fort ou trop faible.'],
    ['v-p-covariances', 'Covariances d’erreur', 'Statistiques qui étalent la correction d’une observation autour d’elle', 'Trop larges sur la verticale, elles propagent à 600 m une correction qui ne vaut qu’à 200 m.'],
  ]),
  ...f('epoques', [
    ['n-historiographie', 'Historiographie', 'Histoire des manières d’écrire l’histoire', 'Elle montre que les questions posées au passé changent avec l’époque de celui qui les pose.'],
    ['n-source', 'Source primaire', 'Document ou objet produit à l’époque que l’on étudie', 'Charte, lettre, monnaie, tesson. Un ouvrage qui les analyse est une source secondaire.'],
    ['n-anachronisme', 'Anachronisme', 'Idée ou objet prêté à une époque qui ne le connaissait pas', 'Parler de « nation » pour les Gaulois d’Alésia en est un exemple courant.'],
    ['n-teleologie', 'Téléologie', 'Lecture du passé comme s’il devait mener au présent', 'Elle efface les issues possibles. 1789 n’était pas écrit dans les années 1750.'],
    ['n-microhistoire', 'Microhistoire', 'Étude d’un cas minuscule pour éclairer une société entière', 'Carlo Ginzburg l’illustre en 1976 avec le procès d’un meunier du Frioul, dans Le Fromage et les Vers.'],
    ['n-prosopographie', 'Prosopographie', 'Étude d’un groupe par la comparaison des vies de ses membres', 'Très employée pour les sénateurs romains : carrières, familles et alliances y deviennent des données.'],
  ]),
  ...f('anglais', [
    ['a-f-attend', 'to attend', 'Assister à', 'Faux ami : « attendre » se dit to wait for.', 'Forty people {attended} the workshop.'],
    ['a-f-assume', 'to assume', 'Supposer, tenir pour acquis', 'Faux ami : « assumer » se dit to take responsibility for.', 'We {assume} that the flow is homogeneous.'],
    ['a-f-achieve', 'to achieve', 'Atteindre, réussir à obtenir', 'Faux ami : « achever » se dit to complete.', 'The team {achieved} its goal in two years.'],
    ['a-f-demand', 'to demand', 'Exiger', 'Faux ami : « demander » se dit to ask.', 'The residents {demanded} an explanation.'],
    ['a-f-actual', 'actual', 'Réel, effectif', 'Faux ami : « actuel » se dit current.', 'The {actual} cost was twice the estimate.'],
    ['a-f-hazard', 'a hazard', 'Un danger, un facteur de risque', 'Faux ami : « le hasard » se dit chance.', 'Ice on the blades is a {hazard} for the crew.'],
    ['a-f-issue', 'an issue', 'Un problème, un sujet en débat', 'Faux ami : « une issue » se dit an outcome, ou a way out.', 'Battery life remains an {issue}.'],
    ['a-f-evidence', 'evidence', 'Des preuves, des éléments concrets', 'Faux ami et mot sans pluriel : « une évidence » se dit an obvious fact.', 'There is no {evidence} of a leak.'],
  ]),
];
