#!/bin/bash
# Demande le « Client Secret » de l'application Discord sans l'afficher, l'enregistre dans .env et relance le bot (panel web).
cd ~/minecraft
read -rsp "Colle le Client Secret (onglet OAuth2 > Reset Secret), puis Entrée : " t; echo
t=$(tr -d '[:space:]' <<<"$t")
if [[ ! $t =~ ^[A-Za-z0-9_-]{32}$ ]]; then echo "Ce n'est pas un Client Secret (32 caractères). Rien n'a été changé."; exit 1; fi
sed -i '/^DISCORD_CLIENT_SECRET=/d' .env; [ -n "$(tail -c1 .env)" ] && echo >> .env
echo "DISCORD_CLIENT_SECRET=$t" >> .env
sudo docker compose up -d --no-deps bot >/dev/null 2>&1
sleep 6; sudo docker logs --tail 6 mc-bot
