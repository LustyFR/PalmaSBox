// Bot Discord du serveur Minecraft : chat dans les deux sens, commandes, statut épinglé.
import { Client, GatewayIntentBits, Events, SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags, ActivityType, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import net from 'node:net';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { Historique } from './historique.js';
import { demarrerPanel } from './panel.js';
import { nettoyerObjets } from './objets.js';
import { Monde } from './joueurs.js';
import { fete, phraseSuivante, choisirPhrases, PHRASES } from './statuts.js';
import { Reglages } from './reglages.js';
import { Systeme } from './systeme.js';
import { chargerNoms, nomObjet, nomCreature } from './noms.js';
import { habiller } from './fetes.js';
import { Admins } from './admins.js';
import { Chunky } from './chunky.js';
import { Veille, REGLES } from './veille.js';
import { Crashs } from './crashs.js';
import { Verrou } from './verrou.js';
import { Nouveautes } from './nouveautes.js';
import { serveurVide } from './nuit.js';
import { Alertes } from './alertes.js';
import { menage } from './menage.js';
import { FORMULAIRES, ouvrir, lire } from './formulaires.js';

const { DISCORD_TOKEN, DISCORD_SALON, RCON_HOST = 'mc', RCON_PORT = '25575', RCON_PASSWORD, ADRESSE = 'palma.gldigital.be', DISCORD_SALON_ANNONCE, DISCORD_SALON_SUCCES, DISCORD_SALON_COMMANDES } = process.env;
const reglages = new Reglages({ salons: { discussion: DISCORD_SALON, annonce: DISCORD_SALON_ANNONCE, succes: DISCORD_SALON_SUCCES, commandes: DISCORD_SALON_COMMANDES, changelog: '1585137481807044679' } }); // page « Bot Discord » du panel
await reglages.charger();
const pause = ms => new Promise(r => setTimeout(r, ms));

// La police de Minecraft n'affiche pas les emojis (carrés vides) : on les retire des messages envoyés en jeu.
const pourMinecraft = cmd => /^(tellraw|title)\b/.test(cmd)
  ? cmd.replace(/[\u{10000}-\u{10FFFF}]/gu, '').replace(/[️‍⃣]/g, '').replace(/ {2,}/g, ' ')
  : cmd;

// ---------- File d'attente RCON ----------
// Le serveur mélange les réponses de commandes RCON simultanées : tout le bot passe par cette file, une commande à la fois.
let fileRcon = Promise.resolve();
const enFile = f => { const p = fileRcon.then(f); fileRcon = p.catch(() => {}); return p; };

// ---------- RCON (une connexion par commande) ----------
const rcon = (cmd, delai) => enFile(() => rconDirect(cmd, delai));
function rconDirect(cmd, delai = 5000) {
  cmd = pourMinecraft(cmd);
  return new Promise((resolve, reject) => {
    const s = net.connect(+RCON_PORT, RCON_HOST);
    let buf = Buffer.alloc(0), authentifie = false;
    const t = setTimeout(() => fin(new Error('RCON : délai dépassé')), delai);
    function fin(err, val) { clearTimeout(t); s.destroy(); err ? reject(err) : resolve(val); }
    const paquet = (id, type, corps) => {
      const b = Buffer.from(corps, 'utf8'), p = Buffer.alloc(14 + b.length);
      p.writeInt32LE(10 + b.length, 0); p.writeInt32LE(id, 4); p.writeInt32LE(type, 8); b.copy(p, 12);
      return p;
    };
    s.on('connect', () => s.write(paquet(1, 3, RCON_PASSWORD)));
    s.on('error', e => { if (/ECONNREFUSED|EHOSTUNREACH|ENOTFOUND|EAI_AGAIN/.test(e.code)) e.message = 'Le serveur est fermé ou redémarre.'; fin(e); }); // e.code reste : il sert à savoir qu'il est hors ligne
    s.on('data', d => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 4) {
        const len = buf.readInt32LE(0);
        if (buf.length < len + 4) break;
        const id = buf.readInt32LE(4), corps = buf.toString('utf8', 12, len + 2);
        buf = buf.subarray(len + 4);
        if (!authentifie) {
          if (id === -1) return fin(new Error('RCON : mot de passe refusé'));
          authentifie = true; s.write(paquet(2, 2, cmd));
        } else if (id === 2) return fin(null, corps.replace(/§./g, '').trim());
      }
    });
  });
}

// ---------- RCON persistant (pour l'affichage en jeu, plusieurs commandes par seconde) ----------
class RconPersistant {
  constructor() { this.s = null; this.prete = null; this.attente = new Map(); this.id = 10; this.buf = Buffer.alloc(0); }
  paquet(id, type, corps) {
    const b = Buffer.from(corps, 'utf8'), p = Buffer.alloc(14 + b.length);
    p.writeInt32LE(10 + b.length, 0); p.writeInt32LE(id, 4); p.writeInt32LE(type, 8); b.copy(p, 12);
    return p;
  }
  connecter() {
    if (this.prete) return this.prete;
    this.prete = new Promise((resolve, reject) => {
      const s = net.connect(+RCON_PORT, RCON_HOST);
      this.s = s; this.buf = Buffer.alloc(0);
      const casse = e => { clearTimeout(limite); if (this.s !== s) return; for (const [, a] of this.attente) a.reject(e); this.attente.clear(); this.prete = null; this.s = null; s.destroy(); reject(e); };
      s.on('error', casse); s.on('close', () => casse(new Error('RCON fermé')));
      // Sans limite, une connexion lancée pendant un redémarrage peut rester bloquée près d'une minute
      const limite = setTimeout(() => casse(new Error('RCON : connexion impossible')), 5000);
      s.on('connect', () => s.write(this.paquet(1, 3, RCON_PASSWORD)));
      s.on('data', d => {
        this.buf = Buffer.concat([this.buf, d]);
        while (this.buf.length >= 4) {
          const len = this.buf.readInt32LE(0);
          if (this.buf.length < len + 4) break;
          const id = this.buf.readInt32LE(4), corps = this.buf.toString('utf8', 12, len + 2);
          this.buf = this.buf.subarray(len + 4);
          if (id === 1) { clearTimeout(limite); resolve(); }
          else if (id === -1) casse(new Error('RCON : mot de passe refusé'));
          else { const a = this.attente.get(id); if (a) { this.attente.delete(id); a.resolve(corps.replace(/§./g, '').trim()); } }
        }
      });
    });
    return this.prete;
  }
  envoyer(cmd) { return enFile(() => this.envoyerDirect(cmd)); }
  async envoyerDirect(cmd) {
    cmd = pourMinecraft(cmd);
    await this.connecter();
    const id = this.id = this.id >= 2e9 ? 10 : this.id + 1;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.attente.delete(id); reject(new Error('RCON : délai dépassé')); }, 5000);
      this.attente.set(id, { resolve: v => { clearTimeout(t); resolve(v); }, reject: e => { clearTimeout(t); reject(e); } });
      this.s.write(this.paquet(id, 2, cmd));
    });
  }
}

// ---------- Messages drôles à chaque mort (Discord) ----------
const PHRASES_MORT = [
  [/drowned|suffocated in water/, ['{n} a oublié qu\'il n\'avait pas de branchies. 🐟', '{n} a bu la tasse. Une grosse tasse. 🌊', '{n} voulait juste voir le fond de l\'eau. Il l\'a vu.']],
  [/lava/, ['{n} a confondu la lave avec un jacuzzi. 🌋', '{n} a pris un bain de lave. Température : excessive.', 'Les objets de {n} fondent tranquillement. Paix à son inventaire. 🫠']],
  [/burn|flames|fire|crisp/, ['{n} a fini en barbecue. 🔥', '{n} est parti en fumée. Littéralement.', '{n} a testé la résistance au feu. Résultat : non.']],
  [/fell out of the world|void/, ['{n} est tombé dans le vide. Il tombe peut-être encore. 🕳️', '{n} a trouvé le fond du monde. Il n\'y en a pas.']],
  [/hit the ground|fell from|fell off|fell while|doomed to fall|fell too far|kinetic energy/, ['{n} a découvert la gravité. Elle gagne toujours. 🪂', '{n} a sauté sans parachute. Mauvaise idée.', '{n} croyait savoir voler. Spoiler : non. 🐦', '{n} a fait un plat. Sur la terre ferme.']],
  [/Creeper/, ['Un Creeper a fait un câlin explosif à {n}. 💥', '{n} a entendu « Tsssss ». Trop tard.', '{n} s\'est fait exploser. Le Creeper aussi, au moins.']],
  [/blew up|blown up|explosion|exploded/, ['{n} a explosé. Ça arrive. 💣', 'Boom. C\'était {n}.']],
  [/Zombie|Husk|Drowned|Zombified/, ['{n} a servi de buffet à un zombie. 🧟', 'Un zombie a dîné de {n}. Bon appétit à lui.']],
  [/Skeleton|Stray|shot/, ['{n} a servi de cible d\'entraînement. 🏹', 'Un squelette a mis une flèche dans le genou de {n}. Et ailleurs aussi.']],
  [/Spider/, ['{n} s\'est fait croquer par une araignée. 🕷️', 'Une araignée a gagné contre {n}. Ce n\'est pas glorieux.']],
  [/Enderman/, ['{n} a regardé un Enderman dans les yeux. Erreur fatale. 👀', '{n} a dévisagé la mauvaise personne.']],
  [/Dragon|Wyvern|Drake/, ['{n} a voulu caresser un dragon. Le dragon n\'était pas d\'accord. 🐉', '{n} a fini en snack pour dragon. 🐉🍗']],
  [/Wither/, ['{n} s\'est fait flétrir par le Wither. 💀', 'Le Wither a éteint {n}. Rideau.']],
  [/starved/, ['{n} est mort de faim. Il y avait pourtant un frigo plein. 🍗', '{n} a oublié de manger. Le classique.']],
  [/suffocated|in a wall/, ['{n} s\'est coincé dans un mur. Comme un fantôme raté. 🧱']],
  [/pricked|cactus|sweet berry/, ['{n} a fait un câlin à un cactus. Mauvais choix. 🌵', '{n} est mort piqué. Par une plante. 🌵']],
  [/froze/, ['{n} est mort de froid. Il fallait prendre une écharpe. 🥶']],
  [/lightning/, ['{n} a été choisi par les dieux. Pour être foudroyé. ⚡']],
  [/squashed|anvil|stalactite|stalagmite|impaled/, ['Quelque chose est tombé sur {n}. Ou {n} sur quelque chose. Aïe.']],
  [/magic|potion|withered away/, ['{n} a succombé à la magie noire. 🧪']],
];
const PHRASES_JOUEUR = ['{n} s\'est fait éliminer par {k}. Ambiance. ⚔️', '{k} a envoyé {n} faire un tour au respawn.', '{n} a perdu un duel contre {k}. GG {k}.'];
const PHRASES_AUTRE = ['{n} est mort. Personne ne sait vraiment comment. 🤷', 'RIP {n}. On t\'aimait bien.', '{n} a été rappelé au spawn. ⚰️'];
const PALIERS = { 1: 'Première mort pour {n}, bienvenue au club. 🎉', 10: '10 morts pour {n} ! Le respawn le connaît par cœur.', 25: '25 morts pour {n}. On commence à se poser des questions.', 50: '50 morts pour {n} ! Médaille d\'or du respawn. 🥇', 100: '100 morts pour {n}. Légendaire. 👑' };
// Arrivées et départs : « + Pseudo » en vert, « − Pseudo » en rouge (émojis de l'application, créés au premier démarrage)
const SIGNES = { arrivee: '**+**', depart: '**−**' };
const direPresence = (signe, nom) => reglages.actif('arrivees') && poster('discussion', () => ({ content: `${SIGNES[signe]} **${nom.replace(/_/g, '\\_')}**${fete() ? ` ${fete().signe}` : ''}`, allowedMentions: { parse: [] }, flags: MessageFlags.SuppressNotifications }));
async function chargerSignes(application) {
  const la = await application.emojis.fetch();
  for (const nom of Object.keys(SIGNES)) SIGNES[nom] = String(la.find(e => e.name === nom) ?? await application.emojis.create({ name: nom, attachment: `${import.meta.dirname}/public/${nom}.png` }));
}
let enLignePrecedent = null;
// Un salon par sujet : discussion (chat, arrivées, morts), annonce, succes, commandes
const salons = {};
let enAttente = []; // messages prêts avant que Discord soit connecté (démarrage du bot) : envoyés dès qu'il l'est
function poster(ou, contenu) { // contenu : fonction, appelée au moment de l'envoi
  if (!salonDiscord) { if (enAttente.length < 50) enAttente.push([ou, contenu]); return; }
  return (salons[ou] ?? salonDiscord).send(contenu()).catch(e => console.log(`Message (${ou}) :`, e.message));
}
function direSurDiscord(phrase, couleur, ou = 'discussion') {
  poster(ou, () => ({ embeds: [new EmbedBuilder().setColor(couleur === 0xf3c456 ? fete()?.couleur ?? couleur : couleur).setDescription(phrase)], allowedMentions: { parse: [] } }));
}
const auHasard = l => l[Math.floor(Math.random() * l.length)];
const mortsConnues = new Map();
let salonDiscord = null, clientDiscord = null;

async function causeDeMort(nom) {
  const log = await fs.readFile('/logs/latest.log', 'utf8').catch(() => '');
  const lignes = log.slice(-60000).replace(/§./g, '').split('\n').reverse();
  const debut = new RegExp(`MinecraftServer/\\]: (?:\\[[^\\]]*\\] ?)?${nom} `); // le pack met l'équipe devant le nom : « [Équipe]Nom »
  const l = lignes.find(x => debut.test(x) && !/ (joined|left) the game| has (made|reached|completed)| lost connection/.test(x));
  return l ? l.split(`MinecraftServer/]: `)[1].trim() : null;
}

async function annoncerMort(nom, total) {
  if (!reglages.actif('morts')) return;
  await pause(1500); // laisse le temps au message de mort d'arriver dans le journal
  const cause = await causeDeMort(nom) ?? '';
  const joueurs = [...mortsConnues.keys()].filter(x => x !== nom);
  const tueur = joueurs.find(k => cause.includes(` by ${k}`) || cause.includes(` ${k} `) || cause.endsWith(` ${k}`));
  let phrase = tueur ? auHasard(PHRASES_JOUEUR) : auHasard((PHRASES_MORT.find(([re]) => re.test(cause)) ?? [null, PHRASES_AUTRE])[1]);
  phrase = phrase.replaceAll('{n}', nom).replaceAll('{k}', tueur ?? '');
  const palier = PALIERS[total]?.replaceAll('{n}', nom);
  {
    const em = new EmbedBuilder().setColor(0x2b2d31).setDescription(`☠️ **${phrase}**${palier ? `\n🏅 ${palier}` : ''}`)
      .setFooter({ text: `${cause || 'mort mystérieuse'} · ${total} mort${total > 1 ? 's' : ''} au compteur` });
    await poster('discussion', () => ({ embeds: [em], allowedMentions: { parse: [] } }));
  }
  console.log(`Mort de ${nom} (${total}) : ${cause}`);
}

// ---------- Suivi des joueurs : arrivées, départs et morts annoncés sur Discord ----------
// Rien n'est affiché en jeu : le pack gère lui-même couleurs, équipes, joueurs et météo (/palma).
const suivi = new RconPersistant();
const vraisNoms = t => [...(t ?? '').matchAll(/([A-Za-z0-9_]{3,16}) \([0-9a-f-]{36}\)/g)].map(m => m[1]);
let suiviEnCours = false;
// Joueurs en ligne et morts, gardés sur le disque : après un redémarrage du bot, ce qui s'est passé entre-temps est annoncé
const SUIVI = '/etat/suivi.json';
let suiviEcrit = '';
async function reprendreSuivi() {
  try {
    const s = JSON.parse(await fs.readFile(SUIVI, 'utf8'));
    if (Date.now() - (await fs.stat(SUIVI)).mtimeMs > 30 * 6e4) return; // trop vieux : on repart de zéro, sans rien annoncer
    enLignePrecedent = new Set(s.enLigne); for (const [n, v] of Object.entries(s.morts)) mortsConnues.set(n, v);
  } catch {}
}
let suiviDate = 0;
async function garderSuivi() {
  const t = JSON.stringify({ enLigne: [...enLignePrecedent ?? []], morts: Object.fromEntries(mortsConnues) });
  if (t === suiviEcrit && Date.now() - suiviDate < 6e4) return;
  await fs.writeFile(SUIVI + '.tmp', t); await fs.rename(SUIVI + '.tmp', SUIVI); suiviEcrit = t; suiviDate = Date.now();
}

async function tourSuivi() {
  if (suiviEnCours) return;
  suiviEnCours = true;
  try {
    const liste = (await suivi.envoyer('list uuids')).split('\n').find(l => /^There are \d+ of a max of \d+ players online/.test(l.trim()));
    if (!liste) return;
    const noms = await verrou.expulser(vraisNoms(liste)); // serveur verrouillé : les autres sont expulsés, sans annonce d'arrivée
    // Rien au premier tour, pour ne pas tout annoncer au démarrage du bot
    if (enLignePrecedent) {
      for (const n of noms.filter(x => !enLignePrecedent.has(x))) { direPresence('arrivee', n); alertes.arrivee(n, noms).catch(e => console.log('Alertes :', e.message)); }
      for (const n of [...enLignePrecedent].filter(x => !noms.includes(x))) { direPresence('depart', n); alertes.depart(n); }
    }
    const arrive = noms.some(n => !enLignePrecedent?.has(n)); enLignePrecedent = new Set(noms);
    if (arrive) tourChunky(); // sans attendre : la pré-génération se met en pause
    for (const nom of noms) {
      // Objectif « morts » : compteur invisible en jeu. Un nouveau joueur sans mort n'a pas encore de score.
      // L'équipe peut être devant le nom : « [Équipe] Nom has 2 [☠ Morts] ».
      const rep = await suivi.envoyer(`scoreboard players get ${nom} morts`);
      const m = rep.match(new RegExp(`(?:^|\\s|\\])${nom} has (\\d+) `, 'm'));
      if (!m && !rep.includes(`for ${nom}; none is set`)) continue; // réponse illisible : on réessaie au tour suivant
      const morts = m ? +m[1] : 0, avant = mortsConnues.get(nom);
      mortsConnues.set(nom, morts);
      if (avant != null && morts > avant) annoncerMort(nom, morts).catch(() => {});
    }
    await garderSuivi().catch(e => console.log('Suivi :', e.message));
  } catch (e) {
    // Serveur éteint : tout le monde est déconnecté, les prochains arrivés seront annoncés. Simple lenteur : on garde la liste.
    if (enLignePrecedent && /ECONNREFUSED|EHOSTUNREACH|ENOTFOUND|EAI_AGAIN|connexion impossible/.test(`${e.code} ${e.message}`)) enLignePrecedent = new Set();
  } finally { suiviEnCours = false; }
}

// ---------- Actions exécutées par le VPS (sauvegarde, redémarrage) ----------
async function demanderAuVps(type, attente = 240000, contenu = '') {
  const id = randomUUID();
  await fs.writeFile(`/demandes/${id}.tmp`, contenu); await fs.rename(`/demandes/${id}.tmp`, `/demandes/${id}.${type}`); // jamais lue à moitié écrite
  for (const debut = Date.now(); Date.now() - debut < attente; await pause(2000)) {
    for (const ext of ['ok', 'erreur']) {
      try {
        const texte = await fs.readFile(`/demandes/${id}.${ext}`, 'utf8');
        await fs.rm(`/demandes/${id}.${ext}`, { force: true });
        return { ok: ext === 'ok', texte: texte.trim() };
      } catch {}
    }
  }
  await fs.rm(`/demandes/${id}.${type}`, { force: true }); // pas encore lue : ne doit pas s'exécuter plus tard, par surprise
  return { ok: false, texte: 'pas de réponse du VPS' };
}

// Prévient en jeu 30 s avant, puis redémarre
async function redemarrerServeur(motif) {
  const dire = t => rcon(`tellraw @a ${JSON.stringify({ text: `[Serveur] ${t}`, color: 'gold' })}`).catch(() => {});
  await dire(`Redémarrage dans 30 secondes (${motif}).`);
  await pause(20000);
  await dire('Redémarrage dans 10 secondes !');
  await pause(10000);
  return demanderAuVps('redemarrer');
}

// Arrêt et démarrage demandés par un admin. bot-etat/ferme.json = fermé exprès : lu par le panel et par discord-notif.sh, qui le retire à l'ouverture.
const FERME = '/etat/ferme.json';
const lireFerme = async () => { try { return JSON.parse(await fs.readFile(FERME, 'utf8')); } catch { return null; } };
let actionVps = null; // un arrêt, un démarrage ou un redémarrage à la fois
async function uneSeule(nom, f) {
  if (actionVps) return { ok: false, texte: `${actionVps} déjà en cours` };
  actionVps = nom; try { return await f(); } finally { actionVps = null; }
}
const arreterServeur = par => uneSeule('arrêt', async () => {
  if (await veille.sauvegardeEnCours()) return { ok: false, texte: 'sauvegarde en cours, réessaie dans quelques minutes' };
  const dire = t => rcon(`tellraw @a ${JSON.stringify({ text: `[Serveur] ${t}`, color: 'gold' })}`).catch(() => {});
  const liste = await rcon('list').catch(() => '');
  if (liste && !/There are 0 of/.test(liste)) { await dire(`Fermeture du serveur dans 30 secondes (demandée par ${par}).`); await pause(20000); await dire('Fermeture dans 10 secondes !'); await pause(10000); }
  if (liste) await rcon('save-all flush', 60000).catch(() => {});
  await fs.writeFile(FERME, JSON.stringify({ par, t: Date.now() }));
  const r = await demanderAuVps('arreter'); if (!r.ok) await fs.rm(FERME, { force: true }); return r;
});
const demarrerServeur = () => uneSeule('démarrage', async () => { const r = await demanderAuVps('demarrer'); if (r.ok) await fs.rm(FERME, { force: true }); return r; });

// Nouveau monde, retour à l'ancien, suppression de l'ancien : monde.sh sur le VPS
const changerMonde = (quoi, graine, par) => uneSeule('changement de monde', async () => {
  if (quoi === 'supprimer') return demanderAuVps('monde', 600000, 'supprimer\n');
  if (await veille.sauvegardeEnCours()) return { ok: false, texte: 'sauvegarde en cours, réessaie dans quelques minutes' };
  const regles = await monde.regles(), dire = t => rcon(`tellraw @a ${JSON.stringify({ text: `[Serveur] ${t}`, color: 'gold' })}`).catch(() => {});
  if (quoi === 'nouveau' && !Object.keys(regles).length) return { ok: false, texte: 'les règles du monde actuel sont illisibles, réessaie' };
  const liste = await rcon('list').catch(() => '');
  if (quoi !== 'restaurer' && liste && !/There are 0 of/.test(liste)) { await dire(`Changement de monde dans 1 minute (demandé par ${par}).`); await pause(50000); await dire('Changement de monde dans 10 secondes !'); await pause(10000); }
  if (liste) await rcon('save-all flush', 60000).catch(() => {});
  const r = await demanderAuVps('monde', 1800000, `${quoi}\n${graine}\n${JSON.stringify(regles)}\n`);
  if (r.ok) {
    await fs.rm(FERME, { force: true }); mortsConnues.clear(); // compteurs de morts d'un autre monde : pas de fausse annonce
    await historique.ajouter([{ t: Date.now(), type: 'serveur', texte: { nouveau: 'Nouveau monde', retour: 'Retour à l\'ancien monde', restaurer: 'Sauvegarde restaurée' }[quoi], monde: true }]); await chunky.changerMonde(quoi);
  }
  return r;
});

// ---------- État du serveur ----------
async function lireEtat() {
  const etat = { enLigne: false, joueurs: [], max: 0, tps: null, mspt: null };
  try {
    const liste = await rcon('list uuids');
    const m = liste.match(/There are (\d+) of a max of (\d+) players online:?[ \t]*(.*)/);
    etat.enLigne = true;
    if (m) { etat.max = +m[2]; etat.joueurs = vraisNoms(m[3]); }
    const lignes = (await rcon('neoforge tps')).split('\n');
    const l = lignes.find(x => /^Overall/i.test(x)) ?? lignes.find(x => /^Overworld/i.test(x)) ?? '';
    etat.mondes = lignes.map(x => x.match(/^(.+?): ([\d.]+) TPS \(([\d.]+) ms/)).filter(m => m && m[1] !== 'Overall').map(m => ({ nom: m[1], ms: +m[3] })).sort((a, b) => b.ms - a.ms);
    const t = l.match(/([\d.]+) TPS \(([\d.]+) ms/);
    if (t) { etat.tps = +t[1]; etat.mspt = +t[2]; }
  } catch {}
  try {
    const mi = await fs.readFile('/proc/meminfo', 'utf8');
    const v = k => +mi.match(new RegExp(`${k}:\\s+(\\d+)`))[1] / 1048576;
    etat.memTotale = v('MemTotal'); etat.memUtilisee = etat.memTotale - v('MemAvailable');
  } catch {}
  etat.ferme = etat.enLigne ? null : await lireFerme(); etat.verrou = verrou.lire();
  return etat;
}

function embedEtat(e) {
  const em = new EmbedBuilder()
    .setTitle(e.enLigne ? '🟢 Serveur en ligne' : '🔴 Serveur hors ligne')
    .setColor(e.enLigne ? 0x57f287 : 0xed4245)
    .addFields({ name: 'Adresse', value: `\`${ADRESSE}\``, inline: true });
  if (e.enLigne) {
    em.addFields(
      { name: `Joueurs (${e.joueurs.length}/${e.max})`, value: e.joueurs.length ? e.joueurs.join(', ') : 'Personne', inline: true },
      { name: 'Performances', value: e.tps != null ? `${e.tps.toFixed(1)} TPS · ${e.mspt.toFixed(0)} ms/tick` : 'inconnues', inline: true },
    );
  }
  if (e.memTotale) em.addFields({ name: 'Mémoire du VPS', value: `${e.memUtilisee.toFixed(1)} / ${e.memTotale.toFixed(1)} Go`, inline: true });
  return em.setFooter({ text: 'Mis à jour' }).setTimestamp();
}

// ---------- Statistiques des joueurs (fichiers stats du monde) ----------
async function lireStats() {
  const cache = JSON.parse(await fs.readFile('/data/usercache.json', 'utf8').catch(() => '[]'));
  const noms = Object.fromEntries(cache.map(c => [c.uuid, c.name]));
  const dossier = '/data/world/stats';
  const joueurs = [];
  for (const f of await fs.readdir(dossier).catch(() => [])) {
    if (!f.endsWith('.json')) continue;
    const uuid = f.slice(0, -5);
    try {
      const s = JSON.parse(await fs.readFile(`${dossier}/${f}`, 'utf8')).stats ?? {};
      const c = s['minecraft:custom'] ?? {};
      const somme = o => Object.values(o ?? {}).reduce((a, b) => a + b, 0);
      const cm = Object.entries(c).filter(([k]) => k.endsWith('_one_cm') && !k.includes('fall')).reduce((a, [, v]) => a + v, 0);
      const km_ = (...cles) => cles.reduce((a, k) => a + (c[`minecraft:${k}_one_cm`] ?? 0), 0) / 100000;
      const top = (o, nommer = nomObjet) => { const e = Object.entries(o ?? {}).filter(([k]) => k !== 'minecraft:air').sort((a, b) => b[1] - a[1])[0]; return e ? { nom: nommer(e[0]), n: e[1] } : null; };
      joueurs.push({
        aPied: km_('walk', 'sprint', 'crouch'),
        nage: km_('swim', 'walk_under_water', 'walk_on_water'),
        vol: km_('fly', 'aviate'),
        monture: km_('horse', 'boat', 'minecart', 'pig', 'strider', 'happy_ghast'),
        chute: (c['minecraft:fall_one_cm'] ?? 0) / 100,
        blocFavori: top(s['minecraft:mined']),
        monstreFavori: top(s['minecraft:killed'], nomCreature),
        objetFavori: top(s['minecraft:crafted']),
        tueur: top(s['minecraft:killed_by'], nomCreature),
        coffresOuverts: c['minecraft:open_chest'] ?? 0,
        manges: Object.entries(s['minecraft:used'] ?? {}).filter(([k]) => /apple|bread|beef|pork|chicken|mutton|cod|salmon|potato|carrot|stew|pie|cookie|melon|berr|soup|steak|kelp/.test(k)).reduce((a, [, v]) => a + v, 0),
        uuid, nom: noms[uuid] ?? uuid.slice(0, 8),
        temps: (c['minecraft:play_time'] ?? 0) / 20,
        morts: c['minecraft:deaths'] ?? 0,
        monstres: c['minecraft:mob_kills'] ?? 0,
        joueursTues: c['minecraft:player_kills'] ?? 0,
        distance: cm / 100000,
        mines: somme(s['minecraft:mined']),
        fabriques: somme(s['minecraft:crafted']),
        degatsDonnes: (c['minecraft:damage_dealt'] ?? 0) / 20,
        degatsRecus: (c['minecraft:damage_taken'] ?? 0) / 20,
        sauts: c['minecraft:jump'] ?? 0,
        coffres: c['lootr:looted_stat'] ?? 0,
        dodos: c['minecraft:sleep_in_bed'] ?? 0,
      });
    } catch {}
  }
  return joueurs;
}
const duree = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
const nb = n => Math.round(n).toLocaleString('fr-BE');
const km = n => `${n.toLocaleString('fr-BE', { maximumFractionDigits: 1 })} km`;

// ---------- Mesures et fiche, chaque minute ----------
async function majStatut(client) {
  const etat = await lireEtat(); await chargerNoms();
  await historique.mesurer(etat);
  await veille.tour(etat).catch(e => console.log('Veille :', e.message));
  for (const x of await crashs.nouveaux().catch(e => { console.log('Crashs :', e.message); return []; }))
    if (reglages.actif('crashs')) direSurDiscord(`💥 **Crash : ${x.description}**\n${x.suspects.length ? `Mod suspect : **${x.suspects[0].nom}** ${x.suspects[0].version ?? ''}` : 'Aucun mod désigné.'}${x.fois > 1 ? `\nDéjà vu ${x.fois} fois.` : ''}\nDétail à copier : https://${ADRESSE}/#crashs`, 0xed4245, 'commandes');
  if (reglages.salon('annonce')) await majInfos(client, etat).catch(e => console.log('Infos :', e.message));
}

// ---------- Fiche du serveur, dans le salon d'annonces : un seul message, modifié chaque minute ----------
const INFOS = '/etat/infos.json';
async function retirerFiche(client) { // fiche coupée, ou salon changé : pas de vieille fiche figée
  const j = await fichierJson(INFOS, null); if (!j) return;
  try { await (await client.channels.fetch(j.salon)).messages.delete(j.messageId); } catch (e) { if (![10003, 10008].includes(e.code)) throw e; }
  await fs.rm(INFOS, { force: true });
}
async function majInfos(client, e) {
  if (!reglages.actif('fiche')) return retirerFiche(client);
  const v = await lireVersions(), demarre = historique.chercher({ types: ['serveur'], texte: 'démarré', nombre: 1 })[0]?.t;
  const pseudos = e.joueurs.map(j => j.replace(/_/g, '\\_')).join(', '), quand = demarre ? ` <t:${Math.floor(demarre / 1000)}:R>` : '';
  const f = fete();
  const embed = new EmbedBuilder()
    .setTitle(f ? `${f.signe} Palma · ${f.titre} !` : 'Palma').setURL(`https://${ADRESSE}`).setColor(e.enLigne ? f?.couleur ?? 0xf3c456 : 0xed4245).setThumbnail(`https://${ADRESSE}/logo${f ? `-${f.code}` : ''}.png`).setImage(f ? `https://${ADRESSE}/banniere-${f.code}.png` : null)
    .setDescription(e.enLigne ? `${e.verrou ? '🔒 **En test**, réservé à quelques joueurs' : '🟢 **En ligne**'}, démarré${quand}` : '🔴 **Fermé pour le moment**')
    .addFields(
      { name: 'Adresse', value: `\`${ADRESSE}\``, inline: true },
      { name: 'Version', value: `Palma ${v.PACK_VERSION ?? '?'}`, inline: true },
      { name: 'Joueurs', value: e.enLigne ? `${e.joueurs.length} sur ${e.max}` : 'Aucun', inline: true },
      ...(pseudos ? [{ name: 'En jeu', value: pseudos }] : []),
      { name: 'Rejoindre', value: 'Demande la whitelist à un admin, installe le modpack Palma dans la même version, puis connecte-toi avec l\'adresse.' })
    .setFooter({ text: 'Redémarrage chaque nuit à 5 h' }).setTimestamp();
  const contenu = { embeds: [embed], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Ouvrir le panel').setURL(`https://${ADRESSE}`),
    new ButtonBuilder().setCustomId('alerte:menu').setStyle(ButtonStyle.Secondary).setLabel('Préviens-moi').setEmoji('🔔'))] };
  const salon = await client.channels.fetch(reglages.salon('annonce'));
  let id = null; try { const j = JSON.parse(await fs.readFile(INFOS, 'utf8')); if (j.salon === salon.id) id = j.messageId; else await retirerFiche(client); } catch {}
  if (id) { try { await salon.messages.edit(id, contenu); return; } catch (x) { if (x.code !== 10008) throw x; } } // 10008 = message supprimé : on le recrée
  const msg = await salon.send(contenu);
  await fs.writeFile(INFOS, JSON.stringify({ salon: salon.id, messageId: msg.id }));
  console.log('Fiche du serveur publiée');
}

// ---------- Guide épinglé (mis à jour à chaque démarrage du bot) ----------
const AIDE = '/etat/aide.json';
function embedsAide() {
  const f = fete();
  return [
    new EmbedBuilder().setColor(f?.couleur ?? 0x57f287).setThumbnail(f ? `https://${ADRESSE}/logo-${f.code}.png` : null).setTitle('📖 Sur Discord')
      .setDescription('`/panel` · site du serveur : ton profil, quêtes, classements\n`/statut` · état du serveur, joueurs et performances\n`/joueurs` · qui est connecté\n`/stats` · classement, ou statistiques détaillées d\'un joueur\n`/meteo` · météo et heure en jeu\n`/chunky` · avancement de la pré-génération de la carte\n`/previens-moi` · un message privé quand un ami arrive en jeu\n\n💬 Les commandes marchent seulement dans ce salon.' + `\nPour parler avec les joueurs en jeu : <#${reglages.salon('discussion')}>. Annonces : <#${reglages.salon('annonce')}>. Succès et quêtes : <#${reglages.salon('succes')}>.`),
    new EmbedBuilder().setColor(0x4cc3d9).setTitle('🎮 En jeu')
      .addFields(
        { name: 'Au quotidien', value: '`Maj + F` ou `/palma` · menu avec toutes les commandes, à cliquer\n`/afk` · se mettre absent (automatique après 10 min sans rien faire)\n`/votejour` · passer la nuit sans dormir, si la majorité clique oui\n`/voteredemarrage` · redémarrer le serveur, si tous les joueurs sont d\'accord\n`[item]` dans le chat · montre l\'objet que tu tiens en main' },
        { name: 'Palma', value: '`/palma ile` et `/palma retour` · aller sur l\'île, revenir\n`/palma solde` · tes Palmes\n`/palma payer <joueur> <montant>` · envoyer des Palmes\n`/palma classement` · classement\n`/palma couleur` · couleur de ton pseudo ou de ton équipe\n`/palma langue fr` · textes du modpack en français' }),
    new EmbedBuilder().setColor(0xf3c456).setTitle('💬 Régler son tchat')
      .addFields(
        { name: 'Choisir ce que tu reçois : /tchat', value: 'Clique sur une ligne pour l\'afficher ou la masquer : succès des autres, quêtes terminées, arrivées et départs, absences. Ton choix est gardé. Tes propres succès, les quêtes de ton équipe, les joueurs et les messages du serveur restent toujours visibles.' },
        { name: 'Trier la vue : les onglets (mod Palma Tchat)', value: 'Ouvre le tchat et clique sur un onglet, ou fais `Ctrl + Tab`. \n**Joueurs** : discussions, Discord, arrivées et départs\n**Succès** : succès et quêtes\n**Serveur** : annonces, absences et le reste\nLe chiffre compte les messages pas encore lus. L\'onglet reste actif quand tu fermes le tchat, et rien n\'est perdu.' },
        { name: 'Écrire en privé', value: '`/msg <joueur> <message>`, ou clique sur un pseudo dans le tchat. Les messages privés sont en rose (✉), avec un petit son, et restent visibles dans tous les onglets. Si quelqu\'un cite ton pseudo, son message s\'affiche en doré.' },
        { name: 'Lire les messages', value: '★ un joueur a obtenu un succès\n✔ une équipe a terminé une quête\n**+** et **−** quelqu\'un arrive ou part\nPasse la souris sur un titre pour voir la description.' },
        { name: 'Taille et largeur', value: 'Dans le jeu : Options, puis Paramètres du chat.' }),
    new EmbedBuilder().setColor(0xed4245).setTitle('🔒 Commandes réservées aux admins')
      .addFields(
        { name: 'Serveur', value: '`/sauvegarde` · lancer une sauvegarde\n`/sauvegardes` · liste des sauvegardes\n`/redemarrer` · redémarrer, joueurs prévenus 30 s avant\n`/arreter` et `/demarrer` · fermer le serveur, le rouvrir\n`/maj` · mettre à jour le modpack depuis CurseForge : sauvegarde, fermeture, mise à jour, réouverture\n`/performances` · TPS de chaque monde\n`/journal` · dernières erreurs du serveur\n`/commande` · commande dans la console' },
        { name: 'Joueurs', value: '`/annonce` · annonce à l\'écran et dans le chat\n`/whitelist` · ajouter, retirer, voir la liste\n`/kick` · expulser\n`/ban` et `/deban` · bannir, débannir' },
        { name: 'En jeu (opérateurs)', value: '`/admin` · entrer dans le mode admin, ou en sortir : créatif, vol, invisible, toutes les commandes et protections ouvertes. Sans lui, un opérateur est un joueur normal. Chaque passage est noté dans le panel.' }),
  ];
}
async function majAide(salon) {
  const embeds = embedsAide();
  let id = null;
  try { id = JSON.parse(await fs.readFile(AIDE, 'utf8')).messageId; } catch {}
  if (id) {
    try { const msg = await salon.messages.fetch(id); await msg.edit({ embeds }); return console.log('Guide mis à jour'); }
    catch (e) { if (e.code !== 10008) throw e; } // 10008 = message supprimé : on le recrée
  }
  const msg = await salon.send({ embeds });
  await fs.writeFile(AIDE, JSON.stringify({ messageId: msg.id }));
  await msg.pin();
  console.log('Guide envoyé et épinglé');
}

// ---------- Commandes ----------
const ADMIN = PermissionFlagsBits.ManageGuild;
// Comptes Discord admins du bot même sans « Gérer le serveur ». Discord cache une commande à qui n'a pas le droit par défaut :
// les commandes admin sont donc visibles de tous, et c'est executer() qui refuse.
const enMembre = m => ({ id: m.id, nom: m.displayName, pseudo: m.user.username, bot: m.user.bot, avatar: m.user.displayAvatarURL({ extension: 'png', size: 64 }) });
const admins = new Admins({ fondateurs: (process.env.DISCORD_ADMINS ?? '').split(',').map(x => x.trim()).filter(Boolean), discord: {
  profil: async id => { if (!salonDiscord) throw new Error('Discord pas encore prêt'); try { return enMembre(await salonDiscord.guild.members.fetch(id)); } catch (e) { if ([10007, 10013].includes(e.code)) return false; throw e; } }, // false = pas membre
  chercher: async query => { if (!salonDiscord) throw new Error('Discord pas encore prêt'); return [...(await salonDiscord.guild.members.search({ query, limit: 10, cache: false })).values()].map(enMembre).filter(m => !m.bot); } } });
const ADMINS = admins.liste; // mis à jour sur place quand on nomme ou retire quelqu'un depuis le panel
const commandes = [
  new SlashCommandBuilder().setName('statut').setDescription('État du serveur Minecraft'),
  new SlashCommandBuilder().setName('joueurs').setDescription('Joueurs connectés'),
  new SlashCommandBuilder().setName('panel').setDescription('Lien du panel web : ton profil, les classements, le serveur'),
  new SlashCommandBuilder().setName('sauvegarde').setDescription('Lancer une sauvegarde maintenant'),
  new SlashCommandBuilder().setName('redemarrer').setDescription('Redémarrer le serveur (prévient les joueurs 30 s avant)'),
  new SlashCommandBuilder().setName('arreter').setDescription('Fermer le serveur jusqu\'à nouvel ordre (prévient les joueurs 30 s avant)'),
  new SlashCommandBuilder().setName('demarrer').setDescription('Démarrer le serveur fermé'),
  new SlashCommandBuilder().setName('maj').setDescription('Mettre à jour le modpack du serveur : sauvegarde, fermeture, mise à jour, réouverture'),
  new SlashCommandBuilder().setName('commande').setDescription('Exécuter une commande dans la console du serveur'),
  new SlashCommandBuilder().setName('whitelist').setDescription('Gérer la liste blanche'),
  new SlashCommandBuilder().setName('annonce').setDescription('Afficher une annonce en jeu (écran + chat)'),
  new SlashCommandBuilder().setName('kick').setDescription('Expulser un joueur'),
  new SlashCommandBuilder().setName('ban').setDescription('Bannir un joueur'),
  new SlashCommandBuilder().setName('deban').setDescription('Lever le bannissement d\'un joueur'),
  new SlashCommandBuilder().setName('sauvegardes').setDescription('Liste des sauvegardes disponibles'),
  new SlashCommandBuilder().setName('journal').setDescription('Dernières erreurs du serveur depuis son démarrage'),
  new SlashCommandBuilder().setName('performances').setDescription('TPS de chaque monde'),
  new SlashCommandBuilder().setName('meteo').setDescription('Météo et heure en jeu'),
  new SlashCommandBuilder().setName('chunky').setDescription('Avancement de la pré-génération de la carte'),
  new SlashCommandBuilder().setName('previens-moi').setDescription('Recevoir un message privé quand un ami arrive en jeu'),
  new SlashCommandBuilder().setName('stats').setDescription('Statistiques d\'un joueur, ou classement de tous les joueurs'),
];
const RESERVEES = ['sauvegarde', 'maj', 'redemarrer', 'arreter', 'demarrer', 'commande', 'whitelist', 'annonce', 'kick', 'ban', 'deban', 'sauvegardes', 'journal', 'performances'];
const nettoyer = t => t.replace(/[\r\n]+/g, ' ').trim();
const taille = o => o >= 1073741824 ? `${(o / 1073741824).toFixed(1)} Go` : `${Math.round(o / 1048576)} Mo`;
const PSEUDO = /^[A-Za-z0-9_]{3,16}$/;

// Ce qui est écrit dans l'historique pour une commande d'admin (rien pour une simple lecture)
function noteAction(i) {
  const o = k => i.options.getString(k)?.trim() ?? '', raison = () => o('raison') ? ` (${o('raison')})` : '';
  switch (i.commandName) {
    case 'sauvegarde': return 'Sauvegarde demandée';
    case 'redemarrer': return 'Redémarrage demandé';
    case 'arreter': return 'Arrêt du serveur demandé';
    case 'demarrer': return 'Démarrage du serveur demandé';
    case 'maj': return i.options.getString('fichier') ? `Version forcée du modpack demandée (fichier CurseForge ${i.options.getString('fichier')})` : 'Mise à jour du modpack demandée (CurseForge)';
    case 'commande': return `/${o('texte').replace(/^\//, '')}`;
    case 'annonce': return `Annonce : ${o('texte')}`;
    case 'whitelist': { const s = i.options.getSubcommand(); return s === 'liste' ? null : `Liste blanche : ${o('pseudo')} ${s === 'ajouter' ? 'ajouté' : 'retiré'}`; }
    case 'kick': return `Expulsion de ${o('pseudo')}${raison()}`;
    case 'ban': return `Bannissement de ${o('pseudo')}${raison()}`;
    case 'deban': return `Débannissement de ${o('pseudo')}`;
    default: return null;
  }
}

// Listes de pseudos proposées dans les formulaires
const fichierJson = async (f, d = []) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };
const parNom = l => [...new Set(l.filter(n => PSEUDO.test(n)))].sort((x, y) => x.localeCompare(y));
const SOURCES = {
  // Discord attend la fenêtre en moins de 3 s
  connectes: async () => { const l = await Promise.race([rcon('list uuids', 2000), pause(2200).then(() => { throw new Error('le serveur Minecraft ne répond pas.'); })]); return parNom(vraisNoms(l.match(/players online:?[ \t]*(.*)/)?.[1] ?? '')); },
  connus: async () => parNom((await lireStats()).map(j => j.nom)),
  bannis: async () => parNom((await fichierJson('/data/banned-players.json')).map(j => j.name)),
  autorises: async () => parNom((await fichierJson('/data/whitelist.json')).map(j => j.name)),
};
const REFUS = { content: 'Commande réservée aux admins du serveur Minecraft.', flags: MessageFlags.Ephemeral };
const estAdmin = i => i.memberPermissions?.has(ADMIN) || ADMINS.includes(i.user.id);

async function executer(i) {
  if (RESERVEES.includes(i.commandName) && !estAdmin(i)) return i.reply(REFUS);
  const note = noteAction(i);
  if (note) await historique.noter(i.member?.displayName ?? i.user.username, i.via ?? 'Discord', note);

  switch (i.commandName) {
    case 'statut':
      await i.deferReply();
      return i.editReply({ embeds: [embedEtat(await lireEtat())] });

    case 'joueurs': {
      const e = await lireEtat();
      if (!e.enLigne) return i.reply('🔴 Le serveur est hors ligne.');
      return i.reply(e.joueurs.length ? `🎮 **${e.joueurs.length}/${e.max}** connectés : ${e.joueurs.join(', ')}` : '😴 Personne n\'est connecté.');
    }

    case 'panel':
      return i.reply({ content: `🖥️ Panel du serveur : https://${ADRESSE}\nConnexion avec ton compte Discord : ton profil, les quêtes, les classements et l\'état du serveur.`, flags: MessageFlags.Ephemeral });

    case 'previens-moi': return alertes.menu(i);

    case 'sauvegarde': {
      await i.deferReply();
      const r = await demanderAuVps('sauvegarde', 840000); // 10 Go : 4 à 7 min. Discord accepte la réponse pendant 15 min
      return i.editReply(r.ok ? `💾 Sauvegarde réussie : \`${r.texte}\`` : `❌ Sauvegarde échouée : ${r.texte}`);
    }

    case 'redemarrer': {
      await i.deferReply();
      await i.editReply('🟠 Redémarrage dans 30 s, les joueurs sont prévenus…');
      const r = await uneSeule('redémarrage', () => redemarrerServeur(`demandé par ${i.member?.displayName ?? i.user.username}`)); if (r.ok) await fs.rm(FERME, { force: true });
      return i.editReply(r.ok ? '✅ Serveur redémarré. Il sera jouable dans 1 à 2 minutes.' : `❌ Échec du redémarrage : ${r.texte}`);
    }

    case 'arreter': {
      await i.deferReply();
      await i.editReply('🟠 Fermeture du serveur, les joueurs sont prévenus…');
      const r = await arreterServeur(i.member?.displayName ?? i.user.username);
      return i.editReply(r.ok ? '🔴 Serveur fermé. Il le reste jusqu\'à ce qu\'un admin le démarre, ou jusqu\'à une mise à jour du modpack.' : `❌ Serveur pas arrêté : ${r.texte}`);
    }

    case 'demarrer': {
      await i.deferReply();
      const r = await demarrerServeur();
      return i.editReply(r.ok ? '✅ Serveur lancé. Il sera jouable dans 2 à 3 minutes.' : `❌ Serveur pas démarré : ${r.texte}`);
    }

    case 'maj': {
      const id = randomUUID(); // écrit puis renommé : le VPS ne lit jamais un fichier à moitié écrit
      const fichier = i.options.getString('fichier'); // numéro CurseForge contrôlé par le panel (« Forcer une version »)
      await fs.writeFile(`/demandes/${id}.tmp`, fichier ? `curseforge:${fichier}\n` : 'curseforge\n');
      await fs.rename(`/demandes/${id}.tmp`, `/demandes/${id}.maj`);
      console.log(`Mise à jour demandée par ${i.user.username}`);
      return i.reply('🔄 Mise à jour lancée. Les étapes s\'affichent dans le salon du bot.');
    }

    case 'commande': {
      const cmd = i.options.getString('texte').replace(/^\//, '');
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      try {
        const out = await rcon(cmd);
        return i.editReply(`\`/${cmd}\`\n\`\`\`\n${(out || '(aucune réponse)').slice(0, 1800)}\n\`\`\``);
      } catch (e) { return i.editReply(`❌ ${e.message}`); }
    }

    case 'whitelist': {
      const sous = i.options.getSubcommand(), pseudo = i.options.getString('pseudo');
      if (pseudo && !PSEUDO.test(pseudo)) return i.reply({ content: 'Pseudo Minecraft invalide.', flags: MessageFlags.Ephemeral });
      await i.deferReply();
      try {
        const out = await rcon(sous === 'liste' ? 'whitelist list' : `whitelist ${sous === 'ajouter' ? 'add' : 'remove'} ${pseudo}`);
        const fr = out
          .replace(/There are (\d+) whitelisted players?(\(s\))?:/, (_, n) => `**${n}** joueur(s) autorisé(s) :`)
          .replace(/There are no whitelisted players/, 'Personne n\'est dans la liste blanche.')
          .replace(/Added (\S+) to the whitelist/, '✅ **$1** ajouté à la liste blanche.')
          .replace(/Removed (\S+) from the whitelist/, '✅ **$1** retiré de la liste blanche (déconnecté s\'il était en jeu).')
          .replace(/Player is already whitelisted/, `ℹ️ **${pseudo}** est déjà dans la liste blanche.`)
          .replace(/Player is not whitelisted/, `ℹ️ **${pseudo}** n'est pas dans la liste blanche.`)
          .replace(/That player does not exist/, `❌ Aucun compte Minecraft ne s'appelle **${pseudo}**.`);
        return i.editReply(`📋 ${fr}`);
      } catch (e) { return i.editReply(`❌ ${e.message}`); }
    }

    case 'annonce': {
      const texte = nettoyer(i.options.getString('texte'));
      await i.deferReply();
      try {
        await rcon('title @a times 10 100 20');
        await rcon(`title @a title ${JSON.stringify({ text: 'Annonce', color: 'gold', bold: true })}`);
        await rcon(`title @a subtitle ${JSON.stringify({ text: texte.slice(0, 60), color: 'yellow' })}`);
        await rcon(`tellraw @a ${JSON.stringify(['', { text: '[Annonce] ', color: 'gold', bold: true }, { text: texte, color: 'yellow' }])}`);
        direSurDiscord(`📢 **Annonce**\n${texte}`, 0xf3c456, 'annonce');
        return i.editReply(`📢 Annonce affichée en jeu et dans le salon d'annonces : ${texte}`);
      } catch (e) { return i.editReply(`❌ ${e.message}`); }
    }

    case 'kick': case 'ban': case 'deban': {
      const pseudo = i.options.getString('pseudo');
      if (!PSEUDO.test(pseudo)) return i.reply({ content: 'Pseudo Minecraft invalide.', flags: MessageFlags.Ephemeral });
      const raison = nettoyer(i.options.getString('raison') ?? '') || (i.commandName === 'kick' ? 'Expulsé par un administrateur' : 'Banni par un administrateur');
      await i.deferReply();
      try {
        const cmd = { kick: `kick ${pseudo} ${raison}`, ban: `ban ${pseudo} ${raison}`, deban: `pardon ${pseudo}` }[i.commandName];
        const out = await rcon(cmd);
        const fr = out
          .replace(/^Kicked (\S+): (.*)$/, '👢 **$1** expulsé ($2).')
          .replace(/^Banned (\S+): (.*)$/, '🔨 **$1** banni ($2).')
          .replace(/^Unbanned (\S+)$/, '✅ **$1** n\'est plus banni.')
          .replace(/^No player was found$/, `❌ **${pseudo}** n'est pas connecté.`)
          .replace(/^Nothing changed\. The player is already banned$/, `ℹ️ **${pseudo}** est déjà banni.`)
          .replace(/^Nothing changed\. The player isn't banned$/, `ℹ️ **${pseudo}** n'est pas banni.`)
          .replace(/^That player does not exist$/, `❌ Aucun compte Minecraft ne s'appelle **${pseudo}**.`);
        return i.editReply(fr || '✅ Fait.');
      } catch (e) { return i.editReply(`❌ ${e.message}`); }
    }

    case 'sauvegardes': {
      const fichiers = [];
      for (const nom of await fs.readdir('/sauvegardes').catch(() => [])) {
        const st = await fs.stat(`/sauvegardes/${nom}`).catch(() => null);
        if (st?.isFile() && !nom.startsWith('.')) fichiers.push({ nom, st });
      }
      fichiers.sort((a, b) => b.st.mtimeMs - a.st.mtimeMs);
      if (!fichiers.length) return i.reply({ content: 'Aucune sauvegarde pour l\'instant.', flags: MessageFlags.Ephemeral });
      const total = fichiers.reduce((s, f) => s + f.st.size, 0);
      const lignes = fichiers.slice(0, 20).map(f => `<t:${Math.floor(f.st.mtimeMs / 1000)}:f> · ${taille(f.st.size)} · \`${f.nom}\``);
      return i.reply({ embeds: [new EmbedBuilder().setTitle(`💾 ${fichiers.length} sauvegarde(s) · ${taille(total)}`).setColor(0x5865f2)
        .setDescription(lignes.join('\n') + (fichiers.length > 20 ? `\n… et ${fichiers.length - 20} plus anciennes` : ''))
        .setFooter({ text: 'Toutes les 12 h, gardées 2 jours. Restauration : à faire sur le VPS.' })], flags: MessageFlags.Ephemeral });
    }

    case 'journal': {
      const log = await fs.readFile('/logs/latest.log', 'utf8').catch(() => '');
      if (!log) return i.reply({ content: 'Journal introuvable.', flags: MessageFlags.Ephemeral });
      const lignes = log.split('\n');
      const debut = lignes.findLastIndex(l => l.includes(']: Done ('));
      const erreurs = lignes.slice(debut + 1).filter(l => /\/(ERROR|FATAL)\]|Can't keep up|Exception/.test(l) && !l.includes('invalid recipe request')).slice(-15);
      const texte = erreurs.length ? erreurs.map(l => l.slice(0, 180)).join('\n').slice(-1850) : 'Aucune erreur depuis le dernier démarrage. 👍';
      return i.reply({ content: `📜 **Dernières erreurs depuis le démarrage**\n\`\`\`\n${texte}\n\`\`\``, flags: MessageFlags.Ephemeral });
    }

    case 'meteo': {
      await i.deferReply();
      try {
        const teste = async c => (await rcon(`execute if predicate {condition:"minecraft:weather_check",${c}:true}`)).includes('Test passed');
        const orage = await teste('thundering'), pluie = await teste('raining');
        const t = +((await rcon('time query daytime')).match(/The time is (\d+)/) ?? [])[1];
        const part = +((await rcon('gamerule playersSleepingPercentage')).match(/: (\d+)/)?.[1] ?? 100);
        const em = new EmbedBuilder().setColor(orage ? 0x4f545c : pluie ? 0x5865f2 : 0xfee75c)
          .setTitle(orage ? '⛈️ Orage' : pluie ? '🌧️ Pluie' : '☀️ Beau temps');
        if (!Number.isNaN(t)) {
          const tick = ((t % 24000) + 24000) % 24000;
          const h = Math.floor((tick / 1000 + 6) % 24), mn = Math.floor((tick % 1000) * 60 / 1000);
          const [phase, fin] = tick < 12000 ? ['🌤️ Jour', 12000] : tick < 13800 ? ['🌇 Coucher du soleil', 13800] : tick < 22200 ? ['🌙 Nuit', 22200] : ['🌅 Lever du soleil', 24000];
          const reste = Math.ceil((fin - tick) / 20 / 60);
          const suivant = { 12000: 'Le soleil se couche', 13800: 'La nuit tombe', 22200: 'Le jour se lève', 24000: 'Le jour se lève' }[fin];
          em.setDescription(`🕐 **${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}** · ${phase}\n${suivant} dans ~${reste} min${tick >= 13800 && tick < 22200 ? `\n🛏️ ${part >= 100 ? 'Tous les joueurs doivent' : `${part} % des joueurs doivent`} dormir pour passer la nuit.` : ''}`);
        }
        if (orage) em.setFooter({ text: 'Pendant l\'orage, les monstres apparaissent même en plein jour.' });
        return i.editReply({ embeds: [em] });
      } catch (e) { return i.editReply(`❌ ${e.message}`); }
    }

    case 'chunky': {
      await i.deferReply();
      const props = Object.fromEntries((await fs.readFile('/data/config/chunky/tasks/minecraft/overworld.properties', 'utf8').catch(() => ''))
        .split('\n').map(l => l.split('=')).filter(p => p.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
      let enCours = false, faits = +props.chunks || 0, eta = null, vitesse = null;
      try {
        const p = await rcon('chunky progress');
        const m = p.match(/Processed: (\d+) chunks \(([\d.]+)%\), ETA: ([\d:]+), Rate: ([\d.]+) cps/);
        if (m) { enCours = true; faits = +m[1]; eta = m[3]; vitesse = +m[4];
          // Chunky n'écrit son fichier qu'à la pause ou à la fin : pendant la tâche, la zone vient de la sélection
          const z = await rcon('chunky selection'), c = z.match(/Center: (-?[\d.]+), (-?[\d.]+)/), ra = z.match(/Radius: ([\d.]+)/), fo = z.match(/Shape: (\w+)/);
          if (c && ra) Object.assign(props, { 'center-x': c[1], 'center-z': c[2], radius: ra[1], shape: fo?.[1] }); }
      } catch {}
      // Pas de tâche connue de Chunky : aucune pré-génération n'a été lancée sur ce monde
      if (!enCours && !props.radius) return i.editReply({ embeds: [new EmbedBuilder().setTitle('🗺️ Aucune pré-génération').setColor(0x99aab5).setDescription('La carte se génère au fur et à mesure de l\'exploration.')] });
      const rayon = +props.radius || 0;
      const cote = 2 * Math.ceil(rayon / 16) + 1, total = props.shape === 'circle' ? Math.round(Math.PI * (cote / 2) ** 2) : cote * cote;
      const fini = !enCours && (props.cancelled === 'true' || faits >= total); // « cancelled » passe aussi à true quand la tâche est finie
      if (fini) faits = total;
      const pct = Math.min(100, faits / total * 100);
      const barre = '🟩'.repeat(Math.round(pct / 10)) + '⬜'.repeat(10 - Math.round(pct / 10));
      const moyenne = (+props.time || 0) > 0 ? faits / (+props.time / 1000) : null;
      const reste = moyenne ? (total - faits) / moyenne : null;
      const em = new EmbedBuilder().setTitle(fini ? '🗺️ Pré-génération terminée' : enCours ? '🗺️ Pré-génération en cours' : '🗺️ Pré-génération en pause')
        .setColor(fini ? 0x57f287 : enCours ? 0x5865f2 : 0xfee75c)
        .setDescription(`${barre} **${pct.toFixed(1)} %**`)
        .addFields(
          { name: 'Chunks', value: `${nb(faits)} / ${nb(total)}`, inline: true },
          { name: 'Zone', value: `${rayon * 2} × ${rayon * 2} blocs autour de ${props["center-x"] ? `${Math.round(+props["center-x"])}, ${Math.round(+props["center-z"])}` : "du spawn"}`, inline: true },
        );
      if (!fini) em.addFields(enCours
        ? { name: 'En ce moment', value: `${vitesse} chunks/s · encore ${eta} de génération`, inline: true }
        : { name: 'Temps restant estimé', value: reste ? `~${duree(reste)} de génération` : 'inconnu', inline: true });
      em.setFooter({ text: fini ? 'La carte est prête : l\'exploration ne ralentit plus le serveur.' : 'Elle ne tourne que quand personne ne joue.' });
      return i.editReply({ embeds: [em] });
    }

    case 'stats': {
      const joueurs = await lireStats();
      if (!joueurs.length) return i.reply({ content: 'Aucune statistique pour l\'instant.', flags: MessageFlags.Ephemeral });
      const pseudo = i.options.getString('pseudo');
      const pied = { text: 'Mis à jour à chaque sauvegarde automatique du monde (environ toutes les 5 min).' };
      if (pseudo) {
        const j = joueurs.find(x => x.nom.toLowerCase() === pseudo.trim().toLowerCase());
        if (!j) return i.reply({ content: `Aucune statistique pour **${pseudo}**. Joueurs connus : ${joueurs.map(x => x.nom).join(', ')}`, flags: MessageFlags.Ephemeral });
        const t = x => x ? `${x.nom} (${nb(x.n)})` : '—';
        const rang = k => [...joueurs].sort((a, b) => b[k] - a[k]).findIndex(x => x.nom === j.nom) + 1;
        const ratio = j.morts ? (j.monstres / j.morts).toFixed(1) : nb(j.monstres);
        return i.reply({ embeds: [new EmbedBuilder().setTitle(`📊 ${j.nom}`).setColor(0x5865f2)
          .setThumbnail(`https://mc-heads.net/body/${encodeURIComponent(j.nom)}/128`)
          .setDescription(`⏱️ **${duree(j.temps)}** de jeu · ${rang('temps')}ᵉ/${joueurs.length} du serveur`)
          .addFields(
            { name: '⚔️ Combat', value: `☠️ **${nb(j.morts)}** morts\n🧟 **${nb(j.monstres)}** monstres tués\n🗡️ **${nb(j.joueursTues)}** joueurs tués\n⚖️ ratio ${ratio} kills/mort`, inline: true },
            { name: '🧭 Voyage', value: `**${km(j.distance)}** au total\n🚶 ${km(j.aPied)} à pied\n🏊 ${km(j.nage)} à la nage\n🪽 ${km(j.vol)} en vol\n🐴 ${km(j.monture)} en monture/bateau`, inline: true },
            { name: '⛏️ Travail', value: `**${nb(j.mines)}** blocs minés\n🔨 **${nb(j.fabriques)}** objets fabriqués\n📦 ${nb(j.coffres)} coffres pillés\n🍗 ${nb(j.manges)} repas`, inline: true },
            { name: '❤️ Santé', value: `💥 ${nb(j.degatsDonnes)} ❤ infligés\n🩸 ${nb(j.degatsRecus)} ❤ reçus\n🪂 ${nb(j.chute)} m de chute\n🛏️ ${nb(j.dodos)} nuits dormies`, inline: true },
            { name: '⭐ Favoris', value: `⛏️ ${t(j.blocFavori)}\n🧟 ${t(j.monstreFavori)}\n🔨 ${t(j.objetFavori)}`, inline: true },
            { name: '💀 Pire ennemi', value: j.tueur ? `${j.tueur.nom} (${j.tueur.n} fois)` : 'Personne, pour l\'instant 😎', inline: true },
          ).setFooter({ text: `🦘 ${nb(j.sauts)} sauts · ${pied.text}` })] });
      }
      joueurs.sort((a, b) => b.temps - a.temps);
      const medaille = r => ['🥇', '🥈', '🥉'][r] ?? `${r + 1}.`;
      const lignes = joueurs.map((j, r) => `${medaille(r)} **${j.nom}** · ⏱️ ${duree(j.temps)} · ☠️ ${nb(j.morts)} · ⚔️ ${nb(j.monstres)} · ⛏️ ${nb(j.mines)} · 🧭 ${km(j.distance)}`);
      const record = (titre, k, f) => { const b = [...joueurs].sort((x, y) => y[k] - x[k])[0]; return b && b[k] > 0 ? `${titre} **${b.nom}** · ${f(b[k])}` : null; };
      const records = [
        record('🧭 Grand voyageur :', 'distance', km),
        record('⛏️ Mineur de l\'extrême :', 'mines', v => `${nb(v)} blocs`),
        record('🧟 Chasseur de monstres :', 'monstres', v => `${nb(v)} kills`),
        record('💀 Abonné au respawn :', 'morts', v => `${nb(v)} morts`),
        record('🔨 Artisan :', 'fabriques', v => `${nb(v)} objets`),
        record('🏊 Poisson :', 'nage', km),
        record('🦘 Kangourou :', 'sauts', v => `${nb(v)} sauts`),
        record('🛏️ Marmotte :', 'dodos', v => `${nb(v)} nuits`),
      ].filter(Boolean);
      return i.reply({ embeds: [new EmbedBuilder().setTitle('🏆 Classement des joueurs').setColor(0xfee75c)
        .setDescription(lignes.join('\n'))
        .addFields({ name: '🏅 Records', value: records.join('\n') || '—' })
        .setFooter({ text: `${pied.text} /stats, puis un joueur, pour le détail.` })] });
    }

    case 'performances': {
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      try {
        const lignes = (await rcon('neoforge tps')).split('\n').map(l => l.match(/^(.+?): ([\d.]+) TPS \(([\d.]+) ms/)).filter(Boolean);
        const total = lignes.find(m => m[1] === 'Overall');
        const mondes = lignes.filter(m => m[1] !== 'Overall').sort((a, b) => b[3] - a[3]);
        const icone = ms => ms < 40 ? '🟢' : ms < 50 ? '🟠' : '🔴';
        const desc = mondes.map(m => `${icone(+m[3])} **${m[1]}** · ${(+m[2]).toFixed(1)} TPS · ${(+m[3]).toFixed(1)} ms`).join('\n');
        return i.editReply({ embeds: [new EmbedBuilder().setColor(0x57f287)
          .setTitle(total ? `⚙️ ${(+total[2]).toFixed(1)} TPS · ${(+total[3]).toFixed(1)} ms/tick au total` : '⚙️ Performances')
          .setDescription(desc.slice(0, 4000))
          .setFooter({ text: '20 TPS = parfait. Au-delà de 50 ms/tick au total, le serveur ralentit.' })] });
      } catch (e) { return i.editReply(`❌ ${e.message}`); }
    }
  }
}

// ---------- Réglages du bot, depuis le panel ----------
const salonsPossibles = () => { // salons texte où le bot peut lire et écrire
  const g = salonDiscord?.guild, droits = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ReadMessageHistory]; if (!g?.members.me) return [];
  return [...g.channels.cache.values()].filter(c => [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(c.type) && c.permissionsFor(g.members.me)?.has(droits))
    .sort((a, b) => (a.parent?.rawPosition ?? -1) - (b.parent?.rawPosition ?? -1) || a.rawPosition - b.rawPosition).map(c => ({ id: c.id, nom: c.name, categorie: c.parent?.name ?? null }));
};
const botDiscord = { lire: () => ({ ...reglages.lire(), connecte: !!salonDiscord && !!clientDiscord?.isReady(), nom: clientDiscord?.user.username ?? null, choix: salonsPossibles(), origine: PHRASES }) };
async function chargerSalons(c) {
  const d = await c.channels.fetch(reglages.salon('discussion')); salons.discussion = d;
  for (const k of ['annonce', 'succes', 'commandes']) { const id = reglages.salon(k); salons[k] = id ? await c.channels.fetch(id).catch(e => { console.log(`Salon ${k} :`, e.message); return undefined; }) : undefined; }
  return d;
}
async function changerReglages(o) {
  if (!salonDiscord) throw Object.assign(new Error('Le bot n\'est pas connecté à Discord.'), { code: 409 });
  const change = await reglages.changer(o, salonsPossibles().map(x => x.id)); appliquerReglages();
  if (change.length) { salonDiscord = await chargerSalons(clientDiscord); await majAide(salons.commandes ?? salonDiscord).catch(e => console.log('Guide :', e.message)); }
  return 'Réglages du bot Discord enregistrés';
}

// ---------- Panel web ----------
// Le panel lance les mêmes commandes que Discord : il imite une commande et récupère le texte de la réponse.
async function agir(commandName, options, admin) {
  let texte = '';
  const garder = async m => { texte = typeof m === 'string' ? m : m.content ?? ''; };
  if (commandName === 'message') { // écrit par un admin depuis le panel : dans le jeu et sur Discord
    await historique.noter(admin.nom, 'Panel', `Message : ${options.texte}`);
    direSurDiscord(`💬 **${admin.nom}** : ${options.texte}`, 0xf3c456);
    await rcon(`tellraw @a ${JSON.stringify(['', { text: '[Admin] ', color: 'gold' }, { text: admin.nom, color: 'yellow' }, { text: `: ${options.texte}`, color: 'white' }])}`);
    return 'Message envoyé en jeu et sur Discord.';
  }
  if (commandName === 'admins-action') {
    const t = await admins.agir(options.quoi, options.id, admin.nom);
    await historique.noter(admin.nom, 'Panel', t); direSurDiscord(`🔑 ${t}\n-# Par ${admin.nom}, depuis le panel`, 0xf3c456, 'commandes');
    return t;
  }
  if (commandName === 'objets-action') {
    const t = await nettoyerObjets(rcon);
    await historique.noter(admin.nom, 'Panel', 'Nettoyage des objets au sol lancé');
    return t;
  }
  if (commandName === 'reglages-bot') {
    const t = await changerReglages(options); await historique.noter(admin.nom, 'Panel', t); return `${t}.`;
  }
  if (commandName === 'monde-action') {
    const noms = { nouveau: 'Nouveau monde', retour: 'Retour à l\'ancien monde', restaurer: 'Restauration d\'une sauvegarde', supprimer: 'Suppression de l\'ancien monde' };
    await historique.noter(admin.nom, 'Panel', `${noms[options.quoi]} : demandé`);
    const r = await changerMonde(options.quoi, options.graine ?? '', admin.nom);
    direSurDiscord(`${r.ok ? '🌍' : '❌'} ${noms[options.quoi]} : ${r.texte}\n-# Par ${admin.nom}, depuis le panel`, r.ok ? 0x57f287 : 0xed4245, 'commandes');
    if (!r.ok) throw new Error(r.texte); return r.texte;
  }
  if (commandName === 'verrou-action') {
    const avant = verrou.lire(); let t;
    if (options.quoi === 'ouvrir') { await verrou.ouvrir(); t = 'Serveur déverrouillé : toute la liste blanche peut entrer'; }
    else { const l = await verrou.verrouiller(options, admin.nom); t = `${avant ? 'Verrouillage modifié' : 'Serveur verrouillé'}. Autorisés : ${l.join(', ') || 'personne'}`; }
    await historique.noter(admin.nom, 'Panel', t); direSurDiscord(`${options.quoi === 'ouvrir' ? '🔓' : '🔒'} ${t.replace(/_/g, '\\_')}\n-# Par ${admin.nom}, depuis le panel`, 0xf3c456, 'commandes');
    return `${t}.`;
  }
  if (commandName === 'chunky-action') {
    const t = await chunky.agir(options.quoi, options, admin.nom);
    await historique.noter(admin.nom, 'Panel', t); direSurDiscord(`🗺️ ${t}\n-# Par ${admin.nom}, depuis le panel`, 0x5865f2, 'commandes');
    return t;
  }
  await executer({ commandName, via: 'Panel', user: { id: admin.id, username: admin.nom }, member: { displayName: admin.nom }, memberPermissions: null,
    options: { getString: k => options[k] || null, getSubcommand: () => options.sous }, deferReply: async () => {}, reply: garder, editReply: garder });
  // Comme les commandes Discord, dont la réponse est publique dans le salon (la console et /maj ont leur propre suivi)
  if (['whitelist', 'kick', 'ban', 'deban', 'sauvegarde', 'redemarrer', 'arreter', 'demarrer'].includes(commandName) && !texte.startsWith('ℹ️')) direSurDiscord(`${texte}\n-# Par ${admin.nom}, depuis le panel`, 0xf3c456, 'commandes');
  return (commandName === 'commande' ? texte.replace(/^`.*`\n```\n([\s\S]*)\n```$/, '$1') : texte.replace(/\*\*|`|\p{Extended_Pictographic}\uFE0F?/gu, '')).trim();
}
// Lecture : la réponse Discord (météo, performances, pré-génération) mise à plat pour le panel
async function outil(commandName, admin) {
  let r = {};
  const garder = async m => { r = typeof m === 'string' ? { texte: m } : { texte: m.content, ...m.embeds?.[0]?.toJSON() }; };
  await executer({ commandName, via: 'Panel', user: { id: admin.id, username: admin.nom }, memberPermissions: null, options: { getString: () => null, getSubcommand: () => null }, deferReply: async () => {}, reply: garder, editReply: garder });
  const net = t => (t ?? '').replace(/\*\*|`|[🟩⬜]|\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/^ +/gm, '').trim(); // pas d'emoji dans le panel
  return { titre: net(r.title ?? r.texte), texte: net(r.description), champs: (r.fields ?? []).map(f => ({ nom: net(f.name), valeur: net(f.value) })), note: net(r.footer?.text) };
}
const lireVersions = async () => Object.fromEntries((await fs.readFile('/etat/versions', 'utf8').catch(() => '')).split('\n').map(l => l.split('=')).filter(x => x.length === 2));

// ---------- Démarrage ----------
const historique = new Historique(), monde = new Monde(), chunky = new Chunky({ rcon, joueurs: () => enLignePrecedent?.size ?? 0 });
await chunky.charger();
const veille = new Veille({
  alerter: (texte, urgent) => poster('commandes', () => ({ content: urgent && reglages.alertes.mention && ADMINS.length ? ADMINS.map(id => `<@${id}>`).join(' ') : undefined, embeds: [new EmbedBuilder().setColor(urgent ? 0xed4245 : 0x57f287).setDescription(texte)], allowedMentions: { users: urgent ? [...ADMINS] : [] } })),
  redemarrer: async texte => { await historique.noter('Veille', 'Automatique', 'Redémarrage : mémoire presque pleine'); direSurDiscord(texte, 0xe67e22, 'commandes'); const r = await demanderAuVps('redemarrer'); if (!r.ok) direSurDiscord(`❌ Échec du redémarrage : ${r.texte}`, 0xed4245, 'commandes'); },
});
await veille.charger();
const systeme = new Systeme(); await systeme.mesurer(); // point de départ : sans lui, pas de processeur à la première mesure
await chargerNoms();
historique.systeme = async () => { const j = await veille.lireJava().catch(() => null); return { ...await systeme.mesurer(), java: j == null ? null : Math.round(j * 100) }; };
const appliquerReglages = () => { Object.assign(REGLES, { tps: reglages.alertes.tps, mesures: reglages.alertes.minutes, lag: reglages.actif('lag') }); choisirPhrases(reglages.d.phrases); };
appliquerReglages();
const crashs = new Crashs(), verrou = new Verrou({ rcon }), nouveautes = new Nouveautes();
await verrou.charger(); await nouveautes.charger(); await crashs.nouveaux().catch(() => {});
// Pseudo Minecraft lié à un compte Discord (panel, « Mon profil »), ou null
const pseudoDe = async id => { const uuid = (await fichierJson('/etat/comptes.json', {}))[id]; return uuid ? (await lireStats()).find(j => j.uuid === uuid)?.nom ?? null : null; };
const alertes = new Alertes({ connus: SOURCES.connus, pseudoDe, envoyer: async (id, texte) => { if (!clientDiscord) throw new Error('Discord pas encore prêt'); return clientDiscord.users.send(id, { content: texte, allowedMentions: { parse: [] } }); } });
await alertes.charger();
await admins.charger();
async function tourChunky() {
  if (!enLignePrecedent) return; // joueurs pas encore connus : on attend
  try { const t = await chunky.tour(enLignePrecedent.size, veille.plein); if (t) { await historique.noter('Chunky', 'Programme', t); direSurDiscord(`🗺️ ${t}`, 0x5865f2, 'commandes'); } } catch (e) { console.log('Chunky :', e.message); }
}
setInterval(tourChunky, 30000);
setInterval(() => serveurVide(rcon).catch(e => console.log('Serveur vide :', e.message)), 30000); // jour permanent et habitants protégés quand personne ne joue
// Joueurs absents : /afk ou 10 min sans rien faire (palma_quotidien.js). Sans notification, comme les arrivées.
historique.surAbsent = e => { if (reglages.actif('absences')) poster('discussion', () => ({ content: `${e.texte === 'oui' ? '💤' : '👋'} **${e.joueur.replace(/_/g, '\\_')}** est ${e.texte === 'oui' ? 'AFK' : 'de retour'}`, allowedMentions: { parse: [] }, flags: MessageFlags.SuppressNotifications })); };
// Vote accepté en jeu (palma_quotidien.js)
let voteEnCours = false;
historique.surVote = async e => {
  if (voteEnCours) return; voteEnCours = true;
  try {
    const qui = e.texte.split(' ').join(', ');
    await historique.noter(qui, 'Vote', 'Redémarrage voté en jeu'); direSurDiscord(`🗳️ **Redémarrage voté** par ${qui.replace(/_/g, '\\_')}.`, 0xf3c456, 'commandes');
    const r = await redemarrerServeur('vote des joueurs'); if (!r.ok) direSurDiscord(`❌ Échec du redémarrage : ${r.texte}`, 0xed4245, 'commandes');
  } finally { voteEnCours = false; }
};
historique.completer = async e => {
  const [livre, eq] = await Promise.all([monde.quetes(), monde.equipes()]), q = livre.parId.get(e.q), x = eq.find(y => y.id === e.eq);
  return { ...e, equipe: x?.nom, joueurs: e.joueurs?.length ? e.joueurs : x?.membres.map(m => m.nom) ?? [], texte: q?.nom ?? 'Quête sans titre', detail: q?.chapitre ?? '' };
};
// Quêtes finies : annoncées sur Discord (en jeu, le pack le fait lui-même depuis la 0.12.0). Plusieurs d'un coup pour une équipe = un seul message.
historique.surQuetes = async l => {
  if (!reglages.actif('quetes')) return;
  for (const groupe of Object.values(Object.groupBy(l, e => e.eq))) {
    const qui = groupe[0].joueurs.join(' et ') || groupe[0].equipe || 'Un joueur', faites = historique.liste.filter(e => e.type === 'quete' && e.eq === groupe[0].eq).length, total = (await monde.quetes()).total;
    const verbe = `${groupe[0].joueurs.length > 1 ? 'ont' : 'a'} terminé ${groupe.length > 1 ? `${groupe.length} quêtes` : 'la quête'}`, titres = groupe.map(e => `« ${e.texte} »`).join(', ');
    direSurDiscord(`📜 **${qui}** ${verbe} **${titres}**\n-# ${groupe.at(-1).detail} · ${faites}/${total} quêtes`, 0x4cc3d9, 'succes');
  }
};
// Succès du jeu : plusieurs d'un coup pour un joueur = un seul message
historique.surProgres = l => {
  if (!reglages.actif('succes')) return;
  for (const [nom, g] of Object.entries(Object.groupBy(l, e => e.joueur)))
    direSurDiscord(`🏆 **${nom}** a obtenu ${g.length > 1 ? `${g.length} succès` : 'le succès'} **${g.map(e => `« ${e.texte} »`).join(', ')}**`.slice(0, 4000), 0xf3c456, 'succes');
};
await historique.charger().catch(e => console.log('Historique :', e.message));
const quetesDuMonde = () => monde.quetesFinies().then(l => historique.importerQuetes(l)).catch(e => console.log('Quêtes :', e.message));
await quetesDuMonde();
setInterval(quetesDuMonde, 600000); // filet de sécurité si une ligne du journal a été manquée
setInterval(() => historique.suivre(), 3000);
// Une panne du panel ne doit pas arrêter le bot. L'identifiant de l'application est la première partie du jeton du bot.
await demarrerPanel({ admins: ADMINS, gestionAdmins: admins, clientId: Buffer.from((DISCORD_TOKEN ?? '').split('.')[0], 'base64').toString(), secret: process.env.DISCORD_CLIENT_SECRET, origine: `https://${ADRESSE}`, historique, lireEtat, lireStats, agir, outil, monde, lireVersions, chunky, crashs, verrou, nouveautes, botDiscord, rcon, systeme,
  estMembre: async id => { if (!salonDiscord) throw new Error('Discord pas encore prêt'); try { await salonDiscord.guild.members.fetch({ user: id, force: true }); return true; } catch (e) { if ([10007, 10013].includes(e.code)) return false; throw e; } }, // 10007 = pas membre du serveur
  prevenir: (nom, texte) => rcon(`tellraw ${nom} ${JSON.stringify({ text: `[Panel] ${texte}`, color: 'gold' })}`).catch(() => {}) })
  .catch(e => console.log('Panel non démarré :', e.message));
await reprendreSuivi();
const lancerSuivi = async () => {
  try { await suivi.envoyer('scoreboard objectives add morts deathCount {"text":"☠ Morts"}'); } catch { return setTimeout(lancerSuivi, 10000); }
  console.log('Suivi des joueurs actif');
  setInterval(tourSuivi, 2000);
};
lancerSuivi();
if (!DISCORD_TOKEN) {
  console.log('DISCORD_BOT_TOKEN absent du .env : le bot attend son jeton.');
  setInterval(() => {}, 1 << 30);
} else {
  const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });

  client.once(Events.ClientReady, async c => {
    console.log(`Connecté en tant que ${c.user.tag}`);
    const salon = await chargerSalons(c);
    await chargerSignes(c.application).catch(e => console.log('Signes :', e.message));
    clientDiscord = c; salonDiscord = salon; // en dernier : les messages attendent que tous les salons soient connus
    for (const [ou, contenu] of enAttente.splice(0)) poster(ou, contenu);
    await salon.guild.commands.set(commandes.map(x => x.toJSON()));
    console.log(`Commandes enregistrées sur ${salon.guild.name}`);
    await majAide(salons.commandes ?? salon).catch(e => console.log('Guide :', e.message));
    // Ménage (menage.js) : peu après chaque message du bot dans ces deux salons, et toutes les heures. Jamais dans « discussion » ni « succès ».
    const aNettoyer = () => ['commandes', 'annonce'].filter(k => salons[k] && salons[k].id !== salons.discussion.id && salons[k].id !== salons.succes?.id); // relu à chaque fois : les salons se changent dans le panel
    let menageEnCours = Promise.resolve(), minuteur = null;
    const nettoyer = () => { menageEnCours = menageEnCours.then(async () => { for (const k of aNettoyer()) await menage(salons[k], c.user.id, k === 'commandes').catch(e => console.log('Ménage :', e.message)); }); };
    nettoyer(); setInterval(nettoyer, 3600000);
    client.on(Events.MessageCreate, m => { if (m.author.id === c.user.id && aNettoyer().some(k => salons[k].id === m.channelId)) { clearTimeout(minuteur); minuteur = setTimeout(nettoyer, 5000); } });
    // Bio du bot. Un texte écrit à la main sur le portail Discord est laissé tel quel.
    const BIO = `🌴 Le bot du serveur Minecraft Palma.\n\n🎮 Serveur : ${ADRESSE}\n🖥️ Panel : https://${ADRESSE}`, bio = (await c.application.fetch()).description ?? '';
    if (bio !== BIO && (!bio || bio.startsWith('Le bot du serveur Minecraft Palma.\n\nServeur : '))) await c.application.edit({ description: BIO }).then(() => console.log('Bio mise à jour'), x => console.log('Bio :', x.message));
    // Statut : une phrase par minute, et une fois sur cinq le nombre de joueurs
    let tour = 0;
    const phrase = async () => {
      let texte = phraseSuivante();
      try { const n = +(await rcon('list')).match(/There are (\d+) of/)[1]; if (n && tour++ % 5 === 0) texte = `🎮 ${n} joueur${n > 1 ? 's' : ''} sur l'île`; } catch { texte = '🔧 Serveur fermé, retour bientôt'; }
      c.user.setPresence({ status: 'online', activities: [{ name: 'Palma', type: ActivityType.Custom, state: texte }] });
    };
    phrase(); setInterval(phrase, 60000);
    // Fêtes : salons, profil du bot et guide changent d'eux-mêmes (essai toutes les 10 min)
    let theme = fete()?.titre;
    const decorer = async () => {
      await habiller(c, salon.guild.id).catch(e => console.log('Fêtes :', e.message));
      if (fete()?.titre !== theme) { theme = fete()?.titre; await majAide(salons.commandes ?? salon).catch(e => console.log('Guide :', e.message)); }
    };
    decorer(); setInterval(decorer, 600000);
    const boucle = () => majStatut(c).catch(e => console.log('Statut :', e.message));
    await boucle(); setInterval(boucle, 60000);
  });

  // Discord -> jeu
  client.on(Events.MessageCreate, async m => {
    if (m.channelId !== reglages.salon('discussion') || m.author.bot || m.webhookId || !reglages.actif('discordVersJeu')) return;
    let texte = m.cleanContent.replace(/\s+/g, ' ').trim();
    if (m.attachments.size) texte += (texte ? ' ' : '') + '[pièce jointe]';
    if (!texte) return;
    const nom = m.member?.displayName ?? m.author.username;
    const json = JSON.stringify(['', { text: '[Discord] ', color: 'blue' }, { text: nom, color: 'aqua' }, { text: ` : ${texte.slice(0, 240)}`, color: 'white' }]);
    try { await rcon(`tellraw @a ${json}`); console.log(`Discord → jeu : ${nom}`); historique.ajouter([{ t: Date.now(), type: 'discord', joueur: nom, texte: texte.slice(0, 240) }]).catch(() => {}); }
    catch (e) { console.log(`Discord → jeu échoué (${nom}) : ${e.message}`); await m.react('⚠️').catch(() => {}); }
  });

  client.on(Events.InteractionCreate, async i => {
    if ((i.isButton() || i.isStringSelectMenu()) && i.customId.startsWith('alerte:')) { // bouton de la fiche, dans « annonces » : réponse visible par la personne seule
      try { await (i.isButton() ? alertes.menu(i) : alertes.choisir(i)); } catch (e) { console.log('Alertes :', e.message); }
      return;
    }
    const formulaire = i.isModalSubmit() && i.customId.startsWith('form:');
    if (!i.isChatInputCommand() && !formulaire) return;
    try {
      const ici = reglages.salon('commandes');
      if (ici && i.channelId !== ici) return await i.reply({ content: `Les commandes s'utilisent dans <#${ici}>.`, flags: MessageFlags.Ephemeral });
      if (formulaire) await executer(lire(i));
      else if (!FORMULAIRES[i.commandName]) await executer(i);
      else if (RESERVEES.includes(i.commandName) && !estAdmin(i)) await i.reply(REFUS);
      else await ouvrir(i, SOURCES);
    } catch (e) {
      console.log(`/${i.commandName ?? i.customId} :`, e.message);
      const msg = { content: `❌ Erreur : ${e.message}`, flags: MessageFlags.Ephemeral };
      (i.deferred || i.replied ? i.followUp(msg) : i.reply(msg)).catch(() => {});
    }
  });

  client.login(DISCORD_TOKEN);
}
