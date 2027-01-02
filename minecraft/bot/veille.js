// Veille du serveur, chaque minute : alerte de lag et redémarrage quand la mémoire sature.
// La mémoire de Java est réservée en entier au démarrage : vue du VPS, elle paraît toujours pleine.
// On lit donc ce qui reste occupé après chaque nettoyage de Java, dans data/logs/gc.log (réglé dans docker-compose.yml).
import fs from 'node:fs/promises';
const MIN = 6e4;
export const REGLES = { tps: 16, mesures: 3, reposLag: 30 * MIN, java: 0.9, vps: 0.35, dureeMemoire: 5 * MIN, reposRedemarrage: 3 * 60 * MIN };

// Part de la mémoire encore occupée : la plus basse des 10 dernières minutes. null si on ne sait pas.
export function memoireJava(texte, maintenant) {
  let bas = null;
  for (const l of texte.split('\n')) {
    const m = l.match(/^\[([^\]]+)\].*?(\d+)M->(\d+)M\((\d+)M\)/); if (!m) continue;
    const t = Date.parse(m[1].replace(/([+-]\d\d)(\d\d)$/, '$1:$2')); if (!(maintenant - t < 10 * MIN)) continue;
    const part = +m[3] / +m[4]; if (bas === null || part < bas) bas = part;
  }
  return bas;
}

export class Veille {
  constructor({ logs = '/logs', sauvegardes = '/sauvegardes', etat = '/etat', maintenant = () => Date.now(), alerter, redemarrer }) {
    Object.assign(this, { logs, sauvegardes, fichier: `${etat}/veille.json`, maintenant, alerter, redemarrer, lents: 0, lagDit: 0, enLag: false, depuis: null, dernier: 0, plein: false, dit: false });
  }
  async charger() { try { this.dernier = JSON.parse(await fs.readFile(this.fichier, 'utf8')).dernier || 0; } catch {} }
  async lireJava() {
    let texte = '';
    for (const f of ['gc.log', 'gc.log.0', 'gc.log.1', 'gc.log.2']) texte += await fs.readFile(`${this.logs}/${f}`, 'utf8').catch(() => '') + '\n';
    return memoireJava(texte, this.maintenant());
  }
  async tour(e) { await this.lag(e); await this.memoire(e); }
  async lag(e) {
    if (REGLES.lag === false || !e.enLigne || e.tps == null) return;
    const n = this.maintenant();
    this.lents = e.tps < REGLES.tps && e.joueurs.length ? this.lents + 1 : 0; // sans joueur, un ralentissement ne gêne personne
    if (this.lents >= REGLES.mesures && !this.enLag && n - this.lagDit >= REGLES.reposLag) {
      this.enLag = true; this.lagDit = n; const m = e.mondes?.[0];
      await this.alerter(`🐌 **Le serveur rame** : ${e.tps.toFixed(1)} TPS au lieu de 20, depuis ${REGLES.mesures} minutes.\n${m ? `Monde le plus lourd : **${m.nom}** (${m.ms.toFixed(0)} ms par tick). ` : ''}En jeu : ${e.joueurs.join(', ')}.`, true);
    } else if (this.enLag && !this.lents) { this.enLag = false; if (e.tps >= REGLES.tps) await this.alerter(`✅ **Le serveur est redevenu fluide** : ${e.tps.toFixed(1)} TPS.`, false); }
  }
  async memoire(e) {
    const n = this.maintenant(), java = await this.lireJava(), libre = e.memTotale ? e.memTotale - e.memUtilisee : null;
    this.plein = (java !== null && java >= REGLES.java) || (libre !== null && libre < REGLES.vps); // lu par la pré-génération
    if (!this.plein || !e.enLigne) { this.depuis = null; this.dit = false; return; }
    this.depuis ??= n; if (n - this.depuis < REGLES.dureeMemoire) return;
    const quoi = java !== null && java >= REGLES.java ? `jeu à ${Math.round(java * 100)} %` : `${libre.toFixed(1)} Go libres sur le VPS`;
    if (e.joueurs.length || n - this.dernier < REGLES.reposRedemarrage) {
      if (!this.dit) { this.dit = true; await this.alerter(`🧠 **Mémoire presque pleine** (${quoi}).\n${e.joueurs.length ? 'Je redémarre dès que tout le monde est parti. En jeu, `/voteredemarrage` permet de le faire avant.' : 'J\'ai déjà redémarré il y a moins de 3 heures : à regarder.'}`, true); }
      return;
    }
    const d = new Date(n), min = d.getHours() * 60 + d.getMinutes();
    if (min >= 285 && min < 320) return; // 4 h 45 à 5 h 20 : le redémarrage quotidien s'en charge
    if (await this.sauvegardeEnCours()) return;
    this.dernier = n; this.depuis = null; this.dit = false; await fs.writeFile(this.fichier, JSON.stringify({ dernier: n }));
    await this.redemarrer(`🧠 **Mémoire presque pleine** (${quoi}) et personne en jeu : je redémarre le serveur.`);
  }
  async sauvegardeEnCours() {
    for (const f of await fs.readdir(this.sauvegardes).catch(() => [])) { const s = await fs.stat(`${this.sauvegardes}/${f}`).catch(() => null); if (s && this.maintenant() - s.mtimeMs < 2 * MIN) return true; }
    return false;
  }
}
