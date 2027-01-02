// Verrouillage du serveur depuis le panel : seuls les joueurs choisis restent ou entrent, les autres sont expulsés (boucle de 2 s du bot).
// La liste blanche n'est pas touchée. L'état est gardé dans bot-etat/verrou.json : il tient après un redémarrage du jeu ou du bot.
import fs from 'node:fs/promises';
const refus = t => { throw Object.assign(new Error(t), { code: 400 }); };
const PSEUDO = /^[A-Za-z0-9_]{3,16}$/;

export class Verrou {
  constructor({ etat = '/etat', rcon }) { Object.assign(this, { fichier: `${etat}/verrou.json`, rcon, d: null, passe: Promise.resolve() }); }
  async charger() { try { const d = JSON.parse(await fs.readFile(this.fichier, 'utf8')); if (Array.isArray(d.joueurs)) this.d = d; } catch {} }
  lire() { return this.d; }
  autorise(nom) { return !this.d || this.d.joueurs.includes(nom); }
  async verrouiller({ joueurs, motif }, par) {
    const l = [...new Set(Array.isArray(joueurs) ? joueurs : [])]; if (l.length > 50 || !l.every(n => typeof n === 'string' && PSEUDO.test(n))) refus('Liste de joueurs invalide.');
    const d = { joueurs: l, motif: String(motif ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 100), par: this.d?.par ?? par, t: this.d?.t ?? Date.now() };
    await fs.writeFile(this.fichier + '.tmp', JSON.stringify(d)); await fs.rename(this.fichier + '.tmp', this.fichier); this.d = d;
    return l;
  }
  async ouvrir() { if (!this.d) refus('Le serveur n\'est pas verrouillé.'); await fs.rm(this.fichier, { force: true }); this.d = null; }
  async expulser(noms) { // renvoie les joueurs qui peuvent rester
    const dehors = noms.filter(n => !this.autorise(n)); if (!dehors.length) return noms;
    for (const n of dehors) await this.rcon(`kick ${n} Serveur en test, réservé à quelques joueurs.${this.d?.motif ? ` ${this.d.motif}` : ''} Reviens plus tard !`).catch(e => console.log(`Verrou, ${n} :`, e.message));
    return noms.filter(n => !dehors.includes(n));
  }
}
