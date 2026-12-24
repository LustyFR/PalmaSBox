#!/bin/bash
# Compile le mod dans ../mods-reglages/. $1 = dossier « libraries » d'un serveur NeoForge 21.1 (copie de data/libraries du VPS). Il faut Docker.
set -e
cd "$(dirname "$0")"; mkdir -p ../mods-reglages
win() { cygpath -w "$1" 2>/dev/null || realpath "$1"; }
MSYS_NO_PATHCONV=1 docker run --rm --entrypoint bash -v "$(win .):/mod:ro" -v "$(win "$1"):/biblio:ro" -v "$(win ../mods-reglages):/sortie" eclipse-temurin:21-jdk -c '
  set -e
  CP=$(find /biblio -name "*.jar" ! -name "*-slim.jar" ! -name "*-extra.jar" ! -name "*-unpacked.jar" ! -name "server-1.21.1.jar" | sort | paste -sd:)
  mkdir /c; javac --release 21 -proc:none -encoding UTF-8 -cp "$(find /biblio -name "neoforge-*-server.jar"):$CP" -d /c $(find /mod/src -name "*.java")
  jar cf /sortie/palma-presences-1.0.0.jar -C /c . -C /mod/ressources .'
ls -l ../mods-reglages
