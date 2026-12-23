# Girouette

Application pour téléphone : un cours approfondi sur le vent et six exercices courts sur trois sujets (le vent, l'anglais avancé, les grandes époques de l'histoire).

## Cours : le vent

- **12 dossiers** en trois niveaux : fondamentaux, mesure lidar, interprétation et prévision. Chacun a une figure à manipuler, des points à retenir, quatre questions de contrôle et ses sources.
- **8 études de cas** sur données simulées : une situation, un graphique, trois décisions commentées.
- Les questions de contrôle reviennent en révision, avec les mêmes délais que les fiches.

## Exercices

- **État de la mer** : estimer la force Beaufort d'après la mer, un chalutier de 20 m donnant l'échelle.
- **Isobares** : direction du vent dans les deux hémisphères, point le plus venté, lecture des barbules.
- **Mot juste** : retrouver au clavier le mot anglais qui manque dans une phrase.
- **Chronologie** : situer sept événements les uns par rapport aux autres.
- **Correspondances** : associer termes et définitions, avec deux intrus.
- **Rafale** : répondre au plus de questions possible en 60 secondes.

L'onglet **Fiches** permet de tout relire et d'ajouter les siennes, une par une ou en liste (`réponse = définition`).

Les fiches ratées reviennent tout de suite, les autres après 1, 3, 7, 16 puis 35 jours.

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
| `src/dossiers.js` | Textes du cours, questions de contrôle, études de cas. Identifiants à ne pas renommer |
| `src/modeles.js` | Calculs des figures : géostrophie, couche de surface, VAD, inertie, vent thermique |
| `src/figures.js`, `src/cours.js` | Figures interactives et écrans du cours |
| `src/moteur.js` | Révision espacée, choix des questions, calcul de la carte météo |
| `src/depot.js` | Progrès et fiches personnelles, synchronisation |
| `src/jeux.js` | Les six exercices |
| `src/scenes.js` | Carte des vents de l'accueil et mer de l'échelle de Beaufort |
| `src/app.js`, `src/dom.js` | Écrans et navigation |

## Limites connues

- Cours : les articles cités n'ont été consultés que par leurs résumés et extraits. Les ouvrages de référence (Stull, Holton et Hakim) sont cités de mémoire. À vérifier avant un usage professionnel.
- Cours : toutes les données des figures et des cas sont simulées par des formules simples.
- Les fiches ont été écrites de mémoire puis relues, sans vérification une par une dans une source.
- La hauteur des vagues suit l'échelle de Beaufort ; leur longueur est raccourcie pour rester lisible.
- Les cartes, y compris celle de l'accueil, sont inventées : ce n'est pas la météo du jour.
- « Écouter la phrase » n'apparaît que sur claude.ai.

Les progrès restent dans le navigateur (`localStorage`). Sur claude.ai, ils sont aussi enregistrés dans l'espace privé du visiteur.
