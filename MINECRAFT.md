# Serveur Minecraft perso : Palma

> Projet **perso** (pas GL Digital, pas de règle d'hébergement GL Digital).
> Sources du serveur : dossier [`minecraft/`](minecraft/) (copie de `~/minecraft/` sur le VPS).
> Mis à jour : 23 décembre 2026 (passage de FTB Evolution 2 au pack Palma).

**Aucun secret dans ce fichier ni dans `minecraft/`.** Les secrets vivent uniquement dans
`~/minecraft/.env` sur le VPS (chmod 600) : mot de passe RCON, URL du webhook, jeton du bot.
Ne jamais les copier ici, dans Discord ou dans une conversation.

---

## 1. Accès

| Quoi | Valeur |
|---|---|
| Adresse de jeu | **`mc.gldigital.be`** (25565/tcp, DNS A → 57.131.167.23) ; chat vocal 24454/udp (Simple Voice Chat) |
| VPS | **VPS03** : OVH VPS-3, 6 vCore / 12 Go / 100 Go NVMe, Debian 13, ~10,40 € HT/mois |
| SSH | `ssh vps03` (debian@57.131.167.23, hôte `vps-cfac0fe2`), **par clé uniquement** (`C:\Users\lusty\.ssh\vps03_ed25519`) |
| Dossier serveur | `~/minecraft/` sur le VPS |
| Pare-feu | ufw : OpenSSH, 25565/tcp, 24454/udp, 80 et 443/tcp (téléchargement de l'ancien monde) |
| Fuseau | VPS en UTC ; minuteurs et serveur en Europe/Brussels |

### Joueurs

| Minecraft | Discord | Rôle |
|---|---|---|
| LustyFR | lustyfr (285470532785274880) | **admin (op)**, propriétaire du serveur Minecraft, admin du bot |
| Nehtars | nehtars (186565250827419648) | joueur, propriétaire du nouveau Discord |
| GeoNight__ | geonight. (217255439111290880) | joueur (pas sur le nouveau Discord au 2026-12-23) |
| Aneyrah | | joueur |

Le serveur est **public, sur whitelist** (décision de Lusty, 2026-12-23) : n'importe qui peut demander, un admin ajoute avec `/whitelist ajouter`.
Whitelist active : `JOUEURS` dans `.env`. Op au démarrage : `ADMINS` dans `.env`.

### Discord

| Quoi | Valeur |
|---|---|
| Serveur | « Minecraft - Palma » (guild 1585134132382535682), invitation `discord.gg/J8RusaXqdd` |
| Salon | **#bot-minecraft** (id 1585283600994013194), visible par le rôle « 💜 Ami » |
| Bot | **Palma'Bot#7484**, jeton dans `.env` (`DISCORD_BOT_TOKEN`) |
| Webhook | « Serveur Palma » (logo `minecraft/palma-logo.jpeg`), URL dans `.env` (`DISCORD_WEBHOOK`) |
| Changer le jeton | `ssh -t vps03 ./minecraft/jeton-bot.sh` (saisie masquée ; Lusty le tape lui-même) |

**Changer de salon** : `DISCORD_SALON` et `DISCORD_WEBHOOK` dans `.env`, retirer `bot-etat/statut.json` et `aide.json`, recréer `bot`.
L'ancien Discord (« LustyFR'Discord ») garde le lien épinglé vers l'ancien monde ; les commandes du bot y ont été retirées.

---

## 2. Ce qui tourne

Pack maison **Palma 0.11.3** (« Nine ages, one island ») : Minecraft **1.21.1**, NeoForge **21.1.268**, **Java 21**, 321 mods.
Zips client et serveur dans `~/nouveau-pack/zip/`.

### Conteneurs Docker (`~/minecraft/docker-compose.yml`)

| Conteneur | Rôle |
|---|---|
| `mc` | `itzg/minecraft-server:java21`, `TYPE: NEOFORGE`, `MEMORY: 8G`, RCON. Mods, config et kubejs copiés à la main dans `data/` |
| `mc-bot` | Bot Discord maison (`minecraft/bot/`, Node 22 + discord.js), parle au serveur par RCON, limité à 256 Mo |
| `mc-sauvegardes` | `itzg/mc-backup` : toutes les **12 h**, **4 max**, **2 jours max**, dans `~/minecraft/sauvegardes/` |
| `mc-telechargement` | Caddy, dossier `~/telechargement/` à part : zip de l'ancien monde (section 7) |

**Mémoire** : 11,4 Go utilisables, 8 Go pour le jeu, environ 2 Go pour Java, le système et le reste. Le pack conseille 10 à 12 Go à partir
de 4 joueurs : impossible sur ce VPS, il en faudrait un de 16 Go ou plus. Ne pas monter `MEMORY`.

### Services systemd (`minecraft/systemd/`)

| Unité | Rôle |
|---|---|
| `minecraft-discord.service` | `discord-notif.sh` : webhook (serveur en ligne/arrêt, plantage, sauvegardes, Chunky fini, chat jeu → Discord) |
| `minecraft-bot-demandes.path/.service` | `bot-demandes.sh` : exécute les demandes du bot (sauvegarde, redémarrage) déposées dans `bot-demandes/` |
| `minecraft-redemarrage.timer` | **05:00** chaque nuit : `planning.sh redemarrage` prévient les joueurs puis **recrée** le conteneur. Jouable environ 2 min 30 après |

---

## 3. Bot Discord

- **Tout le monde** : `/statut` `/joueurs` `/stats` `/meteo` `/chunky`
- **Admins** : `/sauvegarde` `/sauvegardes` `/redemarrer` `/commande` `/whitelist` `/annonce` `/kick` `/ban` `/deban` `/journal` `/performances`

Admin = « Gérer le serveur » sur Discord, ou compte listé dans `DISCORD_ADMINS` de `docker-compose.yml` (LustyFR). Discord ne sait pas montrer
une commande à une seule personne : elles sont visibles de tous, et le bot les refuse aux autres.

Autres fonctions : chat **dans les deux sens**, statut **épinglé** mis à jour chaque minute, guide **épinglé** (`embedsAide()` dans `bot/index.js`, à
compléter à chaque nouvelle commande), annonces drôles d'arrivée, de départ et de mort **sur Discord** (objectif invisible `morts`).

**Retiré le 2026-12-23** (« tout est déjà dans le modpack ») : pseudos, cœurs, morts, flèches et vision nocturne en jeu. Le pack gère couleurs,
équipes, joueurs et météo avec `/palma` (équipes vanilla `palma_*`, ne pas y toucher).
**Volontairement absents** : arrêt du serveur, restauration de sauvegarde, `/carte` (« c'est null », ne pas la reproposer).

---

## 4. Réglages du monde

Repris de l'ancien serveur le 2026-12-23, à la demande de Lusty (« comme avant »).

| Réglage | Valeur |
|---|---|
| Difficulté | normal ; vol autorisé ; protection du spawn 0 |
| Joueurs max | 10 · distance de vue 8 · simulation 6 (valeurs du pack ; avant : 5, 10 et 8) |
| Nuit passée à | 50 % des joueurs au lit (`playersSleepingPercentage`) |
| Pluie / orages | **désactivés** (`doWeatherCycle` false). `/meteo changer` retiré du bot le 2026-12-23 (demande de Lusty) |
| Grief des mobs | **désactivé** (`mobGriefing` false : creepers ne cassent rien ; laine ne repousse pas, villageois ne récoltent pas) |
| Feu | ne se propage pas et ne s'éteint pas tout seul (`doFireTick` false) |
| Phantoms | désactivés (`doInsomnia` false) |
| Annonces de progrès | visibles en jeu |
| Messages admin | `logAdminCommands` et `commandBlockOutput` false, `BROADCAST_RCON_TO_OPS=false` |
| Homes | **2 max** par joueur (`home.max` dans `config/ftbessentials.snbt` ; pas de FTB Ranks dans ce pack) |
| Chunks d'équipe | `party_limit_mode: "sum"` : 500 protégés et 25 chargés **par membre**, additionnés (`config/ftbchunks-world.snbt`) |
| Chunks hors ligne | `force_load_mode: "always"` : ils restent actifs quand tout le monde est déconnecté |
| Sacs à dos | pas de lenteur avec plusieurs sacs (déjà réglé par le pack) |
| MOTD, icône | `MOTD:` dans `docker-compose.yml` ; icône du pack (`data/server-icon.png`) |
| Équipe FTB | à recréer en jeu par les joueurs : quêtes communes seulement dans la même équipe |
| Pré-génération | aucune (Chunky est dans le pack) |

---

## 5. Pièges connus

1. **SimpleBackups** (mod du pack) fait ses propres copies toutes les 2 h : coupé (`enabled = false` dans `config/simplebackups-common.toml`).
   Ne pas le réactiver, et le **recouper après chaque mise à jour** du pack (sur l'ancien serveur, un mod semblable a rempli le disque).
2. **Mémoire** : pleine, Java s'arrête net (`ExitOnOutOfMemoryError`) et Docker relance. Une pré-génération Chunky avait rempli 8 Go en 2 h
   sur l'ancien serveur : prévoir des redémarrages si on en lance une.
3. **« Backup failed with exit code 1 » précédé de « Dat files changed »** : l'archive est complète, ce n'est pas un échec.
4. **`/locate biome` peut geler le serveur** avec beaucoup de mods : ne pas le lancer quand quelqu'un joue.
5. **Pas d'emojis en jeu** (carrés vides) : le bot les retire des `tellraw`/`title`.
6. **1.21.1** : gamerules en camelCase, `time query daytime`, stats dans `world/stats/<uuid>.json`.
7. Noms : le pack met l'équipe devant (`[Équipe]Nom`) dans le journal. Pour les présences, lire `list uuids`.
8. Au démarrage, des erreurs de recettes et de classes client (Productive Bees, Tinkers…) sont normales.
9. **RCON mélange parfois les réponses** de connexions simultanées (vu aussi en 1.21.1) : relancer la commande, et ne lire que les lignes au format attendu.
10. Fichiers copiés depuis Windows : retirer les CRLF sur le VPS (`sed -i 's/\r$//' fichier`).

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

**Mettre à jour le pack** : `/sauvegarde`, arrêter `mc`, remplacer `mods`, `config` et `kubejs` dans `data/` par ceux du nouveau zip serveur,
garder `world`, puis **remettre nos réglages de `config/`** (SimpleBackups coupé, `home.max` 2, `sum`, `always`) avant de relancer.
Vérifier la version de NeoForge du zip (`start.sh`) et la reporter dans `docker-compose.yml`. Tous les joueurs doivent avoir la même version.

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

Lien de téléchargement épinglé dans l'ancien salon : `mc-telechargement` (HTTPS sur `mc.gldigital.be`, chemin aléatoire dans `~/telechargement/.chemin`).
Pour l'arrêter : `docker compose down` dans `~/telechargement/`, puis refermer 80 et 443 dans ufw.
L'ancienne doc complète est dans l'historique git (commit `cb72c4a`).

---

## 8. Décisions de Lusty

- Sauvegardes : 2 par jour max, gardées 2 jours max.
- Refusé pour l'instant : durcissement SSH, copie des sauvegardes hors du VPS, verrouillage des coffres, vraie carte web.
- Pas de mot de passe ni de jeton saisis par Claude : Lusty les tape lui-même (`jeton-bot.sh`).
- Messages en français, ton léger et drôle.
