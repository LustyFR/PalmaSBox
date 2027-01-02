// Phrases affichées sous le nom du bot sur Discord : une par minute, mélangées, sans répétition avant la fin de la liste.
export const PHRASES = [
  '👀 Surveille les joueurs', '🧱 Compte les blocs un par un', '🐑 Compte les moutons', '💥 Garde un œil sur les creepers', '📦 Range les coffres',
  '⛏️ Cherche des diamants', '🌾 Arrose les champs', '🔥 Rallume les torches', '🧟 Éloigne les zombies', '🛏️ Vérifie que tout le monde dort',
  '🏝️ Balaie la plage de Palma', '🗼 Allume le phare', '🌴 Secoue les cocotiers', '🪙 Recompte les Palmes', '🛒 Remplit la boutique',
  '📜 Relit le livre de quêtes', '⚙️ Huile les engrenages de Create', '⚡ Branche les câbles', '🐝 Discute avec les abeilles', '🔮 Révise ses sorts',
  '🐉 Nourrit le dragon', '🌋 Mesure la lave', '🕳️ Rebouche les trous de creeper', '🪦 Fleurit les tombes', '🗺️ Dessine la carte',
  '🎣 Pêche depuis le ponton', '🚀 Prépare la fusée', '💾 Veille sur les sauvegardes', '🥕 Négocie avec les villageois', '🧭 Cherche le nord',
  '🏆 Met à jour les classements', '🐔 Court après une poule',
];
// Fêtes, toutes seules chaque année (mêmes dates que palma_noel.js, fuseau du conteneur) : Noël du 1er au 26 décembre (rien dans le jeu), Nouvel An du 27 décembre au 1er janvier
export function fete(d = new Date()) {
  const mois = d.getMonth() + 1, jour = d.getDate();
  if (mois === 12 && jour <= 26) return { noel: true, code: 'noel', signe: '❄️', couleur: 0xc8323c, titre: jour === 24 ? 'Joyeux réveillon' : jour === 25 ? 'Joyeux Noël' : 'Joyeuses fêtes' };
  if (mois === 12) return { noel: false, code: 'an', signe: '🎆', couleur: 0x9b6bff, titre: `${jour === 31 ? 'Bonne année' : 'Bientôt'} ${d.getFullYear() + 1}` };
  if (mois === 1 && jour === 1) return { noel: false, code: 'an', signe: '🎆', couleur: 0x9b6bff, titre: `Bonne année ${d.getFullYear()}` };
  return null;
}
const PHRASES_NOEL = [
  '🎄 Décore le sapin du spawn', '🎁 Emballe les coffres', '❄️ Pellette la neige de Palma', '⛄ Construit un golem de neige', '🦌 Attelle les rennes',
  '🍪 Laisse des cookies au Père Noël', '🔔 Accorde les clochettes', '🧦 Accroche les chaussettes', '☕ Prépare le chocolat chaud', '🎅 Vérifie la liste des joueurs sages',
  '🌟 Pose l\'étoile sur le phare', '🐑 Tricote des pulls en laine',
];
const PHRASES_NOUVEL_AN = [
  '🎆 Prépare le feu d\'artifice', '🧨 Cache les fusées des creepers', '🥂 Met le jus de pomme au frais', '🎉 Gonfle les ballons', '🕛 Surveille l\'horloge',
  '📝 Écrit ses bonnes résolutions', '🪩 Accroche la boule à facettes', '🎶 Répète le décompte', '✨ Distribue des paillettes', '💎 Souhaite santé, bonheur et diamants',
];
let reste = [], saison = null, choisies = null;
export function choisirPhrases(l) { choisies = l; reste = []; } // liste du panel, ou null pour celles d'origine
export function phraseSuivante() {
  const f = fete(), s = f ? f.titre : '';
  if (s !== saison) { saison = s; reste = []; } // la fête change : on n'attend pas la fin de la liste
  const theme = !f ? [] : f.noel ? PHRASES_NOEL : PHRASES_NOUVEL_AN;
  if (!reste.length) reste = [...theme, ...theme, ...(choisies ?? PHRASES)].map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return reste.pop();
}
