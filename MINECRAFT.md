# Serveur Minecraft perso : Palma

> Projet **perso** (pas GL Digital, pas de règle d'hébergement GL Digital).
> Sources du serveur : dossier [`minecraft/`](minecraft/) (copie de `~/minecraft/` sur le VPS).
> Mis à jour : 28 décembre 2026 (Palma 0.15.0).

**Aucun secret dans ce fichier ni dans `minecraft/`.** Les secrets vivent uniquement dans
`~/minecraft/.env` sur le VPS (chmod 600) : mot de passe RCON, URL du webhook, jeton du bot.
Ne jamais les copier ici, dans Discord ou dans une conversation.

---

## 1. Accès

| Quoi | Valeur |
|---|---|
| Adresse de jeu | **`palma.gldigital.be`** (25565/tcp, DNS A → 57.131.167.23 ; `www.palma` aussi, redirigé vers `palma` sur le web ; `mc.gldigital.be` abandonné et retiré du DNS le 2026-12-23) ; chat vocal 24454/udp (Simple Voice Chat) |
| VPS | **VPS03** : OVH VPS-3, 6 vCore / 12 Go / 100 Go NVMe, Debian 13, ~10,40 € HT/mois |
| Plantage Ender IO | Ender IO 8.2.15 fait tomber le serveur 10 à 35 s après certains démarrages (`CapacitorBankNetwork.onMerged`, deux fois le 2027-01-01 au soir) : banque de condensateurs vers -4656 / 67 / 336. Corrigé par `mods-reglages/palma-correctif-1.0.0.jar` (Nehtars), serveur seulement. À retirer quand le pack aura un Ender IO avec leur PR 1524. Après ce plantage, Java reste bloqué : il faut `docker restart mc` |
| Bascule en préparation | **VPS04** (`ssh vps04`, debian@37.114.51.126, AstrolNodes VPS 5 : Ryzen 9 7950X, 6 vCore / 12 Go / 173 Go, 26,99 €/mois) : copie complète du 2027-01-02, pour tester avant la bascule. Discord coupé (`docker-compose.override.yml` et `bot-essai.mjs`, à retirer à la bascule), vrai `.env` dans `~/env-officiel`. Le `docker-compose.yml`, `palma_menu.js` et `palma_quotidien.js` du dépôt sont ceux de VPS04 |
| SSH | `ssh vps03` (debian@57.131.167.23, hôte `vps-cfac0fe2`), **par clé uniquement** (`C:\Users\lusty\.ssh\vps03_ed25519`) |
| Dossier serveur | `~/minecraft/` sur le VPS |
| Pare-feu | ufw : OpenSSH, 25565/tcp, 24454/udp, 80 et 443/tcp (téléchargement de l'ancien monde) |
| Fuseau | VPS en UTC ; minuteurs et serveur en Europe/Brussels |

### Joueurs

| Minecraft | Discord | Rôle |
|---|---|---|
| LustyFR | lustyfr (285470532785274880) | propriétaire du serveur Minecraft, admin du bot. **Plus op depuis le 2026-12-23** (à sa demande) |
| Nehtars | nehtars (186565250827419648) | **admin (op) depuis le 2026-12-23**, propriétaire du nouveau Discord |
| GeoNight__ | geonight. (217255439111290880) | joueur (pas sur le nouveau Discord au 2026-12-23) |
| Aneyrah | | joueur |

Le serveur est **privé, sur whitelist** (décision de Lusty, 2026-12-23) : on ajoute qui on veut, un admin le fait avec `/whitelist`.
Whitelist active : `JOUEURS` dans `.env`. Op au démarrage : `ADMINS` dans `.env` (Nehtars ; `/commande` sur Discord garde tous les droits).

### Discord

| Quoi | Valeur |
|---|---|
| Serveur | « Minecraft - Palma » (guild 1585134132382535682), invitation `discord.gg/J8RusaXqdd` |
| Salon | **#bot-minecraft** (id 1585283600994013194), visible par le rôle « 💜 Ami » |
| Bot | **Palma'Bot#7484**, jeton dans `.env` (`DISCORD_BOT_TOKEN`) |
| Expéditeur | **toujours Palma'Bot**, scripts compris (`discord.sh`, avec le jeton du bot). Webhook « Serveur Palma » abandonné le 2026-12-24 (demande de Lusty : une seule identité) ; les `DISCORD_WEBHOOK*` de `.env` ne servent plus |
| Changer le jeton | `ssh -t vps03 ./minecraft/jeton-bot.sh` (saisie masquée ; Lusty le tape lui-même) |

**Changer de salon** : l'identifiant dans `docker-compose.yml` (`DISCORD_SALON` dans `.env`, les autres salons aussi dans `discord.sh`), retirer `bot-etat/aide.json` si c'est « commandes », recréer `bot`.
L'ancien Discord (« LustyFR'Discord ») garde le lien épinglé vers l'ancien monde ; les commandes du bot y ont été retirées.

---

## 2. Ce qui tourne

Pack maison **Palma 0.15.0** (« Nine ages, one island ») : Minecraft **1.21.1**, NeoForge **21.1.268**, **Java 21**, 324 mods (plus notre « Palma Serveur »).
Zips client et serveur de la 0.11.3 (la première installée) dans `~/nouveau-pack/zip/`.

**Nouveau dans la 0.15.0** (2026-12-28) : 75 mods mis à jour, Colorwheel et Palma Tchat ajoutés (côté joueur seulement), niveaux de graines étendus aux autres mods et aux machines,
expérience des quêtes divisée par deux, 200 chunks protégés et 100 chargés. Retirés par leurs auteurs : 5 tenues de Doggy Talents, 2 blocs de Chisel. Tous les joueurs doivent être en 0.15.0.

**Nouveau dans la 0.14.0** (2026-12-26) : mods SecurityCraft et Weaver's Cosmetics, monde de la mine (`/warp mine`), compétence Récolte, module de sac « repas équilibrés », tous les aliments classés pour la nutrition.
Les scripts `kubejs` ont aussi changé côté joueur : ajouter les deux mods à la main ne suffit pas, il faut la 0.14.0 complète.

**Vidéos (depuis la 0.13.0)** : WaterFrames 3 (alpha) + WATERMeDIA 3, WaterVision retiré. La liste blanche des sites n'est plus dans `waterframes-server.toml`
mais dans `data/config/watermedia.toml`, `[player.whitelist]` : **désactivée par défaut** (tous les liens passent), alors qu'elle était active en v2.
YouTube, youtu.be, Twitch, Kick et Imgur y sont déjà listés. L'ancien réglage est gardé dans `waterframes-server.toml_backup1`.

**Réglages du pack** : `data/config/palma.json` (attente de `/palma ile` et de `/warp mine`, farces de Pitre, prix des farces et des cosmétiques), puis `/palma admin reload config`.

### Conteneurs Docker (`~/minecraft/docker-compose.yml`)

| Conteneur | Rôle |
|---|---|
| `mc` | `itzg/minecraft-server:java21`, `TYPE: NEOFORGE`, `MEMORY: 8G`, RCON. Mods, config et kubejs copiés à la main dans `data/` |
| `mc-bot` | Bot Discord maison (`minecraft/bot/`, Node 22 + discord.js), parle au serveur par RCON, limité à 256 Mo |
| `mc-sauvegardes` | `itzg/mc-backup` : toutes les **12 h**, **4 max**, **2 jours max**, dans `~/minecraft/sauvegardes/` |
| `mc-telechargement` | Caddy, dossier `~/telechargement/` à part : zip de l'ancien monde (section 7) et HTTPS du panel web (section 3) |

**Mémoire** : 11,4 Go utilisables, 8 Go pour le jeu, environ 2 Go pour Java, le système et le reste. Le pack conseille 10 à 12 Go à partir
de 4 joueurs : impossible sur ce VPS, il en faudrait un de 16 Go ou plus. Ne pas monter `MEMORY`.

### Services systemd (`minecraft/systemd/`)

| Unité | Rôle |
|---|---|
| `minecraft-discord.service` | `discord-notif.sh` : messages du bot (un seul message d'arrêt puis de retour, modifié et remplacé à chaque fois ; serveur en ligne/arrêt, plantage, sauvegardes, Chunky fini, chat jeu → Discord) |
| `minecraft-bot-demandes.path/.service` | `bot-demandes.sh` : exécute les demandes du bot (sauvegarde, redémarrage, mise à jour du pack) déposées dans `bot-demandes/` |
| `minecraft-redemarrage.timer` | **05:00** chaque nuit : `planning.sh redemarrage` prévient les joueurs puis **recrée** le conteneur. Jouable environ 2 min 30 après |

---

## 3. Bot Discord

- **Tout le monde** : `/statut` `/joueurs` `/stats` `/meteo` `/chunky` `/previens-moi`
- **Admins** : `/sauvegarde` `/sauvegardes` `/redemarrer` `/arreter` `/demarrer` `/maj` `/commande` `/whitelist` `/annonce` `/kick` `/ban` `/deban` `/journal` `/performances`

Admin = « Gérer le serveur » sur Discord, ou compte listé dans `DISCORD_ADMINS` de `docker-compose.yml` (LustyFR, Nehtars). Discord ne sait pas montrer
une commande à une seule personne : elles sont visibles de tous, et le bot les refuse aux autres.

Autres fonctions : chat **dans les deux sens**, statut **épinglé** mis à jour chaque minute, guide **épinglé** (`embedsAide()` dans `bot/index.js`, à
compléter à chaque nouvelle commande), annonces drôles d'arrivée, de départ et de mort **sur Discord** (objectif invisible `morts`).

**Retiré le 2026-12-23** (« tout est déjà dans le modpack ») : pseudos, cœurs, morts, flèches et vision nocturne en jeu. Le pack gère couleurs,
équipes, joueurs et météo avec `/palma` (équipes vanilla `palma_*`, ne pas y toucher).
**Volontairement absents** (Discord ; la restauration est sur le panel depuis le 2027-01-02) : restauration de sauvegarde, `/carte` (« c'est null », ne pas la reproposer).

---

### Panel web : https://palma.gldigital.be (depuis le 2026-12-23)
Connexion par compte Discord, deux rôles recalculés à chaque requête : **admin** (`DISCORD_ADMINS` : Lusty et Nehtars, impossibles à retirer ; les autres se nomment dans le panel, page Membres, gardés dans `bot-etat/admins.json` ; tout, y compris les commandes admin du bot) et **joueur** (membre du serveur Discord, lecture seule).
Un joueur voit l'état du serveur, son profil, les quêtes, les classements et les fiches des autres, mais jamais : actions, console, chat, historique des admins, sauvegardes en détail, ni la vie, position et inventaire des autres.
Il lie son compte Minecraft en écrivant `!lier CODE` dans le chat du jeu, sans que les autres le voient (code donné par « Mon profil », 10 min, un seul usage). Tourne **dans `mc-bot`** (port 8090, jamais ouvert au public),
derrière le Caddy de `mc-telechargement`, qui rejoint le réseau `minecraft_default`.
- Fichiers : `bot/panel.js` (serveur, droits, actions), `bot/historique.js` (lecture des journaux), `bot/public/` (pages). Conception : `docs/superpowers/specs/2026-12-23-panel-minecraft-design.md`.
- Les actions passent par `executer()` du bot : mêmes commandes que Discord, notées dans l'historique avec leur auteur.
- Données dans `bot-etat/` : `historique.jsonl`, `mesures.jsonl` (5 min, 30 jours), `sessions-panel.json` (7 jours), `comptes.json` (Discord → Minecraft), `versions` (écrit par `maj-palma.sh`).
- Historique des commandes tapées en jeu par un op : seulement celles que Minecraft écrit dans son journal (`[Nom: résultat]`). Le chat y est visible, pas les adresses IP.
- `bot/joueurs.js` lit (sans écrire) les fichiers du monde : quêtes FTB (titres français du pack), succès, statistiques, position, inventaire, Palmes, âges et missions (`kubejs_persistent_data.nbt`). Minecraft les enregistre environ toutes les 5 min.
- **Quêtes finies** : `palma_reglages.js` compare toutes les 2 s et écrit `[Quete] {équipe, quête, joueurs}` dans le journal ; le bot ajoute le titre et l'annonce sur Discord. En jeu, c'est le pack qui l'annonce depuis la 0.12.0 (`palma_ile.js`). Plus de 8 d'un coup = progression recopiée, pas d'annonce. Dans une équipe à plusieurs, tous les membres connectés sont cités.
- **Salons Discord** (catégorie AMIS, réglés le 2026-12-23 ; ne plus rien publier dans l'autre « annonces », celui de INFORMATIONS) :
  - **annonces** `1585344152105918547` : fiche du serveur, mises à jour et patch notes, démarrages, arrêts, plantages, `/annonce`. Bot seulement.
  - **discussion-jeu** `1585283600994013194` : chat du jeu dans les deux sens, arrivées, départs, morts.
  - **succès** `1585344324231495701` : succès et quêtes. Bot seulement.
  - Titres des succès en français : `traductions/generer.py` (relancé par `maj-palma.sh`) réunit nos traductions (`succes.txt`), l'officiel et celles des mods dans `bot-etat/succes-fr.json`. `generer.py -v` liste ceux qui manquent, `--jeu DIR` crée les fichiers à mettre dans le modpack des joueurs. En jeu, c'est le client qui traduit : le serveur n'y peut rien.
  - **commandes** `1585344347279327393` : guide épinglé, réponses, actions admin du panel, sauvegardes, étapes de `/maj`. Seul salon où les commandes marchent : ailleurs le bot refuse, et la permission est coupée dans les trois autres.
  - Bot : `DISCORD_SALON` (discussion) et `DISCORD_SALON_ANNONCE/_SUCCES/_COMMANDES` dans `docker-compose.yml`. Scripts : mêmes salons, dans `salon_id` de `discord.sh`.
- Fiche du serveur dans « annonces » (`DISCORD_SALON_ANNONCE`) : un seul message, modifié chaque minute (`majInfos`), son numéro est dans `bot-etat/infos.json`. Supprimé sur Discord, il est recréé.
- **Formulaires** (`bot/formulaires.js`) : `/whitelist` `/annonce` `/commande` `/maj` `/kick` `/ban` `/deban` `/stats` ouvrent une fenêtre, avec des listes (joueurs connectés, connus, bannis ; 25 choix au plus chez Discord). Plus aucune option à taper. Les droits sont vérifiés à l'ouverture et à l'envoi.
- Statut du bot : `bot/statuts.js`, 32 phrases, une par minute (nombre de joueurs une fois sur cinq, « Serveur fermé » si le jeu ne répond pas). Sa bio reçoit le lien du panel au démarrage s'il n'y est pas.
- Lien avec Discord : `/panel` donne l'adresse ; les actions faites depuis le panel (whitelist, expulsion, bannissement, annonce, sauvegarde, redémarrage, message) sont publiées dans le salon. Les commandes de console ne vont que dans l'historique.
- **Selon les mods du pack** : compétences (Puffish Skills), nutrition (Nutritional), palier Apotheosis, maisons (FTB Essentials), waystones, dernières morts (Graveless : le fichier reste même si la tombe a été vidée). Page **Monde** (admins) : zones FTB Chunks et chunks gardés chargés, waystones, colonies MineColonies. Page Commandes : Palmes, boutique, quête communautaire, remise à zéro des quêtes et des compétences (`/palma admin …`), muet (`/mute`).
- **Commandes tapées en jeu par un op** : `palma_reglages.js` écrit `[Admin] pseudo /commande` dans le journal, visible dans l'historique (admins). Exclus : messages privés, `/home`, `/back`, `/tpa`, etc.
- Projet CurseForge : `palma`, **n° 1897115**, accepté et public depuis le 2026-12-27 (https://www.curseforge.com/minecraft/modpacks/palma). `CURSEFORGE_ID` et `PACK_FICHIER` (fichier installé) sont dans `.env`. La page est bloquée pour un robot, l'API par numéro répond depuis le VPS.
- Secret Discord : `ssh -t vps03 ./minecraft/secret-panel.sh` (Lusty le tape). Redirection à déclarer chez Discord : `https://palma.gldigital.be/connexion/retour`.
- **Arrêter / Démarrer** (2027-01-02) : panel, `/arreter`, `/demarrer`. Ferme `mc` et `mc-sauvegardes` par `bot-demandes.sh` ; refusé pendant une sauvegarde ou une mise à jour. `bot-etat/ferme.json` = fermé exprès. Reste fermé à 5 h ; une mise à jour automatique du pack le rouvre.
- **Verrouiller** (`bot/verrou.js`, 2027-01-02) : l'admin coche les joueurs qui peuvent entrer, les autres sont expulsés par la boucle de 2 s du bot. Liste blanche intacte, état dans `bot-etat/verrou.json`. Bot arrêté = verrou sans effet jusqu'à son retour.
- **Crashs** (`bot/crashs.js`, 2027-01-02) : rapports de `data/crash-reports` et arrêts anormaux gardés par `discord-notif.sh` dans `bot-etat/arrets/` (version du pack et fin du journal, 30 au plus). Mod suspect = premier mod dans la cause profonde. Bouton « Copier pour Claude Code ». Alerte dans « commandes ».
- **Nouveautés** (`bot/nouveautes.js`) : pop-up montré une fois par compte. **Ajouter une entrée en haut de la liste à chaque changement du panel**, avec `admin: true` pour ce que les joueurs ne doivent pas voir.
- **Bot Discord** (`bot/reglages.js`, 2027-01-02) : salons, messages actifs, alerte de lenteur et phrases de statut. Gardés dans `bot-etat/reglages-bot.json`, lus aussi par `discord.sh`. Sans ce fichier : salons de `docker-compose.yml`, tous les messages.
- **Forcer une mise à jour** (2027-01-02) : lien CurseForge d'une version que la détection ne voit pas → `maj-palma.sh curseforge:NUMÉRO` (projet Palma seulement). Version plus ancienne que la dernière : `.maj-bloquee` retient la mise à jour automatique jusqu'à la publication suivante.
- **Sauvegardes** : téléchargement par les admins, avec reprise, 2 à la fois au plus. Le fichier contient `server.properties`, donc le mot de passe RCON.
- **Règles du jeu** : toutes les gamerules lues dans `level.dat` (mods compris). `playersSleepingPercentage` est réglé par `palma_quotidien.js`. La difficulté revient à celle de `docker-compose.yml` au redémarrage.
- **Nouveau monde** (`monde.sh`, page Monde, 2027-01-02) : le monde est déplacé dans `~/minecraft/monde-avant/` (un seul, hors sauvegardes automatiques), jamais effacé sans demande. Repris dans le neuf : `datapacks/`, `serverconfig/`, règles du jeu (sauf `palmaIle`, `spawnRadius`, `playersSleepingPercentage`). « Revenir » échange les deux. **Restaurer une sauvegarde** (page Sauvegardes) passe par le même script : monde de l'archive seulement, décompressé serveur ouvert, monde actuel mis de côté. Si le neuf ne démarre pas, l'ancien revient seul (journal : `bot-etat/monde-echec.log`). 15 Go libres au moins. La pré-génération suit son monde.
- **Noms des objets** (`bot/noms.js`) : `traductions/generer.py` écrit `bot-etat/noms-fr.json` (officiel dans `minecraft_noms_fr.json`, puis nos traductions, puis celles des mods, sinon l'anglais du mod). Relancé à chaque mise à jour du pack.
- **Actualisation automatique** : `RYTHME` dans `bot/public/app.js` (15 s ou 60 s selon la page, jamais sur Bot Discord). En pause pendant une saisie, un texte déplié, une sélection ou une fenêtre ouverte.
- **Performances** (`bot/systeme.js`, 2027-01-02) : processeur, mémoire de Java, mémoire et disque du VPS, temps par tick, TPS, gels. Une mesure toutes les 5 minutes dans `bot-etat/mesures.jsonl`, 30 jours. Gels = lignes « Can't keep up » du journal, sauf les 5 minutes après un démarrage.
- Essais : `node --test minecraft/essais/panel.test.mjs`.
- Retour en arrière : copie d'avant dans `~/avant-panel/`.

## 4. Réglages du monde

Repris de l'ancien serveur le 2026-12-23, à la demande de Lusty (« comme avant »).

| Réglage | Valeur |
|---|---|
| Difficulté | normal ; vol autorisé ; protection du spawn 0 |
| Joueurs max | 10 · distance de vue 8 · simulation 6 (valeurs du pack ; avant : 5, 10 et 8) |
| Durée du jour | **20 min** au lieu de 10 (demande de Lusty, 2026-12-29) ; crépuscule, nuit (7 min) et aube comme dans Minecraft. `MINUTES` dans `Jour.java` du mod « Palma Serveur » (2.1.6), à recompiler pour changer |
| Nuit passée à | 50 % des joueurs au lit (`playersSleepingPercentage`) |
| Pluie / orages | **désactivés** (`doWeatherCycle` false). `/meteo changer` retiré du bot le 2026-12-23 (demande de Lusty) |
| Grief des mobs | **désactivé** (`mobGriefing` false : creepers ne cassent rien ; laine ne repousse pas, villageois ne récoltent pas) |
| Feu | ne se propage pas et ne s'éteint pas tout seul (`doFireTick` false) |
| Phantoms | désactivés (`doInsomnia` false) |
| Annonces de progrès | visibles en jeu |
| Messages admin | `logAdminCommands` et `commandBlockOutput` false, `BROADCAST_RCON_TO_OPS=false` |
| Homes | **2 max** par joueur (`home.max` dans `config/ftbessentials.snbt` ; pas de FTB Ranks dans ce pack) |
| Chunks d'équipe | `party_limit_mode: "sum"` : 200 protégés et 100 chargés **par membre**, additionnés (`config/ftbchunks-world.snbt`). Valeurs du pack depuis la 0.15.0 (avant : 500 et 25) ; `maj-palma.sh` ne remet que le mode `sum`, pas ces nombres |
| Chunks hors ligne | `force_load_mode: "always"` : ils restent actifs quand tout le monde est déconnecté, sans limite de jours. En 1.21.1 le serveur ne se met pas en pause à vide |
| Liste des joueurs (Tab) | `minecraft/kubejs-reglages/palma_reglages.js`, copié dans `data/kubejs/server_scripts/` (remis par `maj-palma.sh`). Joueurs groupés par équipe FTB, une couleur par équipe (`/palma couleur equipe` reste prioritaire, sauf « orange », la couleur par défaut du pack), adresse et lien Discord en bas. Équipes de scores `pr_*` = copies des `palma_*` du pack. **Pas de tableau à droite de l'écran ni de vie au-dessus des mobs** : refusés par Lusty (2026-12-23) |
| Arrivées et départs en jeu | « + Pseudo » en vert, « − Pseudo » en rouge, comme sur Discord (2026-12-24). Petit mod serveur maison `minecraft/mod-serveur/` (KubeJS ne peut pas changer ce message), rien à installer chez les joueurs. Le journal garde « joined the game », lu par le bot. Compilé dans `mods-reglages/` par `construire.sh` (Docker), copié dans `data/mods/` (remis par `maj-palma.sh`). Pris en compte au redémarrage |
| Mode admin | `/admin` (opérateurs) : spectateur depuis le 2027-01-02 (demande de Lusty, avant : créatif), les objets se donnent avec `/give` ; sorti dans un mur, on est remonté à la première place libre (`degager`, mod 2.1.9). Invisible pour les autres (corps, armure, minicarte FTB), terrains protégés ouverts, « [Admin] » dans le chat et Tab. Refaire `/admin` : mode de jeu d'avant. Reste actif après une mort ou une reconnexion. L'inventaire n'est pas séparé. Rien ne compte pendant ce temps : succès, quêtes automatiques, statistiques, expérience de compétence (une case de quête cochée à la main compte encore). Dans le mod `minecraft/mod-serveur/` (2.1.8, « Palma Serveur ») ; « [Admin] » posé par `palma_reglages.js`. Avertissement créatif de ProgressiveStages coupé (`show_creative_bypass_popup = false`, remis par `maj-palma.sh`) Les autres joueurs voient en jeu qui entre en mode admin ou en sort (pas sur Discord). Depuis la 2.1.8 (2027-01-01), plus de « moved too quickly » pour personne, à pied, en avion, jetpack ou élytres (`VitesseMixin`) : seul un saut de plus de 100 blocs d'un coup reste refusé, sinon une ancienne position annulerait une téléportation. Copie d'avant : `~/avant-vitesse-20270101/`. La liste des commandes ne montre que celles que le joueur peut utiliser (`CommandesMixin`) |
| Droits des opérateurs | Hors de `/admin`, un op est un joueur normal : aucune commande d'admin, ni créatif, ni spectateur, ni protection contournée (terrains FTB, île du spawn, SecurityCraft), ni téléportation avec les boussoles de l'explorateur et de la nature (`BoussolesMixin`, depuis le 2026-12-29 : ces mods lisent `ops.json` directement, sans passer par `DroitsMixin`). Un op resté en créatif repasse en survie à sa connexion. La console et le panel gardent tous les droits : c'est le secours. Chaque entrée et sortie est dans l'historique du panel, onglet Admins (`[ModeAdmin]` dans le journal, lu par `historique.js`) |
| Tchat | `/tchat` : chacun masque ou affiche les succès des autres, les quêtes terminées, les arrivées et départs, les absences. Ses propres succès, les joueurs et les messages du serveur restent toujours. Choix gardé avec le joueur, posé en étiquettes `sans_succes`, `sans_quetes`, `sans_arrivees`, `sans_absences` |
| Textes du tchat | Message : « Joueur : texte », équipe au survol, « [Admin] » gardé (`MessagesMixin`, type de tchat `palma_serveur:tchat`). Le pseudo prend la couleur choisie avec `/palma couleur`. Exception : LustyFR, aux couleurs de son logo partout : tchat, Tab, annonces (`logo()`), et au-dessus de la tête pour qui a Palma Tchat 1.0.1. Privé : « ✉ Joueur > toi : texte » en rose avec un son ; pseudo cité : en doré avec un son. Succès : « ★ Joueur · Titre ». Quête : « ✔ Équipe · Titre » (le pseudo si le joueur est seul), réécrit depuis la phrase de `palma_ile.js` (`Tchat.MARQUES` : à revoir si le pack change cette phrase). Le journal garde les textes d'origine, lus par le bot |
| Onglets du tchat | Mod des joueurs « Palma Tchat », `minecraft/mod-tchat/` : Tout, Joueurs, Équipe, Succès, Serveur, messages non lus, `Ctrl+Tab`. **Équipe** (depuis la 1.1.0) : ce qu'on y écrit part par `/ftbteams msg`, à son équipe FTB seulement ; sans équipe, rien n'est envoyé ; onglet caché sans FTB Teams (`Equipe.java`). **Discussions privées** (depuis la 1.2.0, `Prives.java`) : le bouton « + » liste les joueurs connectés et ouvre un onglet par joueur ; ce qu'on y écrit part par `/msg`, à lui seul ; joueur déconnecté : rien n'est envoyé. L'onglet s'ouvre aussi quand quelqu'un écrit (pseudo lu dans le nom cliquable du message). Fermer : croix ou clic molette. Vidé en quittant le serveur. Jamais sur le serveur ; inclus dans le modpack depuis la 0.15.0. Compilation : `construire.sh <libraries du jeu> <sortie>`. Tri dans `Onglet.java`, d'après les textes ci-dessus |
| Ménage Discord | `bot/menage.js`, salons « commandes » et « annonces » : une sauvegarde, une version ou un patch note du bot remplace le précédent, les étapes d'une mise à jour s'effacent quand elle est finie, les réponses aux commandes et le reste après 24 h. Jamais touchés : messages des joueurs, épinglés, fichiers, annonces des admins, fiche du serveur |
| Monstres | 50 par joueur au lieu de 70 (apparitions naturelles). Un monstre qui ramasse un objet reste compté et disparaît comme les autres, avec l'objet : mod `minecraft/mod-serveur/` et `despawnWhenHoldingItems = false` (Utilitarian, remis par `maj-palma.sh`). Avant, chaque disparition laissait l'équipement au sol. Les affaires d'un joueur mort sont dans sa tombe (Graveless), jamais au sol |
| Absents | `/afk` ou 10 min sans rien faire : pseudo gris et « [AFK] » devant l'équipe dans la liste Tab (`palma_quotidien.js`) |
| Morts au-dessus des joueurs | `scoreboard objectives setdisplay below_name morts` (enregistré dans le monde) |
| Position sur la carte | équipe et alliés seulement. L'alliance doit être faite **dans les deux sens** : chaque équipe décide qui voit ses joueurs. Tout le monde : `location_mode_override: true` dans `ftbchunks-world.snbt` |
| Scripts KubeJS | **jamais de `/kubejs reload server-scripts` avec des joueurs** : les commandes `/palma` gardent l'ancienne copie des données et peuvent écraser les Palmes. Redémarrer à la place |
| Faim au spawn | sur l'île (rayon 52 autour de 0, 0, dès y = 226), la barre est remplie toutes les 2 s : `palma_reglages:nourrir` du même datapack. Si le pack déplace l'île (`BASE`, `D.ile` dans `palma_ile.js`), changer les coordonnées |
| PNJ en zone protégée | utilisables par tous : `interaction` (Nehtars et Marius de l'île), villageois, marchands, citoyens MineColonies, montures, waystones. Datapack `minecraft/datapack-reglages/`, copié dans `data/world/datapacks/palma-reglages/` (survit aux mises à jour du pack) |
| Compact Machines | le pack n'active pas les salles du mod (« No Room Templates are registered », machines impossibles à fabriquer) : salles et recettes d'origine copiées dans le même datapack (`data/compactmachines/`), le 2026-12-27. Chargées au démarrage. Si le mod change de version, les recopier depuis son jar (`datapacks/basic_templates`) |
| Nombre de cœurs | À gauche de la barre de vie, le nombre de cœurs restants (15, 17,5…) : `minecraft/kubejs-joueurs/palma_vie.js`, à copier dans `kubejs/client_scripts/` du jeu, chez chaque joueur (inutile sur le serveur). Caché en créatif, comme la barre. Posé chez Lusty le 2026-12-28. À faire ajouter au modpack |
| Tombes en français | Graveless n'a pas de traduction : `minecraft/traductions/jeu/` (dossier `kubejs` à fusionner dans le dossier du jeu, chez chaque joueur ; avec les noms des Compact Machines). À faire ajouter au modpack |
| Cité grecque (équipe Agora) | Terrain, rues et déco posés le 2026-12-28 (X 1100 à 1399, Z -3760 à -3441) avec le datapack de l'équipe, retiré du serveur et du dépôt une fois tout posé (toujours dans l'historique git, dossier `minecraft/agora/`). **Ne pas le remettre** : le relancer écraserait les constructions. Poche de pétrole bouchée au nord-ouest du stade (1106, 75, -3494) ; il en reste sous le sol |
| Terrain de la colonie (LustyFR) | Posé le 2026-12-28 près de sa base (X 338 à 446, Z 210 à 308) : plateau à 66, hôtel de ville prévu en 390, 262, plages et pentes refaites. Puis bords nord et sud (X 300 à 446, Z 176 à 337) et montagne : grotte pour la base (entrée 349, 97, 273), terrasse à 96, sentier depuis 365, 66, 300 jusqu'au sommet à 130, avec un escalier à chaque marche et de petits piliers (méga torche ou lanterne en alternance ; poser la méga torche avec `[waterlogged=false]`, sinon elle est pleine d'eau) ; entrée de la grotte fermée en X 347 (verre Connected Glass, 4 portes coulissantes Malisis « Iron Glass Door » avec plaques de pression) ; ascenseur (Elevator Mod gris) de 357, 66, 273 à 357, 96, 273 avec salle en pierre taillée en bas et kiosque en haut ; méga torches aussi en 380, 196 / 424, 262 / 318, 206. Ruisseau le long du sentier (de 318, 120, 274 à 323, 114, 265) sous une arche de roche (317, 125, 268), puis cascade au nord : elle sort du passage creusé par Lusty (326, 108, 257), tombe dans un bassin à 88 puis un lac à 75 (328, 244), et un ruisseau rejoint l'eau au nord-est (396, 62, 221). |
| Village et train (LustyFR) | Plan, ordre de construction et tracé vers Agora et Japan City : [`minecraft/village/README.md`](minecraft/village/README.md). Colonie en style Caledonia, le reste en schémas Create prêts à poser : [`minecraft/village/schemas/GUIDE.md`](minecraft/village/schemas/GUIDE.md) |
| Fake players (machines) | dans une zone protégée, acceptés si la machine agit au nom d'un membre ou allié. Les machines **sans propriétaire** sont bloquées, sauf équipe avec `ftbchunks:allow_fake_players` activé. Défaut laissé à non : serveur public |
| Contrôleur Sophisticated Storage | Ne range jamais la barre d'objets (demande de Lusty, 2026-12-29) : le double-clic range le reste de l'inventaire, le simple clic ne prend plus l'objet en main. `ControleurMixin` du mod « Palma Serveur » (2.1.8) |
| Sacs à dos | pas de lenteur avec plusieurs sacs (déjà réglé par le pack) |
| MOTD, icône | `MOTD:` dans `docker-compose.yml` ; icône du pack (`data/server-icon.png`) |
| Équipe FTB | à recréer en jeu par les joueurs : quêtes communes seulement dans la même équipe |
| Pré-génération | page Monde du panel (`bot/chunky.js`, réglages dans `bot-etat/chunky.json`). Lancée à la main, elle va jusqu'au bout de la zone, mais ne tourne que serveur vide : pause dès qu'un joueur arrive, reprise 2 min après le départ du dernier et après un redémarrage. Pause aussi quand la mémoire sature. Lancée en jeu avec `/chunky start`, elle échappe à ces règles. Le programme de nuit garde une durée (180 min au plus). Plusieurs zones à la suite : `file` dans `chunky.json`, bot arrêté. Le panel montre la file et les zones terminées. **La Forêt du Crépuscule a des coordonnées × 8** (1 bloc en surface = 8 là-bas) |

---

### Fêtes de fin d'année (depuis le 2026-12-23)
Tout se met et s'enlève seul, chaque année : **Noël du 1er au 26 décembre** (Discord, site et icône ; rien dans le jeu), **Nouvel An du 27 décembre au 1er janvier** (« Bientôt 20xx » jusqu'au 30 ; dans le jeu, feu d'artifice et vœux les 31 et 1er seulement). Plus de neige nulle part depuis le 2026-12-27.
Dates à changer ensemble : `kubejs-reglages/palma_noel.js`, `bot/statuts.js` (`fete`), `bot/public/noel.js`, `planning.sh` (`icone`).
- **Jeu** (`palma_noel.js`) : à la connexion, feu d'artifice, « Bonne année » à l'écran et dans le chat, petit air ; MOTD ; décompte le 31 à 23 h 59 min 50 et bouquet jusqu'à 0 h 05. Tab : `palma_reglages.js` lit `palma_fete` dans `persistentData`.
- **Icône du serveur** : `planning.sh`, au redémarrage de 5 h. Celle du pack est gardée dans `icone-du-pack.png`.
- **Discord** (`bot/fetes.js`) : noms des salons de la catégorie AMIS, avatar et bannière du bot sur ce serveur (son vrai avatar ne change pas), fiche, guide, statuts. Noms d'origine dans `bot-etat/fetes.json`.
- **Panel** : `noel.js` et `noel.css`. Aperçu : `https://palma.gldigital.be/?fete=an` ou `?fete=noel`.
- **Visuels** : `node minecraft/fetes-visuels/generer.mjs` (Chrome sur Windows).
- KubeJS : `global` ne peut pas être modifié dans un script serveur, et `niveau.dimension` est une propriété, pas une fonction.

### Fonctions du quotidien (depuis le 2026-12-24)
**En jeu** (`kubejs-reglages/palma_quotidien.js`, réglages en haut du fichier) :
- **Objets au sol** : nettoyage **toutes les 120 s** (`CYCLE`, demande de Lusty, 2026-12-28), annoncé les 10 dernières secondes ; seulement ce qui est au sol depuis 60 s ou plus, et rien n'est annoncé s'il n'y a rien à supprimer. En plus, à partir de 500, tous mondes réunis, suppression 10 s plus tard (`DELAI_OBJETS`, demande de Lusty, 2027-01-02). Prévenu au-dessus de la barre d'objets, chaque seconde, jamais dans le chat. Ce qui est jeté après l'annonce reste. Aussi à la demande : panel, page Commandes, « Nettoyer les objets au sol » (`bot/objets.js` envoie `/nettoyerobjets`, même annonce, sans le seuil) ; qui et combien dans l'historique.
- **Absents** : 10 min sans rien faire, ou `/afk` (tout le monde, annoncé dans le chat, retour après **5 blocs à pied** (`RETOUR`, demande de Lusty, 2027-01-02) ou en refaisant `/afk` ; tourner la tête ou un petit pas ne suffit plus, mais frapper, casser ou poser un bloc fait revenir tout de suite) = pseudo gris foncé dans le Tab. Ils ne comptent plus pour dormir : le script baisse `playersSleepingPercentage` le temps qu'il faut, et garde la valeur normale dans `palma_sommeil` (`persistentData`). Absences et retours sont aussi annoncés sur Discord, dans « discussion », sans notification : le script écrit `[Absent] pseudo oui|non` dans le journal, le bot le lit. **Un absent ne peut pas mourir** (demande de Lusty, 2026-12-28) : aucun dégât, vide et `/kill` compris, monstres qui l'ignorent, faim et souffle figés. Il reste à sa place, pas en spectateur. Après `/afk`, il faut 5 s sans bouger pour être protégé (pas de fuite en plein combat) ; au retour, 3 s de répit. Étiquette `palma_abri` : retire la protection à la connexion si le serveur s'est arrêté net.
- **`[item]`** (ou `[objet]`) dans le chat : montre l'objet en main, infobulle au survol. Le message n'est pas annulé, donc un joueur muet reste muet.
- **`/palma` ou Maj + F** (`kubejs-reglages/palma_menu.js`) : menu à cliquer, avec le décor du pack (`palma:gui`, image `table`). Rien dans les mods des joueurs (demande de Lusty, 2027-01-02) : le raccourci est l'échange des mains accroupi, vu par le mod serveur ; il ne marche pas en spectateur. En joueur, les commandes des joueurs ; en mode `/admin`, celles des admins seulement ; un op hors mode admin a en plus le bouton pour y entrer. Une commande sans droit n'apparaît pas. Le mod serveur laisse passer les clics en spectateur et laisse au sol les objets tant qu'un menu est ouvert (`Menus.java`, `MenuSpectateurMixin.java`).
- **Attente entre deux téléportations** : hasard 20 min (10 dans le pack, remis par `maj-palma.sh`), île et mine 1 min (`config/palma.json`), retour en arrière 30 s, maison, spawn et demandes entre joueurs 10 s (`config/ftbessentials.snbt`). Écrites aussi dans le menu.
- **`/votejour`** (ou `/voteday`) : passer la nuit sans dormir. Boutons Oui et Non, 30 s, majorité des réponses, absents exclus ; 2 min d'attente après un refus. Remet la pluie et les phantoms à zéro, comme un lit.
- **`/voteredemarrage`** : accord de tous les présents en 60 s, sinon rien ; 15 min entre deux votes. Le script écrit `[Vote] pseudos` dans le journal, le bot prévient 30 s puis redémarre.

**Bot** :
- **Veille** (`bot/veille.js`, chaque minute, seuils dans `REGLES`) : moins de 16 TPS pendant 3 min avec des joueurs = alerte dans « commandes » avec mention des admins et le monde le plus lourd. Mémoire presque pleine 5 min de suite = redémarrage si personne ne joue (une fois toutes les 3 h au plus, pas pendant une sauvegarde ni vers 5 h), sinon alerte.
- **Mesure de la mémoire** : Java réserve ses 8 Go dès le départ, le VPS paraît donc toujours plein. Le bot lit `data/logs/gc.log` (`-Xlog:gc` dans `docker-compose.yml`), ce qui reste occupé après nettoyage.
- **Préviens-moi** (`bot/alertes.js`) : bouton sous la fiche dans « annonces », ou `/previens-moi`. Message privé quand un ami arrive, sauf s'il est parti depuis moins de 15 min ou si on est déjà en jeu (compte lié au panel). Choix dans `bot-etat/alertes.json`.

**Refusé par Lusty** : l'hôtel des ventes (2026-12-24).
KubeJS : l'orientation d'un joueur est `getYaw()` / `getPitch()`, pas `getYRot()` / `getXRot()`.

---

## 5. Pièges connus

1. **SimpleBackups** (mod du pack) fait ses propres copies toutes les 2 h : coupé (`enabled = false` dans `config/simplebackups-common.toml`).
   Ne pas le réactiver (`maj-palma.sh` le recoupe après chaque mise à jour) (sur l'ancien serveur, un mod semblable a rempli le disque).
2. **Mémoire** : pleine, Java s'arrête net (`ExitOnOutOfMemoryError`) et Docker relance. Une pré-génération Chunky avait rempli 8 Go en 2 h
   sur l'ancien serveur : prévoir des redémarrages si on en lance une.
3. **« Backup failed with exit code 1 » précédé de « Dat files changed »** : l'archive est complète, ce n'est pas un échec.
4. **`/locate biome` peut geler le serveur** avec beaucoup de mods : ne pas le lancer quand quelqu'un joue.
5. **Pas d'emojis en jeu** (carrés vides) : le bot les retire des `tellraw`/`title`.
6. **1.21.1** : gamerules en camelCase, `time query daytime`, stats dans `world/stats/<uuid>.json`.
7. Noms : le pack met l'équipe devant (`[Équipe]Nom`) dans le journal. Pour les présences, lire `list uuids`.
8. Au démarrage, des erreurs de recettes et de classes client (Productive Bees, Tinkers…) sont normales.
9. **RCON mélange les réponses** de commandes simultanées. Le bot les envoie une par une (`enFile`) ; à la main avec `rcon-cli`, ça peut encore arriver : relancer la commande, et ne lire que les lignes au format attendu.
10. Fichiers copiés depuis Windows : retirer les CRLF sur le VPS (`sed -i 's/\r$//' fichier`).
11. **Les réponses du serveur mettent l'équipe devant le nom** (« [Équipe] LustyFR has 2 ») : ne jamais chercher un pseudo en début de ligne.
    C'est ce qui empêchait d'annoncer les morts des joueurs en équipe (corrigé le 2026-12-23).

---

## 6. Procédures

**Une commande serveur**
```bash
ssh vps03 'sudo docker exec mc rcon-cli "list"'
```

**Redémarrer en prévenant les joueurs** : `/redemarrer` sur Discord, ou
```bash
ssh vps03 'sudo systemctl start --no-block minecraft-planning@redemarrage.service'
```

**Modifier le bot** : éditer `minecraft/bot/index.js` ici, puis
```bash
scp minecraft/bot/index.js vps03:minecraft/bot/
ssh vps03 'cd ~/minecraft && sed -i "s/\r$//" bot/index.js && sudo docker compose up -d --build --no-deps bot && sleep 12 && sudo docker logs mc-bot'
```
Attendu : « Suivi des joueurs actif », « Connecté en tant que Palma'Bot#7484 », « Commandes enregistrées », « Guide mis à jour ».

**Mettre à jour le pack** : **automatique** dès que CurseForge a validé une version et son pack serveur (demande de Lusty, 2026-12-28). À la main : `/maj` sur Discord ou le bouton du panel. **Seule source : CurseForge** (demande de Lusty, 2026-12-27), dernière version publiée ; il lui faut un pack serveur avec « Server » dans le nom du fichier. Le champ « lien » a été retiré.
Secours si CurseForge est en panne, à la main seulement : `sudo ./maj-palma.sh <lien https du zip serveur>`.
**Palma Tchat** (projet CurseForge 1908577) est dans le modpack depuis la 0.15.0 : plus rien à ajouter à la main. Jamais sur le serveur.
**Pas de patch note automatique** (demande de Lusty, 2026-12-26). `NOTES_MAJ="…"` en publie un écrit à la main ; `ESSAI=1` affiche les notes CurseForge et les mods changés, sans rien publier.
`minecraft-verif-pack.timer` (toutes les 10 min, `planning.sh verif-pack`) publie chaque nouvelle version, en français puis en anglais, dans le salon « changelog » (`1585137481807044679`, dernière publiée : `.changelog-publie`), puis lance la mise à jour par le même chemin que `/maj` (3 essais au plus, un par heure ; aucun de plus si le serveur n'a pas démarré avec elle). `MAJ_AUTO=non` dans `.env` : changelog seulement. Le texte est **celui de CurseForge, jamais réécrit** (demande de Lusty, 2026-12-28) : `notes.py` sépare les deux langues (titre « (EN) » ou « (FR) ») et l'aère ; `traduire.py` (MyMemory, gratuit, sans compte) ne sert que si une langue manque. Refaire un message publié : `./planning.sh refaire-notes <version> [numéro du message]` (sans numéro : affiche seulement). Un pack serveur renvoyé sous le **même numéro de version** (corrigé) est aussi installé tout seul : son numéro CurseForge est comparé à `PACK_SERVEUR` dans `.env` (demande de Lusty, 2026-12-28 ; le zip serveur 0.15.0 contenait les mods de la 0.14.0). Jamais de retour à une version plus ancienne.
**Fermer le serveur en attendant une mise à jour** : `docker compose stop mc sauvegardes` (les sauvegardes aussi, sinon elles échouent et les anciennes s'effacent). Le redémarrage de 5 h ne le rouvre pas ; la mise à jour automatique fait sa propre sauvegarde, installe et rouvre. Si elle rate, il reste fermé. Rouvrir à la main : `docker compose up -d --no-deps mc sauvegardes`.
Fonctions CurseForge : `curseforge.sh` (API publique du site, sans clé, non documentée : si elle change, il reste le lien à la main).
`maj-palma.sh` télécharge et contrôle le zip serveur ouvert, prévient les joueurs que le serveur va se mettre à jour (compte à rebours de 5 min, écourté dès que plus personne n'est connecté), sauvegarde, ferme, remplace `mods`, `config` et `kubejs`,
remet nos réglages, met à jour NeoForge et rouvre. Si le serveur ne démarre pas : retour automatique à la version d'avant (journal dans `~/maj/echec.log`).
Versions installées : `PACK_VERSION` et `NEOFORGE_VERSION` dans `.env`. Refusé si ce n'est plus Minecraft 1.21.1 : à faire à la main.
Les joueurs doivent mettre à jour leur modpack eux-mêmes. Contrôler un zip sans rien changer :
```bash
ssh vps03 'cd ~/minecraft && sudo ESSAI=1 ./maj-palma.sh curseforge'
```
Testé le 2026-12-23 dans un faux serveur (réussite, retour en arrière, refus) et en contrôle avec le vrai zip 0.11.3 . Première vraie mise à jour le même jour (0.11.3 → 0.12.0, par lien WeTransfer) : réussie. 0.12.0 → 0.13.0 le 2026-12-25 : réussie aussi (9 min du lancement à la réouverture). 0.13.0 → 0.14.0 le 2026-12-26 : réussie. 0.14.0 → 0.15.0 le 2026-12-28 : réussie, avec le pack serveur corrigé (fichier CurseForge 10678325).

**Santé générale**
```bash
ssh vps03 'sudo docker ps; sudo docker exec mc rcon-cli "neoforge tps"; free -h; df -h /'
```

**Journaux** : `ssh vps03 'sudo docker logs --tail 100 mc'` · `mc-bot` · `journalctl -u minecraft-discord -n 50`

---

## 7. Archives FTB Evolution 2 (ancien serveur, fermé le 2026-12-23)

Dans `~/archive-ftb-evolution-2/`, seulement sur ce VPS :
- `complet-20261223.tar.gz` : monde, configs, bot et scripts, sans les mods. **Privée**, contient le mot de passe RCON.
- `public/Palma-FTB-Evolution-2-20261223.zip` : monde seul, à ouvrir avec FTB Evolution 2 v1.13.1.

Lien de téléchargement épinglé dans l'ancien salon : `mc-telechargement` (HTTPS sur `palma.gldigital.be`, chemin aléatoire dans `~/telechargement/.chemin`).
Pour retirer ce lien : enlever le bloc `handle_path` de `~/telechargement/Caddyfile`. **Ne pas arrêter ce conteneur** : il sert aussi le panel web (section 3).
L'ancienne doc complète est dans l'historique git (commit `cb72c4a`).

---

## 8. Décisions de Lusty

- Sauvegardes : 2 par jour max, gardées 2 jours max.
- Refusé pour l'instant : durcissement SSH, copie des sauvegardes hors du VPS, verrouillage des coffres, vraie carte web.
- Pas de mot de passe ni de jeton saisis par Claude : Lusty les tape lui-même (`jeton-bot.sh`, `secret-panel.sh`).
- Messages en français, ton léger et drôle.
