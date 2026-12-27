#!/bin/bash
# Compile Palma Tchat (mod des joueurs) dans $2. $1 = dossier « libraries » d'un jeu NeoForge 21.1 installé (…/Minecraft/Install/libraries). Il faut Docker.
set -e
cd "$(dirname "$0")"; mkdir -p "$2"
win() { cygpath -w "$1" 2>/dev/null || realpath "$1"; }
MSYS_NO_PATHCONV=1 docker run --rm --entrypoint bash -v "$(win .):/mod:ro" -v "$(win "$1"):/biblio:ro" -v "$(win "$2"):/sortie" eclipse-temurin:21-jdk -c '
  set -e; cd /biblio; NEO=$(ls -d net/neoforged/neoforge/21.1.* | sort -V | tail -1)
  CP=$(ls $NEO/*-client.jar $NEO/*-universal.jar net/minecraft/client/1.21.1-*/*-srg.jar | paste -sd:):$(find . -name "*.jar" ! -path "./net/minecraft/*" ! -path "./net/neoforged/neoforge/*" ! -path "*1.20.1*" | sort -rV | paste -sd:)
  mkdir /c; javac --release 21 -proc:none -encoding UTF-8 -cp "$CP" -d /c $(find /mod/src -name "*.java")
  jar cf /sortie/palma-tchat-1.0.0.jar -C /c . -C /mod/ressources .'
ls -l "$2"
