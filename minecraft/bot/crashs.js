// Crashs du serveur, pour la page « Crashs » du panel (lecture seule).
// Deux sources : les rapports de Minecraft (data/crash-reports) et les arrêts anormaux vus par discord-notif.sh (bot-etat/arrets/<date>-<code>.txt : version du pack, puis fin du journal).
import fs from 'node:fs/promises';

const MAX = 20, PROCHE = 3 * 6e4;
const SOCLE = new Set(['minecraft', 'neoforge', 'fml_loader', 'fml_core', 'neoforged', 'mixinextras', 'java.base', 'javafml', 'lowcodefml']); // présents dans presque toutes les erreurs : jamais suspects
const CODES = { 3: 'Mémoire du jeu pleine', 137: 'Arrêt forcé (mémoire du VPS pleine, ou jeu tué)', 134: 'Java a planté', 139: 'Java a planté', 255: 'Arrêt anormal de Java' };
export const sansIp = t => t.replace(/\/?\b(?!127\.0\.0\.1)\d{1,3}(\.\d{1,3}){3}:\d+\b/g, '<ip>').replace(/\x1b\[[0-9;]*m/g, '');
const coupe = (l, n = 200) => l.length > n ? l.slice(0, n) + '…' : l;

export function lireRapport(t) {
  const lignes = t.split(/\r?\n/), v = re => t.match(re)?.[1]?.trim() ?? null;
  const d = t.match(/^Time: (\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)/m);
  const mods = new Map();
  for (const l of lignes) { const m = l.match(/^\t\t(\S.*?)\s*\|(.*?)\s*\|([a-z0-9_.-]+)\s*\|(.*?)\s*\|/); if (m) mods.set(m[3], { id: m[3], nom: m[2].trim(), version: m[4].trim(), fichier: m[1] }); }
  // La première erreur : du nom de l'exception à la ligne vide, causes comprises
  const i = lignes.findIndex(l => l.startsWith('Description: ')); let a = i + 1; while (i >= 0 && a < lignes.length && !lignes[a].trim()) a++;
  let b = a; while (i >= 0 && b < lignes.length && !/^(A detailed walkthrough|-- )/.test(lignes[b])) b++;
  const pile = i < 0 ? [] : lignes.slice(a, b).filter(l => l.trim()), causes = pile.filter(l => l.startsWith('Caused by: ')), ids = [];
  const voir = id => { if (id && !SOCLE.has(id) && !ids.includes(id) && (!mods.size || mods.has(id))) ids.push(id); };
  // La cause la plus profonde d'abord, puis le reste de la pile
  const fond = causes.length ? pile.lastIndexOf(causes.at(-1)) : 0;
  for (const l of [...pile.slice(fond), ...pile.slice(0, fond)]) {
    voir(l.match(/^\s+at [A-Z]+\/([a-z0-9_.-]+)@/)?.[1]);
    voir(l.match(/\b(?:handler|redirect|modify|wrapOperation|wrapMethod|localvar|constant)\$[a-z0-9]+\$([a-z0-9_-]+)\$/)?.[1]); // code d'un mod ajouté dans celui du jeu
  }
  for (const m of t.matchAll(/^\s*(?:Mod ID|Mod id): '?([a-z0-9_]+)'?/gm)) voir(m[1]); // mod manquant ou refusé au démarrage
  for (const m of t.matchAll(/^-- MOD ([a-z0-9_]+) --/gm)) voir(m[1]);
  const erreur = (causes.at(-1)?.slice(11) ?? pile[0] ?? '').trim(), suspects = ids.slice(0, 4).map(id => mods.get(id) ?? { id, nom: id, version: null, fichier: null });
  return { t: d ? new Date(+d[1], d[2] - 1, +d[3], +d[4], +d[5], +d[6]).getTime() : null, description: v(/^Description: (.*)$/m) ?? 'Crash sans description', erreur, suspects, pile,
    monde: v(/^\tLevel dimension: (.*)$/m), joueurs: v(/^\tAll players: (\d+) total/m), neoforge: v(/^\tNeoForge: (.*)$/m), nbMods: mods.size,
    lieu: v(/^-- (?:Block entity|Entity) being ticked --[\s\S]*?\n\t(?:Name|Entity Type): (.*)$/m), position: v(/^\t(?:Block location|Entity's Exact location): (.*)$/m),
    signature: [v(/^Description: (.*)$/m), erreur.split(':')[0], pile[fond + 1]?.match(/at (?:[A-Z]+\/)?(?:[^/]+\/)?([^(]+)/)?.[1]].join('|') };
}

export class Crashs {
  constructor({ data = '/data', etat = '/etat', lireVersions = async () => ({}) } = {}) { Object.assign(this, { rapports: `${data}/crash-reports`, arrets: `${etat}/arrets`, lireVersions, cache: new Map(), vus: null }); }
  async fichiers(dossier, motif) { return (await fs.readdir(dossier).catch(() => [])).filter(f => motif.test(f)); }
  async rapport(nom) {
    const f = `${this.rapports}/${nom}`, st = await fs.stat(f), c = this.cache.get(nom); if (c?.m === st.mtimeMs) return c.x;
    const x = lireRapport(await fs.readFile(f, 'utf8')); x.t ??= st.mtimeMs; this.cache.set(nom, { m: st.mtimeMs, x }); return x;
  }
  async lister() {
    const noms = (await this.fichiers(this.rapports, /^crash-[\w.-]+\.txt$/)).sort().reverse().slice(0, MAX), l = [];
    for (const k of this.cache.keys()) if (!noms.includes(k)) this.cache.delete(k);
    for (const nom of noms) try { l.push({ id: nom, rapport: true, ...await this.rapport(nom) }); } catch {} // effacé entre-temps
    for (const nom of (await this.fichiers(this.arrets, /^\d+-\d+\.txt$/)).sort().reverse().slice(0, MAX)) {
      const [s, code] = nom.slice(0, -4).split('-').map(Number), texte = await fs.readFile(`${this.arrets}/${nom}`, 'utf8').catch(() => ''), saut = texte.indexOf('\n');
      const arret = { pack: texte.slice(0, saut).trim() || null, code, journal: texte.slice(saut + 1).split('\n').filter(x => x && !/RCON (Client|Listener)/.test(x)).slice(-60) };
      const r = l.filter(x => x.rapport && !x.code && Math.abs(x.t - s * 1000) < PROCHE).sort((a, b) => Math.abs(a.t - s * 1000) - Math.abs(b.t - s * 1000))[0];
      if (r) Object.assign(r, arret);
      else { const memoire = code === 3 || arret.journal.some(x => /OutOfMemoryError/.test(x)); l.push({ id: nom, t: s * 1000, ...arret, description: memoire ? CODES[3] : CODES[code] ?? 'Arrêt anormal', erreur: memoire ? 'java.lang.OutOfMemoryError' : '', suspects: [], pile: [], signature: `arret|${code}` }); }
    }
    const fois = {}; for (const x of l) fois[x.signature] = (fois[x.signature] ?? 0) + 1;
    return l.sort((a, b) => b.t - a.t).slice(0, MAX).map(x => ({ id: x.id, t: x.t, rapport: !!x.rapport, description: x.description, erreur: sansIp(coupe(x.erreur, 400)), suspects: x.suspects, pack: x.pack ?? null, code: x.code ?? null, monde: x.monde ?? null, joueurs: x.joueurs ?? null, fois: fois[x.signature], texte: this.texte(x, fois[x.signature]) }));
  }
  // Texte prêt à coller dans Claude Code
  texte(x, fois) {
    const quand = new Date(x.t).toLocaleString('fr-BE'), b = ['Mon serveur Minecraft Palma a planté. Trouve la cause (modpack, mod ou mise à jour) et dis-moi comment la corriger. Ne change rien sur le serveur sans mon accord.', '',
      `Date : ${quand}${fois > 1 ? ` (même crash vu ${fois} fois)` : ''}`, `Type : ${x.description}`, x.erreur && `Erreur : ${coupe(x.erreur, 600)}`,
      x.suspects.length && `Mods suspects, du plus probable au moins probable : ${x.suspects.map(m => `${m.nom} (${m.id}${m.version ? ` ${m.version}` : ''})`).join(', ')}`,
      `Versions : Minecraft 1.21.1${x.neoforge ? `, NeoForge ${x.neoforge}` : ''}${x.pack ? `, Palma ${x.pack}` : ''}${x.nbMods ? `, ${x.nbMods} mods` : ''}`,
      x.code != null && `Code de sortie : ${x.code}`, x.monde && `Monde : ${x.monde}`, x.joueurs != null && `Joueurs connectés : ${x.joueurs}`, x.lieu && `En cause : ${x.lieu}`, x.position && `Position : ${x.position}`,
      x.rapport && `Rapport complet sur VPS03 : ~/minecraft/data/crash-reports/${x.id}`];
    if (x.pile.length) b.push('', 'Début de l\'erreur :', '```', ...x.pile.slice(0, 40).map(l => coupe(l.replace(/ ~?\[.*$/, ''), 300)), '```');
    if (x.journal?.length) b.push('', 'Fin du journal :', '```', ...x.journal.map(l => coupe(l, 300)), '```');
    return sansIp(b.filter(l => l || l === '').join('\n'));
  }
  async complet(id) { // nom vérifié contre la liste du dossier : jamais un chemin
    if (!(await this.fichiers(this.rapports, /^crash-[\w.-]+\.txt$/)).includes(id)) return null;
    return sansIp(await fs.readFile(`${this.rapports}/${id}`, 'utf8'));
  }
  // Nouveaux crashs depuis le dernier passage (rien au premier)
  async nouveaux() {
    const l = await this.lister(), avant = this.vus; this.vus = new Set(l.map(x => x.id)); return avant ? l.filter(x => !avant.has(x.id) && x.t > Date.now() - 36e5) : [];
  }
}
