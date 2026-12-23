# Panel web du serveur Minecraft Palma (palma.gldigital.be)

**But** : suivre et gérer tout le serveur en ligne, y compris au téléphone. **Accès** : admins (Lusty et Nehtars, tout) et joueurs du Discord (lecture seule : leur profil, serveur, quêtes, classements ; demandé ensuite le 2026-12-23).

**Pages** : Accueil, Mon profil, Membres et fiches, Quêtes, Statistiques, Historique ; admins en plus : Commandes, Sauvegardes, Console.
**Actions** : whitelist, op, expulser, bannir, annonce, sauvegarder, redémarrer, mettre à jour le pack, commande. Confirmation pour les actions sensibles, chaque action est notée avec son auteur.
**Thème** : logo Palma, bleu nuit, lagon, coucher de soleil, or, crème.
**Non** : carte web, gestion de fichiers, affichage des adresses IP, mots de passe.

**Approches** : 1) module dans le bot existant (**choisi** : une seule file RCON, mêmes actions que Discord, quelques Mo) ; 2) conteneur séparé (réponses RCON mélangées avec celles du bot, plus de mémoire) ; 3) panel tout fait type Pterodactyl (trop lourd pour ce VPS).

**Sécurité** : OAuth Discord (`identify`), liste d'identifiants autorisés vérifiée à chaque requête, cookie `__Host-` HttpOnly/Secure, contrôle de l'origine sur chaque action, CSP stricte, aucun secret côté navigateur.
**Données** : `bot-etat/historique.jsonl` (lu dans les journaux du serveur), `bot-etat/mesures.jsonl` (toutes les 5 min, 30 jours).
