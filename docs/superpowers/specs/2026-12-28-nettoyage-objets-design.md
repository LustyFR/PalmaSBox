# Nettoyer les objets au sol depuis le panel

Approuvé par Lusty le 2026-12-28.

- **But** : lancer à la demande le nettoyage qui existait déjà en automatique (500 objets), avec la même alerte en jeu.
- **Panel** : bouton dans Commandes, section Monde, admins seulement, avec confirmation.
- **Jeu** : alerte au-dessus de la barre d'objets à 60 s puis les 10 dernières secondes, jamais dans le chat. Tous les mondes, zones chargées. Ce qui est jeté après l'alerte reste.
- **Un seul à la fois** : si un nettoyage est annoncé, le panel le dit et n'en lance pas un second.
- **Historique** : qui l'a lancé, puis combien d'objets supprimés.
- **Approches** : déclencher le nettoyage existant (retenu) ; `kill @e[type=item]` depuis le panel (écarté : efface aussi ce qui vient d'être jeté et peut croiser l'automatique).
- **Mise en ligne** : bot tout de suite, script du jeu au redémarrage de 5 h. Entre les deux, le panel répond que c'est disponible après le redémarrage.
