#!/bin/bash
# Met à jour le serveur Palma (mods, config, kubejs et NeoForge) depuis CurseForge. Lancé par /maj sur Discord ou le panel (bot-demandes.sh).
# Usage : sudo ./maj-palma.sh curseforge[:NUMÉRO]   NUMÉRO = fichier CurseForge précis, installé même s'il est plus ancien ou déjà en place (panel, « Forcer une version »)   (secours, à la main seulement : un lien https vers le zip serveur)      ESSAI=1 : télécharge et contrôle seulement, sans toucher au serveur.
# Étapes : télécharger et contrôler → prévenir → sauvegarder → fermer → remplacer → relancer. Si le serveur ne redémarre pas, retour à la version d'avant.
set -u   # pas de pipefail : « tar | grep -q » échouerait à tort
BASE="${BASE:-/home/debian/minecraft}"; cd "$BASE" || exit 1   # BASE, T et VERROU : seulement pour les tests
. ./curseforge.sh; . ./discord.sh
trap 'grep -E "^(PACK_VERSION|NEOFORGE_VERSION)=" ~debian/minecraft/.env > ~debian/minecraft/bot-etat/versions' EXIT   # version affichée par le panel web
LIEN="${1:-}"; ESSAI="${ESSAI:-}"
T="${T:-/home/debian/maj}"; NEUF=$T/neuf; AVANT=$T/avant

exec 9>"${VERROU:-/run/maj-palma.lock}"; flock -n 9 || { echo "Une mise à jour est déjà en cours."; exit 1; }

r() { docker exec mc rcon-cli "$1" 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g'; }
dire() { r "tellraw @a $(jq -nc --arg t "[Serveur] $1" '{text:$t,color:"gold"}')" >/dev/null; }
discord() { # $1 = texte, $2 = couleur, $3 = salon : COMMANDES par défaut, ANNONCE pour ce qui concerne les joueurs
  echo "$1"; [ -n "$ESSAI" ] && return
  discord_embed "$1" "${2:-$BLEU}" "${3:-COMMANDES}" >/dev/null
}
abandon() { discord "❌ **Mise à jour annulée** : $1"$'\n'"Le serveur n'a pas été modifié." $ROUGE; rm -rf "$NEUF"; exit 1; }
en_ligne() { # attend 8 min que le serveur réponde ; s'arrête avant si Java plante en boucle
  for _ in $(seq 1 96); do
    r list | grep -q "players online" && return 0
    [ "$(docker inspect -f '{{.RestartCount}}' mc 2>/dev/null || echo 0)" -ge 2 ] && return 1
    sleep 5
  done; return 1
}
reglages() { # nos réglages, que le pack peut remettre à zéro. Un fichier absent sera créé par le mod : on le signale.
  local f
  regler() { f="data/config/$1"; if [ -f "$f" ]; then sed -i -E "$2" "$f"; grep -qE "$3" "$f" || echo "⚠️ Réglage à vérifier : \`$1\`"; else echo "⚠️ Réglage à vérifier : \`$1\` (absent)"; fi; }
  regler simplebackups-common.toml '0,/^enabled = true/s//enabled = false/' '^enabled = false'
  # Le pack livre ce fichier sans cette ligne (le mod complète au démarrage, à true) : on l'ajoute avant de la régler.
  f=data/config/progressivestages/progressivestages.toml; [ -f "$f" ] && ! grep -q 'show_creative_bypass_popup = ' "$f" && sed -i -E 's/^\[enforcement\]/&\nshow_creative_bypass_popup = true/' "$f"
  regler progressivestages/progressivestages.toml 's/^([[:space:]]*show_creative_bypass_popup = )true/\1false/' 'show_creative_bypass_popup = false' # avertissement à chaque passage en créatif
  regler utilitarian-server.toml 's/^(despawnWhenHoldingItems =) true/\1 false/' '^despawnWhenHoldingItems = false' # sinon l'équipement des monstres qui disparaissent tombe au sol
  regler ftbchunks-world.snbt 's/(party_limit_mode:) "[a-z]+"/\1 "sum"/; s/(force_load_mode:) "[a-z]+"/\1 "always"/' 'force_load_mode: "always"'
  regler ftbessentials.snbt '/^\t\thome: \{/,/^\t\t\}/ s/^(\t+max:) [0-9]+$/\1 2/' '^\s+max: 2$'
  # Téléportation au hasard : 20 min d'attente (demande de Lusty, 2027-01-02), 10 dans le pack. Écrit aussi dans le menu (palma_menu.js).
  regler ftbessentials.snbt '/^\t\trtp: \{/,/^\t\t\}/ s/^(\t+cooldown:) [0-9]+$/\1 1200/' '^\s+cooldown: 1200$'
  # ... et seulement dans l'Overworld, à 5 000 blocs au plus : zone entièrement générée. Au-delà, le serveur se figeait jusqu'à 17 s (demande de Lusty, 2027-01-02).
  regler ftbessentials.snbt '/^\t\trtp: \{/,/^\t\t\}/ s/^(\t+max_distance:) [0-9]+$/\1 5000/' '^\s+max_distance: 5000$'
  regler ftbessentials.snbt '/^\t\trtp: \{/,/^\t\t\}/ s/^(\t+dimension_whitelist:) \[.*\]$/\1 ["minecraft:overworld"]/' 'dimension_whitelist: \["minecraft:overworld"\]'
  # Album du pack : regarder au loin chargeait le terrain et bloquait le serveur (3 s après une téléportation). On attend qu'il soit chargé.
  grep -q 'PALMA terrain' data/kubejs/server_scripts/album.js 2>/dev/null || regler ../kubejs/server_scripts/album.js 's#^( *)var r = p\.pick\(12, 1, false\)#\1for (var dx = -12; dx <= 12; dx += 12) for (var dz = -12; dz <= 12; dz += 12) if (!p.level.hasChunk(Math.floor(p.x + dx) >> 4, Math.floor(p.z + dz) >> 4)) return // PALMA terrain pas encore chargé\n&#' 'PALMA terrain'
  # TNT en obsidienne de Mekanism : rayon 5 au lieu de 12. 500 d'un coup figeaient le serveur plusieurs minutes (essai du 2027-01-02).
  regler Mekanism/additions.toml 's/^([[:space:]]*blastRadius =) [0-9.]+/\1 5.0/' 'blastRadius = 5\.0'
  regler sophisticatedbackpacks-server.toml 's/(tooManyBackpacksSlowness =) true/\1 false/' 'tooManyBackpacksSlowness = false'
}

# ---------- 1. Télécharger et contrôler (le serveur tourne toujours) ----------
FICHIER=""; SERVEUR=""; NOTES="${NOTES_MAJ:-}";   # NOTES_MAJ : patch note écrit à la main, pour une mise à jour par lien
URL="$LIEN"; NOM=""
CIBLE=""
if [[ $LIEN =~ ^curseforge(:([0-9]{1,12}))?$ ]]; then
  CIBLE=${BASH_REMATCH[2]:-}
  CF=$(env_lire CURSEFORGE_ID)
  [[ $CF =~ ^[0-9]+$ ]] || abandon "Palma n'est pas relié à CurseForge (\`CURSEFORGE_ID\` vide dans \`.env\`)."
  VERSIONS=$(cf_versions "$CF") || { [ -n "$CIBLE" ] && VERSIONS='[]' || abandon "CurseForge ne répond pas. Réessayez plus tard."; }   # version forcée : la liste peut manquer ou être en retard
  DERNIER=$(jq -r '.[0].id // empty' <<<"$VERSIONS"); [ -n "$DERNIER$CIBLE" ] || abandon "aucune version publiée sur CurseForge."
  if [ -n "$CIBLE" ]; then   # lien vers la version, ou directement vers son pack serveur
    INFO=$(cf_lire "$CF/files/$CIBLE") || abandon "ce fichier n'existe pas dans le projet Palma sur CurseForge."
    [ "$(jq -r '.data.projectId' <<<"$INFO")" = "$CF" ] && [ "$(jq -r '.data.status' <<<"$INFO")" = 4 ] || abandon "ce fichier n'est pas une version de Palma, ou CurseForge ne l'a pas encore validé. Réessayez après sa validation."
    FICHIER=$(jq -r '.data.parentProjectFileId // empty' <<<"$INFO")
    if [ -n "$FICHIER" ]; then SERVEUR=$CIBLE; else FICHIER=$CIBLE; SERVEUR=$(cf_serveur "$CF" "$FICHIER"); fi
    VERSION=$(jq -r '.data | .displayName + " " + .fileName' <<<"$INFO" | grep -oE '[0-9]+(\.[0-9]+)+[0-9A-Za-z.-]*' | head -1); VERSION=${VERSION%.zip}; VERSION=${VERSION:-$CIBLE}
  else
    FICHIER=$DERNIER; VERSION=$(jq -r '.[0].version' <<<"$VERSIONS"); SERVEUR=$(cf_serveur "$CF" "$FICHIER")
  fi
  if [ -z "$CIBLE" ] && cf_a_jour "$VERSION" "$SERVEUR"; then
    [ -z "$ESSAI" ] && [ "$VERSION" = "$(env_lire PACK_VERSION)" ] && env_ecrire PACK_FICHIER "$FICHIER"
    discord "👍 Le serveur est déjà à jour (**$(env_lire PACK_VERSION)**, dernière version CurseForge : $VERSION). Rien n'a été modifié."; exit 0
  fi
  [ -n "$SERVEUR" ] || abandon "la version $VERSION n'a pas de pack serveur sur CurseForge. Ajoutez-y le zip serveur (« Server » dans son nom)."
  URL="$CF_API/$CF/files/$SERVEUR/download"
  # notes de toutes les versions depuis celle installée (5 max) ; seulement la dernière si on ne connaît pas l'installée
  for v in $(jq -r --argjson i "$(env_lire PACK_FICHIER | grep -E '^[0-9]+$' || echo $((FICHIER - 1)))" '[.[] | select(.id > $i)][:5][] | .id' <<<"$VERSIONS"); do
    n=$(cf_notes "$CF" "$v"); [ -n "$n" ] && NOTES+="**$(jq -r --argjson v "$v" '.[] | select(.id == $v) | .nom' <<<"$VERSIONS")**"$'\n'"$n"$'\n\n'
  done
else
HOTE=$(sed -nE 's#^https://([A-Za-z0-9.-]+)/[^[:space:]]*$#\1#p' <<<"$LIEN")
case "$HOTE" in
  we.tl|wetransfer.com|*.wetransfer.com|edge.forgecdn.net|mediafilez.forgecdn.net|github.com) ;;
  *) abandon "lien refusé. Il faut un lien https WeTransfer, GitHub ou CurseForge (edge.forgecdn.net) vers le zip **serveur**." ;;
esac
fi
rm -rf "$NEUF"; mkdir -p "$NEUF"
[ "$(df --output=avail -BG / | tail -1 | tr -dc 0-9)" -ge 15 ] || abandon "moins de 15 Go libres sur le disque."
discord "⬇️ **Mise à jour du modpack** : téléchargement et contrôle du fichier. Le serveur reste ouvert pour l'instant."
if [[ ${HOTE:-}  == we.tl || ${HOTE:-} == *wetransfer.com ]]; then
  PAGE=$(curl -sL -m 30 -o /dev/null -w '%{url_effective}' "$LIEN")
  [[ $PAGE =~ ^https://([a-z0-9-]+\.)?wetransfer\.com/downloads/([a-f0-9]+)/(([a-f0-9]+)/)?([a-f0-9]+)([?#].*)?$ ]] || abandon "ce lien WeTransfer n'est pas valide ou a expiré."
  URL=$(jq -nc --arg h "${BASH_REMATCH[5]}" --arg d "${BASH_REMATCH[4]}" '{security_hash:$h,intent:"entire_transfer"} + (if $d=="" then {} else {recipient_id:$d} end)' \
    | curl -s -m 30 -H 'Content-Type: application/json' -d @- "https://wetransfer.com/api/v4/transfers/${BASH_REMATCH[2]}/download" | jq -r '.direct_link // empty')
  [ -n "$URL" ] || abandon "WeTransfer n'a pas donné le fichier (lien expiré ou protégé par mot de passe)."
  NOM=$(basename "${URL%%\?*}")   # nom du zip, pour y lire la version
fi
curl -sfL -A "$CF_UA" --proto =https --proto-redir =https -m 1200 --max-filesize 5000000000 -o "$NEUF/recu.zip" "$URL" || abandon "le téléchargement a échoué."
unzip -tqq "$NEUF/recu.zip" >/dev/null 2>&1 || abandon "le fichier reçu n'est pas un zip valide."

ZIP="$NEUF/recu.zip"
if ! unzip -Z1 "$ZIP" | grep -q '^mods/.*\.jar$'; then # transfert avec plusieurs fichiers : on prend le zip serveur
  DEDANS=$(unzip -Z1 "$ZIP" | grep -iE '^[^/]*server[^/]*\.zip$' | head -1)
  [ -n "$DEDANS" ] || abandon "pas de pack serveur dans ce fichier (il faut un dossier \`mods\`, ou un zip avec « Server » dans son nom)."
  unzip -p "$ZIP" "$DEDANS" > "$NEUF/serveur.zip" && rm "$ZIP"; ZIP="$NEUF/serveur.zip"; NOM="$DEDANS"
  unzip -tqq "$ZIP" >/dev/null 2>&1 || abandon "le zip serveur est abîmé."
fi
unzip -Z1 "$ZIP" | grep -qE '(^/|(^|/)\.\.(/|$)|\\)' && abandon "le zip contient des chemins interdits."
mkdir "$NEUF/pack" && unzip -qq "$ZIP" -d "$NEUF/pack" || abandon "décompression impossible."
[ -z "$(find "$NEUF/pack" -type l -print -quit)" ] || abandon "le zip contient des liens symboliques."
for d in mods config kubejs; do [ -d "$NEUF/pack/$d" ] || abandon "dossier \`$d\` absent du pack serveur."; done
NB=$(find "$NEUF/pack/mods" -name '*.jar' | wc -l); [ "$NB" -ge 100 ] || abandon "seulement $NB mods dans le pack, c'est trop peu pour Palma."
NEO=$(sed -nE 's/^NEO=([0-9.]+)\r?$/\1/p' "$NEUF/pack/start.sh" 2>/dev/null | head -1)
[[ $NEO =~ ^21\.1\.[0-9]+$ ]] || abandon "version de NeoForge « ${NEO:-inconnue} » : ce n'est plus Minecraft 1.21.1, cette mise à jour doit se faire à la main."
NEO_AVANT=$(grep -m1 '^NEOFORGE_VERSION=' .env | cut -d= -f2-)
[ -n "$FICHIER" ] || VERSION=$(grep -oP '(?i)palma-server-\K[0-9][0-9A-Za-z.-]*(?=\.zip$)' <<<"${NOM:-$(basename "${LIEN%%\?*}")}"); VERSION="${VERSION:-du $(date +%d/%m/%Y)}"
VERSION_AVANT=$(grep -m1 '^PACK_VERSION=' .env | cut -d= -f2-)
AJOUTS=$(comm -13 <(ls data/mods | grep '\.jar$' | sort) <(ls "$NEUF/pack/mods" | sort)); RETRAITS=$(comm -23 <(ls data/mods | grep '\.jar$' | sort) <(ls "$NEUF/pack/mods" mods-reglages | sort))
# Liste des mods changés : même nom sans le numéro de version = mis à jour
sans_version() { sed -E 's/\.jar$//; s/^\[[^]]*\] *//; s/[-_+ ]?\[?(mc|v|neoforge-|forge-)?[0-9]+\..*$//I' | tr A-Z a-z | sort -u; }
A=$(grep . <<<"$AJOUTS" | sans_version); B=$(grep . <<<"$RETRAITS" | sans_version)
ligne() { local n; n=$(grep -c . <<<"$2"); [ "$n" -gt 0 ] && echo "$1 ($n) : $(grep . <<<"$2" | head -40 | paste -sd, | sed 's/,/, /g')$([ "$n" -gt 40 ] && echo …)"; }
MODS=$(ligne "➕ Ajoutés" "$(comm -23 <(echo "$A") <(echo "$B"))"; ligne "🔁 Mis à jour" "$(comm -12 <(echo "$A") <(echo "$B"))"; ligne "➖ Retirés" "$(comm -13 <(echo "$A") <(echo "$B"))")
[ ${#NOTES} -gt 2600 ] && NOTES="${NOTES:0:2600}…"$'\n'"[Suite sur CurseForge](https://www.curseforge.com/projects/${CF:-})"$'\n\n'
PATCH="📜 **Patch note : Palma $VERSION**"$'\n\n'"${NOTES}${MODS:+**Mods**$'\n'$MODS}"
BILAN="Pack **$VERSION_AVANT → $VERSION** · NeoForge $NEO_AVANT → $NEO · $NB mods ($(grep -c . <<<"$AJOUTS") fichiers ajoutés, $(grep -c . <<<"$RETRAITS") retirés)"
[ "$VERSION" != "$VERSION_AVANT" ] || BILAN="Pack **$VERSION $([ -n "$CIBLE" ] && echo réinstallé || echo corrigé)** · ${BILAN#* · }"
if [ -n "$ESSAI" ]; then echo "ESSAI réussi : $BILAN"; echo "$PATCH"; rm -rf "$NEUF"; exit 0; fi

# ---------- 2. Prévenir et sauvegarder ----------
FERME=""; [ "$(docker inspect -f '{{.State.Running}}' mc 2>/dev/null)" = false ] && FERME=1   # fermé exprès en attendant cette mise à jour
vide() { [ -n "$FERME" ] || r list | grep -q "There are 0 of"; }
patienter() { local fin=$(($(date +%s) + $1)); while [ "$(date +%s)" -lt $fin ]; do vide && return; sleep 2; done; }   # $1 secondes au plus, moins si plus personne n'est connecté
if vide; then quand="maintenant"; else quand="dans 5 minutes"; fi
discord "🔄 $BILAN"$'\n'"**Le serveur va se mettre à jour $quand** : sauvegarde, puis installation." $ORANGE ANNONCE   # « 🔄 Pack » au début : reconnu par bot/menage.js
if ! vide; then
  dire "Le serveur va se mettre à jour ($VERSION) dans 5 minutes."; patienter 60
  for m in 4 3 2; do vide || { dire "Mise à jour dans $m minutes."; patienter 60; }; done
  vide || { dire "Mise à jour dans 1 minute !"; patienter 30; }
  vide || { dire "Mise à jour dans 30 secondes !"; patienter 20; }
  vide || for s in 10 9 8 7 6 5 4 3 2 1; do dire "Mise à jour dans $s seconde$([ $s -gt 1 ] && echo s)."; sleep 1; done
fi
DEBUT=$(date +%s)
if [ -n "$FERME" ]; then   # jeu éteint : mc-sauvegardes ne peut pas travailler (RCON), on copie nous-mêmes, avec les mêmes exclusions
  F=sauvegardes/world-$(date +%Y%m%d-%H%M%S).tar.gz
  tar cf - -C data --exclude='*.jar' --exclude=cache --exclude=logs --exclude='*.tmp' --exclude=simplebackups . | gzip -1 > "$F"
  [ "${PIPESTATUS[*]}" = "0 0" ] || { rm -f "$F"; abandon "la sauvegarde a échoué."; }
else docker exec mc-sauvegardes backup now >/dev/null 2>&1; fi
SAUV=$(find sauvegardes -name 'world-*.tar.gz' -newermt "@$DEBUT" -printf '%T@ %p\n' | sort -rn | head -1 | cut -d' ' -f2-)
{ [ -n "$SAUV" ] && gzip -t "$SAUV" && tar tzf "$SAUV" | grep -q 'world/level.dat$'; } || { dire "Mise à jour annulée."; abandon "la sauvegarde a échoué."; }
discord "💾 Sauvegarde faite : \`$(basename "$SAUV")\` ($(du -h "$SAUV" | cut -f1)). Fermeture du serveur."

# ---------- 3. Fermer et remplacer ----------
docker compose stop -t 180 mc >/dev/null 2>&1
rm -rf "$AVANT"; mkdir -p "$AVANT"
cp -a .env "$AVANT/env"; cp -a data/config data/kubejs data/world "$AVANT/"; mv data/mods "$AVANT/mods"
cp -r "$NEUF/pack/mods" data/mods
cp mods-reglages/*.jar data/mods/ 2>/dev/null || echo "Attention : nos mods (mods-reglages) ne sont pas copiés."
rm -rf data/kubejs; cp -r "$NEUF/pack/kubejs" data/kubejs; mkdir -p data/kubejs/server_scripts
cp kubejs-reglages/*.js data/kubejs/server_scripts/ 2>/dev/null || echo "Attention : nos scripts (kubejs-reglages) ne sont pas copiés."
# config : on enlève ce que l'ancien pack avait posé (sinon d'anciennes quêtes restent), on garde le reste (réglages créés par les mods)
[ -f pack-config.txt ] && while IFS= read -r f; do [[ $f == config/* && $f != *..* ]] && rm -f "data/$f"; done < pack-config.txt
cp -r "$NEUF/pack/config/." data/config/
(cd "$NEUF/pack" && find config -type f) | sort > pack-config.neuf
[ -f "$NEUF/pack/server-icon.png" ] && cp "$NEUF/pack/server-icon.png" data/
ALERTES=$(reglages); ALERTES=${ALERTES:+$'\n'$ALERTES}
for f in mods-reglages/*.jar; do [ -f "data/mods/$(basename "$f")" ] || ALERTES+=$'\n'"⚠️ Notre mod \`$(basename "$f")\` n'est pas sur le serveur (tchat, mode admin)."; done
chown -R 1000:1000 data/mods data/kubejs data/config
timeout 120 python3 traductions/generer.py || echo "Attention : titres français des succès pas mis à jour."
env_ecrire NEOFORGE_VERSION "$NEO"; env_ecrire PACK_VERSION "$VERSION"; env_ecrire PACK_FICHIER "$FICHIER"; env_ecrire PACK_SERVEUR "$SERVEUR"

# ---------- 4. Relancer ----------
docker compose up -d --no-deps --force-recreate mc >/dev/null 2>&1
if en_ligne; then
  docker start mc-sauvegardes >/dev/null 2>&1   # arrêté avec le jeu quand le serveur est fermé exprès
  # Version plus ancienne que la dernière : la mise à jour automatique attend la publication suivante (planning.sh), sinon elle la remplacerait 10 min plus tard
  if [ -n "$CIBLE" ] && [ "$FICHIER" -lt "${DERNIER:-0}" ]; then echo "$DERNIER" > .maj-bloquee; else rm -f .maj-bloquee; fi
  mv pack-config.neuf pack-config.txt; rm -rf "$NEUF" "$AVANT/world"
  discord "✅ **Serveur à jour et ouvert** : $BILAN"$'\n'"Mettez le modpack à jour chez vous avant de vous reconnecter." $VERT ANNONCE
  [ -z "$ALERTES" ] || discord "🔧 **À vérifier après la mise à jour**$ALERTES" $ORANGE   # pour les admins, jamais dans « annonces »
  # Pas de patch note automatique (demande de Lusty, 2026-12-26) : seulement celui écrit à la main, s'il y en a un.
  [ -n "${NOTES_MAJ:-}" ] && discord "📜 **Patch note : Palma $VERSION**"$'\n\n'"$NOTES_MAJ" $BLEU ANNONCE
  exit 0
fi
discord "⚠️ Le serveur ne démarre pas avec la nouvelle version. Retour à la version d'avant…" $ORANGE ANNONCE
docker logs --tail 400 mc > "$T/echec.log" 2>&1
docker compose stop -t 60 mc >/dev/null 2>&1
rm -rf data/mods data/config data/kubejs data/world pack-config.neuf
mv "$AVANT/mods" "$AVANT/config" "$AVANT/kubejs" "$AVANT/world" data/; cp -a "$AVANT/env" .env; rm -rf "$NEUF"
[ -z "$FERME" ] || { docker compose stop mc >/dev/null 2>&1; discord "🔴 **Mise à jour ratée, le serveur reste fermé.** Rien n'est perdu. Journal : \`~/maj/echec.log\` sur le VPS." $ROUGE ANNONCE; exit 1; }
docker compose up -d --no-deps --force-recreate mc >/dev/null 2>&1
if en_ligne; then discord "↩️ **Mise à jour ratée, serveur rouvert en $VERSION_AVANT**. Rien n'est perdu. Journal : \`~/maj/echec.log\` sur le VPS." $ROUGE ANNONCE
else discord "🔴 **Mise à jour ratée et serveur toujours fermé.** Sauvegarde : \`$(basename "$SAUV")\`. Une intervention sur le VPS est nécessaire." $ROUGE ANNONCE; fi
exit 1
