> **Minecraft** : ce dossier contient aussi le serveur Minecraft perso de Lusty (FTB Evolution 2,
> `mc.gldigital.be`, VPS03). Dès qu'on parle de Minecraft, lire **[MINECRAFT.md](MINECRAFT.md)** d'abord
> (accès, ce qui tourne, pièges, procédures). Sources dans `minecraft/`. Le mettre à jour après chaque changement.

# Guide complet : créer un serveur RôlePlay français sur s&box

> Exemple utilisé dans ce guide : **FR| Palma - RôlePlay**
> Dernière mise à jour : décembre 2026

---

## Sommaire

1. [Comprendre comment marche s&box](#1-comprendre-comment-marche-sbox)
2. [Choisir son gamemode RP](#2-choisir-son-gamemode-rp)
3. [Choisir l'hébergement](#3-choisir-lhébergement)
4. [Installer le serveur dédié](#4-installer-le-serveur-dédié)
5. [Lancer le serveur](#5-lancer-le-serveur)
6. [Gérer les mises à jour automatiquement](#6-gérer-les-mises-à-jour-automatiquement)
7. [Réseau, ports et token Steam](#7-réseau-ports-et-token-steam)
8. [Ajouter les administrateurs](#8-ajouter-les-administrateurs)
9. [Créer son propre gamemode (option avancée)](#9-créer-son-propre-gamemode-option-avancée)
10. [Construire l'univers RP français](#10-construire-lunivers-rp-français)
11. [Règlement type](#11-règlement-type)
12. [Staff et modération](#12-staff-et-modération)
13. [Communauté : Discord, Steam, réseaux](#13-communauté--discord-steam-réseaux)
14. [Checklist avant ouverture](#14-checklist-avant-ouverture)
15. [Dépannage](#15-dépannage)
16. [Liens utiles](#16-liens-utiles)

---

## 1. Comprendre comment marche s&box

s&box n'est pas Garry's Mod. Quelques différences importantes :

| Garry's Mod | s&box |
|---|---|
| Addons en Lua dans un dossier `addons/` | Tout est en **C#** |
| On empile des addons sur le serveur | **Pas de dossier addons** : le serveur charge **un package de jeu** (gamemode) depuis sbox.game |
| Workshop Steam pour le contenu | Contenu publié sur **sbox.game** |
| Connexion par IP | Connexion par **lobby Steam** (relais Steam, IP cachée par défaut) |

**À retenir :**
- Un serveur = **un gamemode** (identifiant du type `organisation.nom`, par ex. `facepunch.sandbox`) + **une carte** (optionnelle).
- Ce que le gamemode inclut (métiers, véhicules, armes, etc.) est décidé **par le gamemode lui-même**. Pour avoir du contenu sur mesure, il faut soit choisir un gamemode qui le propose, soit créer/modifier son propre gamemode.
- Le jeu est **gratuit (free-to-play) depuis le 15 décembre 2026** : bonne période pour lancer un serveur, de nouveaux joueurs arrivent.

---

## 2. Choisir son gamemode RP

Deux options :

### Option A : utiliser un gamemode RP existant (le plus rapide)

Quelques gamemodes RP publiés sur sbox.game (à vérifier, ils évoluent souvent) :

| Gamemode | Identifiant probable | Style |
|---|---|---|
| DarkRP (emrald) | `emrald.darkrp` | DarkRP classique (métiers, imprimantes, crochetage, banque) |
| LitheraRP | `litherastudio.litherarp` | Inspiré de DarkRP, systèmes plus poussés |
| NewRP | `lowkeynetworks.newrp` | Framework RP modulaire |
| DXRP | voir sa page sbox.game | RP immersif, métiers personnalisés |

**Comment trouver l'identifiant exact :**
1. Aller sur https://sbox.game et ouvrir la page du gamemode.
2. Regarder l'URL : `https://sbox.game/emrald/darkrp` → identifiant = `emrald.darkrp`.

**Avant de choisir, vérifier :**
- [ ] Le gamemode autorise-t-il les serveurs dédiés communautaires ?
- [ ] Peut-on configurer les métiers, salaires, règles (fichier de config) ?
- [ ] Est-il traduit en français ou traduisible ?
- [ ] Est-il mis à jour régulièrement ?
- [ ] Y a-t-il un Discord de support ?

### Option B : créer son propre gamemode « Palma RôlePlay »

Plus long, mais contrôle total (voir [section 9](#9-créer-son-propre-gamemode-option-avancée)).

**Conseil :** commencer avec l'option A pour lancer la communauté, et développer l'option B en parallèle.

---

## 3. Choisir l'hébergement

### Héberger chez soi

| ✅ Avantages | ❌ Inconvénients |
|---|---|
| Gratuit | PC allumé 24h/24 |
| Contrôle total | Dépend de ta connexion internet |
| | Mises à jour à gérer toi-même |

### Louer chez un hébergeur

Plusieurs hébergeurs proposent déjà s&box (Nodecraft, Physgun, Host Havoc, LOW.MS, XGamingServer, Shockbyte, etc.).

| ✅ Avantages | ❌ Inconvénients |
|---|---|
| En ligne 24h/24 | Payant (souvent à partir de ~10-15 €/mois) |
| Panneau de contrôle simple | Moins de liberté selon l'offre |
| Sauvegardes, anti-DDoS | |

**Pour un serveur RP :**
- Choisir un datacenter **en France / Europe** (ping bas pour les joueurs FR).
- Prévoir **un bon processeur (mono-cœur performant)** plutôt que beaucoup de cœurs.
- RAM : 4 à 8 Go suffisent pour démarrer (32 à 64 joueurs).

---

## 4. Installer le serveur dédié

Le serveur dédié s&box est une application Steam séparée (**App ID 1892930**). Il existe une version **Windows** et **Linux**.

### 4.1 Installer SteamCMD

- Windows : télécharger SteamCMD depuis https://developer.valvesoftware.com/wiki/SteamCMD et le dézipper dans `C:\steamcmd\`
- Linux (Debian/Ubuntu) :
  ```bash
  sudo apt install steamcmd
  ```

### 4.2 Télécharger le serveur s&box

**Windows** (dans `C:\steamcmd\`) :
```bat
steamcmd.exe +force_install_dir C:\sbox-server +login anonymous +app_update 1892930 validate +quit
```

**Linux** :
```bash
steamcmd +force_install_dir ~/sbox-server +login anonymous +app_update 1892930 validate +quit
```

> Pour tester la version en développement (branche *staging*), ajouter `-beta staging` après `1892930`. À éviter pour un serveur public.

---

## 5. Lancer le serveur

### Commande de base

```
sbox-server.exe +game <identifiant_gamemode> <identifiant_carte> +hostname "Nom du serveur"
```

### Exemple pour Palma RôlePlay

**Windows** – créer un fichier `Lancer-Palma.bat` dans `C:\sbox-server\` :
```bat
@echo off
title Palma RolePlay - Serveur
sbox-server.exe +game emrald.darkrp +hostname "FR| Palma - RôlePlay | Sérieux | Discord: discord.gg/xxxx" +maxplayers 64 +port 27015 +net_query_port 27016
pause
```

**Linux** – fichier `lancer-palma.sh` :
```bash
#!/bin/bash
cd ~/sbox-server
./sbox-server +game emrald.darkrp +hostname "FR| Palma - RôlePlay" +maxplayers 64 +port 27015 +net_query_port 27016
```
Puis : `chmod +x lancer-palma.sh && ./lancer-palma.sh`

### Paramètres utiles

| Paramètre | Rôle |
|---|---|
| `+game <ident> [carte]` | Gamemode (et carte) à charger |
| `+game C:\chemin\projet` | Charger un projet local (gamemode en développement) |
| `+hostname "..."` | Nom affiché dans la liste des serveurs |
| `+maxplayers 64` | Nombre de joueurs max (le gamemode peut imposer sa limite) |
| `+port 27015` | Port de jeu |
| `+net_query_port 27016` | Port de requête |
| `+net_game_server_token <token>` | Token Steam (voir section 7) |

### Se connecter au serveur

- Dans la console du serveur, taper `status` → affiche l'**ID du lobby**.
- Les joueurs peuvent rejoindre depuis la **liste des serveurs** du jeu ou via la console.

**Astuce nom de serveur :** mettre « FR » au début, le style RP et le Discord. Exemple :
`FR| Palma - RôlePlay | Sérieux | Recrutement Police/EMS`

---

## 6. Gérer les mises à jour automatiquement

s&box se met à jour **très souvent**. Si le serveur n'a pas la même version que les joueurs, **ils ne peuvent pas rejoindre**.

Solution : un script qui **met à jour puis redémarre** le serveur régulièrement.

### Windows – `Palma-AutoUpdate.bat`

```bat
@echo off
title Palma RolePlay - Auto-update
:boucle
echo [%date% %time%] Mise a jour du serveur...
C:\steamcmd\steamcmd.exe +force_install_dir C:\sbox-server +login anonymous +app_update 1892930 validate +quit

echo [%date% %time%] Demarrage du serveur...
start "PalmaRP" /D C:\sbox-server sbox-server.exe +game emrald.darkrp +hostname "FR| Palma - RôlePlay" +maxplayers 64

REM Redemarrage toutes les 6 heures (21600 secondes)
timeout /t 21600 /nobreak
taskkill /IM sbox-server.exe /F
goto boucle
```

### Linux – `palma-autoupdate.sh`

```bash
#!/bin/bash
while true; do
  echo "[$(date)] Mise à jour..."
  steamcmd +force_install_dir ~/sbox-server +login anonymous +app_update 1892930 validate +quit
  echo "[$(date)] Démarrage..."
  cd ~/sbox-server
  timeout 6h ./sbox-server +game emrald.darkrp +hostname "FR| Palma - RôlePlay" +maxplayers 64
  sleep 5
done
```

> Prévenir les joueurs avant chaque redémarrage (message en jeu ou bot Discord) pour ne pas casser une scène RP.
> Un redémarrage fixe à **6h du matin** est souvent le plus confortable pour un serveur RP.

---

## 7. Réseau, ports et token Steam

### Ports

Par défaut, s&box passe par le **relais Steam** : l'IP du serveur n'est pas exposée et il n'est souvent pas nécessaire d'ouvrir des ports.

Si tu veux une connexion directe, ouvrir sur la box/le pare-feu :
- **UDP 27015** (jeu)
- **UDP 27016** (requêtes)

### Token Steam (recommandé)

Le token garde la même identité Steam au serveur entre deux redémarrages.

1. Aller sur https://steamcommunity.com/dev/managegameservers
2. Créer un token (il demande un App ID : utiliser celui de s&box indiqué sur la page).
3. Ajouter au lancement : `+net_game_server_token VOTRE_TOKEN`

⚠️ **Ne jamais partager ce token** (ni sur Discord, ni sur GitHub).

---

## 8. Ajouter les administrateurs

Les droits admin se gèrent dans le fichier **`users/config.json`** du dossier du serveur. Il contient une liste de **SteamID64** et leurs permissions (*claims*).

1. Récupérer ton SteamID64 (ex. via https://steamid.io).
2. Ouvrir/créer `users/config.json`.
3. Ajouter ton SteamID64 avec les droits admin.
4. Redémarrer le serveur.

> Le format exact du fichier peut changer avec les mises à jour : vérifier la doc officielle (lien en section 16) ou la doc de ton hébergeur.
> Beaucoup de gamemodes RP ont **en plus** leur propre système de rangs (admin, modo, helper) : vérifier leur documentation.

---

## 9. Créer son propre gamemode (option avancée)

Pour un « vrai » Palma RôlePlay avec ses propres métiers, sa carte et son identité.

### 9.1 Ce qu'il faut

- s&box installé (l'**éditeur** est inclus).
- Bases en **C#** (ou un développeur dans l'équipe).
- Pour la carte : l'éditeur de cartes intégré (Hammer) ou une carte existante sur sbox.game.

### 9.2 Étapes

1. Lancer l'éditeur s&box → **Nouveau projet** → type *Game*.
2. Partir d'un modèle multijoueur ou d'un framework RP open source si sa licence le permet.
3. Développer les systèmes de base (voir liste ci-dessous).
4. Tester en local : `sbox-server.exe +game C:\chemin\vers\palmarp`
5. Publier sur **sbox.game** (peut rester non public pendant le développement).
6. Lancer le serveur avec ton identifiant : `+game tonorga.palmarp`

### 9.3 Systèmes RP à prévoir (par priorité)

**Indispensables**
- [ ] Personnage (nom RP, apparence)
- [ ] Argent (liquide + banque) et salaires
- [ ] Métiers avec limites de places
- [ ] Sauvegarde des données (argent, inventaire, métier)
- [ ] Portes et propriétés (achat/location)
- [ ] Chat RP (`/me`, `/do`, radio, OOC `//`)
- [ ] Outils admin (téléportation, kick, ban, logs)

**Importants**
- [ ] Inventaire
- [ ] Véhicules et garage
- [ ] Police : menottes, amendes, prison
- [ ] EMS : coma, réanimation
- [ ] Téléphone (SMS, appels, annuaire)

**Bonus**
- [ ] Entreprises gérées par les joueurs
- [ ] Gangs/organisations
- [ ] Météo et cycle jour/nuit
- [ ] Interface 100 % en français

### 9.4 Bonnes pratiques

- Mettre le code sur **GitHub** (dépôt privé), une branche par fonctionnalité.
- Ne jamais mettre de token ou mot de passe dans le code.
- Tester chaque mise à jour sur un **serveur de test** avant le serveur public.
- Après une grosse mise à jour de s&box, **recompiler et republier** le gamemode.

---

## 10. Construire l'univers RP français

### 10.1 Le lore de Palma

Écrire une page simple :
- **Où ?** Palma, ville côtière méditerranéenne fictive (soleil, port, plage, quartiers riches et quartiers pauvres).
- **Ambiance :** RP sérieux, réaliste, ville vivante.
- **Quartiers :** centre-ville, port, zone industrielle, quartier résidentiel, villas, campagne.

### 10.2 Métiers de départ

| Catégorie | Métiers | Places conseillées (64 joueurs) |
|---|---|---|
| Services publics | Police, Gendarmerie, EMS (ambulanciers), Pompiers | 6-8 / 4 / 4-6 / 2-3 |
| Justice | Juge, Avocat | 1 / 2 |
| Mairie | Maire, Secrétaire | 1 / 1 |
| Légal | Taxi, Mécanicien, Livreur, Agent immobilier, Restaurateur, Banquier | 2-4 chacun |
| Illégal | Gangs (2-3 max), Dealer, Voleur | encadré par règlement |
| Par défaut | Citoyen / Chômeur | illimité |

**Conseil :** démarrer avec **peu de métiers** bien encadrés, puis en ajouter selon les joueurs.

### 10.3 Économie

- Salaires toutes les 10-15 minutes.
- Écart raisonnable entre métiers légaux et illégaux (l'illégal rapporte plus mais est risqué).
- Surveiller l'inflation : si tout le monde est riche après 2 semaines, baisser les gains ou ajouter des dépenses (loyers, taxes, réparations).

---

## 11. Règlement type

### Règles générales
1. Respect de tous les joueurs et du staff.
2. Français obligatoire en jeu.
3. Pas de triche, d'exploit de bug ni de logiciel tiers.
4. Pseudo RP obligatoire : `Prénom Nom` réaliste.

### Règles RP
| Terme | Définition | Interdit |
|---|---|---|
| **HRP** | Hors RôlePlay | Parler HRP en vocal en jeu (utiliser `//`) |
| **FreeKill** | Tuer sans raison RP | ✅ Interdit |
| **FreePunch** | Frapper sans raison RP | ✅ Interdit |
| **NoFear** | Ne pas avoir peur pour sa vie (braqué = on obéit) | ✅ Interdit |
| **NoPain** | Ignorer ses blessures | ✅ Interdit |
| **PowerGaming** | Faire des actions impossibles en vrai | ✅ Interdit |
| **MetaGaming** | Utiliser des infos HRP (Discord, stream) en RP | ✅ Interdit |
| **NLR** (New Life Rule) | Après une mort, on oublie la scène | Revenir sur les lieux avant X minutes |
| **Carkill** | Tuer avec un véhicule volontairement | ✅ Interdit |

### Règles illégales
- Braquages : nombre minimum de policiers connectés (ex. 4 pour une banque).
- Délai entre deux braquages (ex. 30 min).
- Prise d'otage : maximum X otages, négociation obligatoire.
- Zones safe : hôpital, mairie, commissariat.

### Sanctions
Avertissement → Kick → Ban temporaire (1 j, 3 j, 7 j) → Ban définitif.
Toujours noter la sanction dans un salon Discord privé du staff (preuve + historique).

---

## 12. Staff et modération

### Rangs conseillés

| Rang | Rôle |
|---|---|
| Fondateur | Décisions finales, serveur, finances |
| Gérant / Responsable | Gère le staff et le règlement |
| Administrateur | Sanctions lourdes, gestion des plaintes |
| Modérateur | Sanctions légères, aide en jeu |
| Helper | Accueil et aide aux nouveaux |
| Développeur | Gamemode, mises à jour, bugs |
| Mappeur | Carte |

### Bonnes pratiques
- Recrutement par **formulaire** (âge, disponibilités, expérience, mise en situation).
- **Période d'essai** de 2 semaines.
- Le staff **ne joue pas les métiers sensibles** (police, gangs) en même temps qu'il modère.
- Un salon Discord de logs des sanctions.

---

## 13. Communauté : Discord, Steam, réseaux

### Discord – salons conseillés
```
📢 INFORMATIONS
  #annonces  #règlement  #lore-de-palma  #mises-à-jour  #statut-serveur
💬 COMMUNAUTÉ
  #général  #médias  #recherche-rp  #suggestions
🎫 SUPPORT
  #créer-un-ticket  (plaintes, remboursements, recrutement)
🏛️ FACTIONS
  #police  #ems  #mairie  #entreprises
🔒 STAFF (privé)
  #staff-général  #sanctions  #logs
```

Bots utiles : tickets, statut du serveur, vérification (règlement accepté = rôle « Citoyen »).

### Collection Steam Workshop
Titre : **FR| Palma - RôlePlay**
Image : bannière carrée (≥ 195 × 195 px, idéalement 512 × 512).
Description : présentation courte + lien Discord + lien vers la page sbox.game du gamemode.

### Réseaux
- TikTok / YouTube Shorts : clips de scènes RP (poursuites, procès, braquages).
- Inviter des streamers RP francophones à l'ouverture.
- Organiser un **événement d'ouverture** (date fixe, compte à rebours sur Discord).

---

## 14. Checklist avant ouverture

**Technique**
- [ ] Serveur installé et à jour
- [ ] Script de mise à jour/redémarrage automatique
- [ ] Token Steam configuré
- [ ] Admins configurés et testés
- [ ] Gamemode configuré (métiers, salaires, limites)
- [ ] Sauvegarde des données testée (déco/reco, redémarrage)
- [ ] Test de charge avec 10-20 joueurs

**Communauté**
- [ ] Discord prêt (salons, rôles, tickets)
- [ ] Règlement publié
- [ ] Lore publié
- [ ] Staff recruté et formé (au moins 3-4 personnes)
- [ ] Collection Workshop + bannière
- [ ] Date d'ouverture annoncée

---

## 15. Dépannage

| Problème | Solution |
|---|---|
| Les joueurs ne peuvent pas rejoindre | Serveur pas à jour → relancer SteamCMD avec `app_update 1892930 validate` |
| Le gamemode ne se charge pas | Vérifier l'identifiant (minuscules, format `orga.nom`) |
| Le gamemode plante après une mise à jour de s&box | Attendre la mise à jour du gamemode, ou recompiler/republier le sien |
| Serveur absent de la liste | Vérifier le token Steam, attendre quelques minutes, tester via `status` |
| Les droits admin ne marchent pas | Vérifier le SteamID64 et le format de `users/config.json`, redémarrer |
| Autre erreur | Lire le fichier de log : `logs/Log.log` dans le dossier du serveur |

---

## 16. Liens utiles

- Site officiel et gamemodes : https://sbox.game
- Documentation développeur : https://sbox.game/dev/doc
- Serveurs dédiés (doc officielle) : https://sbox.game/dev/doc/networking/dedicated-servers/
- Wiki Facepunch (ancien) : https://wiki.facepunch.com/sbox/Dedicated_Server
- SteamCMD : https://developer.valvesoftware.com/wiki/SteamCMD
- Tokens serveur Steam : https://steamcommunity.com/dev/managegameservers
- Trouver son SteamID64 : https://steamid.io

---

*Guide rédigé pour le projet Palma RôlePlay. s&box évolue vite : revérifier les commandes et les gamemodes avant chaque grosse étape.*
