#!/bin/bash
# Tâches planifiées du serveur Minecraft (lancées par les minuteurs systemd minecraft-*.timer).
#   redemarrage    05:00  prévient les joueurs (sauf si personne n'est connecté) puis redémarre.
#   verif-pack     toutes les 10 min  nouvelle version de Palma sur CurseForge : la publie dans « changelog » (anglais et français) et lance la mise à jour du serveur.
#                  MAJ_AUTO=non dans .env : changelog seulement, un admin lance /maj.
r() { docker exec mc rcon-cli "$1" 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g'; }
dire() { r "tellraw @a $(printf '{"text":"[Serveur] %s","color":"gold"}' "$1")" >/dev/null; }

changelog() { # publie dans le salon « changelog » les versions CurseForge pas encore publiées, de la plus ancienne à la plus récente. $1 = projet, $2 = versions
  local dernier i nom en fr pied
  dernier=$(cat .changelog-publie 2>/dev/null); [[ $dernier =~ ^[0-9]+$ ]] || return 0
  for i in $(jq -r --argjson d "$dernier" '[.[].id | select(. > $d)] | sort[]' <<<"$2"); do
    nom=$(jq -r --argjson i "$i" '.[] | select(.id == $i) | .version' <<<"$2"); en=$(cf_notes "$1" "$i"); fr=""
    if [ -f "changelog-fr/$nom.md" ]; then fr=$(cat "changelog-fr/$nom.md")                # traduction écrite à la main : prioritaire
    elif [ -n "$en" ] && ! grep -qiE '🇫🇷|fran[cç]ais' <<<"$en"; then fr=$(python3 traduire.py <<<"$en") || fr="*(traduction indisponible)*"; fi
    pied=""; cf_deja "$i" "$nom" || pied="Server not updated yet: wait before updating your game. · Serveur pas encore à jour : attends avant de mettre ton jeu à jour."
    jq -nc --arg p "$pied" --arg n "$nom" --arg en "${en:0:2700}" --arg fr "${fr:0:2700}" --arg u "https://www.curseforge.com/minecraft/modpacks/palma/files/$i" '{allowed_mentions:{parse:[]},embeds:([
      {title:("🇬🇧 Palma " + $n),url:$u,color:5814783,description:(if $en == "" then "New version available on CurseForge." else $en end)},
      (if $fr != "" then {title:("🇫🇷 Palma " + $n),color:5814783,description:$fr} else empty end)] | if $p != "" then .[-1].footer = {text:$p} else . end)}' \
      | discord_appel POST "channels/$(salon_id CHANGELOG)/messages" >/dev/null || return 0   # Discord en panne : on repasse dans 10 min
    echo "$i" > .changelog-publie; echo "Changelog $nom publié."
  done
}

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
    changelog "$cf" "$v"
    id=$(jq -r '.[0].id // empty' <<<"$v"); nom=$(jq -r '.[0].version' <<<"$v"); installee=$(env_lire PACK_VERSION)
    [ -z "$id" ] || cf_deja "$id" "$nom" && exit 0
    [ -n "$(cf_serveur "$cf" "$id")" ] || exit 0   # pack serveur pas encore validé : on repasse dans 10 min
    auto=$(env_lire MAJ_AUTO)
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
