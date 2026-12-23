# Girouette

Six mini-jeux pour téléphone, pour apprendre trois sujets : la météo et la physique du vent, l'anglais avancé, les grandes époques de l'histoire.

- **Souffle** : deviner la force du vent sur l'échelle de Beaufort, d'après un paysage animé.
- **Isobares** : lire une carte météo, trouver où va le vent et où il est le plus fort.
- **Mot juste** : composer un mot anglais dans sa phrase, lettre par lettre.
- **Frise** : ranger des événements dans l'ordre.
- **Paires** : relier chaque mot à son sens, ou chaque date à son événement.
- **Rafale** : répondre au plus de questions possible en 60 secondes.

Chaque partie gonfle une bande de la manche à air ; cinq parties remplissent la journée. L'onglet **Fiches** permet de tout relire et d'ajouter les siennes, une par une ou en liste (`réponse = définition`).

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
| `src/jeux.js` | Les six jeux |
| `src/scenes.js` | Manche à air et paysage de Beaufort |
| `src/app.js`, `src/dom.js` | Écrans et navigation |

## Limites connues

- Les fiches ont été écrites de mémoire puis relues, sans vérification une par une dans une source.
- Le paysage de Souffle est une illustration de l'échelle de Beaufort, pas une simulation.
- Les cartes d'Isobares sont inventées : une dépression et un anticyclone, sans relief ni côtes.
- « Écouter la phrase » n'apparaît que sur claude.ai.

Les progrès restent dans le navigateur (`localStorage`). Sur claude.ai, ils sont aussi enregistrés dans l'espace privé du visiteur.
