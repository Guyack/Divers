// Cours « Grandes époques » et « Anglais de travail ». Même format que dossiers.js.
// En plus : *texte* pour une citation en anglais ou un titre, ['tab', [têtes], [lignes]] pour un tableau.
// ['fig', ['frise', début, fin, [[période, début, fin]…]], légende] : frise tirée des événements de contenu.js.

export const NIVEAUX_AUTRES = [
  ['debats', 'Comprendre et discuter', 'Ce qui change, et ce dont les historiens débattent encore.', 'epoques'],
  ['travail', 'Écrire et parler au travail', 'L’anglais des articles, des courbes et des réunions.', 'anglais'],
];

export const DOSSIERS_AUTRES = [
  { id: 'decouper', niveau: 'debats', titre: 'Découper le temps', but: 'D’où viennent nos périodes, et ce qu’elles cachent', corps: [
    ['p', 'Antiquité, Moyen Âge, Temps modernes, époque contemporaine : ce découpage paraît naturel. Il est pourtant récent, savant et européen. Au XIVe siècle, Pétrarque voit entre l’Antiquité et son temps un âge obscur. À la fin du XVIIe siècle, l’Allemand Cellarius en fait un plan de manuel en trois parties.'],
    ['fig', ['frise', -3500, 2000, [['Antiquité', -3300, 476], ['Moyen Âge', 476, 1492], ['Temps modernes', 1492, 1789], ['Contemporaine', 1789, 2000]]], 'À l’échelle réelle, l’Antiquité occupe plus des deux tiers de l’histoire écrite.'],
    ['h', 'Une date n’est pas une rupture'],
    ['p', 'Personne, en 476, n’a cessé d’être romain. Une date de coupure est un repère choisi après coup, pour ce qu’elle symbolise. Le choix révèle une priorité : 1453 met en avant l’Empire byzantin, 1492 l’Atlantique, 1517 la religion.'],
    ['p', 'Jacques Le Goff défendait un « long Moyen Âge », qui dure jusqu’au XVIIIe siècle : l’agriculture, la place de l’Église et le rythme des famines y changent peu. La Renaissance devient alors un épisode, et non une nouvelle ère.'],
    ['h', 'Trois vitesses'],
    ['p', 'Fernand Braudel distingue le temps presque immobile du milieu, le temps lent des sociétés et des économies, et le temps court des événements. Une même année appartient aux trois. Dire qu’une période « commence » suppose donc de préciser laquelle de ces vitesses on regarde.'],
    ['h', 'Ailleurs, d’autres coupures'],
    ['p', 'L’histoire chinoise se raconte par dynasties, celle du monde musulman commence avec l’Hégire. Appliquer « Moyen Âge » au Japon ou à l’Inde est une comparaison commode, pas un fait. Même entre voisins, les mots diffèrent : la *modern history* des Britanniques englobe notre époque contemporaine.'],
  ], retenir: ['Une période est un outil, choisi après coup.', 'La date de coupure dit ce que l’historien juge important.', 'Le découpage en quatre périodes vaut surtout pour l’Europe.'], sources: ['Jacques Le Goff, Faut-il vraiment découper l’histoire en tranches ?, 2014', 'Fernand Braudel, La Méditerranée et le monde méditerranéen à l’époque de Philippe II, 1949'] },

  { id: 'rome', niveau: 'debats', titre: 'Rome est-elle tombée ?', but: 'Chute, transformation, survie en Orient', corps: [
    ['p', 'En 476, Odoacre dépose le jeune Romulus Augustule et renvoie les insignes impériaux à Constantinople. L’événement fait peu de bruit. L’Empire d’Occident avait déjà perdu l’Afrique, la Bretagne, une grande partie de la Gaule et de l’Hispanie, et avec elles l’impôt qui payait l’armée.'],
    ['fig', ['frise', -50, 1500, [['Empire romain', -27, 395], ['Occident', 395, 476], ['Empire romain d’Orient', 395, 1453]]], 'L’Orient, que nous appelons byzantin, se disait romain.'],
    ['h', 'Trois lectures'],
    ['l', ['Le déclin : Edward Gibbon, au XVIIIe siècle, insiste sur la perte des vertus civiques et sur le christianisme.', 'La transformation : Peter Brown, en 1971, décrit une Antiquité tardive créative, du IIIe au VIIIe siècle, plutôt qu’une décadence.', 'La chute matérielle : Bryan Ward-Perkins, en 2005, rappelle que la céramique, les toitures et la circulation des biens reculent nettement en Occident.']],
    ['p', 'Ces lectures ne regardent pas les mêmes sources. Les textes religieux et l’art montrent des continuités. Les fouilles montrent des maisons plus petites et des échanges plus courts. Les deux constats peuvent être vrais en même temps.'],
    ['h', 'Et l’islam ?'],
    ['p', 'Henri Pirenne plaçait la vraie rupture au VIIe siècle : les conquêtes arabes auraient fermé la Méditerranée et rejeté l’Europe vers le nord. L’archéologie a beaucoup affaibli cette thèse, car le commerce déclinait déjà avant. Elle garde un mérite : poser la question à l’échelle de toute la mer.'],
    ['p', 'Depuis quelques années, le climat et les épidémies sont entrés dans le débat, avec la peste de Justinien, à partir de 541. Leur poids exact reste discuté.'],
  ], retenir: ['476 est un symbole ; la perte des provinces et de l’impôt compte davantage.', 'L’Empire romain continue en Orient jusqu’en 1453.', 'Continuité culturelle et recul matériel peuvent coexister.'], sources: ['Peter Brown, Le Monde de l’Antiquité tardive, 1971', 'Bryan Ward-Perkins, La Chute de Rome, 2005', 'Henri Pirenne, Mahomet et Charlemagne, 1937'] },

  { id: 'an-mil', niveau: 'debats', titre: 'L’an mil et les seigneurs', but: 'Féodalité, seigneurie, une révolution discutée', corps: [
    ['p', 'Deux mots sont souvent confondus. La féodalité relie des puissants entre eux : un vassal jure fidélité à un seigneur et reçoit un fief. La seigneurie relie un puissant à ceux qui travaillent la terre : elle prélève, juge et contraint. L’immense majorité de la population n’a connu que la seconde.'],
    ['fig', ['frise', 750, 1350, [['Carolingiens', 751, 987], ['Capétiens directs', 987, 1328]]], 'Le pouvoir royal se fragmente, puis se reconstruit lentement.'],
    ['h', 'Une mutation autour de l’an mil ?'],
    ['p', 'Dans les années 1950, Georges Duby étudie le Mâconnais. Il y voit l’autorité publique s’effondrer vers 980-1030 au profit de maîtres de châteaux. D’autres régions donnent des résultats proches, et l’idée d’une « mutation féodale » rapide et violente s’impose.'],
    ['p', 'Dans les années 1990, Dominique Barthélemy la conteste. Ce qui change, dit-il, ce sont surtout les documents : les moines abandonnent les formules anciennes et décrivent enfin des conflits qui existaient déjà. La mutation serait en partie une révélation par les sources.'],
    ['h', 'La leçon de méthode'],
    ['p', 'Un phénomène qui apparaît dans les archives n’est pas forcément nouveau. Il peut être simplement mieux enregistré. C’est le même piège que celui d’une série de mesures dont l’instrument change en cours de route.'],
    ['p', 'Quant aux « terreurs de l’an mil », ces foules paralysées par la peur de la fin du monde, elles doivent beaucoup aux récits du XIXe siècle. Les attentes de fin des temps ont existé, sans panique générale attestée.'],
  ], retenir: ['Féodalité : entre puissants. Seigneurie : sur les paysans.', 'La « mutation de l’an mil » est débattue depuis les années 1990.', 'Un changement de sources peut imiter un changement de société.'], sources: ['Georges Duby, La Société aux XIe et XIIe siècles dans la région mâconnaise, 1953', 'Dominique Barthélemy, La mutation de l’an mil a-t-elle eu lieu ?, 1997'] },

  { id: 'atlantique', niveau: 'debats', titre: '1492, un monde relié', but: 'Échange colombien, argent, traite', corps: [
    ['p', '1492 ne marque pas la découverte d’un monde vide, mais la mise en relation durable de continents séparés depuis des millénaires. Les conséquences dépassent de loin les intentions de ceux qui embarquent.'],
    ['fig', ['frise', 1400, 1850, [['Traite atlantique', 1500, 1850], ['Argent de Potosí', 1545, 1800]]], 'Bornes arrondies : la traite illégale se poursuit dans les années 1860.'],
    ['h', 'L’échange colombien'],
    ['p', 'Alfred Crosby donne ce nom en 1972 à la circulation des plantes, des animaux et des microbes. Maïs, pomme de terre et manioc changent l’alimentation de l’Europe, de l’Afrique et de la Chine. Chevaux, blé et bétail transforment les Amériques.'],
    ['p', 'Les maladies, jointes à la guerre, au travail forcé et aux déplacements, provoquent un effondrement des populations amérindiennes. Les estimations varient beaucoup, car la population de départ est mal connue. L’ordre de grandeur d’une chute de plus de la moitié en un siècle et demi est largement admis.'],
    ['h', 'L’argent et la Chine'],
    ['p', 'À partir de 1545, la montagne de Potosí, dans l’actuelle Bolivie, fournit une part considérable de l’argent mondial. Beaucoup finit en Chine, qui en a besoin pour sa monnaie et ses impôts. Le centre de gravité de l’économie n’est alors pas en Europe.'],
    ['h', 'La traite'],
    ['p', 'Du XVIe au XIXe siècle, environ 12,5 millions de personnes sont embarquées de force en Afrique vers les Amériques, et près de 2 millions meurent pendant la traversée. Cette estimation repose sur le dépouillement de dizaines de milliers de voyages. La résistance est constante, et la révolution de Saint-Domingue, commencée en 1791, aboutit à l’indépendance d’Haïti en 1804.'],
  ], retenir: ['Échange colombien : plantes, animaux, microbes, dans les deux sens.', 'L’argent américain alimente aussi l’économie chinoise.', 'Environ 12,5 millions d’Africains embarqués de force.'], sources: ['Alfred Crosby, The Columbian Exchange, 1972', 'Base de données SlaveVoyages', 'Serge Gruzinski, Les Quatre Parties du monde, 2004'] },

  { id: 'revolution', niveau: 'debats', titre: 'Pourquoi 1789 ?', but: 'Crise financière, crise sociale, crise politique', corps: [
    ['p', 'La Révolution n’a pas une cause, mais des causes de durées différentes qui se rejoignent en quelques mois. Les séparer est le meilleur moyen de ne pas les confondre.'],
    ['fig', ['frise', 1740, 1820, [['Louis XV', 1740, 1774], ['Louis XVI', 1774, 1792], ['Première République', 1792, 1804], ['Empire', 1804, 1815]]], 'Quinze ans séparent l’avènement de Louis XVI de la prise de la Bastille.'],
    ['l', ['Temps long : une société d’ordres et de privilèges de moins en moins justifiée, une opinion publique qui lit et discute.', 'Temps moyen : une dette aggravée par la guerre d’Amérique, et des réformes fiscales bloquées par les parlements et les notables.', 'Temps court : la mauvaise récolte de 1788, le prix du pain au plus haut à l’été 1789, la convocation des États généraux.']],
    ['h', 'Une crise de l’État avant tout'],
    ['p', 'Le royaume n’est pas pauvre. C’est l’État qui ne peut plus emprunter ni faire payer les privilégiés. En convoquant les États généraux, il ouvre une question qu’il ne contrôle plus : vote-t-on par ordre ou par tête ? Le 17 juin 1789, les députés du tiers état se proclament Assemblée nationale. La souveraineté a changé de mains avant la Bastille.'],
    ['h', 'Rupture ou continuité'],
    ['p', 'Pour Tocqueville, en 1856, la Révolution achève la centralisation commencée par la monarchie. La tradition marxiste y voit la victoire de la bourgeoisie. François Furet, en 1978, remet la politique et les idées au centre et reproche à ses collègues de rejouer l’événement au lieu de l’expliquer.'],
    ['p', 'Roger Chartier pose une question voisine : les Lumières ont-elles fait la Révolution, ou est-ce la Révolution qui a inventé les Lumières comme origine ? Les livres comptent, mais surtout la façon dont on se met à lire, avec moins de révérence.'],
  ], retenir: ['Distinguer causes longues, moyennes et immédiates.', 'La crise est d’abord celle des finances et de l’autorité de l’État.', 'La souveraineté bascule le 17 juin 1789.'], sources: ['Alexis de Tocqueville, L’Ancien Régime et la Révolution, 1856', 'François Furet, Penser la Révolution française, 1978', 'Roger Chartier, Les Origines culturelles de la Révolution française, 1990'] },

  { id: 'industrie', niveau: 'debats', titre: 'Pourquoi l’Angleterre ?', but: 'Charbon, salaires, empire et grande divergence', corps: [
    ['p', 'Vers 1750, les régions riches de Chine, d’Inde et d’Europe ont des niveaux de vie comparables, du moins selon une partie des historiens. Un siècle plus tard, l’écart est immense. L’expliquer est l’un des grands débats de l’histoire économique.'],
    ['fig', ['frise', 1700, 1920, [['Première phase', 1760, 1850], ['Seconde phase', 1870, 1914]]], 'Vapeur, charbon et textile d’abord ; acier, chimie et électricité ensuite.'],
    ['h', 'Trois explications'],
    ['l', ['Les prix : selon Robert Allen, les salaires britanniques sont élevés et le charbon bon marché. Remplacer le travail par la machine y est rentable, alors que ce ne l’est pas ailleurs.', 'Les ressources et l’empire : selon Kenneth Pomeranz, le charbon bien placé et les terres d’Amérique, cultivées par des esclaves, lèvent des limites que la région de Shanghai rencontre aussi.', 'Les idées : selon Joel Mokyr, une culture du savoir utile relie savants, artisans et entrepreneurs.']],
    ['h', 'Une révolution lente'],
    ['p', 'La machine de Newcomen pompe l’eau des mines dès 1712, celle de Watt est brevetée en 1769, et pourtant la croissance britannique reste modeste jusque vers 1830. Des secteurs entiers travaillent encore à la main. Le mot « révolution » décrit bien les conséquences, assez mal le rythme.'],
    ['p', 'Le niveau de vie des ouvriers est un autre débat. Les salaires réels stagnent longtemps avant de progresser au milieu du XIXe siècle, alors que les villes sont insalubres et les journées très longues. La taille moyenne des recrues baisse même à certains moments.'],
    ['h', 'Ce que cela change'],
    ['p', 'Pour la première fois, une économie échappe à la limite de l’énergie annuelle, celle du bois, des muscles et du vent. Elle puise dans un stock fossile. C’est aussi le point de départ de notre question climatique.'],
  ], retenir: ['Prix relatifs, ressources et empire, culture technique : trois thèses qui se complètent.', 'La croissance reste lente jusque vers 1830.', 'Rupture fondamentale : passer d’un flux d’énergie à un stock.'], sources: ['Robert C. Allen, The British Industrial Revolution in Global Perspective, 2009', 'Kenneth Pomeranz, Une grande divergence, 2000', 'Joel Mokyr, The Enlightened Economy, 2009'] },

  { id: 'guerres', niveau: 'debats', titre: 'Le court XXe siècle', but: '1914, les totalitarismes, le monde d’après', corps: [
    ['p', 'Eric Hobsbawm fait tenir le XXe siècle entre 1914 et 1991 : d’une guerre qui détruit l’ordre européen à la fin de l’Union soviétique. Le découpage est commode. Il est aussi très européen, car vu d’Inde ou d’Afrique, la décolonisation est la coupure majeure.'],
    ['fig', ['frise', 1900, 2000, [['Première Guerre mondiale', 1914, 1918], ['Entre-deux-guerres', 1918, 1939], ['Seconde Guerre mondiale', 1939, 1945], ['Guerre froide', 1947, 1991]]], 'Trente ans de guerres et de crises, puis quarante-cinq ans d’équilibre armé.'],
    ['h', '1914, qui est responsable ?'],
    ['p', 'Le traité de Versailles désigne l’Allemagne et ses alliés. En 1961, Fritz Fischer relance le débat en Allemagne même, en décrivant des dirigeants prêts à prendre le risque d’une guerre générale. En 2012, Christopher Clark insiste au contraire sur une responsabilité partagée entre capitales mal informées, des « somnambules ». Le partage exact des torts reste discuté.'],
    ['h', 'De la guerre totale à l’extermination'],
    ['p', 'La Première Guerre mondiale tue environ 10 millions de soldats. La Seconde fait de l’ordre de 60 millions de morts, en majorité des civils. Parmi eux, près de 6 millions de Juifs sont assassinés dans un projet d’extermination qui n’est pas une conséquence du combat, mais une politique.'],
    ['h', 'Après 1945'],
    ['l', ['Un ordre international : ONU, institutions de Bretton Woods, construction européenne.', 'Un monde bipolaire, où la guerre se déplace vers la Corée, le Vietnam, l’Angola ou l’Afghanistan.', 'La fin des empires coloniaux, de l’Inde en 1947 aux colonies portugaises en 1975.']],
    ['p', '« Guerre froide » est donc une expression trompeuse hors d’Europe : les conflits périphériques y font des millions de morts.'],
  ], retenir: ['Court XXe siècle : 1914-1991, un point de vue européen.', 'Les responsabilités de 1914 sont encore débattues.', 'La guerre froide n’est froide qu’en Europe et en Amérique du Nord.'], sources: ['Eric Hobsbawm, L’Âge des extrêmes, 1994', 'Christopher Clark, Les Somnambules, 2012', 'Fritz Fischer, Les Buts de guerre de l’Allemagne impériale, 1961'] },

  { id: 'nuancer', niveau: 'travail', titre: 'Doser une affirmation', but: 'De may suggest à demonstrate', corps: [
    ['p', 'En anglais scientifique, le degré de certitude passe par le verbe. Un francophone écrit souvent trop fort (*prove*) ou empile les précautions (*may possibly suggest*). Une seule marque de prudence suffit, à condition d’être au bon niveau.'],
    ['tab', ['Force', 'Verbe', 'Quand l’employer'], [['Forte', '*demonstrate*, *establish*', 'Preuve directe, répétée'], ['Nette', '*show*, *find*', 'Résultat observé dans l’étude'], ['Moyenne', '*indicate*, *point to*', 'Signes concordants'], ['Prudente', '*suggest*, *appear to*', 'Interprétation plausible'], ['Ouverte', '*may*, *might*, *could*', 'Hypothèse à tester']]],
    ['h', 'Dans une phrase'],
    ['l', ['*These profiles show a jet at 220 m.* Un fait observé.', '*The veering suggests warm advection.* Une interprétation.', '*The bias may stem from excessive mixing.* Une hypothèse.']],
    ['h', 'May, might, could'],
    ['p', 'Les trois expriment une possibilité, et la différence est mince à l’écrit scientifique. En revanche, *can* énonce une capacité générale : *Lidars can miss shallow flows* signifie que cela arrive, pas que c’est peut-être le cas ici.'],
    ['h', 'Limiter plutôt qu’affaiblir'],
    ['p', 'La meilleure prudence est précise. *The method works well below 500 m in neutral conditions* vaut mieux que *The method seems to work quite well*. On dit où l’affirmation est vraie, au lieu de la rendre floue.'],
    ['p', 'Évite aussi *It is well known that* et *obviously* : si c’est connu, une référence le montre ; si c’est évident, le lecteur le voit.'],
  ], retenir: ['Une seule marque de prudence par affirmation.', '*Show* pour un fait, *suggest* pour une interprétation, *may* pour une hypothèse.', 'Préciser le domaine de validité plutôt qu’ajouter *quite* ou *seems*.'], sources: ['Ken Hyland, Hedging in Scientific Research Articles, 1998'] },

  { id: 'courbes', niveau: 'travail', titre: 'Décrire une courbe', but: 'Tendances, écarts, décalages', corps: [
    ['p', 'Commenter un graphique à l’oral demande une dizaine de verbes précis. *Increase* et *decrease* suffisent à être compris, mais ils ne disent ni la vitesse, ni la forme, ni le moment.'],
    ['fig', 'courbe', 'Choisis une forme et lis la phrase qu’en ferait un anglophone.'],
    ['h', 'Les prépositions font le sens'],
    ['l', ['*Wind speed rose by 4 m/s* : l’écart est de 4.', '*Wind speed rose to 12 m/s* : la valeur atteinte est 12.', '*A rise in wind speed of 4 m/s* : *in* pour la grandeur, *of* pour la valeur.', '*A bias of 0.3 m/s*, *agreement to within 0.3 m/s*.']],
    ['h', 'Comparer deux séries'],
    ['tab', ['Expression', 'Sens'], [['*to match closely*', 'coller à'], ['*to overestimate*, *to underestimate*', 'surestimer, sous-estimer'], ['*to lag (behind) by*', 'être en retard de'], ['*to lead by*', 'être en avance de'], ['*to depart from*', 's’écarter de'], ['*to converge*', 'se rejoindre']]],
    ['h', 'Le temps du verbe'],
    ['p', 'Le graphique se commente au présent : *Figure 3 shows*. Ce qui a été mesuré se raconte au passé : *the wind veered between 02:00 and 04:00 UTC*. Le present perfect ne convient pas avec une date précise.'],
  ], retenir: ['*By* pour l’écart, *to* pour la valeur atteinte.', 'Présent pour la figure, passé pour la mesure.', 'Un verbe précis remplace un adverbe : *plunge*, *level off*, *fluctuate*.'], sources: ['Michael Swan, Practical English Usage'] },

  { id: 'pieges', niveau: 'travail', titre: 'Les erreurs qui trahissent', but: 'Calques, dénombrables, faux amis', corps: [
    ['p', 'À un niveau avancé, la grammaire est en place. Ce qui reste, ce sont des calques invisibles pour leur auteur et immédiatement audibles pour un anglophone.'],
    ['tab', ['Calque', 'Forme juste'], [['*This allows to measure…*', '*This allows us to measure…* ou *This makes it possible to measure…*'], ['*an information*, *informations*', '*a piece of information*, *information*'], ['*We are working on it since 2020.*', '*We have been working on it since 2020.*'], ['*It depends of*', '*It depends on*'], ['*a research*, *researches*', '*a study*, *research*'], ['*on the opposite*', '*conversely*, *on the other hand*'], ['*the 3 last hours*', '*the last three hours*'], ['*in function of height*', '*as a function of height*']]],
    ['h', 'Mots sans pluriel'],
    ['p', '*Evidence*, *information*, *advice*, *research*, *equipment*, *software* et *progress* ne prennent ni *a* ni *s*. On dit *a piece of evidence* ou *several lines of evidence*. *Data* accepte le singulier et le pluriel ; beaucoup de revues scientifiques préfèrent *the data show*.'],
    ['h', 'Faux amis de laboratoire'],
    ['l', ['*Actual* : réel, et non actuel (*current*).', '*Eventually* : finalement, et non éventuellement (*possibly*).', '*Important* pour une quantité se dit *large* ou *substantial* : *a large error*.', '*To control* : maîtriser ; vérifier se dit *to check*.', '*To assist to* n’existe pas : on dit *to attend a meeting*.', '*Precision* et *accuracy* : dispersion et justesse. Un lidar peut être précis et biaisé.']],
    ['p', 'Pour finir, l’anglais préfère les phrases courtes et le verbe au nom : *we compared* plutôt que *a comparison was carried out*.'],
  ], retenir: ['*Allow* exige un complément : *allow us to*.', '*Since* appelle le present perfect.', '*Accuracy* : justesse. *Precision* : dispersion.'], sources: ['Michael Swan, Practical English Usage'] },

  { id: 'echanger', niveau: 'travail', titre: 'Discuter, contredire, répondre', but: 'Réunions, questions, relecteurs', corps: [
    ['p', 'La politesse britannique est un code. Pris au pied de la lettre, il induit en erreur : *That is an interesting approach* peut très bien annoncer un refus.'],
    ['tab', ['On dit', 'On veut souvent dire'], [['*I have a few minor comments.*', 'Il y a du travail.'], ['*I was a bit surprised by…*', 'Je ne suis pas d’accord.'], ['*Could you walk me through…?*', 'Je n’ai pas été convaincu.'], ['*That’s not bad at all.*', 'C’est bien.']]],
    ['p', 'Ce ne sont que des tendances : tout dépend de la personne, et les Américains sont en général plus directs dans l’éloge.'],
    ['h', 'Contredire sans heurter'],
    ['l', ['*I see your point, but the data below 100 m tell a different story.*', '*I’m not sure I follow. How does that fit with the mast data?*', '*Could it be that the filter is removing those cases?*']],
    ['h', 'Gagner du temps'],
    ['l', ['*Let me get back to you on that.* Je te réponds plus tard.', '*Let me rephrase that.* Je reformule.', '*Bear with me.* Un instant, s’il te plaît.']],
    ['h', 'Répondre à un relecteur'],
    ['p', 'La structure est stable : remercier brièvement, dire ce qui a été fait, indiquer où. *We thank the reviewer for this comment. We have added the availability per sector (Section 3.2, lines 210–218).*'],
    ['p', 'Pour refuser, on argumente sans adverbe : *We respectfully disagree. The bias does not depend on elevation, as shown in Appendix B.* Attention à *We have well noted*, calque de « nous avons bien noté » : on écrit *We have taken note of*.'],
  ], retenir: ['*Interesting* et *a few comments* se lisent dans leur contexte.', 'Une question affaiblit moins la relation qu’un démenti.', 'Relecteur : remercier, dire ce qui a changé, dire où.'], sources: ['Erin Meyer, The Culture Map, 2014'] },
];

const q = (dossier, liste) => liste.map(([s, t, faux, x], i) => ({ id: `d-${dossier}-${i + 1}`, cours: dossier, s, t, faux, x }));
export const QUESTIONS_AUTRES = [
  ...q('decouper', [
    ['Choisir 1492 plutôt que 1453 comme fin du Moyen Âge, c’est privilégier…', 'L’ouverture atlantique', ['L’histoire byzantine', 'La réforme religieuse'], '1453 renvoie à Constantinople, 1517 à Luther.'],
    ['Que soutient Le Goff avec le « long Moyen Âge » ?', 'Les structures changent peu avant le XVIIIe siècle', ['Le Moyen Âge commence plus tôt', 'La Renaissance est un mythe complet'], 'Il ne nie pas la Renaissance ; il en fait un épisode dans une période plus longue.'],
    ['Chez Braudel, une bataille relève…', 'Du temps court', ['Du temps du milieu', 'Du temps des sociétés'], 'C’est l’événement, qu’il compare à l’agitation de surface.'],
    ['En anglais, *modern history* désigne souvent…', 'Une période qui inclut notre époque contemporaine', ['Seulement 1492-1789', 'Seulement le XXe siècle'], 'L’équivalent de nos Temps modernes est plutôt early modern.'],
  ]),
  ...q('rome', [
    ['Qu’est-ce qui fragilise le plus l’Empire d’Occident au Ve siècle ?', 'La perte des provinces qui paient l’impôt', ['La déposition de Romulus Augustule', 'La prise de Constantinople'], 'Sans l’Afrique en particulier, l’État ne peut plus financer son armée.'],
    ['Quel historien s’appuie sur la céramique et les toitures ?', 'Bryan Ward-Perkins', ['Peter Brown', 'Edward Gibbon'], 'Il mesure un recul matériel, là où Brown étudie la culture et la religion.'],
    ['Comment les habitants de l’Empire byzantin se nommaient-ils ?', 'Romains', ['Byzantins', 'Hellènes'], 'Le mot « byzantin » est imposé par des érudits à l’époque moderne.'],
    ['Pour Pirenne, la rupture vient…', 'Des conquêtes arabes', ['Des invasions germaniques', 'De la peste de Justinien'], 'Une thèse célèbre, mais affaiblie par l’archéologie.'],
  ]),
  ...q('an-mil', [
    ['Un paysan qui doit des corvées à son maître relève…', 'De la seigneurie', ['De la vassalité', 'Du fief'], 'Le lien vassalique unit deux personnes de rang guerrier ou noble.'],
    ['L’argument principal de Barthélemy ?', 'Ce sont surtout les sources qui changent', ['Les châteaux n’ont pas existé', 'La mutation a lieu au XIVe siècle'], 'Les conflits deviennent visibles parce qu’on les décrit autrement.'],
    ['Les « terreurs de l’an mil » sont surtout…', 'Un récit amplifié au XIXe siècle', ['Un fait massif et bien attesté', 'Une invention de Duby'], 'Des attentes religieuses ont existé, mais aucune panique générale n’est documentée.'],
    ['Quelle région Duby étudie-t-il dans sa thèse ?', 'Le Mâconnais', ['La Catalogne', 'La Normandie'], 'La Catalogne est le terrain de Pierre Bonnassie.'],
  ]),
  ...q('atlantique', [
    ['Quelle plante a voyagé des Amériques vers l’Afrique ?', 'Le manioc', ['Le blé', 'La canne à sucre'], 'Le blé et la canne ont fait le chemin inverse.'],
    ['Pourquoi l’argent de Potosí finit-il en partie en Chine ?', 'La Chine l’utilise pour sa monnaie et ses impôts', ['La Chine possède Potosí', 'L’Europe refuse l’argent'], 'La demande chinoise soutient sa valeur dans le monde entier.'],
    ['Combien d’Africains embarqués de force dans la traite atlantique ?', 'Environ 12,5 millions', ['Environ 2 millions', 'Environ 50 millions'], 'Près de 2 millions meurent pendant la traversée.'],
    ['Pourquoi les pertes amérindiennes sont-elles si difficiles à chiffrer ?', 'La population de départ est mal connue', ['Les épidémies sont tardives', 'Aucune source n’existe'], 'Les estimations pour 1492 varient de plusieurs dizaines de millions.'],
  ]),
  ...q('revolution', [
    ['Quel est le problème immédiat de l’État en 1788 ?', 'Il ne peut plus emprunter', ['Il a perdu une guerre civile', 'Le pays est le plus pauvre d’Europe'], 'Le royaume est riche, mais ses finances sont bloquées par les privilèges.'],
    ['Que se passe-t-il le 17 juin 1789 ?', 'Le tiers état se proclame Assemblée nationale', ['La Bastille est prise', 'Les privilèges sont abolis'], 'Les privilèges tombent dans la nuit du 4 août.'],
    ['Pour Tocqueville, la Révolution…', 'Prolonge la centralisation monarchique', ['Rompt avec toute l’histoire de France', 'Est un accident dû au climat'], 'Il cherche les continuités derrière la rupture proclamée.'],
    ['Quel facteur appartient au temps court ?', 'Le prix du pain à l’été 1789', ['La société d’ordres', 'Le développement de la lecture'], 'La récolte de 1788 a été mauvaise.'],
  ]),
  ...q('industrie', [
    ['Selon Allen, pourquoi mécaniser en Angleterre plutôt qu’en France ?', 'Salaires élevés et charbon bon marché', ['Main-d’œuvre gratuite', 'Absence de concurrence indienne'], 'La machine économise ce qui coûte cher et consomme ce qui est abondant.'],
    ['L’expression « grande divergence » compare surtout…', 'L’Europe et l’Asie', ['L’Angleterre et la France', 'Les villes et les campagnes'], 'Pomeranz confronte en particulier l’Angleterre et le delta du Yangzi.'],
    ['Avant 1830, la croissance britannique est…', 'Modeste', ['Explosive', 'Négative'], 'Quelques secteurs changent vite, l’ensemble bien plus lentement.'],
    ['Qu’est-ce que le charbon change fondamentalement ?', 'On puise dans un stock, plus dans un flux annuel', ['On supprime le travail humain', 'On remplace le fer'], 'Bois, vent et muscles dépendent de l’énergie solaire de l’année.'],
  ]),
  ...q('guerres', [
    ['Les bornes du « court XXe siècle » de Hobsbawm ?', '1914-1991', ['1900-2000', '1918-1989'], 'De la Grande Guerre à la fin de l’URSS.'],
    ['Quel historien relance la responsabilité allemande en 1961 ?', 'Fritz Fischer', ['Christopher Clark', 'Eric Hobsbawm'], 'Clark défend au contraire une responsabilité partagée.'],
    ['La majorité des morts de la Seconde Guerre mondiale sont…', 'Des civils', ['Des soldats', 'Des prisonniers de guerre'], 'Bombardements, famines, occupations et génocide.'],
    ['Pourquoi « guerre froide » est-il un terme discutable ?', 'Des guerres très meurtrières ont lieu hors d’Europe', ['Il n’y a jamais eu de rivalité', 'Elle n’a duré que dix ans'], 'Corée, Vietnam, Angola, Afghanistan.'],
  ]),
  ...q('nuancer', [
    ['Tu observes directement un jet sur les profils. Quel verbe ?', 'show', ['suggest', 'might'], 'Un fait observé n’a pas besoin de précaution.'],
    ['Quelle phrase est trop prudente ?', 'This may possibly suggest a bias.', ['This suggests a bias.', 'This may be a bias.'], 'Trois marques de prudence s’additionnent. Une suffit.'],
    ['« Lidars can miss shallow flows » veut dire…', 'Cela arrive, en général', ['C’est peut-être arrivé ici', 'Ils en sont incapables'], 'Can exprime une capacité générale ; pour un cas précis, on emploie may have missed.'],
    ['La meilleure façon de nuancer « the method works » ?', 'Préciser les conditions où elle marche', ['Ajouter quite', 'Ajouter it seems that'], 'Un domaine de validité informe ; un adverbe flou, non.'],
  ]),
  ...q('courbes', [
    ['De 8 à 12 m/s : « Wind speed rose … 12 m/s. »', 'to', ['by', 'of'], 'To donne la valeur atteinte, by l’écart, soit 4 m/s.'],
    ['Le modèle est en retard d’une heure sur l’observation.', 'The model lags the observations by one hour.', ['The model lags the observations of one hour.', 'The model leads the observations by one hour.'], 'By introduit l’écart ; to lead signifie être en avance.'],
    ['« The wind … between 02:00 and 04:00. »', 'veered', ['has veered', 'is veering'], 'Un moment précis et terminé appelle le prétérit.'],
    ['La courbe se stabilise après une hausse.', 'It levels off.', ['It plunges.', 'It fluctuates.'], 'To level off : atteindre un palier.'],
  ]),
  ...q('pieges', [
    ['Quelle phrase est correcte ?', 'This allows us to measure turbulence.', ['This allows to measure turbulence.', 'This allows measure turbulence.'], 'Allow demande un complément de personne ou un nom.'],
    ['Un instrument aux mesures peu dispersées mais décalées est…', 'precise but not accurate', ['accurate but not precise', 'neither'], 'Accuracy : proximité de la valeur vraie. Precision : faible dispersion.'],
    ['« We … this site since 2020. »', 'have been monitoring', ['are monitoring', 'monitor'], 'Une action commencée dans le passé et toujours en cours, avec since.'],
    ['« Une erreur importante » se dit plutôt…', 'a large error', ['an important error', 'an actual error'], 'Important en anglais veut dire « qui compte », pas « grand ».'],
  ]),
  ...q('echanger', [
    ['« Let me get back to you on that » signifie…', 'Je te répondrai plus tard', ['Je reviens sur ma position', 'Je te rends le document'], 'Une formule utile quand on ne sait pas.'],
    ['Quel ordre dans une réponse à un relecteur ?', 'Remercier, dire ce qui a changé, indiquer où', ['Se justifier, remercier, conclure', 'Lister ses désaccords d’abord'], 'Le relecteur cherche la modification et son emplacement.'],
    ['« Nous avons bien noté votre remarque »', 'We have taken note of your comment.', ['We have well noted your comment.', 'We noted good your comment.'], 'We have well noted est un calque très répandu.'],
    ['Pour contredire en douceur, on commence plutôt par…', 'I see your point, but…', ['You are wrong because…', 'Obviously…'], 'On reconnaît l’argument avant de le discuter.'],
  ]),
];
