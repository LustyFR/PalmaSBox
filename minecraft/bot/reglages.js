// Réglages du bot Discord changés depuis le panel (page « Bot Discord »). Gardés dans bot-etat/reglages-bot.json, lus aussi par les scripts (discord.sh).
// Ce qui n'est pas dans le fichier garde sa valeur normale : salons de docker-compose.yml, tous les messages actifs.
import fs from 'node:fs/promises';
const refus = t => { throw Object.assign(new Error(t), { code: 400 }); };
export const SALONS = ['discussion', 'annonce', 'succes', 'commandes', 'changelog'];
export const MESSAGES = ['arrivees', 'morts', 'absences', 'jeuVersDiscord', 'discordVersJeu', 'succes', 'quetes', 'fiche', 'ouvertures', 'sauvegardes', 'crashs', 'lag'];
const ALERTES = { tps: 16, minutes: 3, mention: true };

export class Reglages {
  constructor({ etat = '/etat', salons = {} } = {}) { Object.assign(this, { fichier: `${etat}/reglages-bot.json`, base: salons, d: { salons: {}, messages: {}, alertes: {}, phrases: null } }); }
  async charger() { try { this.d = { ...this.d, ...JSON.parse(await fs.readFile(this.fichier, 'utf8')) }; } catch (e) { if (e.code !== 'ENOENT') console.log('Réglages du bot illisibles, valeurs normales :', e.message); } }
  salon(k) { return this.d.salons[k] ?? this.base[k]; }
  actif(k) { return this.d.messages[k] !== false; }
  get alertes() { return { ...ALERTES, ...this.d.alertes }; }
  lire() { return { salons: Object.fromEntries(SALONS.map(k => [k, this.salon(k) ?? null])), messages: Object.fromEntries(MESSAGES.map(k => [k, this.actif(k)])), alertes: this.alertes, phrases: this.d.phrases }; }
  // Contrôle tout avant d'écrire. permis : numéros des salons où le bot peut écrire. Renvoie les salons changés.
  async changer({ salons = {}, messages = {}, alertes = {}, phrases = null }, permis) {
    const avant = SALONS.map(k => this.salon(k)), d = { salons: { ...this.d.salons }, messages: {}, alertes: {}, phrases: null };
    for (const k of SALONS) { const id = salons?.[k]; if (id == null || id === this.salon(k)) continue; if (!permis.includes(id)) refus('Le bot ne peut pas écrire dans un des salons choisis.'); d.salons[k] = id; }
    for (const k of MESSAGES) d.messages[k] = messages?.[k] !== false;
    const tps = Number(alertes?.tps), minutes = Number(alertes?.minutes);
    if (!(tps >= 5 && tps <= 19)) refus('Le seuil de fluidité doit être entre 5 et 19 TPS.');
    if (!(Number.isInteger(minutes) && minutes >= 1 && minutes <= 30)) refus('La durée doit être entre 1 et 30 minutes.');
    d.alertes = { tps, minutes, mention: alertes.mention !== false };
    if (phrases != null) {
      if (!Array.isArray(phrases)) refus('Phrases illisibles.');
      const l = phrases.map(p => String(p).replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (l.length > 50 || l.some(p => p.length > 120)) refus('50 phrases au plus, de 120 caractères au plus.');
      d.phrases = l.length ? l : null;
    }
    await fs.writeFile(this.fichier + '.tmp', JSON.stringify(d)); await fs.rename(this.fichier + '.tmp', this.fichier); this.d = d;
    return SALONS.filter((k, i) => this.salon(k) !== avant[i]);
  }
}
