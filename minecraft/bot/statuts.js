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
let reste = [];
export function phraseSuivante() {
  if (!reste.length) reste = PHRASES.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return reste.pop();
}
