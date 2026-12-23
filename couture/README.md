# Atelier couture

Un atelier numérique en trois parties :

- **Modèle** : jupe, robe ou haut à basque sur mesure, avec essayage 3D, patron PDF à l'échelle 1, plan de coupe, fournitures et étapes de montage.
- **Outils** : jupe cercle, plis, fronces, boutonnières, biais, retrait, conversions, aiguilles et points, équivalences de tailles.
- **Carnet** : projets, mesures par personne, stock de tissus, courses, avec export et import.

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
| `src/jupe.js`, `src/corsage.js` | Tracés : pinces, évasement, encolures, marges, crans |
| `src/modele.js` | Assemble les tracés en jupe, robe ou haut |
| `src/geom.js` | Géométrie 2D |
| `src/corps.js` | Buste aux mesures |
| `src/maillage.js` | Triangulation des pièces et coutures virtuelles |
| `src/simulation.js` | Tombé du tissu, matières |
| `src/vue3d.js` | Affichage 3D et imprimés |
| `src/impression.js`, `src/pdf.js` | Planches A4, A0, projecteur |
| `src/coupe.js` | Plan de coupe et métrage |
| `src/gamme.js` | Fournitures et ordre de montage |
| `src/outils.js`, `src/page-outils.js` | Calculateurs |
| `src/depot.js`, `src/page-carnet.js` | Carnet et sa synchronisation |
| `src/app.js`, `src/ecran.js` | Interface |
| `vendor/` | three.js 0.187.0 et cdt2d 1.0.0 (licence MIT) |

## Limites connues

- Les tracés n'ont jamais été cousus : faire une toile avant de couper.
- La 3D montre longueur, volume et aisance ; elle ne garantit pas le bien-aller.
- Le tissu ne se heurte pas à lui-même : des plis très serrés peuvent se traverser.
- Les matières sont réglées à l'œil, pas mesurées sur de vrais tissus.
- Le buste n'a ni bras, ni jambes, ni ventre réglable.
- Pas encore de manches, de col, de poches ni de doublure. Fente simple, sans rabat croisé.
- Le carnet n'accepte pas encore de photos.

Le carnet et les réglages restent dans le navigateur (`localStorage`). Sur claude.ai, le carnet est aussi enregistré dans l'espace privé du visiteur.
