# Atelier jupe

Première brique d'une app de couture : une jupe sur mesure, du patron à l'essayage 3D, puis au PDF à l'échelle 1.

Le patron est la seule source : la 3D coud virtuellement les pièces tracées et laisse tomber le tissu sur un buste aux mesures. Changer une mesure change les deux.

## Lancer

Aucune compilation. Il faut un petit serveur local, car le navigateur refuse les modules ouverts en `file://` :

```bash
python3 -m http.server 8080
```

Puis ouvrir http://localhost:8080. Sous Windows, la commande est `python -m http.server 8080`.

Tests (Node 22 ou plus) : `npm test`

## Fichiers

| Fichier | Rôle |
|---|---|
| `src/jupe.js` | Tracé : pinces, évasement, marges, crans, métrage |
| `src/geom.js` | Géométrie 2D |
| `src/corps.js` | Buste aux mesures |
| `src/maillage.js` | Triangulation des pièces et coutures virtuelles |
| `src/simulation.js` | Tombé du tissu, matières |
| `src/vue3d.js` | Affichage 3D et imprimés |
| `src/impression.js`, `src/pdf.js` | Planches A4, A0, projecteur |
| `src/app.js` | Interface |
| `vendor/` | three.js 0.187.0 et cdt2d 1.0.0 (licence MIT) |

## Limites connues

- Le tracé n'a jamais été cousu : faire une toile avant de couper.
- La 3D montre longueur, volume et aisance ; elle ne garantit pas le bien-aller.
- Le tissu ne se heurte pas à lui-même : des plis très serrés peuvent se traverser.
- Les matières sont réglées à l'œil, pas mesurées sur de vrais tissus.
- Le buste n'a ni jambes ni ventre réglable.
- Pas de doublure. Fente simple, sans rabat croisé. Métrage estimé sans tête-bêche.

Les réglages restent dans le navigateur (`localStorage`) ; rien n'est envoyé.
