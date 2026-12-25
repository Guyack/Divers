# Atelier couture

Un atelier numérique :

- **Modèle** : pour femme et pour homme, sur mesure : jupe, robe, robe trapèze, haut à basque, top droit, chemise, t-shirt, sweat, gilet, veste, manteau, pantalon, short. Au choix : sept sortes de manches, dont la manche tailleur en deux pièces, cinq encolures, cols claudine, chemise, officier ou à revers, capuche, empiècement d'épaules, pli d'aisance et bas arrondi pour la chemise, ceinture à nouer, bas en pointes pour le gilet, bas froncé, volant, devant boutonné, poches, doublure. Dix-sept matières, une palette de couleurs, neuf imprimés à trois échelles, et la photo de son propre tissu, des parties contrastées (col, empiècement, poignets, poches, ceinture…) avec leur propre plan de coupe. Avec essayage 3D, patron PDF à l'échelle 1, plan de coupe, fournitures et étapes de montage.
- **Manteau** : cinq styles de départ (droit, caban, croisé long, trapèze, col officier), boutonnage droit ou croisé, revers à hauteur réglable, poches à rabat, parementures et doublure tracées pièce par pièce, avec leur plan de coupe.
- **Ajuster** (sur l'essayage) : des poignées à tirer directement sur le vêtement (longueur, manches, décolleté, revers, évasement, fente, aisance) ou sur le mannequin (tours, carrure, épaules, hauteurs). Le patron, le métrage et les réglages suivent aussitôt, et chaque geste s'annule.
- **Modifier le tracé** (onglet Patron) : une table à dessin, l'essayage à côté. On tire les coins et les courbes d'une pièce, on ajoute des points, on fait pivoter une pince vers un autre bord, on trace des découpes (empiècement, princesse, panneau…) d'un geste ou depuis un modèle. La manche, le col et le revers d'un manteau se dessinent aussi : l'appli mesure la tête de manche contre l'emmanchure, dit ce qui manque ou ce qu'il faut froncer, et garde cousu ce qui touche l'encolure. Les deux côtés d'une couture bougent ensemble ; détachés, l'écart est chiffré et « Égaliser » le rattrape. Les retouches sont notées par rapport au tracé : elles restent quand les mesures changent. Un dessin qui se croiserait est refusé.
- **Pincer** (dans « Ajuster », ou depuis Retouches) : toucher le tissu là où il flotte. En pleine pièce, il devient une pince en losange, tracée sur le patron et cousue en 3D ; près du côté, la couture se resserre, devant et dos ensemble. Prise, longueur et place se règlent sur le vêtement.
- **Retouches** (volet du modèle) : on coche ce qu'on voit sur la toile, on indique les centimètres épinglés, le patron se corrige et montre le tracé d'avant. Vingt et un défauts, des épaules à la fourche ; les retouches se gardent avec les mesures de la personne.
- **Tailles** (volet Imprimer) : jusqu'à six tailles emboîtées sur le même patron, chacune retracée depuis ses mesures, avec son trait, sa couleur, ses crans et son métrage. La taille la plus proche garde les mesures de la personne ; les autres en partent.
- **DXF** : export en millimètres, un bloc par pièce et par taille, calques selon l'usage de la confection (coupe, couture, crans, droit-fil, pliure).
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
| `src/pantalon.js` | Pantalon et short |
| `src/retouches.js` | Défauts vus sur la toile et leur correction |
| `src/details.js` | Manches, cols, poignets, patte de boutonnage, poches, volant |
| `src/manteau.js` | Manteau : styles, revers, croisure, col tailleur, poches à rabat, parementures, doublure |
| `src/modele.js` | Assemble les tracés et les détails en un vêtement |
| `src/geom.js` | Géométrie 2D |
| `src/corps.js` | Buste aux mesures |
| `src/maillage.js` | Triangulation des pièces et coutures virtuelles |
| `src/simulation.js` | Tombé du tissu, d'abord en gros, puis sur une maille quatre fois plus fine |
| `src/tissus.js` | Matières, imprimés, couleurs |
| `src/photo.js` | Photo d'un vrai tissu : imprimé raccordé, ou tissu uni dont on garde la couleur et le grain sans les plis ni les ombres |
| `src/vue3d.js` | Affichage 3D |
| `src/poignees.js` | Poignées à tirer sur le vêtement et sur le mannequin, épingles des pincements |
| `src/libre.js` | Édition libre : points déplacés, pinces pivotées, découpes, accord des coutures |
| `src/editeur.js` | Table à dessin de l'onglet Patron |
| `src/pincer.js` | Pincements : pinces en losange et reprise des coutures de côté |
| `src/surface.js` | Surface affichée : plis lissés, épaisseur aux bords |
| `src/etoffe.js` | Aspect du tissu : grain, froissage, coutures creusées, piqûres, lumière de studio |
| `src/impression.js`, `src/pdf.js` | Planches A4, A0, projecteur |
| `src/gradation.js` | Le modèle retracé dans d'autres tailles |
| `src/dxf.js` | Export DXF |
| `src/coupe.js` | Plan de coupe et métrage |
| `src/gamme.js` | Fournitures et ordre de montage |
| `src/outils.js`, `src/page-outils.js` | Calculateurs |
| `src/depot.js`, `src/page-carnet.js` | Carnet et sa synchronisation |
| `src/app.js`, `src/ecran.js` | Interface |
| `vendor/` | three.js 0.187.0 et cdt2d 1.0.0 (licence MIT) |

## Limites connues

- Les tracés n'ont jamais été cousus : faire une toile avant de couper.
- Les retouches suivent les règles de coupe habituelles, sans vérification sur un vêtement cousu. La 3D montre le patron retouché sur un buste aux mesures corrigées, épaules comprises, mais ne reproduit ni le dos rond, ni la cambrure, ni la forme des fesses.
- Un short ou un pantalon gonfle encore légèrement aux côtés, entre la hanche et la cuisse.
- La 3D montre longueur, volume et aisance ; elle ne garantit pas le bien-aller.
- Le tissu se heurte à lui-même, mais de façon approchée : un pli très serré peut encore se traverser par endroits.
- Sur un appareil lent, la 3D garde la maille simple, avec moins de petits plis.
- La photo donne la couleur et le grain, pas la matière : tombé, brillant et poil viennent de la matière choisie. Un imprimé doit être photographié bien à plat.
- La photo de tissu reste sur l'appareil (une seule à la fois) ; un projet ouvert ailleurs reprend un tissu uni.
- Les faux plis fins sont un effet d'aspect ; seuls les grands plis viennent du calcul du tombé.
- Les matières sont réglées à l'œil, pas mesurées sur de vrais tissus.
- Le buste n'a pas de ventre réglable. Ses bras n'apparaissent qu'avec des manches, ses jambes qu'avec un pantalon ou un short. Les bras sont légèrement pliés, dans une pose fixe.
- Les tailles homme standard sont des repères courants, pas un barème officiel.
- D'une taille à l'autre, longueur, longueur de manche, aisances, retouches et dessin libre gardent les mêmes centimètres. Les écarts entre tailles sont des repères courants.
- Le DXF suit les calques AAMA / ASTM, sans la table de gradation (.rul). Il a été relu avec la bibliothèque ezdxf, pas avec un logiciel de patronage du commerce.
- La capuche est montrée rabattue dans le dos, jamais sur la tête ; elle est posée sur le vêtement, pas simulée, et son cordon n'est pas dessiné. Le bord-côte a une élasticité supposée courante : l'essayer sur une chute avant de couper.
- La manche tailleur suppose un tissu qui se travaille au fer : l'embu et l'étirage au coude sont notés sur la pièce. Ses boutons de poignet sont décoratifs, sans fente ouverte. La ceinture à nouer (manteau, robe trapèze) serre vraiment le tissu en 3D, selon l'aisance choisie ; son nœud et ses pans sont dessinés, pas simulés. En 3D, la croisure de la veste et du manteau, leurs revers et leur col sont posés sur un devant fermé : on ne peut pas l’ouvrir. L'empiècement de la chemise et les pointes du gilet se règlent par un choix, pas au centimètre ; le pli d'aisance de la chemise élargit le patron, mais la 3D n'en montre que la ligne. La fente de poignet et la braguette sont dans le montage, pas dans la 3D. Fente simple, sans rabat croisé.
- Les poches dans la couture, la doublure et les épaulettes sont dans le patron ou le montage, mais pas dans la 3D. Le col claudine et les poches plaquées y sont posés sur le tissu, sans épaisseur propre.
- L'édition libre porte sur le corps, la jupe, le pantalon, la manche, le col et le revers. Poignets, ceintures, volants, bord-côtes et bande d'encolure d'un t-shirt suivent sans se dessiner. Sous un col chemise, seul le tombant se dessine, pas le pied ; l'encolure d'un manteau à revers se règle à l'essayage. Gauche et droite restent symétriques. En 3D, une découpe est une ligne de couture : elle ne donne pas de forme par elle-même. La doublure du manteau n'est pas découpée.
- Poignées et pincements sont symétriques : gauche et droite changent ensemble. On pince le corps du vêtement et les jambes, pas les manches, les cols ni les volants. Les pinces sont verticales, et une pince qui manque de place se décale ou raccourcit. La reprise d'un côté s'efface vers l'emmanchure, l'ourlet et la ceinture, qui gardent leur mesure.
- Le carnet n'accepte pas encore de photos.

Le carnet et les réglages restent dans le navigateur (`localStorage`). Sur claude.ai, le carnet est aussi enregistré dans l'espace privé du visiteur.
