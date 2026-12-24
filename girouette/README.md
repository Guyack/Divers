# Girouette

Application pour téléphone : un cours approfondi sur le vent, des dossiers d'histoire et d'anglais, et six exercices courts.

L'écran **Aujourd'hui** propose un programme : revoir ce qui est dû, lire un dossier, faire trois calculs, s'exercer.

## Cours

- **Le vent** : 16 dossiers en trois niveaux (fondamentaux, mesure lidar, interprétation et prévision), 10 études de cas sur données simulées, 22 applications numériques dont les valeurs changent à chaque fois.
- **Grandes époques** : 7 dossiers sur des questions débattues par les historiens, avec une frise.
- **Anglais au travail** : 4 dossiers (nuancer, décrire une courbe, calques, discuter).

Chaque dossier finit par quatre questions de contrôle, qui reviennent en révision avec les mêmes délais que les fiches.

## Exercices

- **État de la mer** : estimer la force Beaufort d'après la mer, un chalutier de 20 m donnant l'échelle.
- **Isobares** : direction du vent dans les deux hémisphères, point le plus venté, lecture des barbules.
- **Mot juste** : retrouver au clavier le mot anglais qui manque dans une phrase.
- **Chronologie** : situer sept événements les uns par rapport aux autres.
- **Correspondances** : associer termes et définitions, avec deux intrus.
- **Rafale** : répondre au plus de questions possible en 60 secondes.

L'onglet **Fiches** permet de tout relire et d'ajouter les siennes, une par une ou en liste (`réponse = définition`).

Les fiches ratées reviennent tout de suite, les autres après 1, 3, 7, 16 puis 35 jours.

Une version Android en Kotlin se trouve dans [`../girouette-android`](../girouette-android). « Transférer mes progrès », en bas de l'accueil, copie les progrès pour les y coller.

## Lancer

Aucune compilation, mais il faut un petit serveur local :

```bash
python3 -m http.server 8080
```

Puis ouvrir http://localhost:8080. Tests (Node 22 ou plus) : `npm test`

## Fichiers

| Fichier | Rôle |
|---|---|
| `src/contenu.js` | Toutes les fiches de départ. Ne pas renommer les identifiants : la mémoire de révision s'y accroche |
| `src/dossiers.js`, `src/dossiers-autres.js` | Textes des cours, questions de contrôle, études de cas. Identifiants à ne pas renommer |
| `src/calculs.js` | Applications numériques : énoncés, réponses, erreurs fréquentes reconnues |
| `src/modeles.js` | Calculs des figures : géostrophie, couche de surface, VAD, inertie, vent thermique |
| `src/figures.js`, `src/cours.js` | Figures interactives et écrans du cours |
| `src/moteur.js` | Révision espacée, choix des questions, calcul de la carte météo |
| `src/depot.js` | Progrès et fiches personnelles, synchronisation |
| `src/jeux.js` | Les six exercices |
| `src/scenes.js` | Carte des vents de l'accueil et mer de l'échelle de Beaufort |
| `src/app.js`, `src/dom.js` | Écrans et navigation |

## Limites connues

- Le vocabulaire élémentaire du vent (`base`) reste dans Fiches mais n'est plus posé en exercice.
- Cours : les articles cités n'ont été consultés que par leurs résumés et extraits. Les ouvrages de référence (météorologie, histoire, anglais) sont cités de mémoire. À vérifier avant un usage professionnel.
- Cours : toutes les données des figures et des cas sont simulées par des formules simples.
- Les fiches ont été écrites de mémoire puis relues deux fois, sans vérification une par une dans une source.
- La hauteur des vagues suit l'échelle de Beaufort ; leur longueur est raccourcie pour rester lisible.
- Les cartes, y compris celle de l'accueil, sont inventées : ce n'est pas la météo du jour.
- « Écouter la phrase » n'apparaît que sur claude.ai.

Les progrès restent dans le navigateur (`localStorage`). Sur claude.ai, ils sont aussi enregistrés dans l'espace privé du visiteur.
