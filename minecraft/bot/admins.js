// Admins du panel et du bot. Les fondateurs (DISCORD_ADMINS du docker-compose.yml) ne peuvent pas être retirés ;
// les autres sont nommés depuis le panel et gardés dans /etat/admins.json. Ils doivent rester membres du serveur Discord.
import fs from 'node:fs/promises';
const refus = t => { throw Object.assign(new Error(t), { code: 400 }); };
const ID = /^\d{17,20}$/;

export class Admins {
  // liste : tableau d'identifiants partagé avec le bot et le panel, modifié sur place. discord : { profil(id), chercher(texte) }
  constructor({ fondateurs, discord, etat = '/etat' }) { Object.assign(this, { fondateurs: [...fondateurs], liste: [...fondateurs], nommes: [], discord, fichier: `${etat}/admins.json` }); }
  async charger() {
    try { this.nommes = JSON.parse(await fs.readFile(this.fichier, 'utf8')).filter(a => ID.test(a.id) && !this.fondateurs.includes(a.id)); } catch (e) { if (e.code !== 'ENOENT') console.log('Admins :', e.message); }
    this.appliquer();
  }
  appliquer() { this.liste.splice(0, Infinity, ...this.fondateurs, ...this.nommes.map(a => a.id)); }
  async garder(nommes) { await fs.writeFile(`${this.fichier}.tmp`, JSON.stringify(nommes), { mode: 0o600 }); await fs.rename(`${this.fichier}.tmp`, this.fichier); this.nommes = nommes; this.appliquer(); }
  async lire() {
    return Promise.all([...this.fondateurs.map(id => ({ id, fondateur: true })), ...this.nommes].map(async a => {
      const p = await this.discord.profil(a.id).catch(() => null); return { ...a, nom: p?.nom ?? a.nom ?? a.id, avatar: p?.avatar ?? null, parti: p === false };
    }));
  }
  async chercher(texte) { const t = String(texte ?? '').trim().slice(0, 32); return t.length < 2 ? [] : (await this.discord.chercher(t)).map(m => ({ ...m, admin: this.liste.includes(m.id) })); }
  async agir(action, id, par) {
    if (!ID.test(id ?? '')) refus('Membre inconnu.');
    if (action === 'nommer') {
      if (this.liste.includes(id)) refus('Déjà admin.');
      const p = await this.discord.profil(id); if (!p) refus('Cette personne n\'est pas sur le serveur Discord.');
      if (p.bot) refus('Un bot ne peut pas être admin.');
      if (this.liste.includes(id)) refus('Déjà admin.');
      await this.garder([...this.nommes, { id, nom: p.nom, par, date: Date.now() }]); return `${p.nom} est maintenant admin du panel et du bot.`;
    }
    if (action !== 'retirer') refus('Action inconnue.');
    if (this.fondateurs.includes(id)) refus('Un fondateur ne peut pas être retiré.');
    const a = this.nommes.find(x => x.id === id); if (!a) refus('Cette personne n\'est pas admin.');
    await this.garder(this.nommes.filter(x => x.id !== id)); return `${a.nom} n'est plus admin du panel ni du bot.`;
  }
}
