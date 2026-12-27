// Ménage des salons « commandes » et « annonces » : seuls les messages du bot, scripts compris (discord.sh, même compte).
// Jamais touchés : messages des joueurs, message épinglé, message avec un fichier, texte écrit à la main, annonces des admins, fiche du serveur.
const JOUR = 864e5;
const TYPES = [ // [début du texte, famille, durée de vie] ; un message plus récent de la même famille remplace l'ancien
  [/^(💾 \*\*Sauvegarde réussie|❌ \*\*Sauvegarde échouée)/u, 'sauvegarde', Infinity],
  [/^(✅ \*\*Serveur à jour|↩️ \*\*Mise à jour ratée|🔴 \*\*Mise à jour ratée|🆕 Palma .* disponible)/u, 'version', Infinity],
  [/^📜 \*\*Patch note/u, 'notes', Infinity],
  [/^(⬇️ \*\*Mise à jour|💾 Sauvegarde faite|🔄 Pack|👍 Le serveur est déjà|❌ \*\*Mise à jour annulée|⚠️ Le serveur ne démarre pas)/u, 'etape', JOUR], // effacée aussi dès que la mise à jour est finie
  [/^🗺️/u, 'carte', JOUR],
];
/** Messages à effacer. m = { id, t, texte, epingle, fichiers, reponse (à une commande), encadre (envoyé par le bot en encadré), systeme } */
export function aEffacer(messages, { commandes, maintenant = Date.now() }) {
  const vus = new Set(), fin = [];
  for (const m of [...messages].sort((a, b) => b.t - a.t)) { // du plus récent au plus ancien
    if (m.epingle || m.fichiers) continue;
    const vieux = maintenant - m.t > JOUR;
    const [, famille, duree] = m.reponse || m.systeme ? [] : TYPES.find(([re]) => re.test(m.texte)) ?? [];
    if (!famille) { if (vieux && commandes && (m.reponse || m.systeme || m.encadre)) fin.push(m.id); continue; }
    const remplace = famille === 'etape' ? vus.has('version') : vus.has(famille);
    if (remplace || maintenant - m.t > duree) fin.push(m.id);
    vus.add(famille);
  }
  return fin;
}
const lire = m => ({ id: m.id, t: m.createdTimestamp, texte: [m.content, m.embeds[0]?.title, m.embeds[0]?.description].filter(Boolean).join(' ').trim(),
  epingle: m.pinned, fichiers: m.attachments.size, reponse: !!m.interactionMetadata, encadre: !m.content && m.embeds.length > 0, systeme: m.system });
export async function menage(salon, moi, commandes) {
  const l = [...(await salon.messages.fetch({ limit: 100, cache: false })).values()].filter(m => m.author.id === moi);
  const ids = aEffacer(l.map(lire), { commandes });
  for (const id of ids) await salon.messages.delete(id).catch(e => { if (e.code !== 10008) throw e; }); // 10008 = déjà effacé
  if (ids.length) console.log(`Ménage : ${ids.length} message(s) effacé(s) dans #${salon.name}`);
}
