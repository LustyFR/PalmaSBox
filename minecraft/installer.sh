#!/bin/bash
# Installe Docker + pare-feu et lance le serveur Minecraft. Usage : bash installer.sh "Joueur1,Joueur2,Joueur3" "Admin1"
set -euo pipefail
JOUEURS="$1"; ADMINS="$2"

if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

sudo apt-get install -y ufw >/dev/null
sudo ufw allow OpenSSH
sudo ufw allow 25565/tcp
sudo ufw --force enable

cd ~/minecraft
if [ ! -f .env ]; then
  printf 'JOUEURS=%s\nADMINS=%s\nRCON_PASSWORD=%s\n' "$JOUEURS" "$ADMINS" "$(openssl rand -hex 16)" > .env
  chmod 600 .env
fi
sudo docker compose up -d
