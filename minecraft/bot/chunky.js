// Pré-génération de la carte (mod Chunky) : état, lancement à la main et programme de nuit, pour le panel.
// Elle ne tourne que quand personne ne joue : pause dès qu'un joueur arrive, reprise 2 minutes après le départ du dernier, aussi après un redémarrage.
// Chunky remplit la mémoire de Java : pause quand elle sature (veille.js redémarre alors le serveur). Lancée à la main, elle va jusqu'au bout ; le programme de nuit garde sa durée.
import fs from 'node:fs/promises';
export const MONDES = { 'minecraft:overworld': 'Overworld', 'minecraft:the_nether': 'Nether', 'minecraft:the_end': 'End', 'twilightforest:twilight_forest': 'Forêt du Crépuscule', 'palma:mine': 'Mine (/warp mine)', 'aether:the_aether': 'Aether', 'the_bumblezone:the_bumblezone': 'Bumblezone', 'undergarden:undergarden': 'Undergarden', 'deeperdarker:otherside': 'Otherside', 'ad_astra:moon': 'Lune' };
const refus = t => { throw Object.assign(new Error(t), { code: 400 }); };
const entier = (v, min, max, nom) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) refus(`${nom} : un nombre entier de ${min} à ${max}.`); return n; };
export const nbChunks = r => (2 * Math.ceil(r / 16) + 1) ** 2;

export class Chunky {
  constructor({ rcon, etat = '/etat', data = '/data', maintenant = () => new Date(), joueurs = () => 0 }) {
    Object.assign(this, { rcon, fichier: `${etat}/chunky.json`, data, maintenant, joueurs, videDepuis: null, d: { programme: null, seance: null, file: [] }, occupe: null, dernier: null });
  }
  async charger() { try { this.d = { programme: null, seance: null, ...JSON.parse(await fs.readFile(this.fichier, 'utf8')) }; } catch {}
    this.d.faites ??= []; // zones de la file déjà terminées, pour le panel
    this.d.file ??= []; // zones à faire l'une après l'autre, serveur vide : { monde, x, z, rayon }. Écrite à la main dans chunky.json, bot arrêté
    if (this.d.seance && !this.d.seance.auto) this.d.seance.fin = null; } // séance à la main d'avant le 2026-12-24 : elle avait une durée
  garder() { return fs.writeFile(this.fichier, JSON.stringify(this.d)); }
  // Le monde change (panel, « Nouveau monde ») : la file et les zones finies suivent leur monde, le programme de nuit reste
  async changerMonde(quoi) {
    const f = `${this.fichier}.avant`, autre = quoi === 'retour' ? await fs.readFile(f, 'utf8').then(JSON.parse).catch(() => ({})) : {};
    await fs.writeFile(f, JSON.stringify({ file: this.d.file, faites: this.d.faites }));
    if (quoi === 'restaurer') autre.file = this.d.file; // même monde, plus tôt : la file reste à faire
    Object.assign(this.d, { seance: null, file: autre.file ?? [], faites: autre.faites ?? [] }); await this.garder();
  }
  async tache(monde) { // ce que Chunky a écrit à la pause, à l'arrêt ou à la fin
    const t = await fs.readFile(`${this.data}/config/chunky/tasks/${monde.replace(':', '/')}.properties`, 'utf8').catch(() => null); if (t === null) return null;
    const p = Object.fromEntries(t.split('\n').map(l => l.split('=')).filter(x => x.length === 2).map(x => x.map(y => y.trim())));
    if (!+p.radius) return null;
    const total = p.shape === 'circle' ? Math.round(Math.PI * (Math.sqrt(nbChunks(+p.radius)) / 2) ** 2) : nbChunks(+p.radius), faits = +p.chunks || 0;
    return { monde, x: Math.round(+p['center-x'] || 0), z: Math.round(+p['center-z'] || 0), rayon: Math.round(+p.radius), total, faits: Math.min(faits, total), fini: p.cancelled === 'true' || faits >= total };
  }
  async enCours() { // null si rien ne tourne
    const m = (await this.rcon('chunky progress')).match(/(?:for|running for) ([a-z0-9_.-]+:[a-z0-9_./-]+)[\s\S]*?Processed: (\d+) chunks \(([\d.,]+)%\)(?:, ETA: ([\d:]+))?(?:, Rate: ([\d.,]+))?/);
    return m ? { monde: m[1].replace(/\.$/, ""), faits: +m[2], pct: +m[3].replace(',', '.'), eta: m[4] ?? null, vitesse: m[5] ? +m[5].replace(',', '.') : null } : null;
  }
  prochain() { // début de la prochaine séance programmée
    const p = this.d.programme; if (!p) return null;
    const n = this.maintenant(), d = new Date(n); d.setHours(...p.heure.split(':').map(Number), 0, 0);
    if (d <= n) d.setDate(d.getDate() + 1); return d.getTime();
  }
  fenetre() { // séance programmée ouverte en ce moment : { debut, fin }
    const p = this.d.programme; if (!p) return null;
    const n = this.maintenant(), d = new Date(n); d.setHours(...p.heure.split(':').map(Number), 0, 0);
    if (d > n) d.setDate(d.getDate() - 1); const fin = d.getTime() + p.duree * 6e4;
    return n.getTime() < fin ? { debut: d.getTime(), fin } : null;
  }
  async lire() {
    let actif = null, joignable = true; try { actif = await this.enCours(); } catch { joignable = false; }
    const taches = (await Promise.all(Object.keys(MONDES).map(m => this.tache(m)))).filter(Boolean), s = this.d.seance;
    const z = actif ? (s?.monde === actif.monde ? s : taches.find(t => t.monde === actif.monde)) : null;
    return { joignable, mondes: MONDES, seance: s ? { par: s.par, fin: s.fin, attente: !actif, monde: s.monde } : null,
      actif: actif && { ...actif, rayon: z?.rayon ?? null, x: z?.x ?? null, z: z?.z ?? null, total: z?.rayon ? nbChunks(z.rayon) : actif.pct ? Math.round(actif.faits / actif.pct * 100) : null },
      taches: taches.filter(t => t.monde !== actif?.monde), file: this.d.file.map(z => ({ ...z, total: nbChunks(z.rayon) })), faites: this.d.faites ?? [],
      programme: this.d.programme && { ...this.d.programme, prochain: this.prochain(), ouverte: !!this.fenetre() } };
  }
  zone(b) {
    if (!Object.hasOwn(MONDES, b.monde ?? '')) refus('Monde inconnu.');
    return { monde: b.monde, rayon: entier(b.rayon, 16, 5000, 'Rayon'), x: entier(b.x || 0, -1e6, 1e6, 'Centre X'), z: entier(b.z || 0, -1e6, 1e6, 'Centre Z') };
  }
  async demarrer(z) {
    await this.rcon('chunky quiet 60'); await this.rcon(`chunky world ${z.monde}`); await this.rcon('chunky shape square');
    await this.rcon(`chunky center ${z.x} ${z.z}`); await this.rcon(`chunky radius ${z.rayon}`);
    let r = await this.rcon('chunky start'); if (/already started for this world/i.test(r)) r = await this.rcon('chunky confirm'); // une ancienne tâche était en pause sur ce monde. L'alerte de disque plein, elle, n'est jamais confirmée
    if (!/started/i.test(r)) refus(`Chunky n'a pas démarré : ${r.trim().slice(0, 150) || 'aucune réponse'}`);
  }
  // Une action à la fois, pour ne pas croiser le programme de nuit
  async seul(f) { while (this.occupe) await this.occupe.catch(() => {}); this.occupe = f(); try { return await this.occupe; } finally { this.occupe = null; } }
  agir(action, b, par) {
    return this.seul(async () => {
      if (action === 'programmer') {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.heure ?? '')) refus('Heure attendue : 03:00 par exemple.');
        const p = { heure: b.heure, duree: entier(b.duree, 10, 180, 'Durée'), ...this.zone(b), par }; this.d.programme = p; await this.garder();
        return `Pré-génération programmée chaque nuit à ${p.heure}, ${p.duree} min au plus.`;
      }
      if (action === 'deprogrammer') { this.d.programme = null; await this.garder(); return 'Programme retiré. Une séance déjà en cours continue.'; }
      const a = await this.enCours();
      if (action === 'lancer') {
        if (a) refus('Une pré-génération tourne déjà. Mets-la en pause d\'abord.');
        const z = this.zone(b), occupe = this.joueurs() > 0; await this.demarrer(z); if (occupe) await this.rcon(`chunky pause ${z.monde}`);
        this.d.seance = { ...z, par, fin: null, auto: false }; await this.garder();
        return `Pré-génération ${occupe ? 'prête' : 'lancée'} : ${MONDES[z.monde]}, rayon ${z.rayon} blocs. ${occupe ? 'Elle commencera quand le serveur sera vide.' : 'Elle se met en pause dès qu\'un joueur arrive.'}`;
      }
      if (action === 'reprendre') {
        if (a) refus('Une pré-génération tourne déjà.');
        const t = await this.tache(b.monde ?? ''); if (!t || t.fini) refus('Rien à reprendre sur ce monde.');
        const occupe = this.joueurs() > 0; if (!occupe) await this.rcon(`chunky continue ${t.monde}`);
        this.d.seance = { monde: t.monde, rayon: t.rayon, x: t.x, z: t.z, par, fin: null, auto: false }; await this.garder();
        return occupe ? 'Pré-génération en attente : elle reprendra quand le serveur sera vide.' : 'Pré-génération reprise. Elle se met en pause dès qu\'un joueur arrive.';
      }
      if (action === 'pause') { if (!a && !this.d.seance) refus('Aucune pré-génération en cours.'); if (a) await this.pause(a.monde); else this.d.seance = null; if (this.fenetre()) this.d.saut = this.fenetre().debut; await this.garder(); return 'Pré-génération en pause. Rien n\'est perdu.'; }
      refus('Action inconnue.');
    });
  }
  async pause(monde) { await this.rcon(`chunky pause ${monde}`); this.d.seance = null; }
  // Toutes les 30 s et à chaque arrivée. Les pauses et reprises automatiques ne sont écrites que dans le journal du bot.
  tour(joueurs, sature = false) {
    if (this.occupe) return null;
    return this.seul(async () => {
      const s = this.d.seance, f = this.fenetre(), n = this.maintenant().getTime();
      if (joueurs > 0) this.videDepuis = null; else this.videDepuis ??= n;
      if (!s && !f && !this.d.file.length) return null;
      const a = await this.enCours();
      if (s?.fin && n >= s.fin) { if (a) await this.pause(a.monde); this.d.seance = null; await this.garder(); return 'Pré-génération en pause : fin de la séance.'; }
      if (a && (joueurs > 0 || sature)) { await this.rcon(`chunky pause ${a.monde}`); console.log(`Pré-génération en pause : ${joueurs > 0 ? 'un joueur est arrivé' : 'mémoire presque pleine'}`); return null; }
      if (s && !a) { // finie, en pause, ou serveur redémarré
        const t = await this.tache(s.monde), meme = t && t.x === s.x && t.z === s.z && t.rayon === s.rayon; // autre zone, ou rien d'écrit : serveur planté avant la première pause
        if (meme && t.fini) { if (s.par === 'la file') this.d.faites = [...(this.d.faites ?? []), { monde: s.monde, x: s.x, z: s.z, rayon: s.rayon, total: t.total, quand: n }].slice(-20); this.d.seance = null; await this.garder(); return null; }
        if (joueurs > 0 || sature || n - this.videDepuis < 12e4) return null;
        if (meme) await this.rcon(`chunky continue ${s.monde}`); else await this.demarrer(s); // les chunks déjà faits sont passés
        console.log(`Pré-génération ${meme ? 'reprise' : 'relancée'} : le serveur est vide`); return null;
      }
      if (!s && !a && this.d.file.length) { // zone suivante de la file
        if (joueurs > 0 || sature || n - this.videDepuis < 12e4) return null;
        const z = this.zone(this.d.file[0]); await this.demarrer(z); this.d.file.shift();
        this.d.seance = { ...z, par: 'la file', fin: null, auto: false }; await this.garder();
        console.log(`Pré-génération : ${MONDES[z.monde]} ${z.x} ${z.z}, rayon ${z.rayon}. Encore ${this.d.file.length} zone(s) après`); return null;
      }
      if (sature || a || !f || joueurs > 0 || this.d.saut === f.debut) return null; // saut : mise en pause à la main cette nuit
      const p = this.d.programme, t = await this.tache(p.monde), meme = t && t.rayon === p.rayon && t.x === p.x && t.z === p.z;
      if (meme && t.fini) return null; // zone déjà faite
      if (meme) await this.rcon(`chunky continue ${p.monde}`); else await this.demarrer(p);
      this.d.seance = { monde: p.monde, rayon: p.rayon, x: p.x, z: p.z, par: 'le programme', fin: f.fin, auto: true }; await this.garder();
      return `Pré-génération programmée ${meme ? 'reprise' : 'lancée'} : ${MONDES[p.monde]}, rayon ${p.rayon} blocs.`;
    });
  }
}
