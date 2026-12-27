#!/bin/bash
# Tâches planifiées du serveur Minecraft (lancées par les minuteurs systemd minecraft-*.timer).
#   redemarrage    05:00  prévient les joueurs (sauf si personne n'est connecté) puis redémarre.
#   verif-pack     toutes les 10 min  nouvelle version de Palma sur CurseForge : l'annonce sur Discord (une fois) et lance la mise à jour du serveur.
#                  MAJ_AUTO=non dans .env : annonce seulement, un admin lance /maj.
r() { docker exec mc rcon-cli "$1" 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g'; }
dire() { r "tellraw @a $(printf '{"text":"[Serveur] %s","color":"gold"}' "$1")" >/dev/null; }

icone() { # icône de la liste des serveurs : fêtes (mêmes dates que bot/statuts.js), sinon celle du pack. Lue par le jeu au démarrage.
  cd /home/debian/minecraft || return; local t="" i=data/server-icon.png
  case "$(TZ=Europe/Brussels date +%m%d)" in 120?|121?|122[0-6]) t=noel ;; 122?|123?|0101) t=an ;; esac
  if [ -n "$t" ]; then
    cmp -s $i bot/public/icone-noel.png || cmp -s $i bot/public/icone-an.png || cp -p $i icone-du-pack.png
    cat "bot/public/icone-$t.png" > $i
  elif [ -f icone-du-pack.png ]; then
    if cmp -s $i bot/public/icone-noel.png || cmp -s $i bot/public/icone-an.png; then cat icone-du-pack.png > $i; fi
    rm icone-du-pack.png
  fi
}

case "$1" in
  redemarrage)
    exec 9>/run/maj-palma.lock; flock -n 9 || { echo "Mise à jour du pack en cours : pas de redémarrage."; exit 0; }
    if r "list" | grep -q "There are 0 of"; then dire "Redémarrage."; else
    dire "Redémarrage quotidien dans 5 minutes."; sleep 240
    dire "Redémarrage quotidien dans 1 minute !"; sleep 50
    dire "Redémarrage dans 10 secondes !"; sleep 10; fi
    (icone)
    # Recrée le conteneur pour prendre en compte .env et docker-compose.yml (ex. ADMINS)
    (cd /home/debian/minecraft && docker compose up -d --no-deps --force-recreate -t 90 mc) || docker restart -t 90 mc
    for i in $(seq 1 60); do r "list" | grep -q "players online" && break; sleep 10; done
    ;;
  verif-pack)
    cd "${BASE:-/home/debian/minecraft}" || exit 1; . ./curseforge.sh; . ./discord.sh
    cf=$(env_lire CURSEFORGE_ID); [[ $cf =~ ^[0-9]+$ ]] || exit 0   # Palma pas encore sur CurseForge
    v=$(cf_versions "$cf") || exit 0
    id=$(jq -r '.[0].id // empty' <<<"$v"); nom=$(jq -r '.[0].version' <<<"$v"); installee=$(env_lire PACK_VERSION)
    [ -z "$id" ] || cf_deja "$id" "$nom" && exit 0
    [ -n "$(cf_serveur "$cf" "$id")" ] || exit 0   # pack serveur pas encore validé : on repasse dans 10 min
    auto=$(env_lire MAJ_AUTO); [ "$auto" = non ] && suite="Un admin lance la mise à jour du serveur avec /maj." || suite="Le serveur se met à jour tout seul : il préviendra 5 minutes avant de fermer."
    if [ "$(cat .version-notifiee 2>/dev/null)" != "$id" ]; then
    notes=$(cf_notes "$cf" "$id")
    jq -nc --arg n "$nom" --arg i "$installee" --arg p "${notes:0:3000}" --arg u "https://www.curseforge.com/projects/$cf" --arg s "$suite" '{allowed_mentions:{parse:[]},embeds:[{title:("🆕 Palma " + $n + " disponible"),url:$u,color:16705372,
      description:("Le serveur est encore en **" + $i + "** : attendez le message « Serveur à jour » pour mettre votre modpack à jour, sinon vous ne pourriez plus vous connecter.\n\n" + $p),footer:{text:$s}}]}' \
      | discord_appel POST "channels/$(salon_id ANNONCE)/messages" >/dev/null && echo "$id" > .version-notifiee
    fi
    [ "$auto" = non ] && exit 0
    # Mise à jour par le même chemin que /maj. 3 essais au plus par version (1 par heure), aucun de plus si le serveur n'a pas démarré avec elle.
    vu=""; n=0; [ -f .maj-auto ] && read -r vu n < .maj-auto; [ "${vu:-}" = "$id" ] || n=0
    [ "$n" -ge 3 ] && exit 0
    if [ "$n" -gt 0 ]; then
      [ "${ECHEC:-/home/debian/maj/echec.log}" -nt .maj-auto ] && exit 0
      [ -n "$(find .maj-auto -mmin -60)" ] && exit 0
    fi
    flock -n "${VERROU:-/run/maj-palma.lock}" true || exit 0             # redémarrage ou mise à jour en cours : prochain passage
    docker top mc-sauvegardes 2>/dev/null | grep -q '[t]ar ' && exit 0   # sauvegarde en cours : pareil
    echo "$id $((n + 1))" > .maj-auto; f=bot-demandes/$(cat /proc/sys/kernel/random/uuid)
    echo curseforge > "$f.tmp" && mv "$f.tmp" "$f.maj" && echo "Mise à jour $installee → $nom lancée (essai $((n + 1)))." ;;
  *) echo "usage : $0 redemarrage|verif-pack"; exit 1 ;;
esac
