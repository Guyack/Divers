# Girouette

Six exercices courts, sur téléphone, pour apprendre trois sujets : la météorologie et la physique du vent, l'anglais avancé, les grandes époques de l'histoire.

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
| `src/moteur.js` | Révision espacée, choix des questions, calcul de la carte météo |
| `src/depot.js` | Progrès et fiches personnelles, synchronisation |
| `src/jeux.js` | Les six exercices |
| `src/scenes.js` | Carte des vents de l'accueil et mer de l'échelle de Beaufort |
| `src/app.js`, `src/dom.js` | Écrans et navigation |

## Limites connues

- Les fiches ont été écrites de mémoire puis relues, sans vérification une par une dans une source.
- La hauteur des vagues suit l'échelle de Beaufort ; leur longueur est raccourcie pour rester lisible.
- Les cartes, y compris celle de l'accueil, sont inventées : ce n'est pas la météo du jour.
- « Écouter la phrase » n'apparaît que sur claude.ai.

Les progrès restent dans le navigateur (`localStorage`). Sur claude.ai, ils sont aussi enregistrés dans l'espace privé du visiteur.
