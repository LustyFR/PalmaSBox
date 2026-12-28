# Village de Lusty : tout poser en jeu

Même plan que la vue 3D (`relief-4.html`). Ordre : **1. relief et chemins, 2. gare, rails, port, phare, 3. bâtiments MineColonies**.

## Avant de commencer

- Claim toute la zone (environ 31 chunks en plus, sans compter la voie au nord).
- Tour des pillagers (X 343 à 360, Z 311 à 328) : vide le coffre à butin et casse-le, avec les 2 bannières. Le canon enlève le reste. Les pillagers continuent d’apparaître dans X 328 à 375, Z 296 à 343 : éclaire bien ou pose une mégatorche.
- Personne ne doit construire dans la zone entre-temps : les fichiers partent du terrain du 28/12/2026.

## Poser un schéma avec le Schémacanon

1. Copie les fichiers `.nbt` dans le dossier `schematics` de ton jeu (à côté de `mods`).
2. Dans une Table à schéma, mets un Schéma vide, choisis le fichier et envoie-le. Le serveur garde 10 fichiers par joueur : envoie-les au fur et à mesure.
3. Schéma en main, **Maj + clic droit** : tape les coordonnées X, Y, Z du tableau. Rotation et miroir : aucun.
4. Mets le schéma dans le Schémacanon, avec de la poudre à canon et un coffre de matériaux collé au canon. Le canon doit être à moins de 256 blocs, hors de la zone à poser.
5. Choisis le mode de remplacement indiqué, active **Protéger les blocs entités**, puis lance.
6. Commence par le petit fichier `palma-1-terrain-06` pour vérifier que tout tombe au bon endroit.

Au total : environ 39700 tirs, 100 poudres à canon, 5.5 h avec un seul canon. Avec 4 canons, un peu plus d’une heure.

## 1. Relief et chemins

Mode : **Remplacer le solide par du vide** (il creuse et il pose). Ces fichiers ignorent tout ce qui ne change pas.

**N’utilise ce mode que pour les fichiers `terrain`.** Avec les autres, il effacerait ce qui se trouve autour.

| Fichier | X / Y / Z | Blocs posés | Blocs creusés |
|---|---|---|---|
| `palma-1-terrain-01` | 304 / 68 / 176 | 668 | 6511 |
| `palma-1-terrain-02` | 352 / 62 / 176 | 881 | 2403 |
| `palma-1-terrain-03` | 347 / 64 / 148 | 272 | 1917 |
| `palma-1-terrain-04` | 400 / 63 / 133 | 133 | 1145 |
| `palma-1-terrain-05` | 448 / 63 / 179 | 113 | 2962 |
| `palma-1-terrain-06` | 304 / 76 / 224 | 502 | 12 |
| `palma-1-terrain-07` | 335 / 66 / 224 | 210 | 5128 |
| `palma-1-terrain-08` | 352 / 62 / 224 | 830 | 1730 |
| `palma-1-terrain-09` | 400 / 62 / 176 | 1535 | 240 |
| `palma-1-terrain-10` | 338 / 63 / 302 | 106 | 1988 |
| `palma-1-terrain-11` | 352 / 63 / 272 | 613 | 1491 |

La terre posée se couvre d’herbe toute seule. Chaque bâtiment est marqué par 4 torches aux coins, un bloc de laine rouge sous la hutte et un panneau côté façade.

## 2. Gare, rails, port et phare

Mode : **Remplacer le solide par n’importe quoi**.

| Fichier | X / Y / Z | Blocs |
|---|---|---|
| `palma-2-gare` | 397 / 60 / 193 | 3293 |
| `palma-3-voies` | 400 / 48 / 115 | 2990 |
| `palma-4-port` | 394 / 56 / 302 | 625 |
| `palma-5-phare` | 449 / 54 / 284 | 1405 |

Les rails, les 7 courbes, les 8 signaux et les 3 stations sont dans les fichiers, déjà reliés. Ils n’ont pas encore été essayés en jeu. Après la pose :

- Vérifie les 7 courbes. S’il en manque une, clique avec un Rail de train sur le premier bloc, puis sur le second :

| Courbe | De (X / Z) | À (X / Z) |
|---|---|---|
| A, arrivée quai 2 | 403 / 182 | 407 / 191 |
| B, départ quai 1 | 403 / 182 | 407 / 173 |
| C, vers la boucle | 403 / 147 | 407 / 156 |
| Boucle 1 | 407 / 167 | 415 / 175 |
| Boucle 2 | 420 / 175 | 428 / 167 |
| Boucle 3 | 428 / 143 | 420 / 135 |
| Boucle 4 | 415 / 135 | 407 / 127 |

- Vérifie que les flèches des signaux suivent le plan des voies.
- Nomme les stations : « Lusty 1 », « Lusty 2 » et « Boucle Lusty ».
- Fais rouler un petit train avant d’ouvrir la ligne.

## 3. Bâtiments MineColonies, style Caledonia

Avec l’outil de construction, tourne le bâtiment pour que sa façade regarde du bon côté, puis déplace-le jusqu’à ce que **le bloc de hutte soit exactement à ces coordonnées**. Elles restent les mêmes du niveau 1 au niveau 5.

| N° | Bâtiment | Hutte X / Y / Z | Façade | Emprise X | Emprise Z |
|---|---|---|---|---|---|
| 1 | Hôtel de ville | **373 / 70 / 260** | est | 369 à 387 | 251 à 269 |
| 2 | Fontaine (décoration : decorations/plaza/diorite_sml, repère = bloc de décoration) | **397 / 68 / 258** | sud | 391 à 403 | 253 à 265 |
| 3 | École | **383 / 66 / 234** | sud | 377 à 389 | 231 à 243 |
| 4 | Taverne (niveau 3 maximum) | **416 / 65 / 248** | ouest | 407 à 419 | 242 à 254 |
| 5 | Restaurant | **385 / 68 / 292** | nord | 374 à 392 | 277 à 295 |
| 6 | Constructeur | **381 / 65 / 310** | nord | 374 à 386 | 307 à 319 |
| 7 | Hôpital | **345 / 71 / 327** | est | 342 à 360 | 311 à 329 |
| 8 | Mine | **355 / 67 / 250** | est | 346 à 364 | 238 à 256 |
| 9 | Forgeron | **381 / 64 / 207** | ouest | 375 à 387 | 202 à 220 |
| 10 | Ferme | **388 / 68 / 160** | sud | 381 à 393 | 157 à 169 |
| 11 | Bûcheron | **366 / 74 / 178** | est | 356 à 368 | 175 à 187 |
| 12 | Maison 1 | **362 / 71 / 200** | sud | 350 à 368 | 197 à 209 |
| 13 | Maison 2 | **344 / 72 / 226** | nord | 338 à 356 | 217 à 229 |
| 14 | Maison 3 | **336 / 84 / 199** | sud | 324 à 342 | 196 à 208 |
| 15 | Entrepôt | **437 / 65 / 273** | ouest | 429 à 447 | 264 à 282 |
| 16 | Livreur | **418 / 65 / 273** | nord | 409 à 421 | 267 à 279 |
| 17 | Scierie | **450 / 65 / 215** | ouest | 446 à 464 | 208 à 220 |
| 18 | Tailleur de pierre | **460 / 68 / 189** | ouest | 446 à 464 | 184 à 196 |
| 19 | Tour de garde | **312 / 93 / 223** | sud | 305 à 317 | 212 à 230 |
| 20 | Pêcheur | **438 / 64 / 297** | sud | 432 à 444 | 288 à 300 |

Le Pêcheur est sur l’eau : il n’a pas de repère au sol, suis les coordonnées.

Pas compris dans les fichiers : les champs de blé, les nouveaux arbres et l’herbe haute, à planter à la main, et les tunnels vers Agora et Japan City, à placer plus tard.

## Matériaux

Total pour les 15 fichiers. L’Imprimante de liste de matériaux du canon donne le détail par fichier : mets-y un presse-papiers ou un livre.

| Bloc | Quantité |
|---|---|
| Terre | 3401 (53 × 64 + 9) |
| Pierre taillée | 2935 (45 × 64 + 55) |
| Gravier | 1157 (18 × 64 + 5) |
| Roche | 663 (10 × 64 + 23) |
| Andésite | 638 (9 × 64 + 62) |
| Andésite polie | 615 (9 × 64 + 39) |
| Diorite polie | 612 (9 × 64 + 36) |
| Dalle de pierre taillée | 421 (6 × 64 + 37) |
| Planches de sapin | 417 (6 × 64 + 33) |
| Bûche de sapin écorcée | 351 (5 × 64 + 31) |
| Rail de train | environ 313 (4 × 64 + 57) |
| Escalier en ardoise des abîmes carrelée | 300 (4 × 64 + 44) |
| Pierres | 279 (4 × 64 + 23) |
| Muret de pierre taillée | 236 (3 × 64 + 44) |
| Barrière en sapin | 197 (3 × 64 + 5) |
| Calcite | 190 (2 × 64 + 62) |
| Ardoise des abîmes carrelée | 189 (2 × 64 + 61) |
| Dalle d'ardoise des abîmes carrelée | 171 (2 × 64 + 43) |
| Escalier en sapin | 132 (2 × 64 + 4) |
| Bûche de sapin | 123 (1 × 64 + 59) |
| Vitre | 111 (1 × 64 + 47) |
| Verre | 96 (1 × 64 + 32) |
| Lanterne | 84 (1 × 64 + 20) |
| Torche | 76 (1 × 64 + 12) |
| Roche lisse | 63 |
| Laine blanche | 51 |
| Bloc de quartz lisse | 44 |
| Escalier en diorite polie | 43 |
| Pierres moussues | 42 |
| Dalle de diorite polie | 32 |
| Bûche de chêne noir écorcée | 27 |
| Barreaux de fer | 24 |
| Planches de chêne noir | 23 |
| Dalle de roche lisse | 21 |
| Pancarte en sapin | 19 |
| Laine rouge | 19 |
| Chaîne | 19 |
| Pierre noire | 17 |
| Dalle en chêne noir | 17 |
| Tonneau | 13 |
| Béton noir | 12 |
| Pierre sculptée | 10 |
| Feuilles d'azalée fleurie | 8 |
| Signal de train | 8 |
| Bloc de fer | 7 |
| Bloc d'herbe | 6 |
| Escalier en pierre taillée | 5 |
| Feuilles d'azalée | 4 |
| Dalle en sapin | 4 |
| Station de train | 3 |
| Lanterne aquatique | 3 |
| Bibliothèque | 2 |
| Botte de paille | 2 |
| Cloche | 1 |
| Muret d'ardoise des abîmes carrelée | 1 |
| Paratonnerre | 1 |
