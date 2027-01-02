// Historique du serveur : lu dans les journaux de Minecraft, plus les actions des admins (bot et panel).
import fs from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

const MOIS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
const LIGNE = /^\[(\d{2})([A-Z][a-z]{2})(\d{4}) (\d{2}):(\d{2}):(\d{2})\.(\d{3})\] \[([^\]]*)\] \[([^\]]*)\]: (.*)$/;
const JOUEUR = /^(?:\[.{1,40}?\] ?)?([A-Za-z0-9_]{3,16}) (.+)$/; // le pack met l'équipe devant : « [Équipe] Nom »
const MORT = /^(was |died|drowned|fell |burned |went up in flames|went off with|tried to swim|hit the ground|blew up|suffocated|starved|froze|withered|experienced kinetic|discovered the floor|walked into|didn't want to live|left the confines)/;

export function lireLigne(brut) {
  const m = brut.replace(/\x1b\[[0-9;]*m|§./g, '').trimEnd().match(LIGNE);
  if (!m) return null;
  const [, j, mo, a, h, mi, s, ms, , source, texte] = m;
  const e = x => ({ t: new Date(+a, MOIS[mo], +j, +h, +mi, +s, +ms).getTime(), ...x });
  if (source.startsWith('KubeJS Server')) { // quête finie, écrite par palma_reglages.js ; le titre est ajouté ensuite
    const a = texte.match(/\[Admin\] ([A-Za-z0-9_]{3,16}) (.+)$/); if (a) return e({ type: 'admin', par: a[1], via: 'Jeu', texte: a[2].slice(0, 300) });
    const li = texte.match(/\[Lier\] ([A-Za-z0-9_]{3,16}) (\d{6})$/); if (li) return e({ type: 'lien', joueur: li[1], texte: `!lier ${li[2]}` });
    const vo = texte.match(/\[Vote\] ((?:[A-Za-z0-9_]{3,16} ?)+)$/); if (vo) return e({ type: 'vote', texte: vo[1].trim() });
    const ob = texte.match(/\[Objets\] (\d+)$/); if (ob) return e({ type: 'admin', par: 'Nettoyage', via: 'Jeu', texte: `Objets au sol supprimés : ${ob[1]}` });
    const ab = texte.match(/\[Absent\] ([A-Za-z0-9_]{3,16}) (oui|non)$/); if (ab) return e({ type: 'absent', joueur: ab[1], texte: ab[2] });
    const q = texte.match(/\[Quete\] (\{.*\})\s*$/); if (!q) return null;
    try { const x = JSON.parse(q[1]); return e({ type: 'quete', q: x.q, eq: x.e, joueurs: x.j }); } catch { return null; }
  }
  if (source.startsWith('Palma Serveur')) { // mod maison : entrées et sorties du mode /admin
    const a = texte.match(/^\[ModeAdmin\] ([A-Za-z0-9_]{3,16}) (.+)$/); return a ? e({ type: 'admin', par: a[1], via: 'Jeu', texte: a[2] }) : null;
  }
  if (source.includes('DedicatedServer')) return /^Done \(/.test(texte) ? e({ type: 'serveur', texte: 'Serveur démarré' }) : null;
  if (!source.includes('MinecraftServer')) return null;
  if (texte === 'Stopping server') return e({ type: 'serveur', texte: 'Serveur arrêté' });
  // Commande réussie d'un op en jeu : « [Nom: résultat] ». Celles de RCON sont notées par le bot.
  const op = texte.match(/^\[(?:\[.{1,40}?\] ?)?([A-Za-z0-9_]{3,16}): (.+)\]$/);
  if (op) return ['Rcon', 'Server'].includes(op[1]) ? null : e({ type: 'admin', par: op[1], via: 'Jeu', texte: op[2].slice(0, 300) });
  const chat = texte.match(/^(?:\[Not Secure\] )?<(?:\[.{1,40}?\] ?)?([A-Za-z0-9_]{3,16})> (.*)$/);
  if (chat) return e({ type: /^!lier\b/i.test(chat[2]) ? 'lien' : 'chat', joueur: chat[1], texte: chat[2] });
  const p = texte.match(JOUEUR);
  if (!p) return null;
  const [, joueur, suite] = p;
  if (suite === 'joined the game') return e({ type: 'connexion', joueur, texte: 'a rejoint le serveur' });
  if (suite === 'left the game') return e({ type: 'deconnexion', joueur, texte: 'a quitté le serveur' });
  const pr = suite.match(/^has (?:made the advancement|reached the goal|completed the challenge) \[(.+)\]$/);
  if (pr) return e({ type: 'progres', joueur, texte: pr[1] });
  return MORT.test(suite) ? e({ type: 'mort', joueur, texte: suite }) : null;
}

export class Historique {
  constructor({ etat = '/etat', logs = '/logs', max = 20000 } = {}) {
    Object.assign(this, { fichier: `${etat}/historique.jsonl`, fMesures: `${etat}/mesures.jsonl`, fSucces: `${etat}/succes-fr.json`, logs, max, liste: [], mesures: [], dernier: 0, position: 0, inode: null, enCours: false, gels: { n: 0, max: 0 }, completer: async e => e, systeme: async () => ({}), surQuetes: () => {}, surProgres: () => {}, surChat: () => {}, surVote: () => {}, surAbsent: () => {} });
  }
  // Titres des succès en français (traductions/generer.py). Titre inconnu : gardé en anglais.
  async titresSucces() {
    const st = await fs.stat(this.fSucces).catch(() => null); if (!st) return { titres: {}, ids: {} };
    if (this.succes?.t !== st.mtimeMs) try { this.succes = { t: st.mtimeMs, ...JSON.parse(await fs.readFile(this.fSucces, 'utf8')) }; } catch (e) { console.log('Titres des succès :', e.message); }
    return this.succes ?? { titres: {}, ids: {} };
  }
  async traduire(l) { if (l.some(e => e.type === 'progres')) { const { titres } = await this.titresSucces(); for (const e of l) if (e.type === 'progres' && Object.hasOwn(titres, e.texte.trim())) e.texte = titres[e.texte.trim()]; } }
  async charger() {
    const lire = async f => (await fs.readFile(f, 'utf8').catch(() => '')).split('\n').flatMap(l => { try { return l ? [JSON.parse(l)] : []; } catch { return []; } });
    this.liste = (await lire(this.fichier)).sort((a, b) => a.t - b.t); await this.traduire(this.liste);
    this.mesures = (await lire(this.fMesures)).filter(m => m.t > Date.now() - 30 * 864e5);
    this.sansGels = new Set(this.mesures.filter(m => m.gels == null)); // mesures d'avant le suivi des gels : complétées avec le journal du jour
    this.dernier = this.liste.reduce((n, e) => e.src === 'log' ? Math.max(n, e.t) : n, 0);
    // Journaux archivés pas encore lus (premier lancement, ou bot arrêté pendant un redémarrage du serveur)
    for (const f of (await fs.readdir(this.logs).catch(() => [])).filter(f => /^\d{4}-\d\d-\d\d-\d+\.log\.gz$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
      const st = await fs.stat(`${this.logs}/${f}`).catch(() => null);
      if (!st || st.mtimeMs < this.dernier) continue;
      try { await this.avaler(gunzipSync(await fs.readFile(`${this.logs}/${f}`)).toString('utf8')); } catch {}
    }
    await this.suivre(); this.sansGels = null;
    await fs.writeFile(this.fMesures, this.mesures.map(m => JSON.stringify(m) + '\n').join(''));
  }
  // Gels : « Can't keep up » du journal. Ceux des 5 premières minutes après un démarrage sont normaux.
  compterGels(texte) {
    let debut = null;
    for (const l of texte.split('\n')) {
      const m = l.match(LIGNE); if (!m) continue;
      const [, j, mo, a, h, mi, s, ms, , , suite] = m, t = new Date(+a, MOIS[mo], +j, +h, +mi, +s, +ms).getTime(); debut ??= t;
      if (/^Done \(/.test(suite)) this.demarre = t;
      const g = suite.match(/^Can't keep up!.*Running (\d+)ms/); if (!g || t - (this.demarre ?? 0) < 3e5) continue;
      const derniere = this.mesures.at(-1)?.t ?? 0;
      if (t > derniere) { if (t > Date.now() - 9e5) { this.gels.n++; this.gels.max = Math.max(this.gels.max, +g[1]); } continue; }
      const x = this.mesures.find(y => y.t >= t); if (this.sansGels?.has(x)) { x.gels = (x.gels ?? 0) + 1; x.gelMax = Math.max(x.gelMax ?? 0, +g[1]); }
    }
    if (debut) for (const x of this.sansGels ?? []) if (x.t >= debut) x.gels ??= 0;
  }
  async avaler(texte) {
    this.compterGels(texte);
    const seuil = this.dernier, neufs = [];
    for (const l of texte.split('\n')) { const e = lireLigne(l); if (e && e.t > seuil) neufs.push({ ...e, src: 'log' }); }
    if (!neufs.length) return;
    this.dernier = Math.max(...neufs.map(e => e.t)); await this.traduire(neufs);
    for (const [i, e] of neufs.entries()) if (e.type === 'quete') neufs[i] = await this.completer(e);
    await this.ajouter(neufs.filter(e => !['lien', 'vote', 'absent'].includes(e.type) && (e.type !== 'quete' || !this.dejaLa(e)))); // ni les codes de liaison, ni les absences ne sont gardés
    const quetes = neufs.filter(e => e.type === 'quete' && e.t > Date.now() - 120000); // pas d'annonce pour de vieilles lignes relues
    if (quetes.length) this.surQuetes(quetes);
    const progres = neufs.filter(e => e.type === 'progres' && e.t > Date.now() - 120000);
    if (progres.length) this.surProgres(progres);
    for (const e of neufs) if (e.type === 'lien' && e.t > Date.now() - 120000) await this.surChat(e);
    for (const e of neufs) if (e.type === 'vote' && e.t > Date.now() - 60000) this.surVote(e);
    for (const e of neufs) if (e.type === 'absent' && e.t > Date.now() - 120000) this.surAbsent(e);
  }
  // Monde changé : une quête d'avant le changement n'empêche pas de noter la même dans l'autre monde
  dejaLa(e) { const s = this.liste.findLast(x => x.monde)?.t ?? 0; return this.liste.some(x => (x.t >= s) === (e.t >= s) && x.type === 'quete' && x.q === e.q && (x.eq === e.eq || x.t === e.t) && (e.src !== 'log' || Math.abs(x.t - e.t) < 6e5)); }
  async importerQuetes(l) { const n = l.filter(e => !this.dejaLa(e)); if (n.length) await this.ajouter(n); return n.length; }
  sessions(nom, enLigne = []) {
    const l = []; let a = null; const fermer = t => { if (a != null) l.push({ debut: a, fin: t }); a = null; };
    for (const e of this.liste) if (e.type === 'serveur') fermer(e.t); else if (e.joueur === nom && e.type === 'connexion') { fermer(e.t); a = e.t; } else if (e.joueur === nom && e.type === 'deconnexion') fermer(e.t);
    if (a != null && enLigne.includes(nom)) l.push({ debut: a, fin: null });
    return l;
  }
  async ajouter(l) {
    const fin = this.liste.at(-1)?.t ?? 0;
    this.liste.push(...l);
    if (l.some(e => e.t < fin)) this.liste.sort((a, b) => a.t - b.t);
    if (this.liste.length > this.max * 1.2) {
      this.liste = this.liste.slice(-this.max);
      await fs.writeFile(this.fichier + '.tmp', this.liste.map(e => JSON.stringify(e) + '\n').join(''));
      await fs.rename(this.fichier + '.tmp', this.fichier);
    } else await fs.appendFile(this.fichier, l.map(e => JSON.stringify(e) + '\n').join(''));
  }
  // Lit ce qui s'est ajouté à latest.log depuis la dernière fois (seulement les lignes complètes)
  async suivre() {
    if (this.enCours) return;
    this.enCours = true;
    let f;
    try {
      f = await fs.open(`${this.logs}/latest.log`);
      const st = await f.stat();
      if (st.ino !== this.inode || st.size < this.position) { this.inode = st.ino; this.position = 0; }
      while (this.position < st.size) {
        const b = Buffer.alloc(Math.min(st.size - this.position, 4 << 20));
        const { bytesRead } = await f.read(b, 0, b.length, this.position);
        const fin = b.subarray(0, bytesRead).lastIndexOf(10);
        if (fin < 0) break;
        this.position += fin + 1;
        await this.avaler(b.toString('utf8', 0, fin));
      }
    } catch {} finally { await f?.close(); this.enCours = false; }
  }
  noter(par, via, texte) { return this.ajouter([{ t: Date.now(), type: 'admin', par, via, texte: String(texte).slice(0, 300) }]).catch(e => console.log('Historique :', e.message)); }
  async mesurer(etat) {
    if (Date.now() - (this.mesures.at(-1)?.t ?? 0) < 290000) return;
    const m = { t: Date.now(), n: etat.enLigne ? etat.joueurs.length : null, tps: etat.tps, ms: etat.mspt, mem: etat.memUtilisee ? +etat.memUtilisee.toFixed(2) : null, ...await this.systeme(), gels: this.gels.n, gelMax: this.gels.max };
    this.gels = { n: 0, max: 0 };
    this.mesures.push(m);
    if (this.mesures.length > 9000) this.mesures.shift();
    await fs.appendFile(this.fMesures, JSON.stringify(m) + '\n').catch(() => {});
  }
  chercher({ types, joueur, texte, avant = Infinity, nombre = 60 }) {
    const r = [], q = texte?.toLowerCase();
    for (let i = this.liste.length - 1; i >= 0 && r.length < nombre; i--) {
      const e = this.liste[i];
      if (e.t >= avant || (types && !types.includes(e.type)) || (joueur && e.joueur !== joueur && e.par !== joueur && !e.joueurs?.includes(joueur))) continue;
      if (q && !`${e.joueur ?? ''} ${e.joueurs?.join(' ') ?? ''} ${e.par ?? ''} ${e.texte} ${e.detail ?? ''}`.toLowerCase().includes(q)) continue;
      r.push(e);
    }
    return r;
  }
  // Temps de jeu par jour et par joueur, dernière présence : reconstruits à partir des arrivées et départs
  presences(jours = 14, maintenant = Date.now(), enLigne = []) {
    const debut = new Map(), parJour = {}, vu = {};
    const cle = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const fermer = (n, t) => {
      let a = debut.get(n); if (a == null) return; debut.delete(n); vu[n] = Math.max(vu[n] ?? 0, t);
      while (a < t) { const minuit = new Date(a); minuit.setHours(24, 0, 0, 0); const b = Math.min(t, minuit.getTime()); ((parJour[cle(a)] ??= {})[n] ??= 0); parJour[cle(a)][n] += (b - a) / 60000; a = b; }
    };
    for (const e of this.liste) {
      if (e.type === 'connexion') { fermer(e.joueur, e.t); debut.set(e.joueur, e.t); }
      else if (e.type === 'deconnexion') fermer(e.joueur, e.t);
      else if (e.type === 'serveur') for (const n of [...debut.keys()]) fermer(n, e.t);
    }
    for (const n of [...debut.keys()]) enLigne.includes(n) ? fermer(n, maintenant) : debut.delete(n);
    const l = [];
    for (let i = jours - 1; i >= 0; i--) { const d = new Date(maintenant); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); const k = cle(d); l.push({ jour: k, joueurs: Object.fromEntries(Object.entries(parJour[k] ?? {}).map(([n, m]) => [n, Math.round(m)])) }); }
    return { jours: l, vu };
  }
}
