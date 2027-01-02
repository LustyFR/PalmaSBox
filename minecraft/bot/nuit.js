// Quand Lusty n'est pas connecté : habitants protégés, pour que sa colonie MineColonies (gardée chargée) travaille sans pertes, même si d'autres jouent.
// Quand personne ne joue : jour permanent en plus. Avant le soir, l'heure revient au matin du même jour : le compte des jours n'avance pas (humeur, raids et saisons en dépendent).
// Dès que Lusty est là, la protection s'éteint seule (45 s au plus). Dès qu'un joueur est là, les nuits redeviennent normales.
export const SOIR = 11500, MATIN = 200, MAIRE = 'LustyFR';
const PNJ = ['minecolonies:citizen', 'minecolonies:visitor'];

export async function serveurVide(rcon) {
  const l = (await rcon('list')).match(/There are (\d+) of a max/);
  if (!l) return false; // jeu injoignable
  const vide = !+l[1];
  if (!vide && !/Test failed/.test(await rcon(`execute if entity ${MAIRE}`))) return false; // Lusty joue (ou réponse illisible) : rien à faire
  for (const p of PNJ) await rcon(`execute in minecraft:overworld run effect give @e[type=${p}] minecraft:resistance 45 4 true`); // niveau 5 : aucun dégât
  if (!vide) return false;
  const t = (await rcon('time query daytime')).match(/The time is (\d+)/);
  if (!t || +t[1] < SOIR) return true;
  const j = (await rcon('time query day')).match(/The time is (\d+)/);
  if (j) await rcon(`execute in minecraft:overworld run time set ${j[1] * 24000 + MATIN}`);
  return true;
}
