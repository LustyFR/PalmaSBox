// Nouveautés du panel, affichées une fois par compte à l'ouverture (et par le lien « Nouveautés » en bas de page).
// À compléter à chaque changement du panel : la plus récente en premier, un id jamais réutilisé. admin: true = montré aux admins seulement.
import fs from 'node:fs/promises';
export const NOUVEAUTES = [
  { id: '2027-01-02-icones', date: '2027-01-02', points: [
    { titre: 'Icônes et couleurs', texte: 'Chaque page a sa couleur, et les titres comme les boutons ont leur icône.' },
    { titre: 'Performances par monde', texte: 'Le signe vert, orange ou rouge est de retour devant chaque monde.', admin: true },
  ] },
  { id: '2027-01-02-menu', date: '2027-01-02', points: [
    { titre: 'Menu en jeu', texte: 'Appuie sur Maj + F dans le jeu, ou tape /palma, dès son prochain redémarrage : toutes les commandes se lancent d\'un clic.' },
    { titre: 'Passer la nuit', texte: 'En jeu, un vote Oui ou Non remplace le lit. Il se lance depuis /palma ou avec /votejour.' },
    { titre: 'Menu des admins', texte: 'En mode /admin, /palma montre les commandes des admins. Le vote de la nuit se lance aussi depuis Commandes.', admin: true },
  ] },
  { id: '2027-01-02', date: '2027-01-02', points: [
    { titre: 'Nouveautés du panel', texte: 'Cette fenêtre présente ce qui change, une seule fois après chaque mise à jour. Pour la relire : « Nouveautés », en bas de page.' },
    { titre: 'Pages toujours à jour', texte: 'Les pages s\'actualisent toutes seules, toutes les 15 secondes à 1 minute, sauf pendant que tu écris.' },
    { titre: 'Vrais noms des objets', texte: 'Inventaires, statistiques, quêtes et missions affichent le nom des objets et des créatures, en français quand il existe.' },
    { titre: 'Donner un objet', texte: 'Cherche l\'objet par son nom, plus besoin de connaître son identifiant.', admin: true },
    { titre: 'Arrêter et démarrer', texte: 'Le serveur peut être fermé depuis l\'accueil ou les commandes. Il reste fermé jusqu\'à ce que tu le démarres, ou jusqu\'à une mise à jour du modpack.', admin: true },
    { titre: 'Verrouiller le serveur', texte: 'Coche les joueurs qui peuvent entrer pendant un test. Les autres sont expulsés et refusés jusqu\'au déverrouillage.', admin: true },
    { titre: 'Page Crashs', texte: 'Chaque crash avec le mod suspect, et un bouton pour copier le tout dans Claude Code.', admin: true },
    { titre: 'Bot Discord', texte: 'Les salons, les messages envoyés, les alertes et les phrases du bot se règlent dans une page du panel.', admin: true },
    { titre: 'Nouveau monde', texte: 'Dans la page Monde : repartir de zéro, en gardant l\'ancien monde de côté pour y revenir.', admin: true },
    { titre: 'Performances', texte: 'Processeur, mémoire, disque, fluidité et gels, suivis sur 24 heures, 7 jours ou 30 jours.', admin: true },
    { titre: 'Règles du jeu', texte: 'Toutes les règles, mods compris, se changent dans une page du panel, sans entrer dans le jeu.', admin: true },
    { titre: 'Forcer une mise à jour', texte: 'Une version CurseForge n\'est pas détectée ? Colle son lien dans Commandes.', admin: true },
    { titre: 'Sauvegardes', texte: 'Chaque sauvegarde se télécharge ou se restaure depuis le panel. Le monde du moment est mis de côté avant.', admin: true },
    { titre: 'Commandes mieux rangées', texte: 'Une recherche en haut de la page, des groupes plus clairs, et les joueurs se choisissent dans une liste.', admin: true },
    { titre: 'Objets au sol', texte: 'Le compte à rebours avant le nettoyage passe de 60 à 10 secondes, dès le prochain redémarrage du jeu.' },
  ] },
];

export class Nouveautes {
  constructor({ etat = '/etat', liste = NOUVEAUTES } = {}) { Object.assign(this, { fichier: `${etat}/nouveautes-vues.json`, liste, vues: {} }); }
  async charger() { try { this.vues = JSON.parse(await fs.readFile(this.fichier, 'utf8')); } catch {} }
  lire(id, admin) { // neuves : pas encore vues par ce compte (première visite : la dernière seulement)
    const l = this.liste.map(n => ({ ...n, points: n.points.filter(p => admin || !p.admin).map(({ titre, texte }) => ({ titre, texte })) })).filter(n => n.points.length);
    const rang = l.findIndex(n => n.id === this.vues[id]);
    return { liste: l.slice(0, 10), neuves: !l.length ? 0 : rang < 0 ? 1 : rang };
  }
  async vu(id, admin) {
    const n = this.lire(id, admin).liste[0]; if (!n || this.vues[id] === n.id) return;
    this.vues[id] = n.id; await fs.writeFile(this.fichier + '.tmp', JSON.stringify(this.vues)); await fs.rename(this.fichier + '.tmp', this.fichier);
  }
}
