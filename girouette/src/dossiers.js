// Le cours « Vent » : dossiers, questions de contrôle et études de cas.
// Texte : _{indice} et ^{exposant}. Blocs : ['h', titre], ['p', texte], ['l', [points]], ['eq', formule, légende], ['fig', nom, légende].
// Les identifiants (dossiers, cas, questions) servent à la mémoire de lecture et de révision : ne pas les renommer.

const S = {
  liu: ['Liu et al. 2019, revue des lidars Doppler pulsés, Remote Sensing', 'https://www.mdpi.com/2072-4292/11/21/2522'],
  iso: ['ISO 28902-2:2017, lidar Doppler pulsé hétérodyne', 'https://www.iso.org/standard/59210.html'],
  paschke: ['Päschke et al. 2015, un an de profils VAD à Lindenberg, AMT', 'https://amt.copernicus.org/articles/8/2251/2015/'],
  newman: ['Newman et al. 2016, trois stratégies de balayage pour la turbulence, AMT', 'https://amt.copernicus.org/articles/9/1993/2016/'],
  sathe: ['Sathe et al. 2011, Can wind lidars measure turbulence?, JTECH', 'https://repository.tudelft.nl/record/uuid:2bf8dbac-0307-481a-8416-db9823452cc2'],
  bingol: ['Bingöl et al. 2009, erreur des lidars coniques en terrain complexe, Meteorol. Z.', 'https://doaj.org/article/016ab2a4388d409695f815ccf7cb7fc2'],
  jin: ['Jin et al. 2023, biais de pluie des lidars à onde continue, AMT', 'https://amt.copernicus.org/articles/16/6007/2023/'],
  filtre: ['Filtrage des données d’un lidar pulsé par information spatiale, AMT 2020', 'https://amt.copernicus.org/articles/13/6237/2020/'],
  vaisala: ['Vaisala, guide de filtrage WindCube', 'https://www.vaisala.com/sites/default/files/documents/WindCube-Data-Filtering-Guidelines-v1.3.pdf'],
  wiel: ['Van de Wiel et al. 2010, oscillation d’inertie et jet nocturne, JAS', 'https://research.tue.nl/en/publications/a-conceptual-view-on-inertial-oscillations-and-nocturnal-low-leve/'],
  schween: ['Schween et al. 2014, hauteur de mélange par ceilomètre et lidar, AMT', 'https://amt.copernicus.org/articles/7/3685/2014/'],
  thermique: ['Université d’Albany, cours ATM 317, vent thermique', 'https://www.atmos.albany.edu/facstaff/kristen/ATM317/Reference_Material_files/ThermalWind.pdf'],
  wilbanks: ['Wilbanks et al. 2015, courants de densité vus par lidar', 'https://repository.library.noaa.gov/view/noaa/21937/noaa_21937_DS1.pdf'],
  brise: ['Étude lidar de la brise de mer à Hong Kong, Remote Sensing 2022', 'https://www.mdpi.com/2072-4292/14/2/324'],
  rotor: ['Kühnlein et al. 2013, tempête de versant et rotors pendant T-REX (DLR)', 'https://elib.dlr.de/85136/'],
  hko: ['Observatoire de Hong Kong, alerte de cisaillement par lidar', 'https://www.hko.gov.hk/en/publica/reprint/files/r934.pdf'],
  eprofile: ['E-PROFILE, profils lidar opérationnels, EGU 2025', 'https://meetingorganizer.copernicus.org/EGU25/EGU25-16832.html'],
  ecmwf: ['ECMWF, vérifier les prévisions à haute résolution', 'https://www.ecmwf.int/node/28543'],
  omm: ['OMM, base OSCAR, définition de la rafale', 'https://space.oscar.wmo.int/variables/view/wind_gust'],
  mo: ['Bretherton, cours de couche limite, similitude de Monin-Obukhov', 'https://ftp.soest.hawaii.edu/kelvin/OCN665_old/bretherton_lectures/lect6.pdf'],
};

export const NIVEAUX = [
  ['fond', 'Fondamentaux', 'Ce qui fabrique le profil que tu mesures.'],
  ['lidar', 'La mesure lidar', 'Du photon au vecteur vent, et ce qui se perd en route.'],
  ['avance', 'Interprétation et prévision', 'Reconnaître les phénomènes, confronter mesure et modèle.'],
];

export const DOSSIERS = [
  { id: 'forces', niveau: 'fond', titre: 'Les forces en présence', but: 'Géostrophie, vent du gradient, angle de frottement', corps: [
    ['p', 'Au-dessus de la couche limite, et loin de l’équateur, l’accélération de l’air est faible devant les forces qui agissent sur lui. La force de pression, dirigée vers les basses pressions, est alors presque compensée par la force de Coriolis. Le vent souffle le long des isobares : c’est l’équilibre géostrophique.'],
    ['eq', 'V_{g} = |∇p| / (ρ f),  f = 2 Ω sin φ', 'ρ : masse volumique, f : paramètre de Coriolis, environ 1,08 × 10^{-4} s^{-1} à 48° de latitude'],
    ['fig', 'geo', 'À gradient égal, le vent géostrophique augmente quand la latitude diminue.'],
    ['h', 'Quand l’équilibre est en défaut'],
    ['p', 'Le nombre de Rossby, Ro = U / (f L), mesure ce que l’on néglige. Pour U = 10 m/s et L = 1 000 km, Ro vaut environ 0,1 : l’approximation est bonne à 10 % près. Pour une brise de 50 km, Ro approche 2 et l’équilibre géostrophique n’a plus de sens.'],
    ['p', 'La courbure des trajectoires compte aussi. Autour d’une dépression, la force centrifuge s’ajoute à Coriolis, donc le vent du gradient est plus faible que V_{g}. Autour d’un anticyclone, il est plus fort. C’est un biais systématique si l’on compare une mesure à un géostrophique tiré d’une carte.'],
    ['h', 'Le rôle du frottement'],
    ['p', 'Près du sol, le frottement ralentit le vent. Coriolis, proportionnelle à la vitesse, faiblit, et la pression l’emporte : le vent traverse les isobares vers les basses pressions. L’angle est d’une dizaine de degrés sur mer et dépasse souvent 30° sur terre, surtout par nuit stable.'],
    ['p', 'Conséquence directe pour un profil lidar : dans l’hémisphère nord, une rotation vers la droite avec l’altitude dans les premières centaines de mètres est la signature normale du frottement. Elle ne dit rien, à elle seule, de l’advection de température.'],
  ], retenir: ['1 hPa pour 100 km donne environ 7,7 m/s à 48°.', 'Vent réel inférieur au géostrophique en courbure cyclonique, supérieur en courbure anticyclonique.', 'La rotation à droite près du sol vient d’abord du frottement.'], sources: ['Holton et Hakim, An Introduction to Dynamic Meteorology, chapitres 2 et 3', S.thermique] },

  { id: 'couche', niveau: 'fond', titre: 'La couche limite au fil du jour', but: 'Mélange diurne, couche stable, couche résiduelle', corps: [
    ['p', 'La couche limite est la part de l’atmosphère qui répond au sol en moins d’une heure environ. Sa structure change si vite que le même lidar, au même endroit, sonde deux milieux différents à midi et à minuit.'],
    ['fig', 'journee', 'Schéma d’un cycle de beau temps sur plaine : vitesse du vent selon l’heure et la hauteur.'],
    ['h', 'Le jour : la couche convective'],
    ['p', 'Le sol chauffé engendre des thermiques qui mélangent la quantité de mouvement. Le profil de vent est presque uniforme entre 100 m et le sommet, souvent situé entre 1 et 2 km l’été. Les ascendances dépassent couramment 1 ou 2 m/s : un profil instantané représente un thermique, pas la couche.'],
    ['h', 'La nuit : trois étages'],
    ['l', ['La couche stable, de quelques dizaines à quelques centaines de mètres : turbulence faible et intermittente, cisaillement fort.', 'La couche résiduelle, au-dessus : l’ancien air mélangé, encore chargé en aérosols, mais découplé du sol.', 'L’inversion de la veille, vers 1 ou 2 km : souvent la limite de portée du lidar, faute d’aérosols au-dessus.']],
    ['h', 'Mesurer sa hauteur au lidar'],
    ['p', 'Deux grandeurs coexistent et ne disent pas la même chose. La variance de w signale où l’air est en train d’être mélangé. Le gradient de rétrodiffusion signale où les aérosols sont, donc où l’air a été mélangé. Elles coïncident en milieu d’après-midi et divergent le soir : la turbulence s’effondre alors que les aérosols restent en place.'],
    ['p', 'La méthode par variance repose sur un seuil de σ_{w}. Ce seuil n’est pas universel : il dépend du site, de la durée d’échantillonnage et du bruit de l’instrument, qu’il faut retrancher de la variance mesurée.'],
  ], retenir: ['Variance de w : mélange actuel. Aérosols : histoire du mélange.', 'La couche résiduelle est découplée du sol : le vent y évolue librement.', 'Retrancher le bruit instrumental avant d’appliquer un seuil de variance.'], sources: ['Stull, An Introduction to Boundary Layer Meteorology, chapitre 1', S.schween] },

  { id: 'profil', niveau: 'fond', titre: 'Le profil vertical du vent', but: 'Loi logarithmique, stabilité, exposant de cisaillement', corps: [
    ['p', 'Dans la couche de surface, les flux verticaux varient peu avec la hauteur. La théorie de Monin et Obukhov en tire un profil qui ne dépend que de la rugosité et d’un paramètre de stabilité.'],
    ['eq', 'U(z) = (u_{*} / κ) [ ln(z / z_{0}) − ψ_{m}(z / L) ]', 'u_{*} : vitesse de frottement, κ ≈ 0,4, z_{0} : longueur de rugosité'],
    ['eq', 'L = − u_{*}^{3} θ_{v} / (κ g w′θ′_{v})', 'Longueur d’Obukhov : positive en régime stable, négative en régime instable, infinie en neutre'],
    ['p', 'En régime stable, la forme usuelle est ψ_{m} = − β z/L, avec β proche de 5 (4,7 dans l’ajustement de Businger). Le terme linéaire finit par dominer : le cisaillement ne décroît plus avec la hauteur.'],
    ['fig', 'profil', 'Profils normalisés par le vent à 100 m. L’exposant α est calculé entre 40 et 120 m.'],
    ['h', 'L’exposant α, pratique mais trompeur'],
    ['p', 'La loi de puissance U(z) = U_{r} (z / z_{r})^{α} est un ajustement, sans contenu physique. La valeur 1/7 correspond à un régime neutre sur terrain peu rugueux. Au même endroit, α peut passer de moins de 0,1 l’après-midi à plus de 0,4 la nuit : une moyenne annuelle masque deux populations.'],
    ['h', 'Où la théorie s’arrête'],
    ['p', 'Elle vaut dans la couche de surface, soit environ le dixième inférieur de la couche limite. Par nuit très stable, cela peut se réduire à 10 ou 20 m. Extrapoler alors un mât de 10 m jusqu’à 150 m revient à prolonger une loi hors de son domaine. C’est précisément là qu’un profil lidar apporte une information qu’aucune formule ne remplace.'],
  ], retenir: ['Le signe de L donne le régime ; |L| petit signifie forte influence de la flottabilité.', 'α dépend de la hauteur, de la rugosité et surtout de la stabilité.', 'La couche de surface nocturne peut être plus mince que ton premier niveau de mesure.'], sources: [S.mo, 'Stull 1988, chapitre 9'] },

  { id: 'turbulence', niveau: 'fond', titre: 'Moyennes, rafales et turbulence', but: 'Durée de moyenne, intensité, erreur d’échantillonnage', corps: [
    ['p', 'Un vent moyen n’existe qu’avec sa durée de moyenne. La convention synoptique est de 10 minutes, et la rafale est le maximum d’une moyenne glissante de 3 secondes. Certains services utilisent d’autres fenêtres : comparer deux maxima sans vérifier ce point est une erreur fréquente.'],
    ['fig', 'moyenne', 'Même signal de 10 minutes, simulé, lissé avec des fenêtres différentes : le maximum fond, la moyenne reste.'],
    ['h', 'Décrire les fluctuations'],
    ['l', ['Intensité de turbulence : TI = σ_{u} / U. Elle diverge par vent faible, où elle perd son intérêt.', 'Énergie cinétique turbulente : e = ½ (σ_{u}² + σ_{v}² + σ_{w}²). Elle ne dépend pas de la direction moyenne.', 'Échelle intégrale T_{i} : durée pendant laquelle le vent « se souvient » de lui-même, typiquement quelques secondes à quelques dizaines de secondes.']],
    ['h', 'Combien vaut une moyenne de 10 minutes ?'],
    ['p', 'Les valeurs successives sont corrélées, donc 600 mesures à 1 Hz ne font pas 600 mesures indépendantes. L’erreur d’échantillonnage de la moyenne est :'],
    ['eq', 'ε ≈ σ_{u} √(2 T_{i} / T)', 'Avec σ_{u} = 1,5 m/s, T_{i} = 20 s et T = 600 s : ε ≈ 0,4 m/s'],
    ['p', 'C’est souvent plus que l’incertitude instrumentale. Deux capteurs parfaits distants de 300 m n’ont donc aucune raison de donner la même moyenne sur 10 minutes par temps convectif. Avant d’accuser le lidar, il faut calculer cette limite.'],
    ['h', 'Côté spectre'],
    ['p', 'Dans la zone inertielle, la densité spectrale décroît comme k^{-5/3}. Tout instrument qui moyenne dans un volume coupe la partie haute de ce spectre. La variance perdue dépend du rapport entre la longueur sondée et l’échelle de la turbulence : elle est plus forte près du sol et en régime stable, où les tourbillons sont petits.'],
  ], retenir: ['Rafale : maximum d’une moyenne de 3 s. Vent moyen : 10 min.', 'L’erreur d’échantillonnage décroît seulement comme la racine de la durée.', 'Une rafale déduite d’un lidar doit être recalée : le volume sondé et la cadence la lissent.'], sources: [S.omm, 'Lenschow et al. 1994, How long is long enough when measuring fluxes and other turbulence statistics?, JTECH'] },

  { id: 'doppler', niveau: 'lidar', titre: 'Du photon à la vitesse', but: 'Décalage Doppler, détection hétérodyne, CNR', corps: [
    ['p', 'Le lidar éclaire les aérosols, assez petits pour suivre l’air sans retard notable. La lumière rétrodiffusée revient décalée en fréquence, une fois à l’aller et une fois au retour :'],
    ['eq', 'Δf = 2 V_{r} / λ', 'À 1,55 µm, 1 m/s de vitesse radiale donne 1,29 MHz'],
    ['p', 'La porteuse optique est à 193 THz : il faut donc déceler un écart de quelques milliardièmes. La détection hétérodyne y parvient en mélangeant le signal reçu à un oscillateur local issu du même laser. Le détecteur ne voit que le battement, dans une bande radiofréquence facile à numériser.'],
    ['h', 'Connaître le signe'],
    ['p', 'Un battement seul ne distingue pas +5 de −5 m/s. Un modulateur acousto-optique décale donc l’impulsion émise d’une fréquence connue, souvent 80 MHz. Le vent nul apparaît à cette fréquence, l’éloignement d’un côté, le rapprochement de l’autre. La convention de signe change selon les constructeurs : c’est le premier point à vérifier dans un fichier inconnu.'],
    ['fig', 'doppler', 'Spectre simulé autour de la fréquence intermédiaire. Baisse le CNR pour voir le pic se perdre dans le bruit.'],
    ['h', 'Le CNR'],
    ['p', 'Le rapport porteuse sur bruit compare la puissance du signal à celle du bruit dans la bande de détection. Il dépend de cette bande, de l’énergie émise, de la focalisation et de la quantité d’aérosols. Un même CNR en décibels n’a donc pas le même sens sur deux instruments.'],
    ['p', 'Le signal d’un tir unique fluctue fortement, à cause du chatoiement (speckle). On moyenne des milliers de spectres : le contraste du pic augmente comme la racine du nombre de tirs. C’est ce qui rend exploitables des CNR bien inférieurs à 0 dB.'],
    ['h', 'Pulsé ou continu'],
    ['p', 'Un lidar pulsé date l’écho : la résolution est constante avec la distance et toutes les portes sont acquises ensemble. Un lidar continu focalise le faisceau : la résolution est excellente près de l’instrument mais se dégrade comme le carré de la distance, et un nuage hors foyer peut contaminer la mesure.'],
  ], retenir: ['1 m/s correspond à 1,29 MHz à 1,55 µm.', 'Vérifier la convention de signe avant toute interprétation.', 'Un seuil de CNR ne se transpose pas d’un instrument à l’autre.'], sources: [S.liu, S.iso] },

  { id: 'volume', niveau: 'lidar', titre: 'Volume sondé, portée et filtrage', but: 'Porte, impulsion, ambiguïtés, seuil de CNR', corps: [
    ['p', 'Une mesure lidar n’est pas ponctuelle. À chaque instant, l’écho provient d’une tranche de longueur c τ / 2, soit 30 m pour une impulsion de 200 ns. La fenêtre d’analyse élargit encore cette tranche. La longueur sondée réelle combine les deux.'],
    ['fig', 'porte', 'Un jet étroit vu à travers des volumes de longueur croissante, visée à 75°. Profil simulé.'],
    ['p', 'Sur la verticale, le lissage vaut environ Δr sin φ, pour une élévation φ. Des portes espacées de 20 m avec une longueur sondée de 60 m se recouvrent : le profil paraît plus fin, sans contenir plus d’information.'],
    ['h', 'Le triangle des compromis'],
    ['l', ['Impulsion longue : plus d’énergie et un spectre plus étroit, donc plus de portée et de précision, mais moins de résolution.', 'Cadence élevée : plus de moyennes, mais une distance sans ambiguïté R_{max} = c / (2 PRF), soit 15 km à 10 kHz.', 'Accumulation longue : meilleure sensibilité, mais la turbulence évolue pendant la mesure.']],
    ['p', 'Il existe aussi une zone aveugle, de quelques dizaines à plus de cent mètres, le temps que l’impulsion quitte l’optique. Un vent catabatique de 50 m d’épaisseur peut s’y loger entièrement.'],
    ['h', 'Filtrer sans fausser'],
    ['p', 'Sous un certain CNR, l’estimateur choisit un pic de bruit au hasard : les valeurs aberrantes se répartissent sur toute la bande de vitesse. La littérature emploie des seuils entre −29 et −20 dB environ, et −22 dB est une valeur classique.'],
    ['p', 'Un seuil fixe a un effet moins visible. Il élimine surtout les longues distances et les masses d’air propres. Or l’air propre arrive avec certains vents : marin, ou après un front froid. Une climatologie filtrée sévèrement peut donc être biaisée, même si chaque valeur conservée est juste. Des filtres qui ajoutent la cohérence spatiale et temporelle récupèrent une partie de ces données.'],
  ], retenir: ['Longueur sondée et espacement des portes sont deux choses distinctes.', 'Un jet étroit est sous-estimé, jamais surestimé, par le lissage.', 'Toujours publier la disponibilité par hauteur et par secteur avec la moyenne.'], sources: [S.filtre, S.vaisala, S.liu] },

  { id: 'vad', niveau: 'lidar', titre: 'Des radiales au vecteur vent', but: 'VAD, DBS, choix de l’élévation, contrôle qualité', corps: [
    ['p', 'Le lidar ne mesure que la composante du vent le long du faisceau. Pour un azimut θ compté depuis le nord et une élévation φ, avec une vitesse positive en éloignement :'],
    ['eq', 'V_{r} = u sin θ cos φ + v cos θ cos φ + w sin φ', 'u vers l’est, v vers le nord, w vers le haut'],
    ['p', 'En tournant à élévation constante, la vitesse radiale décrit une sinusoïde. Son amplitude donne le vent horizontal, sa phase la direction, son décalage la vitesse verticale : c’est la méthode VAD.'],
    ['fig', 'vad', 'Balayage conique simulé à 100 m de hauteur, avec 24 azimuts. Change les paramètres et compare le vent restitué au vent réel.'],
    ['h', 'DBS : le minimum vital'],
    ['p', 'La méthode DBS se contente de quatre faisceaux inclinés, souvent complétés par un faisceau vertical : u = (V_{E} − V_{O}) / (2 cos φ). Elle est rapide, mais chaque composante ne repose que sur deux points, sans redondance pour détecter une anomalie.'],
    ['h', 'Choisir l’élévation'],
    ['p', 'Une élévation basse projette mieux le vent horizontal : le bruit y est divisé par cos φ. Mais le cercle sondé s’élargit. À 500 m de hauteur, son diamètre est de 270 m à 75° et de 580 m à 60°. L’hypothèse d’homogénéité porte sur tout ce cercle.'],
    ['h', 'Savoir quand ne pas croire le résultat'],
    ['l', ['Le résidu de l’ajustement : il augmente avec la turbulence, l’hétérogénéité ou les valeurs aberrantes.', 'La répartition des azimuts valides : si un secteur entier manque, le système devient mal conditionné, même avec un bon résidu.', 'La cohérence verticale et temporelle du profil.']],
    ['p', 'Dans de bonnes conditions, la méthode est solide. Sur un an à Lindenberg, un lidar de 1,5 µm en VAD à 24 directions s’écarte d’un profileur radar de 0,5 à 0,7 m/s en vitesse et de 5 à 10° en direction (écarts quadratiques moyens).'],
    ['p', 'Un dernier piège : la moyenne vectorielle des profils est toujours inférieure ou égale à la moyenne scalaire d’un anémomètre à coupelles. L’écart grandit quand la direction fluctue, donc par vent faible et convectif.'],
  ], retenir: ['Amplitude : vent horizontal. Phase : direction. Décalage : w.', 'Un bon résidu ne suffit pas, il faut aussi une bonne couverture en azimut.', 'Comparer des moyennes de même nature, vectorielle ou scalaire.'], sources: [S.paschke, 'Browning et Wexler 1968, The determination of kinematic properties of a wind field using Doppler radar'] },

  { id: 'limites', niveau: 'lidar', titre: 'Ce que le lidar restitue mal', but: 'Terrain complexe, turbulence, pluie', corps: [
    ['h', 'Le terrain complexe'],
    ['p', 'Supposons que w varie le long du vent : w(x) = w_{0} + a x. À la hauteur h, le faisceau d’azimut θ touche l’air en x = h sin θ / tan φ. En reportant dans l’équation radiale, le terme supplémentaire vaut a h cos φ sin θ. Il a exactement la forme d’un vent horizontal :'],
    ['eq', 'u_{restitué} = u + h ∂w/∂x', 'L’élévation φ a disparu : changer l’angle du cône ne corrige rien'],
    ['p', 'Sur une crête, l’air monte en amont et descend en aval : ∂w/∂x est négatif, le lidar sous-estime. Dans un creux, il surestime. Bingöl et ses collègues ont trouvé des erreurs allant jusqu’à 10 % sur des sites grecs, selon la direction. Et le résidu reste excellent, puisque la sinusoïde est parfaite.'],
    ['fig', 'relief', 'Même balayage, avec un gradient de w. L’ajustement est parfait et le résultat est faux.'],
    ['p', 'Les remèdes sont un modèle d’écoulement qui estime la correction, ou plusieurs lidars dont les faisceaux convergent au même point.'],
    ['h', 'La turbulence'],
    ['p', 'Deux erreurs opposées se superposent. Le volume sondé lisse les petits tourbillons et réduit la variance. La combinaison de faisceaux éloignés fait l’inverse : des fluctuations de w non corrélées passent dans la variance horizontale. Newman et ses collègues rapportent une surestimation de plus de 60 % de la variance horizontale en DBS, en régime instable.'],
    ['p', 'Le bilan dépend donc de la stabilité et de la hauteur. Un accord entre lidar et anémomètre sonique sur l’intensité de turbulence peut résulter d’une compensation, qui ne tiendra pas la nuit suivante. Une stratégie à six faisceaux, qui combine les variances et non les vitesses, réduit la contamination mais reste sensible au bruit.'],
    ['h', 'La pluie et les nuages'],
    ['p', 'Les gouttes tombent à plusieurs mètres par seconde. Si elles dominent l’écho, w devient fortement négatif. Lorsque la pluie est uniforme sur le cercle, ce décalage est commun à tous les azimuts : il va dans w et le vent horizontal en souffre peu. Si elle est irrégulière, tout est touché. Le spectre peut alors montrer deux pics, l’air et les gouttes.'],
    ['p', 'Le brouillard et les nuages bas donnent un écho fort puis éteignent le faisceau. Au-dessus, l’absence de donnée n’est pas une absence de vent.'],
  ], retenir: ['Erreur de relief : h ∂w/∂x, indépendante de l’élévation, invisible dans le résidu.', 'Lissage et contamination se compensent parfois : un bon accord n’est pas une preuve.', 'w très négatif avec un CNR qui monte : pense d’abord aux gouttes.'], sources: [S.bingol, S.sathe, S.newman, S.jin] },

  { id: 'jet', niveau: 'avance', titre: 'Jet nocturne et oscillation d’inertie', but: 'Mécanisme de Blackadar, signature lidar, prévision', corps: [
    ['p', 'En fin d’après-midi, la turbulence s’éteint et l’air de la couche résiduelle perd le frottement qui le freinait. Il était plus lent que le vent d’équilibre et dévié vers les basses pressions. Libéré, il se met à tourner autour de cet équilibre : c’est l’oscillation d’inertie décrite par Blackadar en 1957.'],
    ['eq', 'T = 2π / f', 'Environ 16 h à 48° de latitude, 24 h à 30°'],
    ['fig', 'inertie', 'Trajectoire de la pointe du vecteur vent après le découplage, et vitesse correspondante.'],
    ['p', 'Le maximum survient lorsque l’écart initial s’aligne avec le vent d’équilibre. Dans l’exemple, c’est vers six heures après le découplage, et le vent dépasse alors le géostrophique de plus de 40 %.'],
    ['h', 'Ce que le modèle simple oublie'],
    ['p', 'La version d’origine néglige tout frottement nocturne et prédit l’amplitude la plus forte au sol, ce qui est absurde. Van de Wiel et ses collègues ont montré que le vent oscille en fait autour du vent d’équilibre nocturne, qui inclut le frottement résiduel, et non autour du géostrophique. Près du sol, l’oscillation peut même se faire à contretemps.'],
    ['h', 'Reconnaître un jet d’inertie'],
    ['l', ['Un maximum net, souvent entre 100 et 500 m, près du sommet de l’inversion.', 'Une rotation régulière dans le sens horaire au fil de la nuit, à hauteur fixe (hémisphère nord).', 'Une nuit claire, un gradient de pression modéré, une journée convective auparavant.']],
    ['p', 'D’autres mécanismes donnent un jet : contraste thermique terre-mer, pente, relief, front. Ils ne produisent pas cette rotation à la période d’inertie. Sur une pente, le chauffage diurne ajoute sa propre composante.'],
    ['h', 'Pourquoi les modèles peinent'],
    ['p', 'Un schéma de turbulence trop diffusif en régime stable maintient un mélange artificiel : le jet simulé est trop faible, trop haut et trop épais. À l’aube, l’erreur porte sur l’heure de l’érosion : le vent chute en altitude et se renforce au sol quand la convection atteint le jet.'],
  ], retenir: ['Le jet vient du découplage du soir, pas d’un renforcement du gradient.', 'La rotation horaire au fil des heures est le meilleur indice.', 'Biais typique des modèles : jet trop faible, trop haut, trop diffus.'], sources: [S.wiel, 'Blackadar 1957, Boundary layer wind maxima and their significance, BAMS'] },

  { id: 'hodo', niveau: 'avance', titre: 'Lire un hodographe', but: 'Vent thermique, advection, diagnostic chiffré', corps: [
    ['p', 'L’hodographe relie les pointes des vecteurs vent aux différentes hauteurs. Le segment entre deux niveaux est le cisaillement. Si l’écoulement est proche de l’équilibre géostrophique, ce segment est le vent thermique, et il renseigne sur la température sans thermomètre.'],
    ['eq', 'V_{T} = (g Δz / (f T)) k × ∇T', 'V_{T} longe les isothermes, air froid à gauche dans l’hémisphère nord'],
    ['p', 'Un contraste de 1 K pour 100 km donne un peu plus de 3 m/s de cisaillement par kilomètre.'],
    ['fig', 'hodo', 'Vent à 500 m fixé, vent à 1 500 m calculé par le vent thermique. Fais tourner le gradient de température.'],
    ['h', 'De la rotation à l’advection'],
    ['p', 'Si le vent tourne à droite en montant, il souffle de l’air chaud vers l’air froid : l’advection est chaude. S’il tourne à gauche, elle est froide. En combinant les équations, on obtient même une valeur :'],
    ['eq', '−V·∇T = (f T / (g Δz)) V_{1} V_{2} sin δ', 'δ : rotation entre les deux niveaux, positive vers la droite'],
    ['p', 'Avec 10 m/s à 500 m, 12 m/s à 1 500 m et 20° de rotation, à 48° : environ 0,5 K/h. Le refroidissement ou le réchauffement observé en diffère, car les mouvements verticaux et le rayonnement comptent aussi.'],
    ['h', 'Les conditions à vérifier'],
    ['l', ['Rester au-dessus de la couche de frottement : en dessous, la spirale d’Ekman tourne aussi à droite.', 'Écarter les périodes de jet d’inertie, où le vent n’est pas en équilibre.', 'Moyenner assez longtemps : quelques degrés d’erreur sur δ changent tout le résultat.', 'Se méfier des vents faibles et des basses latitudes.']],
    ['p', 'Le renversement du signe en quelques heures, d’une rotation à droite vers une rotation à gauche, trace le passage d’un front sur un profil lidar, souvent avant que le vent au sol ne réagisse nettement.'],
  ], retenir: ['À droite en montant : advection chaude. À gauche : froide (hémisphère nord).', '1 K pour 100 km : environ 3 m/s par kilomètre.', 'Ne jamais appliquer la règle dans la couche de frottement.'], sources: [S.thermique, 'Holton et Hakim, chapitre 3'] },

  { id: 'locaux', niveau: 'avance', titre: 'Fronts de densité et vents de relief', but: 'Brise, courants de densité, ondes, rotors', corps: [
    ['h', 'Les courants de densité'],
    ['p', 'Front de brise, front de rafales d’un orage, coulée froide de vallée : la même physique. De l’air dense avance sous de l’air plus léger, avec une tête plus épaisse que le corps.'],
    ['eq', 'c ≈ k √(g′ h),  g′ = g Δθ / θ', 'k est de l’ordre de 0,7 à 1. Pour Δθ = 3 K et h = 600 m, √(g′ h) vaut 7,7 m/s'],
    ['p', 'Au passage, un lidar vertical montre dans l’ordre : une ascendance, un saut de direction qui commence au sol, puis souvent un changement de rétrodiffusion, car la masse d’air n’est plus la même. Des mesures en mer donnent des ascendances d’environ 0,9 m/s et une tête de 400 m. À Hong Kong, une brise de mer avait une tête de 1 100 m et une couche de 700 m, sous un courant de retour.'],
    ['h', 'L’écoulement sur le relief'],
    ['p', 'Le comportement dépend de N H / U, où N est la fréquence de Brunt-Väisälä, H la hauteur du relief et U le vent. Petit devant 1, l’air passe par-dessus. Supérieur à 1, il est bloqué, contourne l’obstacle, ou déferle et engendre une tempête de versant.'],
    ['fig', 'rhi', 'Coupe verticale simulée sous le vent d’une montagne. Bleu : vers le lidar. Rouge : en éloignement.'],
    ['p', 'Un ressaut sépare le courant rapide de versant et la zone lente en aval. Sous la crête de l’onde piégée peut naître un rotor, où le vent au sol se retourne. Pendant T-REX, dans la Sierra Nevada, un lidar du DLR a suivi ces structures : elles se déplacent et se déforment en quelques minutes.'],
    ['h', 'Choisir le balayage'],
    ['l', ['RHI dans l’axe du vent : la meilleure coupe pour une onde, un ressaut ou une tête de brise.', 'PPI à basse élévation : la carte d’un front ou d’un sillage.', 'VAD : à proscrire dans un rotor, puisque le cercle mélange deux sens de vent.']],
    ['p', 'Une radiale nulle n’est pas un vent nul : le vent peut être perpendiculaire au faisceau. Dans une RHI, cette ligne zéro doit toujours être interprétée avec la géométrie.'],
  ], retenir: ['Ascendance, puis rotation depuis le sol, puis changement d’aérosols : front de densité.', 'N H / U gouverne le choix entre survol, blocage et déferlement.', 'Le VAD suppose l’homogénéité : un rotor la viole.'], sources: [S.wilbanks, S.brise, S.rotor] },

  { id: 'modele', niveau: 'avance', titre: 'Confronter profil et modèle', but: 'Représentativité, scores, assimilation', corps: [
    ['p', 'Un écart entre lidar et modèle, noté O − B, contient trois choses : l’erreur du modèle, l’erreur de mesure et l’erreur de représentativité. La troisième est souvent la plus grande et la plus oubliée.'],
    ['h', 'Comparer les mêmes échelles'],
    ['p', 'Un modèle à maille de 1,3 km ne résout pas 1,3 km : sa résolution effective est plutôt de cinq à dix mailles. Une mesure locale moyennée pendant T représente, par l’hypothèse de Taylor, une longueur L = U T. À 10 m/s, 10 minutes valent 6 km : c’est l’ordre de grandeur cohérent avec un tel modèle. À 3 m/s, il faudrait plus de 30 minutes.'],
    ['p', 'La hauteur demande la même attention. Le sol du modèle n’est pas le sol réel. En plaine, on compare à même hauteur au-dessus du sol. En montagne, au-dessus du relief, l’altitude au-dessus de la mer est parfois plus pertinente. Il faut écrire le choix.'],
    ['h', 'La double pénalité'],
    ['p', 'Une rampe bien prévue mais décalée d’une heure est punie deux fois : une fois pour l’avoir annoncée au mauvais moment, une fois pour l’avoir manquée au bon. Une prévision lisse, sans rampe, peut obtenir une meilleure erreur quadratique tout en étant inutile.'],
    ['fig', 'penalite', 'Déplace la prévision fine et compare son erreur à celle d’une prévision lisse. Série simulée.'],
    ['l', ['Scores à voisinage, comme le FSS, ou tolérance temporelle : ils créditent un événement bien vu mais décalé.', 'Scores par événement : détection, fausse alerte, erreur de phase et d’amplitude séparées.', 'CRPS pour un ensemble : il généralise l’erreur absolue à une distribution, et récompense un ensemble à la fois fin et fiable.']],
    ['h', 'Lire un biais'],
    ['p', 'Un biais moyen nul peut cacher +2 m/s la nuit et −2 m/s le jour. Il faut stratifier par heure, stabilité, secteur et hauteur avant de conclure. Un biais du modèle en régime stable accuse la turbulence ; un biais par secteur accuse la rugosité ou le relief, ou le lidar lui-même.'],
    ['h', 'Vers l’assimilation'],
    ['p', 'Le réseau européen E-PROFILE traite déjà de façon harmonisée des lidars Doppler de plusieurs pays, sous forme de profils moyennés sur 10 minutes. Pour l’assimilation, les niveaux voisins ont des erreurs corrélées, ne serait-ce que par le recouvrement des portes. Les donner tous comme indépendants accorde trop de poids au profil : on espace les niveaux ou on gonfle l’erreur d’observation.'],
  ], retenir: ['O − B = erreur du modèle + mesure + représentativité.', 'Choisir la durée de moyenne d’après U T et la résolution effective.', 'Séparer phase et amplitude avant de juger une prévision de rampe.'], sources: [S.eprofile, S.ecmwf] },
];

const q = (dossier, liste) => liste.map(([s, t, faux, x], i) => ({ id: `d-${dossier}-${i + 1}`, th: 'vent', cours: dossier, s, t, faux, x }));
export const QUESTIONS = [
  ...q('forces', [
    ['À 48° de latitude, un gradient de 2 hPa pour 100 km donne un vent géostrophique d’environ…', '15 m/s', ['8 m/s', '30 m/s'], '1 hPa pour 100 km vaut environ 7,7 m/s à cette latitude ; la relation est linéaire.'],
    ['Un géostrophique calculé au bord d’une dépression creuse dépasse la mesure en altitude. Explication la plus probable ?', 'La courbure cyclonique', ['Un lidar mal étalonné', 'Une advection froide'], 'Le vent du gradient est inférieur au géostrophique en courbure cyclonique.'],
    ['Pour quel écoulement l’équilibre géostrophique est-il le moins adapté ?', 'Une brise de mer de 50 km', ['Une onde de Rossby', 'Un flux d’ouest sur l’Atlantique'], 'À cette échelle, le nombre de Rossby atteint ou dépasse 1.'],
    ['Nuit claire, vent tournant de 35° à droite entre 40 et 250 m. Première hypothèse ?', 'Le frottement en régime stable', ['Une advection chaude intense', 'Une erreur de nord du lidar'], 'Une erreur de nord décale tous les niveaux de la même façon. Une forte rotation dans la couche stable est normale.'],
  ]),
  ...q('couche', [
    ['À 21 h, la variance de w est nulle au-dessus de 150 m, mais les aérosols montent à 1 400 m. Que voit-on ?', 'La couche résiduelle', ['Un défaut du lidar', 'Une couche convective active'], 'Les aérosols gardent la trace du mélange de la journée, alors que la turbulence a cessé.'],
    ['Quelle correction s’impose avant de comparer l’écart type de w à un seuil ?', 'Retrancher la variance du bruit instrumental', ['Diviser par le vent moyen', 'Multiplier par le CNR'], 'Le bruit ajoute une variance qui augmente quand le CNR baisse, donc avec la distance.'],
    ['Par après-midi convective, un profil sur 30 secondes montre w = +2 m/s partout. C’est probablement…', 'Un thermique', ['Un front froid', 'Un défaut de verticalité'], 'Un thermique traverse souvent toute la couche. Il faut moyenner sur plusieurs d’entre eux.'],
    ['Quand les deux définitions de la hauteur de mélange s’accordent-elles le mieux ?', 'En milieu d’après-midi', ['Au coucher du soleil', 'En fin de nuit'], 'Le mélange actif occupe alors toute la profondeur où les aérosols sont répartis.'],
  ]),
  ...q('profil', [
    ['Que signifie L = +20 m ?', 'Régime très stable', ['Régime neutre', 'Régime convectif'], 'L positif : stable. Petit en valeur absolue : la flottabilité domine dès quelques dizaines de mètres.'],
    ['En régime stable, au-delà de z ≈ L, le profil de vent tend à devenir…', 'Linéaire', ['Constant', 'Strictement logarithmique'], 'Le terme β z/L l’emporte sur le logarithme.'],
    ['Pourquoi un α moyen annuel est-il un mauvais outil d’extrapolation ?', 'Il mélange des régimes de stabilité opposés', ['Il ignore la pression', 'Il suppose un vent géostrophique'], 'Jour et nuit forment deux populations. La vitesse moyenne et sa distribution en sont faussées.'],
    ['Nuit stable, couche limite de 100 m. Jusqu’où Monin-Obukhov est-elle fondée ?', 'Une dizaine de mètres', ['Une centaine de mètres', 'Tout le profil'], 'La couche de surface occupe environ le dixième inférieur de la couche limite.'],
  ]),
  ...q('turbulence', [
    ['On passe la durée de moyenne de 10 à 40 minutes. L’erreur d’échantillonnage est…', 'Divisée par 2', ['Divisée par 4', 'Inchangée'], 'Elle varie comme 1/√T, tant que l’écoulement reste stationnaire.'],
    ['σ = 2 m/s, échelle intégrale 15 s, moyenne sur 10 min : l’erreur vaut environ…', '0,45 m/s', ['0,08 m/s', '1,2 m/s'], '2 × √(30/600) = 0,45. La formule σ/√600 donnerait 0,08, à tort : les valeurs sont corrélées.'],
    ['Où la moyenne dans le volume lidar retire-t-elle la plus grande part de variance ?', 'Près du sol, par nuit stable', ['À 500 m, en convection', 'Partout de la même façon'], 'Les tourbillons y sont petits devant la longueur sondée.'],
    ['Deux sites annoncent des rafales très différentes pour le même coup de vent. À vérifier d’abord ?', 'La fenêtre de moyenne des rafales', ['La marque des capteurs', 'La température'], 'Un maximum sur 3 s et un maximum sur 1 min ne sont pas comparables. L’exposition vient juste après.'],
  ]),
  ...q('doppler', [
    ['À 1,55 µm, une radiale de 10 m/s décale la fréquence d’environ…', '12,9 MHz', ['1,29 MHz', '129 MHz'], 'Δf = 2 V/λ, soit 1,29 MHz par m/s.'],
    ['À quoi sert le modulateur acousto-optique ?', 'À connaître le signe de la vitesse', ['À augmenter la portée', 'À réduire la zone aveugle'], 'Il décale la fréquence du vent nul, ce qui sépare éloignement et rapprochement.'],
    ['Deux lidars différents affichent −20 dB. Peut-on dire que leurs mesures se valent ?', 'Non, le CNR dépend de la bande de détection', ['Oui, le décibel est une unité absolue', 'Oui, à même longueur d’onde'], 'Le bruit est intégré sur une bande propre à chaque instrument, et le nombre de tirs moyennés diffère.'],
    ['Pour un lidar continu focalisé, la longueur sondée augmente avec la distance comme…', 'Son carré', ['Sa racine', 'Elle est constante'], 'D’où un excellent usage à courte distance et une limite pratique vers 200 m.'],
  ]),
  ...q('volume', [
    ['Une impulsion de 400 ns correspond à une tranche instantanée de…', '60 m', ['120 m', '30 m'], 'c τ / 2 = 3·10⁸ × 4·10⁻⁷ / 2.'],
    ['Cadence de tir de 20 kHz : la distance sans ambiguïté vaut…', '7,5 km', ['15 km', '3 km'], 'R = c / (2 PRF).'],
    ['Portes tous les 20 m, longueur sondée de 60 m : les valeurs voisines sont…', 'Corrélées', ['Indépendantes', 'Inutilisables'], 'Les volumes se recouvrent aux deux tiers. C’est important pour l’assimilation et les statistiques.'],
    ['Quel est l’effet le plus insidieux d’un seuil de CNR sévère ?', 'Un biais de sélection sur les masses d’air propres', ['Une hausse du bruit', 'Une erreur de direction'], 'Les données conservées sont bonnes, mais elles ne représentent plus tous les temps.'],
  ]),
  ...q('vad', [
    ['Dans un VAD, la moyenne de la sinusoïde renseigne sur…', 'La vitesse verticale', ['La direction', 'Le vent horizontal'], 'Le décalage vaut w sin φ.'],
    ['À 500 m de hauteur, passer de 75° à 60° d’élévation…', 'Double environ le diamètre sondé', ['Le divise par deux', 'Ne le change pas'], 'Le diamètre vaut 2 h / tan φ : 270 m, puis 580 m.'],
    ['Résidu excellent, mais un seul quadrant valide. Que faire du vecteur restitué ?', 'L’écarter, le système est mal conditionné', ['Le garder, le résidu fait foi', 'Ne garder que la vitesse verticale'], 'Sur un petit arc, amplitude, phase et décalage se confondent : une faible erreur en crée une grande.'],
    ['Par vent faible et direction très variable, la moyenne vectorielle d’un lidar est… que celle de coupelles.', 'Plus faible', ['Plus forte', 'Identique'], 'Les vecteurs opposés se compensent, pas les vitesses scalaires.'],
  ]),
  ...q('limites', [
    ['Lidar sur une crête, vent perpendiculaire. Le vent restitué est plutôt…', 'Sous-estimé', ['Surestimé', 'Exact'], 'w passe de positif à négatif d’amont en aval : h ∂w/∂x est négatif.'],
    ['Peut-on réduire l’erreur de relief en resserrant le cône ?', 'Non, elle ne dépend pas de l’élévation', ['Oui, d’un facteur tan φ', 'Oui, si l’on vise à 85°'], 'Pour un gradient linéaire de w, l’angle disparaît du calcul. Resserrer amplifie en plus le bruit.'],
    ['En DBS et en régime instable, la variance horizontale est surtout…', 'Surestimée par contamination de w', ['Sous-estimée par le bruit', 'Correcte'], 'Newman et al. rapportent plus de 60 % de surestimation dans ces conditions.'],
    ['Pluie uniforme sur le cercle de balayage. Quelle composante est la plus touchée ?', 'La vitesse verticale', ['La direction', 'Le vent horizontal'], 'La chute des gouttes décale toutes les radiales de la même quantité.'],
  ]),
  ...q('jet', [
    ['À 30° de latitude, la période d’inertie est de…', '24 h', ['16 h', '12 h'], 'T = 2π/f ; avec sin 30° = 0,5, elle vaut un jour sidéral environ.'],
    ['Selon Van de Wiel et al., le vent nocturne oscille autour…', 'Du vent d’équilibre nocturne', ['Du vent géostrophique', 'Du vent moyen de la journée'], 'L’équilibre inclut le frottement qui subsiste dans la couche stable.'],
    ['Quel indice distingue le mieux un jet d’inertie d’un jet de pente ?', 'La rotation horaire continue au fil de la nuit', ['La présence d’un maximum', 'Un vent faible au sol'], 'Les deux ont un nez et un sol calme. Seul le premier tourne à la période d’inertie.'],
    ['Un modèle trop diffusif en régime stable produit un jet…', 'Trop faible et trop haut', ['Trop fort et trop bas', 'Trop tardif seulement'], 'Le mélange excessif redistribue la quantité de mouvement et épaissit la couche.'],
  ]),
  ...q('hodo', [
    ['Hémisphère nord, vent de 200° à 800 m et 240° à 2 000 m. L’advection est…', 'Chaude', ['Froide', 'Nulle'], 'De 200° à 240°, le vent tourne à droite.'],
    ['Entre 50 et 400 m, le vent tourne de 25° à droite. Peut-on conclure à une advection chaude ?', 'Non, le frottement suffit à l’expliquer', ['Oui, la règle est générale', 'Oui, si le ciel est clair'], 'La règle suppose un vent quasi géostrophique, donc au-dessus de la couche de frottement.'],
    ['Un hodographe rectiligne passant par l’origine indique une advection…', 'Nulle', ['Chaude', 'Froide'], 'Sans rotation, sin δ = 0 : le vent souffle le long des isothermes.'],
    ['Dans l’hémisphère nord, le vent thermique laisse l’air froid…', 'À sa gauche', ['À sa droite', 'Derrière lui'], 'Comme le géostrophique avec les basses pressions.'],
  ]),
  ...q('locaux', [
    ['La vitesse d’un courant de densité double si son contraste thermique est multiplié par…', '4', ['2', '8'], 'c varie comme √(g′ h).'],
    ['Au passage d’un front de brise, le changement de direction apparaît d’abord…', 'Près du sol', ['Au sommet de la couche', 'Partout à la fois'], 'L’air dense arrive par en dessous, avec une ascendance juste avant.'],
    ['Dans une RHI, une ligne de radiale nulle signifie…', 'Un vent nul ou perpendiculaire au faisceau', ['Un vent nul', 'Un manque d’aérosols'], 'La géométrie doit trancher entre les deux.'],
    ['N = 0,01 s⁻¹, relief de 1 500 m, vent de 10 m/s : l’air est plutôt…', 'Bloqué ou déferlant', ['En survol facile', 'Indifférent au relief'], 'N H / U = 1,5, supérieur à 1.'],
  ]),
  ...q('modele', [
    ['Vent de 5 m/s : quelle durée de moyenne représente environ 6 km ?', '20 minutes', ['10 minutes', '1 heure'], 'L = U T, donc T = 6 000 / 5 = 1 200 s.'],
    ['Une prévision lisse bat une prévision fine en erreur quadratique. On peut conclure que…', 'Rien encore : la double pénalité peut l’expliquer', ['Le modèle fin est moins bon', 'La maille fine est inutile'], 'Il faut séparer phase et amplitude, ou utiliser un score à voisinage.'],
    ['Biais nul en moyenne, mais positif la nuit et négatif le jour. Premier suspect ?', 'Le schéma de turbulence', ['L’étalonnage du lidar', 'La résolution horizontale'], 'Un cycle diurne d’erreur suit la stabilité, donc le mélange vertical.'],
    ['Assimiler comme indépendantes 30 portes qui se recouvrent conduit à…', 'Donner trop de poids au profil', ['Perdre le profil', 'Réduire son influence'], 'Les erreurs corrélées sont comptées plusieurs fois.'],
  ]),
];

// Études de cas : données simulées. options : [texte, juste ?, commentaire]
export const CAS = [
  { id: 'jet', titre: 'Un maximum à 220 mètres', but: 'Plaine, 48° N, trois heures du matin', dossiers: ['jet', 'couche'], fig: 'c-jet', contexte: 'Nuit claire de juillet, après une journée convective. Le lidar profile en VAD toutes les 10 minutes. Le modèle prévoit 11 m/s à 200 m ; tu en mesures 16. Au mât de 10 m, le vent est de 2 m/s.', etapes: [
    { q: 'Quel est ton diagnostic ?', options: [
      ['Un jet nocturne d’origine inertielle', true, 'Nuit claire, journée convective, découplage du sol et maximum près du sommet de l’inversion : tout concorde.'],
      ['L’approche d’un front', false, 'Un front modifierait aussi le vent au-dessus du jet et s’accompagnerait d’un signal de pression. Ici, le vent rejoint 11 m/s vers 500 m.'],
      ['Un artefact dû au volume sondé', false, 'Le volume sondé lisse un maximum, il n’en crée pas. Le jet réel est au moins aussi fort que le jet mesuré.']] },
    { q: 'Quelle donnée vérifies-tu pour confirmer le mécanisme ?', options: [
      ['L’évolution de la direction à 220 m depuis le coucher du soleil', true, 'Une rotation horaire régulière signe l’oscillation. À cette latitude, l’écart au vent d’équilibre tourne d’environ 22° par heure.'],
      ['Le CNR à 220 m', false, 'Il valide la qualité de la mesure, pas l’origine du jet.'],
      ['La température au sol', false, 'Elle confirme l’inversion, condition nécessaire à tous les jets nocturnes, sans départager les mécanismes.']] },
    { q: 'Que prévois-tu à 150 m et au sol entre 7 h et 10 h ?', options: [
      ['Baisse à 150 m, renforcement et rafales au sol', true, 'La convection érode l’inversion, atteint le jet et mélange sa quantité de mouvement vers le bas. L’heure exacte dépend du chauffage et de la hauteur du jet.'],
      ['Maintien à 150 m, calme au sol', false, 'Ce serait vrai sans chauffage, par exemple sous un ciel couvert en hiver.'],
      ['Renforcement aux deux niveaux', false, 'Le gradient de pression ne change pas : le mélange redistribue, il n’ajoute rien en moyenne sur la couche.']] }],
    bilan: 'Le modèle sous-estime le jet de 5 m/s, un biais classique quand le mélange stable est trop diffusif. Sur la prévision du matin, l’enjeu est l’heure de l’érosion, plus que l’amplitude.' },

  { id: 'pluie', titre: 'Des descendances de 6 m/s', but: 'Faisceau vertical, fin d’après-midi', dossiers: ['limites', 'doppler'], fig: 'c-pluie', contexte: 'À 300 m, w passe en quelques minutes de valeurs faibles à −6 m/s et s’y maintient. Le CNR gagne plusieurs décibels au même moment. Un collègue y voit une rafale descendante.', etapes: [
    { q: 'Que réponds-tu ?', options: [
      ['Ce sont surtout des gouttes de pluie', true, 'La valeur est stable, typique d’une vitesse de chute, et le CNR monte avec le début des échos de gouttes.'],
      ['C’est bien une rafale descendante', false, 'Près du sol, w tendrait vers zéro et le vent horizontal divergerait fortement. Une descendance uniforme et durable à 300 m est suspecte.'],
      ['Le lidar a perdu sa verticalité', false, 'Un défaut de verticalité projette une part du vent horizontal, mais il n’apparaît pas en quelques minutes avec une hausse du CNR.']] },
    { q: 'Que fais-tu du vent horizontal issu du VAD pendant l’épisode ?', options: [
      ['Je le garde avec un indicateur, après contrôle du résidu', true, 'Si la pluie est uniforme sur le cercle, la chute passe dans w. Un résidu élevé révèle une pluie irrégulière, et il faut alors rejeter.'],
      ['Je le rejette toujours', false, 'C’est prudent, mais cela élimine les situations perturbées et biaise la climatologie.'],
      ['Je le garde sans réserve', false, 'Une averse irrégulière contamine aussi u et v.']] },
    { q: 'Et de la hauteur de mélange calculée par la variance de w ?', options: [
      ['Je l’invalide sur toute la période', true, 'La variance mesurée est celle des vitesses de chute, pas de la turbulence. Un spectre à deux pics permettrait au mieux de séparer l’air.'],
      ['Je soustrais 6 m/s à w', false, 'La vitesse de chute varie avec la taille des gouttes et l’intensité : la variance resterait contaminée.'],
      ['Je la conserve, la variance ignore la moyenne', false, 'Vrai pour un décalage constant, mais les gouttes ajoutent leur propre dispersion.']] }],
    bilan: 'Une vitesse verticale aberrante avec un CNR en hausse doit déclencher un indicateur de précipitation. Un simple disdromètre ou un pluviomètre à côté du lidar lève presque toujours le doute.' },

  { id: 'crete', titre: 'Huit pour cent de moins que le mât', but: 'Campagne sur une crête orientée nord-sud', dossiers: ['limites', 'vad'], fig: 'c-crete', contexte: 'Un lidar en VAD est comparé pendant trois mois à un mât voisin, à 100 m de hauteur. L’accord est bon en moyenne, mais l’écart dépend du secteur. Le coefficient de détermination de l’ajustement dépasse 0,99 partout.', etapes: [
    { q: 'D’où vient l’écart ?', options: [
      ['De la courbure de l’écoulement au-dessus de la crête', true, 'Il est maximal quand le vent croise la crête, à l’est et à l’ouest, et négatif : exactement le signe de h ∂w/∂x sur un sommet.'],
      ['Du sillage du mât', false, 'Le sillage toucherait un secteur étroit, et réduirait la mesure du mât, donc un écart positif.'],
      ['D’une erreur d’étalonnage du lidar', false, 'La vitesse radiale repose sur une longueur d’onde et une horloge : une erreur d’échelle ne dépendrait pas du secteur.']] },
    { q: 'On te propose de passer de 60° à 75° d’élévation. Ton avis ?', options: [
      ['Inutile pour ce biais, et le bruit augmentera', true, 'Pour un gradient linéaire de w, l’élévation s’élimine. Et cos φ passe de 0,50 à 0,26 : l’erreur aléatoire double presque.'],
      ['Utile, le cercle sera plus petit', false, 'L’écart de w entre bords diminue, mais sa projection sur le faisceau augmente d’autant.'],
      ['Utile, à condition de moyenner plus', false, 'Moyenner réduit le bruit, pas un biais.']] },
    { q: 'Quelle correction retiens-tu ?', options: [
      ['Un facteur par secteur tiré d’un modèle d’écoulement, validé par le mât', true, 'C’est l’approche publiée. Le mât sert de contrôle indépendant. Plusieurs lidars convergents seraient l’alternative.'],
      ['Un facteur unique de 1,04', false, 'Il corrigerait la moyenne en dégradant les secteurs nord et sud, déjà justes.'],
      ['Écarter les secteurs est et ouest', false, 'Si ce sont les vents dominants, la campagne perd son intérêt.']] }],
    bilan: 'Un excellent ajustement ne prouve pas l’exactitude. L’erreur de relief a la forme exacte du signal cherché : seule une information extérieure peut la révéler.' },

  { id: 'advection', titre: 'Trente degrés entre 500 et 1 500 mètres', but: 'Hodographe, 48° N, en journée', dossiers: ['hodo', 'forces'], fig: 'c-hodo', contexte: 'Ciel voilé, vent soutenu. Les moyennes sur 30 minutes donnent 230° et 10 m/s à 500 m, 260° et 14 m/s à 1 500 m. La couche de frottement est estimée à 400 m. Température moyenne de la couche : 280 K.', etapes: [
    { q: 'Quelle advection déduis-tu ?', options: [
      ['Chaude', true, 'De 230° à 260°, le vent tourne à droite avec la hauteur, au-dessus de la couche de frottement.'],
      ['Froide', false, 'Il faudrait une rotation à gauche dans l’hémisphère nord.'],
      ['On ne peut rien dire', false, 'Les conditions sont réunies : niveaux hors frottement, vent soutenu, moyenne assez longue.']] },
    { q: 'Quel ordre de grandeur ? f T / (g Δz) vaut ici 3,1 × 10^{-6} (unités SI).', options: [
      ['0,8 K par heure', true, '3,1·10⁻⁶ × 10 × 14 × sin 30° = 2,2·10⁻⁴ K/s, soit 0,78 K/h.'],
      ['0,1 K par heure', false, 'Refais le produit : 10 × 14 × 0,5 = 70, puis multiplie par 3,1·10⁻⁶ et par 3 600.'],
      ['5 K par heure', false, 'Trop élevé, même pour un front marqué. Vérifie le sinus et la conversion en heures.']] },
    { q: 'Avec 5° d’incertitude sur chaque direction, que vaut ce chiffre ?', options: [
      ['Le signe est sûr, la valeur l’est à 25 % près', true, 'Les deux erreurs combinées donnent environ 7° sur δ, soit sin δ entre 0,39 et 0,60. L’écart au géostrophique s’y ajoute.'],
      ['Il est exact au dixième', false, 'La formule est sensible à δ, et le vent réel n’est jamais purement géostrophique.'],
      ['Il est inutilisable', false, 'Le signe et l’ordre de grandeur restent robustes avec 30° de rotation. Ce serait vrai à 5 ou 10°.']] }],
    bilan: 'Advection chaude nette sous un voile nuageux : l’image d’un front chaud qui approche. À suivre dans les profils suivants, avec l’épaississement de la couche où le vent tourne.' },

  { id: 'rotor', titre: 'Des radiales qui changent de signe', but: 'RHI vers la montagne, situation de foehn', dossiers: ['locaux', 'vad'], fig: 'c-rhi', contexte: 'Le lidar est installé en aval d’une montagne et balaie vers elle. Les vitesses négatives se rapprochent du lidar. Entre 1,5 et 3,5 km, sous 500 m, une poche de vitesses positives apparaît et se déforme d’un balayage à l’autre.', etapes: [
    { q: 'Comment lis-tu cette poche ?', options: [
      ['Un rotor : le vent au sol y souffle vers la montagne', true, 'Le courant de versant décolle au ressaut, et un retour se forme dessous. Son évolution rapide est caractéristique.'],
      ['Un repliement de vitesse', false, 'Le repliement donnerait un saut brutal vers la valeur opposée de la bande, pas une transition passant par zéro.'],
      ['Une brise de vallée', false, 'Elle serait étendue et régulière, non confinée sous un ressaut par vent fort en altitude.']] },
    { q: 'Le profil VAD du même lidar, pris juste avant, est-il exploitable à 300 m ?', options: [
      ['Non, si le cercle touche le rotor ou le ressaut', true, 'L’hypothèse d’homogénéité est violée. À 300 m et 75°, le cercle fait 160 m : il faut regarder où il tombe, et le résidu.'],
      ['Oui, le VAD est une moyenne', false, 'Moyenner deux sens de vent opposés donne une valeur qui n’existe nulle part.'],
      ['Oui, si le CNR est bon', false, 'Le CNR qualifie chaque radiale, pas l’hypothèse de reconstruction.']] },
    { q: 'Que transmets-tu en priorité à un aérodrome voisin ?', options: [
      ['Turbulence potentiellement sévère et inversions de vent au sol, évolutives', true, 'C’est le danger immédiat. La position du ressaut peut bouger de plusieurs kilomètres en peu de temps.'],
      ['Le vent moyen sur 10 minutes', false, 'Il serait faible, donc faussement rassurant.'],
      ['La vitesse maximale en altitude', false, 'Utile, mais elle n’alerte pas sur le retournement au sol.']] }],
    bilan: 'La coupe RHI montre en une image ce qu’aucun profil isolé ne peut révéler. La stratégie de balayage fait partie du diagnostic.' },

  { id: 'cnr', titre: 'Plus rien au-dessus de 900 mètres', but: 'Profil de CNR, après un front froid', dossiers: ['volume', 'couche'], fig: 'c-cnr', contexte: 'Depuis le passage du front, les profils s’arrêtent à 900 m, contre 2 000 m la veille. L’instrument n’a pas changé de réglage. Le seuil est fixé à −23 dB.', etapes: [
    { q: 'Quelle cause est la plus probable ?', options: [
      ['Un air propre au-dessus de la couche mélangée', true, 'Le CNR est élevé et régulier puis chute sans pic préalable : les aérosols manquent. C’est typique après un front.'],
      ['Un nuage à 900 m', false, 'Un nuage donnerait d’abord un pic de CNR, puis une extinction.'],
      ['Une fenêtre sale', false, 'La perte toucherait toutes les distances, y compris les premières portes.']] },
    { q: 'On suggère d’abaisser le seuil à −30 dB. Que préfères-tu ?', options: [
      ['Accumuler plus longtemps et filtrer aussi par cohérence', true, 'La sensibilité augmente comme la racine du temps, et la cohérence avec les voisins écarte les pics de bruit.'],
      ['Abaisser le seuil, plus de données valent mieux', false, 'Sans autre contrôle, des vitesses tirées du bruit se répartissent sur toute la bande et faussent moyenne et variance.'],
      ['Interpoler avec le modèle', false, 'Le profil ne serait plus une observation, et ne pourrait plus servir à vérifier ce modèle.']] },
    { q: 'Quel risque pour ta climatologie du vent à 1 200 m ?', options: [
      ['Sous-représenter les situations postfrontales', true, 'Les vents de nord-ouest en air propre manqueront plus souvent. Il faut publier la disponibilité par secteur et par saison.'],
      ['Aucun, les données gardées sont bonnes', false, 'Chaque valeur est juste, mais l’échantillon ne l’est plus.'],
      ['Une erreur sur la direction', false, 'La direction conservée est correcte : c’est sa fréquence d’apparition qui est faussée.']] }],
    bilan: 'L’absence de données est une information météorologique. Une disponibilité qui dépend du temps qu’il fait est un biais, pas un simple manque.' },

  { id: 'rampe', titre: 'La rampe en avance', but: 'Prévision à court terme, front en approche', dossiers: ['modele', 'locaux'], fig: 'c-rampe', contexte: 'Le modèle annonce une hausse de 6 à 15 m/s à 16 h 40 sur ton site. Un lidar situé 45 km en amont vient de voir passer le front à 14 h 20. Les observations successives lui donnent une vitesse de 15 m/s, perpendiculairement au front.', etapes: [
    { q: 'À quelle heure attends-tu la rampe ?', options: [
      ['Vers 15 h 10', true, '45 000 / 15 = 3 000 s, soit 50 minutes. L’incertitude vient de la vitesse du front et de son orientation.'],
      ['Vers 16 h 40, comme le modèle', false, 'Le front est déjà en avance de plus d’une heure en amont : l’erreur de phase est observée, il faut la reporter.'],
      ['Vers 14 h 50', false, 'Il faudrait 25 m/s. Refais la division.']] },
    { q: 'Comment décris-tu l’erreur du modèle ?', options: [
      ['Une erreur de phase, amplitude à vérifier', true, 'La structure est là, au mauvais moment. Garder la forme prévue et la décaler est souvent la meilleure correction à court terme.'],
      ['Une erreur d’intensité', false, 'Rien ne l’indique encore : la hausse mesurée en amont est comparable à celle prévue.'],
      ['Un échec, à remplacer par la persistance', false, 'La persistance manquerait complètement la rampe.']] },
    { q: 'Au bilan, l’erreur quadratique classe une prévision lisse devant ce modèle. Tu proposes…', options: [
      ['Un score par événement, avec phase et amplitude séparées', true, 'La double pénalité a puni une information pourtant utile. Un score à tolérance temporelle irait dans le même sens.'],
      ['D’adopter la prévision lisse', false, 'Elle n’aurait prévenu personne.'],
      ['De lisser le modèle', false, 'Le score s’améliorerait, pas l’utilité.']] }],
    bilan: 'Une observation en amont transforme un modèle en retard en bonne prévision à une heure. Le score doit mesurer ce qui compte pour la décision.' },

  { id: 'approche', titre: 'Perte de vent de face en finale', but: 'Lidar d’aéroport, balayage de l’axe d’approche', dossiers: ['locaux', 'volume'], fig: 'c-approche', contexte: 'Air sec, relief au sud du terrain. Le lidar, proche de la piste, suit l’axe de descente. La courbe donne le vent de face selon la distance au seuil de piste. Un avion parcourt l’axe de droite à gauche.', etapes: [
    { q: 'La variation justifie-t-elle une alerte ?', options: [
      ['Oui, elle dépasse 15 nœuds', true, 'De 10 à 1 m/s, la perte est de 9 m/s, soit 17,5 nœuds. Le seuil usuel d’un cisaillement significatif est de 15 nœuds.'],
      ['Non, 9 est inférieur à 15', false, 'Attention aux unités : la courbe est en m/s. 9 m/s font 17,5 nœuds.'],
      ['Non, le vent ne change pas de sens', false, 'C’est la variation du vent de face qui modifie la portance, même sans inversion.']] },
    { q: 'Pourquoi la vitesse radiale est-elle ici presque le vent de face ?', options: [
      ['Le faisceau est presque aligné avec la trajectoire', true, 'L’erreur vient du cosinus de l’angle : 1,5 % à 10°, mais 13 % à 30°. Elle grandit près du seuil si le lidar est décalé de l’axe.'],
      ['Le lidar mesure le vecteur complet', false, 'Un faisceau ne donne qu’une composante.'],
      ['Le vent vertical est nul', false, 'Il ne l’est pas près du relief, mais sa projection reste faible à 3° de pente.']] },
    { q: 'Une averse arrive sur l’axe. Quelle décision ?', options: [
      ['Basculer sur le radar et les anémomètres, en surveillant la portée', true, 'Le lidar excelle en air clair et le radar sous la pluie : les deux sont complémentaires.'],
      ['Continuer avec le lidar seul', false, 'Le faisceau est atténué et la portée peut s’effondrer au moment du plus grand risque.'],
      ['Lever l’alerte faute de données', false, 'L’absence de mesure n’est pas une absence de danger.']] }],
    bilan: 'Ici, la bonne grandeur n’est ni la vitesse ni la direction, mais la variation du vent de face sur la distance que parcourt l’avion. Définir la grandeur utile précède toujours le choix du balayage.' },
];
