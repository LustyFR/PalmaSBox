#!/bin/bash
# Envoie les événements du serveur Minecraft dans un salon Discord (webhook).
# Un webhook par salon : DISCORD_WEBHOOK (discussion), DISCORD_WEBHOOK_ANNONCE, DISCORD_WEBHOOK_COMMANDES, ~/minecraft/.env. Lancé par le service minecraft-discord.
cd "$(dirname "$0")"

envoyer() { # $1 = texte, $2 = couleur, $3 = salon (ANNONCE par défaut, ou COMMANDES)
  local url; url=$(grep -m1 "^DISCORD_WEBHOOK_${3:-ANNONCE}=" .env | cut -d= -f2-)
  [ -z "$url" ] && return
  jq -nc --arg t "$1" --argjson c "${2:-5814783}" '{embeds:[{description:$t,color:$c}]}' \
    | curl -s -m 10 -H 'Content-Type: application/json' -d @- "$url" >/dev/null
}
chat() { # $1 = joueur, $2 = message (aucune mention @ possible)
  local url; url=$(grep -m1 '^DISCORD_WEBHOOK=' .env | cut -d= -f2-)
  [ -z "$url" ] && return
  jq -nc --arg t "💬 **$1** : $2" '{content:$t,allowed_mentions:{parse:[]}}' \
    | curl -s -m 10 -H 'Content-Type: application/json' -d @- "$url" >/dev/null
}
RE_CHAT='\]: (\[Not Secure\] )?<([^<>]{3,40})> (.*)$'
VERT=5763719; ROUGE=15548997; ORANGE=16753920; BLEU=5814783

suivre_jeu() {
  while true; do
    docker logs -f --since 1s mc 2>&1 | sed -u 's/\x1b\[[0-9;]*[A-Za-z]//g' | while IFS= read -r l; do
      if [[ $l == *"/MinecraftServer]: "* && $l =~ $RE_CHAT ]]; then [[ ${BASH_REMATCH[3]} == '!lier'* ]] || chat "${BASH_REMATCH[2]}" "${BASH_REMATCH[3]}"; continue; fi
      case "$l" in
        *"]: Done ("*)            envoyer "🟢 **Serveur en ligne** (démarré en $(sed -E 's/.*Done \(([0-9.]+)s\).*/\1/' <<<"$l") s)" $VERT ;;
        # Connexions / déconnexions : annoncées par le bot Discord (+ et −), plus ici.
        *"]: Stopping server"*)   envoyer "🟠 **Le serveur redémarre ou s'arrête**" $ORANGE ;;
        *"[Chunky] Task finished for "*) envoyer "🗺️ **Pré-génération de la carte terminée** ($(sed -E 's/.*Task finished for ([^.]+)\. Processed: ([0-9]+) chunks.*Total time: ([0-9:]+).*/\1 · \2 chunks · \3/' <<<"$l"))" $VERT COMMANDES ;;
      esac
    done
    sleep 5
  done
}

suivre_sauvegardes() {
  while true; do
    en_cours=0; erreur=0; modifie=0
    docker logs -f --since 1s mc-sauvegardes 2>&1 | while IFS= read -r l; do
      case "$l" in
        *"Backing up"*) en_cours=1; erreur=0; modifie=0 ;;
        # tar code 1 = un fichier a bougé pendant la copie (mods qui écrivent malgré save-off) :
        # l'archive est complète et lisible, ce n'est pas un échec.
        *"Dat files changed"*) modifie=1 ;;
        *"Backup failed with exit code 1") [ $modifie = 1 ] || { [ $erreur = 0 ] && envoyer "❌ **Sauvegarde échouée** : \`${l##*ERROR }\`" $ROUGE COMMANDES; erreur=1; } ;;
        *"ERROR"*)      [ $erreur = 0 ] && envoyer "❌ **Sauvegarde échouée** : \`${l##*ERROR }\`" $ROUGE COMMANDES; erreur=1 ;;
        *"sleeping"*)   if [ $en_cours = 1 ] && [ $erreur = 0 ]; then
                          f=$(ls -t sauvegardes/ 2>/dev/null | head -1)
                          envoyer "💾 **Sauvegarde réussie** : \`$f\` ($(du -h "sauvegardes/$f" | cut -f1))" $VERT COMMANDES
                        fi; en_cours=0 ;;
      esac
    done
    sleep 5
  done
}

suivre_plantages() {
  # Le filtre container=mc attrape aussi mc-bot et mc-sauvegardes : on garde seulement « mc ».
  # Un arrêt demandé (redémarrage planifié, /redemarrer, mise à jour) passe par un « kill » de Docker juste avant :
  # Java finit alors parfois en code 255 (le RCON du bot retarde l'arrêt), ce n'est pas un plantage.
  local demande=0
  docker events --filter container=mc --filter event=kill --filter event=die --format '{{.Action}} {{.Actor.Attributes.name}} {{.Actor.Attributes.exitCode}}' | while read -r action nom code; do
    [ "$nom" = mc ] || continue
    if [ "$action" = kill ]; then demande=$(date +%s); continue; fi
    # Un arrêt normal est déjà annoncé par « Stopping server »
    if [ $(( $(date +%s) - demande )) -ge 300 ] && [ "$code" != 0 ]; then
      envoyer "🔴 **Le serveur a planté** (code $code). Redémarrage automatique en cours…" $ROUGE
    fi
  done
}

suivre_jeu & suivre_sauvegardes & suivre_plantages & wait
