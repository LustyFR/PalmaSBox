// « Préviens-moi » : message privé Discord quand un ami arrive en jeu. Choix gardés dans bot-etat/alertes.json : { compte Discord : [pseudos] }.
import fs from 'node:fs/promises';
import { ActionRowBuilder, StringSelectMenuBuilder, MessageFlags } from 'discord.js';
const REPOS = 15 * 6e4; // une déconnexion de quelques minutes ne renvoie pas de message

export class Alertes {
  constructor({ etat = '/etat', connus, envoyer, pseudoDe = async () => null, maintenant = () => Date.now() }) {
    Object.assign(this, { fichier: `${etat}/alertes.json`, connus, envoyer, pseudoDe, maintenant, d: {}, partis: new Map() });
  }
  async charger() { try { this.d = JSON.parse(await fs.readFile(this.fichier, 'utf8')); } catch {} }
  async garder() { await fs.writeFile(this.fichier + '.tmp', JSON.stringify(this.d), { mode: 0o600 }); await fs.rename(this.fichier + '.tmp', this.fichier); }
  async menu(i) { // réponse visible seulement par la personne
    const moi = await this.pseudoDe(i.user.id), choisis = this.d[i.user.id] ?? [], l = (await this.connus()).filter(n => n !== moi).slice(0, 25);
    if (!l.length) return i.reply({ content: 'Aucun autre joueur connu pour l\'instant.', flags: MessageFlags.Ephemeral });
    return i.reply({ flags: MessageFlags.Ephemeral, content: 'Choisis tes amis : je t\'envoie un message privé quand ils arrivent en jeu. Décoche tout pour ne plus rien recevoir.',
      components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('alerte:choix').setPlaceholder('Personne pour l\'instant').setMinValues(0).setMaxValues(l.length)
        .addOptions(l.map(n => ({ label: n, value: n, default: choisis.includes(n) }))))] });
  }
  async choisir(i) {
    const l = i.values; await i.deferUpdate();
    const fin = texte => i.editReply({ content: texte, components: [] });
    if (!l.length) { delete this.d[i.user.id]; await this.garder(); return fin('C\'est noté : tu ne recevras plus de message.'); }
    // Un essai tout de suite : si ses messages privés sont fermés, il le sait maintenant
    try { await this.envoyer(i.user.id, `🔔 C'est noté. Je te préviens quand ${l.join(', ')} ${l.length > 1 ? 'arrivent' : 'arrive'} en jeu.`); }
    catch { return fin('Je ne peux pas t\'écrire en privé. Autorise les messages privés de ce serveur Discord (clic droit sur le serveur, Paramètres de confidentialité), puis recommence.'); }
    this.d[i.user.id] = l; await this.garder(); return fin(`C'est noté : je te préviens pour ${l.join(', ')}.`);
  }
  depart(nom) { this.partis.set(nom, this.maintenant()); }
  async arrivee(nom, enLigne) {
    if (this.maintenant() - (this.partis.get(nom) ?? 0) < REPOS) return;
    for (const [id, l] of Object.entries(this.d)) {
      if (!l.includes(nom)) continue;
      const moi = await this.pseudoDe(id).catch(() => null); if (moi && enLigne.includes(moi)) continue; // déjà en jeu : il le voit
      const autres = enLigne.filter(n => n !== nom);
      await this.envoyer(id, `🎮 **${nom.replace(/_/g, '\\_')}** vient d'arriver sur Palma.${autres.length ? ` Aussi en jeu : ${autres.join(', ').replace(/_/g, '\\_')}.` : ''}`).catch(e => console.log(`Alerte à ${id} :`, e.message));
    }
  }
}
