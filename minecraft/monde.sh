#!/bin/bash
# Nouveau monde, retour à l'ancien, restauration d'une sauvegarde, suppression de l'ancien. Lancé par le panel (bot-demandes.sh), page Monde.
# Usage : sudo ./monde.sh nouveau [GRAINE] [RÈGLES JSON] | retour | restaurer world-….tar.gz | supprimer      Dernière ligne affichée = réponse pour le panel. Code 0 = réussi.
# Le monde est déplacé, jamais copié ni effacé : il attend dans monde-avant/ (un seul à la fois). « retour » échange les deux, donc rien n'est perdu non plus.
set -u
BASE="${BASE:-/home/debian/minecraft}"; cd "$BASE" || exit 1   # BASE, VERROU et ESSAIS : seulement pour les tests
. ./discord.sh
MIS=monde-avant; FICHE=bot-etat/monde-avant.json; TACHES=data/config/chunky/tasks
fin() { echo "$2"; exit "$1"; }
exec 9>"${VERROU:-/run/maj-palma.lock}"; flock -n 9 || fin 1 "mise à jour ou redémarrage en cours, réessaie ensuite"

r() { docker exec mc rcon-cli "$1" 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g'; }
en_ligne() { # 10 min : un monde neuf se génère au premier démarrage ; s'arrête avant si Java plante en boucle
  for _ in $(seq 1 "${ESSAIS:-120}"); do
    r list | grep -q "players online" && [ -f data/world/level.dat ] && return 0
    [ "$(docker inspect -f '{{.RestartCount}}' mc 2>/dev/null || echo 0)" -ge 2 ] && return 1
    sleep 5
  done; return 1
}
fermer() {
  docker compose stop -t 180 mc sauvegardes >/dev/null 2>&1
  [ "$(docker inspect -f '{{.State.Running}}' mc 2>/dev/null)" = false ] || { docker compose up -d --no-deps mc sauvegardes >/dev/null 2>&1; fin 1 "le serveur ne s'est pas arrêté, rien n'a été changé"; }
}
ouvrir() { docker compose up -d --no-deps --force-recreate mc >/dev/null 2>&1; en_ligne; }   # recréé : le compteur de plantages repart de zéro
graine() { sed -i "s/^level-seed=.*/level-seed=$1/" data/server.properties; }
ranger() { # $1 = dossier où mettre le monde en place, avec sa pré-génération (Chunky)
  mkdir -p "$1" && mv data/world "$1/world" || return 1
  [ ! -d $TACHES ] || mv $TACHES "$1/taches"
}
poser() { # l'inverse : $1 = dossier d'un monde rangé, vidé à la fin
  mv "$1/world" data/world || return 1
  if [ -d "$1/taches" ]; then mkdir -p "$(dirname $TACHES)"; mv "$1/taches" $TACHES; fi; rmdir "$1" 2>/dev/null; true
}
fiche() { jq -nc --arg t "$(date +%s)" --arg o "$(du -sb $MIS/world | cut -f1)" '{t:($t|tonumber*1000),taille:($o|tonumber)}' > $FICHE; chown 1000:1000 $FICHE; }
sauvegarde_en_cours() { docker top mc-sauvegardes 2>/dev/null | grep -q '[t]ar '; }

case "${1:-}" in
  nouveau)
    G="${2:-}"; REGLES="${3:-}"; [ -n "$REGLES" ] || REGLES='{}'
    [[ $G =~ ^[A-Za-z0-9\ _-]{0,32}$ ]] || fin 1 "graine refusée : lettres sans accent, chiffres, espaces et tirets, 32 au plus"
    [ ! -e $MIS ] || fin 1 "un ancien monde est déjà mis de côté : reviens dessus ou supprime-le d'abord"
    sauvegarde_en_cours && fin 1 "sauvegarde en cours, réessaie dans quelques minutes"
    [ "$(df --output=avail -BG . | tail -1 | tr -dc 0-9)" -ge 15 ] || fin 1 "moins de 15 Go libres sur le disque"
    fermer
    ranger $MIS || { [ -d data/world ] || poser $MIS; ouvrir; docker start mc-sauvegardes >/dev/null 2>&1; fin 1 "impossible de ranger l'ancien monde, il reste en place"; }
    mkdir -p data/world $TACHES
    for d in datapacks serverconfig; do [ ! -d "$MIS/world/$d" ] || cp -a "$MIS/world/$d" data/world/; done   # nos réglages rangés dans le monde
    chown 1000:1000 data/world $TACHES; graine "$G"
    if ouvrir; then
      # règles du monde d'avant, sauf celles que l'île et palma_quotidien.js règlent eux-mêmes
      jq -r 'to_entries[] | select((.key | test("^[A-Za-z0-9_.:-]{1,80}$")) and (.value | tostring | test("^(true|false|[0-9]{1,9})$"))) | select(.key | IN("palmaIle", "spawnRadius", "playersSleepingPercentage") | not) | "\(.key) \(.value)"' <<<"$REGLES" 2>/dev/null | while read -r k v; do r "gamerule $k $v" </dev/null >/dev/null; done
      docker start mc-sauvegardes >/dev/null 2>&1; fiche
      discord_embed "🌍 **Nouveau monde !**"$'\n'"Le serveur repart de zéro. L'ancien monde est gardé de côté." $VERT ANNONCE >/dev/null
      fin 0 "Nouveau monde ouvert. L'ancien est mis de côté."
    fi
    docker logs --tail 400 mc > bot-etat/monde-echec.log 2>&1
    docker compose stop -t 60 mc >/dev/null 2>&1
    rm -rf data/world $TACHES; poser $MIS; graine ""   # le monde neuf qui ne démarre pas, seulement lui
    ouvrir && e="l'ancien monde est revenu et le serveur est ouvert" || e="l'ancien monde est revenu, mais le serveur ne répond pas encore"
    docker start mc-sauvegardes >/dev/null 2>&1; fin 1 "le nouveau monde n'a pas démarré, $e" ;;
  retour)
    [ -f $MIS/world/level.dat ] || fin 1 "aucun ancien monde mis de côté"
    sauvegarde_en_cours && fin 1 "sauvegarde en cours, réessaie dans quelques minutes"
    echange() { ranger monde-echange && poser $MIS && mv monde-echange $MIS; }
    [ ! -e monde-echange ] || fin 1 "un échange précédent s'est arrêté en route : dossier monde-echange à regarder sur le VPS"
    fermer; echange || fin 1 "échange interrompu, serveur fermé : rien n'est effacé, à regarder sur le VPS (monde-avant, monde-echange)"
    graine ""
    if ouvrir; then docker start mc-sauvegardes >/dev/null 2>&1; fiche
      discord_embed "🌍 **Retour à l'ancien monde**"$'\n'"Tout est comme avant le changement." $VERT ANNONCE >/dev/null
      fin 0 "Ancien monde remis en place. L'autre est mis de côté."; fi
    docker logs --tail 400 mc > bot-etat/monde-echec.log 2>&1
    docker compose stop -t 60 mc >/dev/null 2>&1; echange
    ouvrir && e="le monde actuel est resté en place" || e="le monde actuel est resté en place, mais le serveur ne répond pas encore"
    docker start mc-sauvegardes >/dev/null 2>&1; fin 1 "l'ancien monde n'a pas démarré, $e" ;;
  restaurer)   # le monde de la sauvegarde seulement : ni les mods, ni la config, ni la liste blanche
    F="${2:-}"; PRET=monde-restaure
    [[ $F =~ ^world-[0-9-]{1,30}\.tar\.gz$ ]] && [ -f "sauvegardes/$F" ] || fin 1 "sauvegarde introuvable"
    [ ! -e $MIS ] || fin 1 "un autre monde est déjà mis de côté : reviens dessus ou supprime-le d'abord"
    sauvegarde_en_cours && fin 1 "sauvegarde en cours, réessaie dans quelques minutes"
    BESOIN=$(( $(du -s --block-size=1G data/world | cut -f1) + 6 ))
    [ "$(df --output=avail -BG . | tail -1 | tr -dc 0-9)" -ge $BESOIN ] || fin 1 "pas assez de place sur le disque (il faut $BESOIN Go libres)"
    # décompression pendant que le serveur tourne, en priorité basse ; le jeu n'est fermé qu'ensuite
    rm -rf $PRET; mkdir $PRET; P=$(tar tzf "sauvegardes/$F" 2>/dev/null | head -1); [[ $P == ./* ]] && P=./ || P=""
    nice -n 19 ionice -c 3 tar xzf "sauvegardes/$F" -C $PRET "${P}world" 2>/dev/null && [ -f $PRET/world/level.dat ] || { rm -rf $PRET; fin 1 "sauvegarde illisible, rien n'a été changé"; }
    dire() { r "tellraw @a $(jq -nc --arg t "[Serveur] $1" '{text:$t,color:"gold"}')" </dev/null >/dev/null; }
    r list | grep -qE "There are [1-9]" && { dire "Retour à une sauvegarde dans 1 minute."; sleep 50; dire "Retour à une sauvegarde dans 10 secondes !"; sleep 10; }
    fermer
    ranger $MIS || { [ -d data/world ] || poser $MIS; ouvrir; docker start mc-sauvegardes >/dev/null 2>&1; rm -rf $PRET; fin 1 "impossible de ranger le monde actuel, il reste en place"; }
    poser $PRET; mkdir -p $TACHES; chown 1000:1000 $TACHES; graine ""
    if ouvrir; then docker start mc-sauvegardes >/dev/null 2>&1; fiche
      discord_embed "🌍 **Sauvegarde restaurée**"$'\n'"Le monde est revenu à l'état du $(sed -E 's/world-([0-9]{4})([0-9]{2})([0-9]{2})-([0-9]{2})([0-9]{2}).*/\3\/\2\/\1 à \4:\5/' <<<"$F")." $VERT ANNONCE >/dev/null
      fin 0 "Sauvegarde restaurée. Le monde d'avant est mis de côté."; fi
    docker logs --tail 400 mc > bot-etat/monde-echec.log 2>&1
    docker compose stop -t 60 mc >/dev/null 2>&1
    rm -rf data/world $TACHES; poser $MIS   # la copie décompressée, seulement elle : l'archive reste
    ouvrir && e="le monde actuel est resté en place" || e="le monde actuel est resté en place, mais le serveur ne répond pas encore"
    docker start mc-sauvegardes >/dev/null 2>&1; fin 1 "la sauvegarde n'a pas démarré, $e" ;;
  supprimer)
    [ -d $MIS ] || fin 1 "aucun ancien monde mis de côté"
    rm -rf "${BASE:?}/$MIS" && rm -f $FICHE && fin 0 "Ancien monde supprimé."; fin 1 "suppression incomplète, à regarder sur le VPS" ;;
  *) fin 1 "action inconnue" ;;
esac
