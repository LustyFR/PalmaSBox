# Serveur Minecraft perso : Palma

> Projet **perso** (pas GL Digital, pas de règle d'hébergement GL Digital).
> Sources du serveur : dossier [`minecraft/`](minecraft/) (copie de `~/minecraft/` sur le VPS).
> Mis à jour : 23 décembre 2026.

## 0. État actuel : serveur PALMA (depuis le 2026-12-23)

Pack maison **Palma 0.11.3** (« Nine ages, one island ») : Minecraft **1.21.1**, NeoForge **21.1.268**, **Java 21**, 321 mods.
Il remplace FTB Evolution 2. **Les sections 1 à 6 décrivent encore l'ancien serveur** : en cas de différence, cette section l'emporte.

| Quoi | Valeur |
|---|---|
| Adresse | `mc.gldigital.be` (25565/tcp) ; chat vocal 24454/udp (Simple Voice Chat) |
| Joueurs | whitelist LustyFR, GeoNight__, Nehtars ; op : LustyFR ; 10 places |
| Pack | zips client et serveur dans `~/nouveau-pack/zip/` ; mods, config et kubejs copiés à la main dans `~/minecraft/data/` |
| Image | `TYPE: NEOFORGE`, `MEMORY: 8G` (le pack conseille 10 à 12 Go à partir de 4 joueurs : le VPS n'a que 12 Go) |
| Sauvegardes | mc-backup toutes les 12 h, 4 max, 2 jours max. Le mod **SimpleBackups** du pack est coupé (`enabled = false` dans `config/simplebackups-common.toml`) : ne pas le réactiver |
| Redémarrage | 05:00 (`minecraft-redemarrage.timer`), environ 2 min 30 avant de pouvoir se connecter |
| Logo | `minecraft/palma-logo.jpeg` ; l'icône 64×64 du pack est déjà ce logo |
| Discord | « Minecraft - Palma » (guild 1585134132382535682, propriétaire Nehtars), salon **#bot-minecraft** (id 1585283600994013194, visible par le rôle « 💜 Ami »). Bot Palma'Bot#7484, webhook « Serveur Palma ». Branché le 2026-12-23 ; commandes retirées de l'ancien Discord |

- **Mettre à jour le pack** : sauvegarder, arrêter `mc`, remplacer `mods`, `config` et `kubejs` dans `data/`, garder `world`,
  **recouper SimpleBackups**, relancer. Les joueurs doivent avoir la même version. `mise-a-jour-pack.sh` et `verif-pack` sont propres
  à FTB Evolution 2 : ne plus les utiliser.
- **Différences 1.21.1** (bot déjà adapté) : gamerules en camelCase, `time query daytime`, stats dans `world/stats/`.
  `BROADCAST_RCON_TO_OPS=false` évite que les commandes du bot s'affichent chez les ops.
- **Réglages de jeu** (mobs, feu, pluie, nuit) : ceux du pack, les anciens de la section 4 n'ont pas été repris.
- **Bot allégé le 2026-12-23 (demande de Lusty : « tout est déjà dans le modpack »)** : plus de `/pseudo`, `!pseudo`, cœurs, morts, flèches ni
  vision nocturne en jeu. Le pack gère couleurs, équipes, joueurs et météo avec `/palma` (équipes vanilla `palma_*`, ne pas y toucher).
  Restent sur Discord : chat dans les deux sens, statut, guide, arrivées, départs, morts (objectif invisible `morts`) et les commandes.
- **Commandes testées sur ce serveur** : toutes sauf `/redemarrer` et `/ban`. `/chunky` marche (Chunky est dans le pack) ; aucune pré-génération lancée.
- **Commandes admin du bot** : « Gérer le serveur » (Nehtars, propriétaire) ou compte listé dans `DISCORD_ADMINS` de `docker-compose.yml` (LustyFR,
  ajouté le 2026-12-23). Elles sont visibles de tous mais refusées aux autres.
- **Changer de salon** : `DISCORD_SALON` et `DISCORD_WEBHOOK` dans `.env`, retirer `bot-etat/statut.json` et `aide.json`, puis recréer `bot`.
- **Archives FTB Evolution 2** dans `~/archive-ftb-evolution-2/` : `complet-20261223.tar.gz` (privée, contient le mot de passe RCON) et
  `public/Palma-FTB-Evolution-2-20261223.zip` (monde seul). Zip téléchargeable par le lien épinglé dans l'ancien salon :
  conteneur `mc-telechargement` (Caddy, 80 et 443), dossier `~/telechargement/`, chemin aléatoire dans `.chemin`.
  Pour l'arrêter : `docker compose down` dans ce dossier, puis refermer 80 et 443.

---

**Aucun secret dans ce fichier ni dans `minecraft/`.** Les secrets vivent uniquement dans
`~/minecraft/.env` sur le VPS (chmod 600) : mot de passe RCON, URL du webhook, jeton du bot.
Ne jamais les copier ici, dans Discord ou dans une conversation.

---

## 1. Accès

| Quoi | Valeur |
|---|---|
| Adresse de jeu | **`mc.gldigital.be`** (port 25565, DNS A → 57.131.167.23) |
| VPS | **VPS03** : OVH VPS-3, 6 vCore / 12 Go / 100 Go NVMe, Debian 13, ~10,40 € HT/mois |
| SSH | `ssh vps03` (debian@57.131.167.23, hôte `vps-cfac0fe2`) |
| Clé SSH | `C:\Users\lusty\.ssh\vps03_ed25519` (alias dans `C:\Users\lusty\.ssh\config`) |
| Mot de passe du VPS | Changé par Lusty. Connexion **par clé uniquement**. |
| Dossier serveur | `~/minecraft/` sur le VPS |
| Pare-feu | ufw : OpenSSH + 25565/tcp |
| Fuseau | VPS en UTC ; minuteurs et serveur en Europe/Brussels |

### Joueurs

| Minecraft | Discord | Rôle |
|---|---|---|
| LustyFR | Lusty | **admin (op)**, propriétaire (op retiré puis remis à sa demande le 2026-12-18) |
| GeoNight__ | geonight. (217255439111290880) | joueur |
| Nehtars | nehtars (186565250827419648) | joueur |

Whitelist active (`JOUEURS` dans `.env`). `ADMINS` (op au démarrage) : LustyFR.
Aneyrah est aussi dans la whitelist du serveur (pas dans `JOUEURS`).

### Discord

| Quoi | Valeur |
|---|---|
| Serveur | « LustyFR'Discord » (guild 285471287277518849) |
| Salon | **#🌍・minecraft** (id 1582105290122465391), invisible à @everyone ; accès donné à GeoNight et Nehtars par permissions du salon |
| Webhook | « Serveur Minecraft » (logo `minecraft/logo-webhook.png`), URL dans `.env` (`DISCORD_WEBHOOK`) |
| Bot | **Minecraft'Bot#7484** (application 1582112346631962789), jeton dans `.env` (`DISCORD_BOT_TOKEN`) |
| Changer le jeton | `ssh -t vps03 ./minecraft/jeton-bot.sh` (saisie masquée ; Lusty le tape lui-même) |

Le rôle « Minecraft » est le rôle géré du bot : on ne peut pas le donner aux membres.

---

## 2. Ce qui tourne

### Conteneurs Docker (`~/minecraft/docker-compose.yml`)

| Conteneur | Rôle |
|---|---|
| `mc` | `itzg/minecraft-server:java25`, pack FTB **135** version **100686** (= v1.13.1), MC 26.1.2, NeoForge, 438 mods, `MEMORY: 8G`, RCON activé |
| `mc-bot` | Bot Discord maison (`minecraft/bot/`, Node 22 + discord.js), parle au serveur par RCON, limité à 256 Mo |
| `mc-sauvegardes` | `itzg/mc-backup` : sauvegarde toutes les **12 h** (2 par jour), gardées **2 jours max** (`PRUNE_BACKUPS_COUNT=4`, `PRUNE_BACKUPS_DAYS=2`, depuis le 2026-12-23 ; `EXCLUDES` retire `ftbbackups3`), ~4 Go chacune, dans `~/minecraft/sauvegardes/` |

RAM : 8 Go pour Minecraft + 2 Go de swap. Il reste en général 1,5 à 2 Go libres : ne pas monter `MEMORY` au-delà de 8G.

### Services systemd (`minecraft/systemd/`)

| Unité | Rôle |
|---|---|
| `minecraft-discord.service` | `discord-notif.sh` : webhook (serveur en ligne/arrêt, plantage, sauvegardes, Chunky fini, chat jeu → Discord) |
| `minecraft-bot-demandes.path/.service` | `bot-demandes.sh` : exécute les demandes du bot (sauvegarde, redémarrage) déposées dans `bot-demandes/` (pas de socket Docker dans le bot) |
| `minecraft-redemarrage.timer` | **05:00 une fois par nuit** → avertissements en jeu (sautés si personne n'est connecté) puis redémarrage en **recréant** le conteneur (prend en compte `.env` et `docker-compose.yml`). Les 4 redémarrages de nuit et les minuteurs Chunky ont été retirés le 2026-12-18 (Chunky terminé) |
| `minecraft-verif-pack.timer` | 12:00 → message Discord si une nouvelle version du pack sort (une fois par version, `.version-notifiee`) |

Tous lancent `planning.sh <action>` via `minecraft-planning@.service`.

---

## 3. Bot Discord : commandes

Tout le monde : `/statut` `/joueurs` `/stats` `/chunky` `/meteo` `/pseudo couleur|titre|style|reset` (chacun pour son propre pseudo)
Dans le **chat du jeu** (2026-12-18) : `!pseudo couleur|titre|couleur-titre|style|reset`, `!pseudo` seul = aide. Mêmes règles que `/pseudo`, sans lien Discord. Le bot lit `logs/latest.log` chaque seconde (`suivreChat`) ; `discord-notif.sh` ne relaie pas ces messages sur Discord.
Admins (Gérer le serveur) : `/pseudo … joueur:<nom>` `/pseudo lier` `/sauvegarde` `/redemarrer` `/commande` `/whitelist` `/annonce` `/kick` `/ban` `/deban` `/sauvegardes` `/journal` `/performances` `/meteo changer`

Autres fonctions du bot :
- Chat **dans les deux sens** (Discord → jeu en `[Discord] nom : message`).
- Message de statut **épinglé**, mis à jour chaque minute.
- **Guide épinglé** (2026-12-18) : pseudos + toutes les commandes. Texte dans `embedsAide()` de `bot/index.js`, message mis à jour à chaque démarrage du bot (id dans `bot-etat/aide.json`). À compléter à chaque nouvelle commande.
- Phrases drôles : morts (selon la cause + paliers 1/10/25/50/100), arrivées, départs, coucher.
- **Affichage en jeu** (1 fois/s) : cœurs dans le Tab, « ❤ vie ☠ morts » sous le pseudo, flèche + distance vers les autres joueurs au-dessus de la hotbar.
- **Vision nocturne infinie** : remise toutes les 3 s à qui l'a perdue (mort, lait).

Volontairement **absents** : arrêt du serveur, restauration de sauvegarde, `/carte` (ajoutée puis retirée : « c'est null », ne pas la reproposer).

---

## 4. Réglages du monde

| Réglage | Valeur |
|---|---|
| Difficulté | normal |
| Joueurs max | 5 · distance de vue 10 · simulation 8 · vol autorisé |
| Nuit passée à | 50 % des joueurs au lit (`players_sleeping_percentage`) |
| Pluie / orages | **désactivés** (`advance_weather` false). `/meteo changer` peut encore en forcer une |
| Grief des mobs | **désactivé** (`mob_griefing` false : creepers ne cassent rien ; laine ne repousse pas, villageois ne récoltent pas) |
| Feu | ne se propage pas (`fire_spread_radius_around_player` 0) |
| Phantoms | désactivés |
| Annonces de progrès | **visibles en jeu** (`show_advancement_messages` true, 2026-12-19, à la demande de Lusty) ; pas relayées sur Discord |
| Messages admin dans le chat | masqués (`send_command_feedback`, `log_admin_commands`, `command_block_output` false) |
| Pseudos (couleur, titre) | `/pseudo` sur Discord ou `!pseudo` dans le chat du jeu (2026-12-18). Choix et liens Discord → Minecraft dans `bot-etat/pseudos.json` sur le VPS, réappliqués à chaque démarrage du bot via une équipe vanilla par joueur (`pseudo_<nom>` : couleur + préfixe `[Titre]`). Le propriétaire du Discord vaut LustyFR ; GeoNight et Nehtars sont liés ; **Aneyrah à lier** avec `/pseudo lier`. Passer par ces commandes, pas par `team modify` : `list`, `data get` et le journal renvoient le nom **avec** le titre, que le bot retire (`sansTitres`) seulement s’il le connaît. LustyFR : `[Explorateur]` or gras + pseudo bleu gras (`surnom` `§9§lLustyFR`), à sa demande. **Gras ou plusieurs couleurs sur le pseudo lui-même** (pas prévu par `/pseudo`) : champ `surnom` avec codes `§` dans `pseudos.json` + `nicknamefor <nom> <surnom>` (FTB Essentials, joueur connecté ; les codes `&` et `&#hex` ne marchent pas). Garder les mêmes lettres que le vrai pseudo. Présences lues avec `list uuids` (vrai pseudo), pas `list` |
| Sacs à dos | pas de lenteur avec plusieurs sacs (`tooManyBackpacksSlowness = false`) |
| MOTD | 2 lignes en couleur + icône `server-icon.png` (64×64) |
| Pré-génération | Chunky, carré rayon **4000** centré sur leur base **x 4260, z −680**, seulement 1 h–9 h — **terminée le 2026-12-17** (250 950 / 251 001 chunks) |
| Équipe | Les 3 dans l'équipe FTB **« Palma »** : quêtes communes. FTB Quests ne partage pas entre équipes séparées |
| Chunks protégés / chargés | `party_limit_mode: "sum"` dans `config/ftbchunks-world.json5` (2026-12-17) : 3 × 500 = **1 500** protégés, 3 × 25 = **75** maintenus chargés. Pris en compte au redémarrage |
| MOTD | Fixé par `MOTD:` dans `docker-compose.yml` (le pack remet « FTB Evolution 2 » dans `server.properties`, et le mod DSP ne s'applique qu'une fois). Appliqué seulement par `docker compose up -d mc`, pas par `docker restart` |
| Serveur vide | **Ne se met jamais en pause** : `pause-when-empty-seconds=0` dans `server.properties` **et** `default-server.properties` (2026-12-18) |
| Chunks hors ligne | `force_load_mode: "always"` dans `config/ftbchunks-world.json5` (2026-12-18) : les chunks chargés de l'équipe restent actifs quand tout le monde est déconnecté |
| Homes | **2 max** par joueur : `ftbessentials.home.max: 2` dans le rang `member` de `world/serverconfig/ftbranks/ranks.json5` (`/ftbranks reload`), + `home.max: 2` dans `config/ftbessentials.json5` |

---

## 5. Pièges connus (important)

0. **Mémoire (2026-12-15)** : le VPS a 11,4 Go, Java en prend ~9 Go (heap 8 Go fixe). Chunky + les mods de
   génération remplissent les 8 Go en ~2 h → `OutOfMemoryError`, serveur figé (« unhealthy », RCON refusé,
   sauvegardes en échec). Parades : `JVM_XX_OPTS=-XX:+ExitOnOutOfMemoryError` (Java s'arrête net, Docker relance),
   et pendant Chunky un redémarrage toutes les 1 h 30 la nuit (retiré le 2026-12-18 : à remettre si on relance une
   pré-génération). Ne pas monter le heap au-delà de 8 Go ici.
0000. **Disque plein (2026-12-17)** : le mod **FTB Backups 3** du pack faisait ses propres copies toutes les 2 h
   dans `data/ftbbackups3/` (16 Go), et mc-backup les recopiait → archives de 13–19 Go, disque 99 Go à 100 %.
   Corrigé : `auto: false` dans `config/ftbbackups3-server.json5`, dossier exclu de mc-backup, vidé. Ne pas le réactiver.
000. **« Backup failed with exit code 1 » précédé de « Dat files changed »** : un fichier a bougé pendant
   la copie, l'archive est complète (vérifié `gzip -t` + `tar tzf` le 2026-12-15). `discord-notif.sh` ne le
   signale plus comme un échec. Les archives grossissent avec Chunky (5,2 Go à 52 %, ~10 Go à la fin).
00. **`/locate biome` gèle le serveur** (génération moddée Terralith/Tectonic) : 1 à 2 min bloqué, joueurs
   déconnectés (2026-12-15). Ne pas le lancer quand quelqu'un joue ; pour les slimes, calculer les chunks
   à slimes depuis la graine (`/seed`) plutôt que chercher un marais.

1. **Le mod « Default Server Properties » réécrit `server.properties` à chaque démarrage** depuis
   `data/default-server.properties`. Toujours modifier **les deux** fichiers. Caractères spéciaux du
   MOTD en échappements `\u00a7…`.
2. **Gamerules en snake_case** sur 26.1 (`mob_griefing`, pas `mobGriefing`).
3. **Ne jamais remettre `send_command_feedback` à true** : le HUD envoie une commande par seconde et
   par joueur, et chaque commande s'afficherait dans le chat des ops (« [Rcon : …] »).
4. **RCON 26.1 mélange les réponses** de connexions simultanées : le bot lit ligne par ligne avec des
   regex strictes. Ne jamais analyser une réponse RCON en bloc.
5. **Pas d'emojis en jeu** (carrés vides) : le bot les retire des `tellraw`/`title`. Symboles sûrs :
   ☠ ❤ ★ ☾ ☀ » « ↑ ↗ → ↘ ↓ ↙ ← ↖.
6. Heure : `time query day` (`daytime` n'existe plus). Météo :
   `execute if predicate {condition:"minecraft:weather_check",raining:true}`.
7. Stats joueurs : `data/world/players/stats/<uuid>.json`.
8. Fichiers copiés depuis Windows : retirer les CRLF sur le VPS (`sed -i 's/\r$//' fichier`).

---

## 6. Procédures

**Une commande serveur**
```bash
ssh vps03 'sudo docker exec mc rcon-cli "list"'
```

**Prévenir puis redémarrer** (compte à rebours en jeu) : `/redemarrer` sur Discord, ou à la main :
```bash
ssh vps03 'sudo docker exec mc rcon-cli "tellraw @a {\"text\":\"[Serveur] Redémarrage dans 1 minute\",\"color\":\"gold\"}"'
ssh vps03 'sudo docker restart -t 90 mc'
```

**Modifier le bot** : éditer `minecraft/bot/index.js` ici, puis
```bash
scp minecraft/bot/index.js vps03:minecraft/bot/
ssh vps03 'cd ~/minecraft && sed -i "s/\r$//" bot/index.js && sudo docker compose up -d --build bot && sleep 12 && sudo docker logs --since 15s mc-bot'
```
Attendu : « Affichage en jeu actif », « Connecté en tant que Minecraft'Bot#7484 », « Commandes enregistrées ».

**Mettre à jour le pack** (quand Discord annonce une version) : `ssh vps03 '~/minecraft/mise-a-jour-pack.sh <id> <nom>'`
(ex. `100680 1.13.0`, ids : API FTB `modpack/135`). Le script annonce (jeu + Discord), sauvegarde, compte 3 min, change la
version et redémarre, puis affiche les configs modifiées par le pack (copie d'avant dans `/tmp/pack-avant/`).
Vérifier ensuite nos réglages (sacs à dos, homes, ftbbackups3 `auto: false`, ftbchunks `sum` et `force_load_mode: "always"`, `pause-when-empty-seconds=0`), poster le patch note
traduit sur Discord (changelog : `api.feed-the-beast.com/v1/modpacks/modpack/135/<id>/changelog`), mettre à jour la version
dans le `docker-compose.yml` du dépôt. Les 3 joueurs doivent mettre à jour leur launcher. v1.13.1 installée le 2026-12-19 (VPS redémarré dans la foulée, noyau 6.12.122).

**Santé générale**
```bash
ssh vps03 'sudo docker ps; sudo docker exec mc rcon-cli "neoforge tps"; free -h; df -h /'
```

**Journaux** : `ssh vps03 'sudo docker logs --tail 100 mc'` · `mc-bot` · `journalctl -u minecraft-discord -n 50`

---

## 7. Décisions de Lusty

- Refusé pour l'instant : durcissement SSH, copie des sauvegardes hors du VPS, verrouillage des coffres
  (ni mod de protection, ni verrou à clé), vraie carte web.
- Idée en attente (2026-12-18, « on verra par la suite ») : protéger le stockage AE2 de Lusty en le mettant
  dans sa propre équipe FTB (les coéquipiers ont toujours accès à tout), quêtes recopiées entre équipes par le bot
  (`/ftbquests change_progress <joueur> complete <quête>`). Rien de fait.
- Pas de mot de passe ni de jeton saisis par Claude : Lusty les tape lui-même (`jeton-bot.sh`).
- Les messages en jeu sont en français, ton léger et drôle.
