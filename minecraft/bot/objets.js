// Nettoyage des objets au sol lancé depuis le panel. Le script du jeu (palma_quotidien.js) prévient les joueurs, puis supprime ; il donne lui-même son délai.
const refus = t => { throw Object.assign(new Error(t), { code: 409 }); };
export async function nettoyerObjets(rcon) {
  const r = await rcon('nettoyerobjets').catch(() => refus('Le serveur Minecraft ne répond pas.')), m = r.match(/\[Objets\] (lance|deja|vide|panne) ?(\d+)?(?: (\d+))?/);
  if (!m) refus(/unknown or incomplete command/i.test(r) ? 'Nettoyage disponible après le prochain redémarrage du serveur.' : 'Réponse inattendue du serveur, nettoyage non confirmé.');
  if (m[1] === 'deja') refus(`Un nettoyage est déjà annoncé, suppression dans ${m[2]} s.`);
  if (m[1] === 'vide') refus('Aucun objet au sol dans les zones chargées.');
  if (m[1] === 'panne') refus('Le nettoyage s\'est arrêté après une erreur. Il repartira au prochain redémarrage.');
  return `Nettoyage annoncé en jeu, suppression dans ${m[3] ?? 60} s. Objets au sol en ce moment : ${m[2]}.`; // 60 : script d'avant le 2027-01-02, encore en jeu jusqu'au redémarrage
}
