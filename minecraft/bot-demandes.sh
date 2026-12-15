#!/bin/bash
# Exécute les actions demandées par le bot Discord (fichiers déposés dans bot-demandes/).
cd /home/debian/minecraft/bot-demandes || exit 0
for f in *.sauvegarde *.redemarrer; do
  [ -e "$f" ] || continue
  id="${f%.*}"; type="${f##*.}"; rm -f "$f"
  [[ $id =~ ^[0-9a-f-]{36}$ ]] || continue
  case "$type" in
    sauvegarde)
      if out=$(docker exec mc-sauvegardes backup now 2>&1); then
        r=ok; s=$(ls -t ../sauvegardes | head -1); texte="$s ($(du -h "../sauvegardes/$s" | cut -f1))"
      else r=erreur; texte=$(tail -3 <<<"$out"); fi ;;
    redemarrer)
      if out=$(docker restart -t 90 mc 2>&1); then r=ok; texte="redémarré"; else r=erreur; texte="$out"; fi ;;
  esac
  printf '%s' "$texte" > "$id.$r"; chown 1000:1000 "$id.$r"
done
