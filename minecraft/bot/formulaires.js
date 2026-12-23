// Formulaires Discord : une commande avec quelque chose à remplir ouvre une fenêtre, avec des listes quand le choix est connu.
// Le formulaire validé redevient une commande normale, traitée par executer() (index.js), qui revérifie les droits.
import { ModalBuilder, LabelBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, MessageFlags } from 'discord.js';

const court = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
const etiquette = (nom, aide) => { const l = new LabelBuilder().setLabel(nom); return aide ? l.setDescription(court(aide, 100)) : l; };
const texte = (id, nom, { aide, exemple, requis = true, max = 200, long = false } = {}) => {
  const c = new TextInputBuilder().setCustomId(id).setStyle(long ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(requis).setMaxLength(max);
  if (exemple) c.setPlaceholder(exemple);
  return etiquette(nom, aide).setTextInputComponent(c);
};
const liste = (id, nom, choix, { aide, vide = 'Choisis dans la liste', requis = true } = {}) => // Discord : 25 choix au plus
  etiquette(nom, aide).setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(vide).setRequired(requis).setMinValues(requis ? 1 : 0).setMaxValues(1)
    .addOptions(choix.slice(0, 25).map(c => typeof c === 'string' ? { label: c, value: c } : c)));
const fenetre = (titre, ...champs) => new ModalBuilder().setTitle(titre).addLabelComponents(...champs);
const RAISON = texte('raison', 'Raison', { aide: 'Affichée au joueur. Facultatif.', requis: false, max: 150, exemple: 'ex. Vol dans une base' });
const pseudoLibre = (nom, aide, requis) => texte('autre', nom, { aide, requis, max: 16, exemple: 'Pseudo Minecraft exact' });

// Chaque formulaire renvoie une fenêtre, ou une phrase quand il n'y a rien à choisir.
// sources : { connectes, connus, bannis, autorises } : fonctions qui donnent une liste de pseudos
export const FORMULAIRES = {
  whitelist: async s => fenetre('📋 Liste blanche',
    liste('sous', 'Que veux-tu faire ?', [
      { label: 'Ajouter un joueur', value: 'ajouter', emoji: '➕', default: true },
      { label: 'Retirer un joueur', value: 'retirer', emoji: '➖' },
      { label: 'Voir la liste', value: 'liste', emoji: '👀' }]),
    pseudoLibre('Joueur', `Dans la liste : ${(await s.autorises()).join(', ') || 'personne'}`, false)),
  annonce: async () => fenetre('📢 Annonce en jeu', texte('texte', 'Texte de l\'annonce', { aide: 'Affiché à l\'écran et dans le chat de tous les joueurs.', long: true, exemple: 'ex. Événement au spawn dans 10 minutes !' })),
  commande: async () => fenetre('⌨️ Commande de console', texte('texte', 'Commande', { aide: 'Avec ou sans / au début. La réponse n\'est visible que par toi.', max: 1000, exemple: 'ex. time set day' })),
  maj: async () => fenetre('🔄 Mettre à jour le modpack', texte('lien', 'Lien du pack serveur', { aide: 'WeTransfer ou GitHub. Laisse vide pour prendre la dernière version CurseForge.', requis: false, max: 480, exemple: 'https://we.tl/…' })),
  kick: async s => { const l = await s.connectes(); return l.length ? fenetre('👢 Expulser un joueur', liste('pseudo', 'Joueur connecté', l), RAISON) : '😴 Personne n\'est connecté.'; },
  ban: async s => { const l = await s.connus(); return fenetre('🔨 Bannir un joueur', ...(l.length ? [liste('pseudo', 'Joueur', l, { requis: false })] : []), pseudoLibre(l.length ? 'Ou un autre pseudo' : 'Joueur', l.length ? 'Seulement s\'il n\'est pas dans la liste.' : null, !l.length), RAISON); },
  deban: async s => { const l = await s.bannis(); return l.length ? fenetre('✅ Débannir un joueur', liste('pseudo', 'Joueur banni', l), ...(l.length > 25 ? [pseudoLibre('Ou un autre pseudo', 'La liste montre 25 joueurs au plus.', false)] : [])) : '👍 Personne n\'est banni.'; },
  stats: async s => { const l = await s.connus(); return fenetre('📊 Statistiques',
    liste('pseudo', 'De qui ?', [{ label: 'Tout le monde (classement)', value: '*', emoji: '🏆', default: true }, ...l.slice(0, 24)]),
    ...(l.length > 24 ? [pseudoLibre('Ou un autre pseudo', 'La liste montre 24 joueurs au plus.', false)] : [])); },
};

export async function ouvrir(i, sources) {
  const f = await FORMULAIRES[i.commandName](sources);
  if (typeof f === 'string') return i.reply({ content: f, flags: MessageFlags.Ephemeral });
  return i.showModal(f.setCustomId(`form:${i.commandName}`));
}

// Fenêtre validée → commande pour executer(). Lève une erreur claire s'il manque quelque chose.
export function lire(i) {
  const commandName = i.customId.slice(5), v = {};
  for (const [id, c] of i.fields.fields) v[id] = (c.values ? c.values[0] : c.value)?.trim() || null;
  if (v.autre) v.pseudo = v.autre;
  if (v.pseudo === '*') v.pseudo = null;
  if (commandName === 'whitelist' && v.sous === 'liste') v.pseudo = null;
  if (!v.pseudo && (['kick', 'ban', 'deban'].includes(commandName) || (commandName === 'whitelist' && v.sous !== 'liste'))) throw new Error('indique le pseudo du joueur.');
  if (['annonce', 'commande'].includes(commandName) && !v.texte) throw new Error('le texte est vide.');
  return { commandName, user: i.user, member: i.member, memberPermissions: i.memberPermissions,
    options: { getString: k => v[k] ?? null, getSubcommand: () => v.sous },
    deferReply: o => i.deferReply(o), reply: o => i.reply(o), editReply: o => i.editReply(o) };
}
