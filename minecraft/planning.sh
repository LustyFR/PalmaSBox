#!/bin/bash
# Tâches planifiées du serveur Minecraft (lancées par les minuteurs systemd minecraft-*.timer).
#   redemarrage    05:00  prévient les joueurs (sauf si personne n'est connecté) puis redémarre.
#   verif-pack     toutes les 10 min  nouvelle version de Palma sur CurseForge : la publie dans « changelog » (anglais et français) et lance la mise à jour du serveur.
#                  MAJ_AUTO=non dans .env : changelog seulement, un admin lance /maj.
#   refaire-notes VERSION [MESSAGE]  refait un message déjà publié dans « changelog ».
r() { docker exec mc rcon-cli "$1" 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g'; }
dire() { r "tellraw @a $(printf '{"text":"[Serveur] %s","color":"gold"}' "$1")" >/dev/null; }

notes_langue() { # texte en $1 (fr ou en), tiré des notes CurseForge séparées $2 (notes.py). Traduit de l'autre langue seulement si elle manque.
  local autre=en t; [ "$1" = en ] && autre=fr
  t=$(jq -r ".$1" <<<"$2"); [ -n "$t" ] && { echo "$t"; return; }
  t=$(jq -r ".$autre" <<<"$2"); [ -n "$t" ] || return 0
  python3 traduire.py $autre "$1" <<<"$t" || { [ "$1" = fr ] && echo "*(traduction indisponible)*" || echo "*(translation unavailable)*"; }
}
couper() { # au plus 2700 caractères (limite de Discord), toujours à la fin d'une ligne. $1 = texte, $2 = « suite »
  local t="$1"; [ ${#t} -le 2700 ] && { echo "$t"; return; }
  t="${t:0:2600}"; printf '%s\n\n%s\n' "${t%$'\n'*}" "$2"
}
changelog_corps() { # message Discord de la version $3 (fichier $2, projet $1) : français, puis anglais
  local url="https://www.curseforge.com/minecraft/modpacks/palma/files/$2" brut n fr en pf="" pe=""
  brut=$(cf_notes "$1" "$2"); n=$(python3 notes.py <<<"$brut") || return 1
  fr=$(couper "$(notes_langue fr "$n")" "[La suite sur CurseForge]($url)"); en=$(couper "$(notes_langue en "$n")" "[Read more on CurseForge]($url)")
  cf_deja "$2" "$3" || { pf="Mets ton jeu à jour quand « annonces » dit que le serveur est à jour."; pe="Update your game once the announcements channel says the server is up to date."; }
  jq -nc --arg n "$3" --arg u "$url" --arg fr "${fr:-Nouvelle version disponible sur CurseForge.}" --arg en "${en:-New version available on CurseForge.}" --arg pf "$pf" --arg pe "$pe" '
    def carte($t; $d; $p): {title:($t + " Palma " + $n),url:$u,color:5814783,description:$d} + (if $p != "" then {footer:{text:$p}} else {} end);
    {allowed_mentions:{parse:[]},embeds:[carte("🇫🇷"; $fr; $pf), carte("🇬🇧"; $en; $pe)]}'
}
changelog() { # publie dans le salon « changelog » les versions CurseForge pas encore publiées, de la plus ancienne à la plus récente. $1 = projet, $2 = versions
  local dernier i nom corps
  dernier=$(cat .changelog-publie 2>/dev/null); [[ $dernier =~ ^[0-9]+$ ]] || return 0
  for i in $(jq -r --argjson d "$dernier" '[.[].id | select(. > $d)] | sort[]' <<<"$2"); do
    nom=$(jq -r --argjson i "$i" '.[] | select(.id == $i) | .version' <<<"$2")
    corps=$(changelog_corps "$1" "$i" "$nom") || return 0
    discord_appel POST "channels/$(salon_id CHANGELOG)/messages" <<<"$corps" >/dev/null || return 0   # Discord en panne : on repasse dans 10 min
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
    [ "$(docker inspect -f '{{.State.Running}}' mc 2>/dev/null)" = false ] && { echo "Serveur fermé exprès : pas de redémarrage."; exit 0; }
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
    [ -n "$id" ] || exit 0
    srv=$(cf_serveur "$cf" "$id"); [ -n "$srv" ] || exit 0   # pack serveur pas encore validé : on repasse dans 10 min
    cf_a_jour "$nom" "$srv" && exit 0
    [ "$id" = "$(cat .maj-bloquee 2>/dev/null)" ] && exit 0   # un admin a choisi une version plus ancienne (panel) : on attend la prochaine publication
    auto=$(env_lire MAJ_AUTO)
    [ "$auto" = non ] && exit 0
    # Mise à jour par le même chemin que /maj. 3 essais au plus par pack serveur (1 par heure), aucun de plus si le serveur n'a pas démarré avec elle.
    vu=""; n=0; [ -f .maj-auto ] && read -r vu n < .maj-auto; [ "${vu:-}" = "$srv" ] || n=0
    [ "$n" -ge 3 ] && exit 0
    if [ "$n" -gt 0 ]; then
      [ "${ECHEC:-/home/debian/maj/echec.log}" -nt .maj-auto ] && exit 0
      [ -n "$(find .maj-auto -mmin -60)" ] && exit 0
    fi
    flock -n "${VERROU:-/run/maj-palma.lock}" true || exit 0             # redémarrage ou mise à jour en cours : prochain passage
    docker top mc-sauvegardes 2>/dev/null | grep -q '[t]ar ' && exit 0   # sauvegarde en cours : pareil
    echo "$srv $((n + 1))" > .maj-auto; f=bot-demandes/$(cat /proc/sys/kernel/random/uuid)
    echo curseforge > "$f.tmp" && mv "$f.tmp" "$f.maj" && echo "Mise à jour $installee → $nom lancée (essai $((n + 1)))." ;;
  refaire-notes) # $2 = version, $3 = numéro du message Discord (sans lui : affiche seulement)
    cd "${BASE:-/home/debian/minecraft}" || exit 1; . ./curseforge.sh; . ./discord.sh
    cf=$(env_lire CURSEFORGE_ID); v=$(cf_versions "$cf") || { echo "CurseForge ne répond pas."; exit 1; }
    id=$(jq -r --arg n "${2:-}" '[.[] | select(.version == $n)][0].id // empty' <<<"$v"); [ -n "$id" ] || { echo "Version introuvable."; exit 1; }
    corps=$(changelog_corps "$cf" "$id" "$2") || exit 1
    if [ -z "${3:-}" ]; then jq . <<<"$corps"; else discord_appel PATCH "channels/$(salon_id CHANGELOG)/messages/$3" <<<"$corps" >/dev/null && echo "Message refait."; fi ;;
  *) echo "usage : $0 redemarrage|verif-pack|refaire-notes"; exit 1 ;;
esac
