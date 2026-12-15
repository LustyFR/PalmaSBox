#!/bin/bash
# Demande le jeton du bot Discord sans l'afficher, l'enregistre dans .env et relance le bot.
cd ~/minecraft
read -rsp "Colle le jeton du bot (onglet Bot > Reset Token), puis Entrée : " t; echo
t=$(tr -d '[:space:]' <<<"$t")
if [[ ! $t =~ ^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$ ]]; then
  echo "Ce n'est pas un jeton de bot (il doit contenir deux points). Rien n'a été changé."; exit 1
fi
sed -i "s|^DISCORD_BOT_TOKEN=.*|DISCORD_BOT_TOKEN=$t|" .env
sudo docker compose up -d bot >/dev/null 2>&1
sleep 6; sudo docker logs --tail 3 mc-bot
