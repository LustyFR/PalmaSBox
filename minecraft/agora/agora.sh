#!/bin/bash
# Terrain de la cité grecque (équipe Agora) : X 1100 à 1399, Z -3760 à -3441. À lancer sur le VPS, une étape à la fois.
#   preparer   sauvegarde gardée à part, pose le datapack, redémarre en prévenant les joueurs
#   phare      ÉTAPE 1 : aperçu (30 s) puis terrain du phare. S'arrêter là et regarder le résultat en jeu.
#   terrain | rues | decor   ÉTAPES 2, 3, 4 (chaque commande attend la fin de la précédente)
#   retirer    enlève le datapack (pris en compte au prochain redémarrage), le terrain reste
B=${BASE:-/home/debian/minecraft}; ICI=$(cd "$(dirname "$0")" && pwd); ZIP=agora_datapack.zip
SHA=490e2025b4a52fa411e51a589f91d7597bc9e4b70dc47a8c53b2829f1f105138
stop() { echo "ARRÊT : $1"; exit 1; }
r() { docker exec mc rcon-cli "$1" 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g'; }

# Le datapack garde ses chunks chargés pendant le travail et les libère à la fin : on suit le premier.
etat() { r "execute in minecraft:overworld run forceload query $1" | grep -oE "is (not )?marked" | head -1; }
lancer() { # lancer <terrain|rues|decor> <zone>
  local c e="" i; c=$(unzip -p "$ICI/$ZIP" "data/agora/function/$1/$2.mcfunction" | tr -d '\r' | sed -nE 's/.*forceload add (-?[0-9]+ -?[0-9]+)$/\1/p' | head -1)
  [ -n "$c" ] || stop "$1/$2 introuvable dans le datapack."
  [ "$(etat "$c")" = "is not marked" ] || stop "$1/$2 : zone déjà en cours de travail, ou serveur injoignable."
  echo "$(date +%T) $1/$2…"; r "function agora:$1/$2" >/dev/null
  for i in 1 2 3; do e=$(etat "$c"); [ "$e" = "is marked" ] && break; sleep 0.3; done
  [ "$e" = "is marked" ] || stop "$1/$2 n'a pas démarré (datapack absent, ou terrain déjà fait donc verrouillé)."
  for i in $(seq 1 150); do [ "$(etat "$c")" = "is not marked" ] && { echo "$(date +%T) $1/$2 terminé"; sleep 2; return; }; sleep 2; done
  stop "$1/$2 pas fini après 5 minutes. Ne rien relancer, regarder les journaux."
}
ZONES="port anse quartier_port grand_temple sanctuaire marche quartier_haut theatre vignes stade thermes"

case "$1" in
  preparer)
    echo "$SHA  $ICI/$ZIP" | sha256sum -c --quiet || stop "le datapack n'est pas celui qui a été contrôlé."
    [ "$(df --output=avail -BG "$B" | tail -1 | tr -dc 0-9)" -ge 20 ] || stop "moins de 20 Go libres."
    avant=$(ls "$B/sauvegardes" | grep '^world-.*\.tar\.gz$' | sort | tail -1)
    echo "Sauvegarde (environ 5 min)…"; docker exec mc-sauvegardes backup now >/dev/null 2>&1   # le code 1 « Dat files changed » est normal
    s=$(ls "$B/sauvegardes" | grep '^world-.*\.tar\.gz$' | sort | tail -1)
    [ -n "$s" ] && [ "$s" != "$avant" ] || stop "aucune nouvelle sauvegarde."
    gzip -t "$B/sauvegardes/$s" || stop "sauvegarde $s abîmée."
    # Copie hors du dossier nettoyé tous les 2 jours (lien : pas de place en plus tant que l'original existe)
    mkdir -p "$B/sauvegarde-avant-agora" && ln -f "$B/sauvegardes/$s" "$B/sauvegarde-avant-agora/$s" || stop "copie à part impossible."
    echo "Sauvegarde gardée : $B/sauvegarde-avant-agora/$s"
    install -o 1000 -g 1000 -m 644 "$ICI/$ZIP" "$B/data/world/datapacks/$ZIP" || stop "datapack non posé."
    echo "Redémarrage (les joueurs sont prévenus 5 min avant)…"; systemctl start minecraft-planning@redemarrage.service
    r "datapack list enabled" | grep -q "$ZIP" && echo "Prêt : datapack actif." || stop "datapack pas actif après le redémarrage." ;;
  phare)
    r "function agora:apercu/phare" >/dev/null; echo "Aperçu affiché 30 s sur place…"; sleep 32
    lancer terrain phare; echo "Regarder le résultat en jeu AVANT de continuer." ;;
  terrain) for z in $ZONES nature; do lancer terrain "$z"; done; echo "Étape terrain finie." ;;
  rues|decor) for z in phare $ZONES; do lancer "$1" "$z"; done; echo "Étape $1 finie." ;;
  retirer) rm -f "$B/data/world/datapacks/$ZIP"; echo "Datapack retiré, effectif au prochain redémarrage." ;;
  *) sed -n '2,7p' "$0"; exit 1 ;;
esac
