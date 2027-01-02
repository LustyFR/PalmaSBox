#!/bin/bash
# Exécute les actions demandées par le bot Discord (fichiers déposés dans bot-demandes/).
cd /home/debian/minecraft/bot-demandes || exit 0
for f in *.sauvegarde *.redemarrer *.maj *.arreter *.demarrer *.monde; do
  [ -e "$f" ] || continue
  id="${f%.*}"; type="${f##*.}"; lien=""; [ "$type" = maj ] && lien=$(head -c 500 "$f" | head -1); [ "$type" = monde ] && mapfile -t l < <(head -c 20000 "$f"); rm -f "$f"
  [[ $id =~ ^[0-9a-f-]{36}$ ]] || continue
  if [ "$type" = maj ]; then ../maj-palma.sh "$lien"; continue; fi   # donne ses étapes lui-même sur Discord
  case "$type" in
    monde)   # lignes : action, graine, règles (JSON). monde.sh contrôle tout.
      if out=$(../monde.sh "${l[0]:-}" "${l[1]:-}" "${l[2]:-}" 2>&1); then r=ok; else r=erreur; fi; texte=$(tail -1 <<<"$out") ;;
    sauvegarde)
      if out=$(docker exec mc-sauvegardes backup now 2>&1); then
        r=ok; s=$(ls -t ../sauvegardes | head -1); texte="$s ($(du -h "../sauvegardes/$s" | cut -f1))"
      else r=erreur; texte=$(tail -3 <<<"$out"); fi ;;
    redemarrer)
      if out=$(docker restart -t 90 mc 2>&1); then r=ok; texte="redémarré"; docker start mc-sauvegardes >/dev/null 2>&1; else r=erreur; texte="$out"; fi ;;
    arreter)   # les sauvegardes aussi : sans le jeu, elles échouent et les anciennes s'effacent
      if ! flock -n /run/maj-palma.lock true; then r=erreur; texte="mise à jour ou redémarrage en cours, réessaie ensuite"
      elif docker top mc-sauvegardes 2>/dev/null | grep -q '[t]ar '; then r=erreur; texte="sauvegarde en cours, réessaie dans quelques minutes"
      elif out=$(cd .. && docker compose stop -t 180 mc sauvegardes 2>&1); then r=ok; texte="arrêté"; else r=erreur; texte=$(tail -3 <<<"$out"); fi ;;
    demarrer)
      if ! flock -n /run/maj-palma.lock true; then r=erreur; texte="mise à jour ou redémarrage en cours, réessaie ensuite"
      elif out=$(cd .. && docker compose up -d --no-deps mc sauvegardes 2>&1); then r=ok; texte="démarré"; else r=erreur; texte=$(tail -3 <<<"$out"); fi ;;
  esac
  printf '%s' "$texte" > "$id.$r"; chown 1000:1000 "$id.$r"
done
