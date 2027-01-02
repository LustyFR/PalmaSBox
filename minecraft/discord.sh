#!/bin/bash
# Messages Discord des scripts, publiés par Palma'Bot (à inclure avec « . », depuis ~/minecraft). Plus aucun webhook : une seule identité partout.
DISCORD_API=https://discord.com/api/v10
VERT=5763719; ROUGE=15548997; ORANGE=16753920; BLEU=5814783
REGLAGES_BOT=bot-etat/reglages-bot.json   # page « Bot Discord » du panel
message_actif() { [ "$(jq -r --arg k "$1" '.messages[$k]' $REGLAGES_BOT 2>/dev/null)" != false ]; } # $1 = nom du réglage (bot/reglages.js)
salon_id() { # salon choisi dans le panel, sinon celui d'origine
  local s; s=$(jq -r --arg k "${1,,}" '.salons[$k] // empty' $REGLAGES_BOT 2>/dev/null); [[ $s =~ ^[0-9]{15,22}$ ]] && { echo "$s"; return; }
  case "$1" in ANNONCE) echo 1585344152105918547 ;; COMMANDES) echo 1585344347279327393 ;; CHANGELOG) echo 1585137481807044679 ;; *) grep -m1 '^DISCORD_SALON=' .env | cut -d= -f2- ;; esac
} # mêmes salons que docker-compose.yml
discord_appel() { # $1 = méthode, $2 = chemin ; corps JSON sur l'entrée. Le jeton passe par un fichier, jamais dans la liste des processus.
  curl -sf -m 10 --retry 3 -X "$1" -H @<(printf 'Authorization: Bot %s\n' "$(grep -m1 '^DISCORD_BOT_TOKEN=' .env | cut -d= -f2-)") \
    -H 'Content-Type: application/json' -H 'User-Agent: DiscordBot (https://palma.gldigital.be, 1)' -d @- "$DISCORD_API/$2"
}
discord_embed() { # $1 = texte, $2 = couleur, $3 = salon (ANNONCE, COMMANDES ou DISCUSSION), $4 = message à modifier (facultatif). Affiche le numéro du message.
  local ou; ou="channels/$(salon_id "$3")/messages"
  jq -nc --arg t "${1:0:3900}" --argjson c "${2:-$BLEU}" '{embeds:[{description:$t,color:$c}],allowed_mentions:{parse:[]}}' \
    | discord_appel "$([ -n "${4:-}" ] && echo PATCH || echo POST)" "$ou${4:+/$4}" | jq -r '.id // empty'
}
