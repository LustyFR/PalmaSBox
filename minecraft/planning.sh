#!/bin/bash
# Tâches planifiées du serveur Minecraft (lancées par les minuteurs systemd minecraft-*.timer).
#   chunky-debut   01:00  reprend la pré-génération
#   chunky-reprise 01:15–08:45 toutes les 15 min : relance Chunky s'il s'est arrêté (plantage, redémarrage)
#   chunky-fin     09:00  met la pré-génération en pause
#   redemarrage    02:25, 03:55, 05:25, 06:55 : Chunky remplit la mémoire en ~2 h, on la vide toutes les 1 h 30.
#                  Prévient les joueurs (sauf si personne n'est connecté), redémarre, puis relance Chunky.
r() { docker exec mc rcon-cli "$1" 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g'; }
dire() { r "tellraw @a $(printf '{"text":"[Serveur] %s","color":"gold"}' "$1")" >/dev/null; }

case "$1" in
  chunky-debut) r "chunky continue" ;;
  chunky-reprise) r "chunky continue" >/dev/null ;;
  chunky-fin)   r "chunky pause" ;;
  redemarrage)
    if r "list" | grep -q "There are 0 of"; then dire "Redémarrage."; else
    dire "Redémarrage quotidien dans 5 minutes."; sleep 240
    dire "Redémarrage quotidien dans 1 minute !"; sleep 50
    dire "Redémarrage dans 10 secondes !"; sleep 10; fi
    # Recrée le conteneur pour prendre en compte .env et docker-compose.yml (ex. ADMINS)
    (cd /home/debian/minecraft && docker compose up -d --no-deps --force-recreate -t 90 mc) || docker restart -t 90 mc
    for i in $(seq 1 60); do r "list" | grep -q "players online" && break; sleep 10; done
    ;;
  verif-pack)
    # Prévient dans Discord quand une nouvelle version de FTB Evolution 2 sort (une seule fois par version).
    cd /home/debian/minecraft
    installee=$(grep -oP 'FTB_MODPACK_VERSION_ID: "\K[0-9]+' docker-compose.yml)
    json=$(curl -sf -m 20 https://api.feed-the-beast.com/v1/modpacks/public/modpack/135) || exit 0
    derniere=$(jq -c '[.versions[] | select(.type == "release")] | max_by(.id)' <<<"$json")
    id=$(jq -r .id <<<"$derniere"); nom=$(jq -r .name <<<"$derniere")
    [ -z "$id" ] || [ "$id" = null ] && exit 0
    nom_installee=$(jq -r --argjson i "$installee" '.versions[] | select(.id == $i) | .name' <<<"$json")
    [ "$id" -le "$installee" ] && exit 0
    [ "$(cat .version-notifiee 2>/dev/null)" = "$id" ] && exit 0
    url=$(grep -m1 '^DISCORD_WEBHOOK=' .env | cut -d= -f2-)
    jq -nc --arg n "$nom" --arg i "$nom_installee" '{embeds:[{title:("🆕 FTB Evolution 2 v" + $n + " disponible"),color:16705372,
      description:("Le serveur est encore en **v" + $i + "**.\nPour passer à la nouvelle version, le serveur **et** les 3 joueurs doivent mettre à jour en même temps, sinon personne ne peut se connecter.\n\n[Voir les nouveautés](https://www.feed-the-beast.com/modpacks/135-ftb-evolution-2)"),
      footer:{text:"La mise à jour du serveur se fait à la main, au moment que vous choisissez."}}]}' \
      | curl -sf -m 10 -H 'Content-Type: application/json' -d @- "$url" >/dev/null && echo "$id" > .version-notifiee ;;
  *) echo "usage : $0 chunky-debut|chunky-reprise|chunky-fin|redemarrage|verif-pack"; exit 1 ;;
esac
