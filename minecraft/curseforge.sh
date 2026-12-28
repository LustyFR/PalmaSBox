#!/bin/bash
# Fonctions CurseForge partagées par maj-palma.sh et planning.sh (à inclure avec « . », depuis ~/minecraft).
# API publique du site, sans clé (non documentée : si elle change, il reste maj-palma.sh avec un lien, à la main).
# Dans .env : CURSEFORGE_ID = numéro du projet Palma ; PACK_FICHIER et PACK_SERVEUR = numéros du fichier et du pack serveur installés (remplis tout seuls).
CF_API=https://www.curseforge.com/api/v1/mods
CF_UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"

env_lire() { grep -m1 "^$1=" .env | cut -d= -f2-; }
env_ecrire() { if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else echo "$1=$2" >> .env; fi; }
cf_lire() { curl -sfL -m 30 --retry 2 -A "$CF_UA" "$CF_API/$1"; }

cf_versions() { # fichiers publiés du projet $1, du plus récent au plus ancien : [{id, nom, version}]
  cf_lire "$1/files?pageIndex=0&pageSize=20&sort=dateCreated&sortDescending=true" | jq -ce '[.data[] | select(.status == 4) | {id, nom: .displayName,
    version: ((.displayName + " " + .fileName) | (capture("(?<v>[0-9]+([.][0-9]+)+[0-9A-Za-z.-]*)").v // "") | sub("[.]zip$"; ""))}
    | if .version == "" then .version = (.nom | gsub("[^A-Za-z0-9. -]"; "")) else . end] | sort_by(-.id)'
}
cf_deja() { # vrai si la version $2 (fichier $1) est déjà installée, ou plus ancienne que l'installée (jamais de retour en arrière)
  local i; i=$(env_lire PACK_VERSION)
  [ "$1" = "$(env_lire PACK_FICHIER)" ] || [ "$2" = "$i" ] && return 0
  [[ $2 =~ ^[0-9]+\. && $i =~ ^[0-9]+\. ]] && [ "$(printf '%s\n' "$2" "$i" | sort -V | tail -1)" = "$i" ]
}
cf_a_jour() { # vrai si le serveur a déjà la version $1 avec le pack serveur $2. Même version mais pack serveur renvoyé (corrigé) sur CurseForge = pas à jour. Jamais de retour en arrière.
  local s; cf_deja - "$1" || return 1
  s=$(env_lire PACK_SERVEUR); [ "$1" != "$(env_lire PACK_VERSION)" ] || [ -z "$s" ] || [ "$2" = "$s" ]
}
cf_serveur() { # numéro du pack serveur (le plus récent) lié au fichier $2 du projet $1
  cf_lire "$1/files/$2/additional-files" | jq -r '[.data[] | select(.status == 4 and (.fileName | test("server"; "i"))) | .id] | max // empty'
}
cf_notes() { # notes de version du fichier $2, du HTML vers le format Discord
  cf_lire "$1/files/$2/change-log" | jq -r '.changelogBody // empty' | perl -0777 -CS -pe '
    s/[\r\n]+/ /g; s/<(script|style)\b.*?<\/\1>//gis; s/<a\b[^>]*href="(https:[^"\s]+)"[^>]*>(.*?)<\/a>/[$2]($1)/gis;
    s/<h[1-6][^>]*>\s*(.*?)\s*<\/h[1-6]>/\n**$1**\n/gis; s/<li[^>]*>\s*(<p>)?/\n- /gi; s/<\/?(strong|b)>/**/gi; s/<\/?(em|i)>/*/gi;
    s/<br\s*\/?>|<\/p>|<\/[uo]l>|<\/div>/\n/gi; s/<[^>]+>//g;
    s/&nbsp;/ /g; s/&lt;/</g; s/&gt;/>/g; s/&quot;/"/g; s/&#39;|&rsquo;/\x27/g; s/&amp;/&/g;
    s/\*{4,}/**/g; s/[ \t]+\n/\n/g; s/\n[ \t]+/\n/g; s/\n{3,}/\n\n/g; s/^\s+|\s+$//g'
}
