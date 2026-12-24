# Girouette pour Android

La même app que [`../girouette`](../girouette), réécrite en Kotlin avec Jetpack Compose : cours sur le vent, le lidar et la prévision, anglais avancé, grandes époques, figures réglables, études de cas, calculs et six exercices.

L'app fonctionne sans réseau et ne demande aucune autorisation. Les progrès restent sur le téléphone. « Transférer mes progrès », en bas de l'accueil, les échange avec la version web ou un autre téléphone, par copier-coller.

## Construire

JDK 17 ou plus récent, SDK Android 36. Android 8 au minimum pour installer.

```bash
./gradlew :app:testDebugUnitTest
```

```bash
./gradlew :app:assembleRelease
```

L'APK est dans `app/build/outputs/apk/release/`. Il est signé avec la clé décrite dans `signature.properties` (`fichier`, `motDePasse`, `alias`), à créer à la racine de ce dossier et jamais versé dans le dépôt. Sans ce fichier, c'est la clé de débogage qui sert. Android n'accepte une mise à jour que si elle porte la même signature que la version installée : garder la clé, et augmenter `versionCode` à chaque livraison.

## Contenus

Chacun des trois cours est découpé en thématiques : neuf pour le vent, six pour les époques, six pour l'anglais. Chaque dossier et chaque fiche en a une, et une seule.

- `outils/thematiques.mjs` : le découpage et le classement. L'export s'arrête si un élément est oublié ou classé deux fois.
- `outils/fiches.mjs` : 45 fiches propres à l'app, absentes de la version web.
- Tous les autres textes viennent de `../girouette/src`.

Après une modification :

```bash
node outils/exporter.mjs
```

La commande réécrit `app/src/main/assets/contenu.json` et les valeurs de référence des tests, qui vérifient que modèles et calculs donnent les mêmes résultats dans les deux versions.

## Où trouver quoi

- `Modeles.kt`, `Calculs.kt` : physique et applications numériques. `Moteur.kt` : révision espacée et tirage des exercices. `Depot.kt` : progrès et fiches.
- `ui/Graphe.kt` : moteur des figures. `ui/Figures.kt` : les figures. `ui/Cours.kt`, `ui/Jeux.kt`, `ui/Fiches.kt`, `ui/App.kt` : les écrans.
- `InterfaceTest.kt` parcourt tous les écrans. Avec `-Dvues=/un/dossier`, il en garde des images.

Polices Newsreader et Instrument Sans, sous licence OFL (textes dans `app/src/main/assets/licences`).
