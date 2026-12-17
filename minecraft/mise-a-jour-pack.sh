#!/bin/bash
# Met à jour FTB Evolution 2 : annonce (jeu + Discord), sauvegarde, compte à rebours, nouvelle version, redémarrage.
# Usage : ./mise-a-jour-pack.sh <id_version> <nom_version>     ex. ./mise-a-jour-pack.sh 100680 1.13.0
# Les réglages qu'on a modifiés sont copiés avant dans /tmp/pack-avant/ pour vérifier qu'ils ont survécu.
set -u
cd /home/debian/minecraft || exit 1
ID="$1"; NOM="$2"
r() { docker exec mc rcon-cli "$1" 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g'; }
dire() { r "tellraw @a $(printf '{"text":"[Serveur] %s","color":"gold"}' "$1")" >/dev/null; }
titre() { r "title @a title $(printf '{"text":"%s","color":"gold"}' "$1")" >/dev/null; }
discord() {
  local url; url=$(grep -m1 '^DISCORD_WEBHOOK=' .env | cut -d= -f2-); [ -z "$url" ] && return
  jq -nc --arg t "$1" '{embeds:[{description:$t,color:16705372}]}' | curl -s -m 10 -H 'Content-Type: application/json' -d @- "$url" >/dev/null
}

discord "🔄 **Mise à jour du modpack** FTB Evolution 2 → **v$NOM** dans 3 minutes. Le serveur redémarre : mettez à jour le pack dans votre launcher FTB avant de vous reconnecter."
titre "Mise à jour v$NOM"; dire "Mise à jour du modpack (v$NOM) dans 3 minutes. Pensez à mettre à jour votre launcher FTB !"

echo "== sauvegarde"; docker exec mc-sauvegardes backup now 2>&1 | tail -2
rm -rf /tmp/pack-avant && mkdir -p /tmp/pack-avant && cp -a data/config data/default-server.properties data/server.properties data/server-icon.png /tmp/pack-avant/

[ $SECONDS -lt 120 ] && sleep $((120 - SECONDS))
dire "Mise à jour dans 1 minute !"; sleep 50
dire "Mise à jour dans 10 secondes !"; sleep 5
for i in 5 4 3 2 1; do titre "$i"; sleep 1; done
r "save-all flush" >/dev/null

echo "== version $ID"; sed -i "s/FTB_MODPACK_VERSION_ID: \"[0-9]*\"/FTB_MODPACK_VERSION_ID: \"$ID\"/; s/^# Serveur Minecraft FTB Evolution 2 (pack 135, version .*/# Serveur Minecraft FTB Evolution 2 (pack 135, version $NOM = $ID)/" docker-compose.yml
docker compose up -d -t 90 mc 2>&1 | tail -1
for i in $(seq 1 90); do r "list" | grep -q "players online" && break; sleep 10; done
r list
echo "== réglages modifiés par la mise à jour"
diff -rq /tmp/pack-avant/config data/config; diff /tmp/pack-avant/default-server.properties data/default-server.properties && echo "default-server.properties inchangé"
