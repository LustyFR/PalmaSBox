// Bot Discord du serveur Minecraft : chat dans les deux sens, commandes, statut épinglé.
import { Client, GatewayIntentBits, Events, SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags } from 'discord.js';
import net from 'node:net';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const { DISCORD_TOKEN, DISCORD_SALON, RCON_HOST = 'mc', RCON_PORT = '25575', RCON_PASSWORD, ADRESSE = 'mc.gldigital.be' } = process.env;
const ETAT = '/etat/statut.json';
const pause = ms => new Promise(r => setTimeout(r, ms));

// Retire des réponses les lignes produites par l'affichage en jeu (le serveur mélange parfois les réponses RCON).
const BRUIT = /^(Showing new actionbar title for \S+|\S+ has the following entity data: .*|Changed number format for \S+ in \[\]|Set \[\] for \S+ to 0|\S+ has -?\d+ \[(☠ Morts)?\]|Can't get value of .*)$/;
const sansBruit = (cmd, t) => /^(data|scoreboard)\b/.test(cmd) ? t : t.split('\n').filter(l => !BRUIT.test(l.trim())).join('\n').trim();

// La police de Minecraft n'affiche pas les emojis (carrés vides) : on les retire des messages envoyés en jeu.
const pourMinecraft = cmd => /^(tellraw|title)\b/.test(cmd)
  ? cmd.replace(/[\u{10000}-\u{10FFFF}]/gu, '').replace(/[️‍⃣]/g, '').replace(/ {2,}/g, ' ')
  : cmd;

// ---------- Pseudos : couleur + titre « [Boss] Nom » (équipes vanilla pseudo_<nom>) ----------
// Choix gardés dans /etat/pseudos.json : { joueurs: { nom: { couleur, titre, couleurTitre, style, surnom } }, liens: { idDiscord: nom } }
const FICHIER_PSEUDOS = '/etat/pseudos.json';
const COULEURS = { white: 'Blanc', gray: 'Gris', dark_gray: 'Gris foncé', black: 'Noir', red: 'Rouge', dark_red: 'Rouge foncé', gold: 'Or', yellow: 'Jaune',
  green: 'Vert', dark_green: 'Vert foncé', aqua: 'Cyan', dark_aqua: 'Turquoise', blue: 'Bleu', dark_blue: 'Bleu foncé', light_purple: 'Rose', dark_purple: 'Violet' };
const STYLES = { normal: 'Normal', gras: 'Gras', italique: 'Italique', gras_italique: 'Gras + italique' };
const TITRE = /^[\p{L}\p{N} '’!?.&+*_-]{1,16}$/u; // ni crochets, ni <>, ni virgule : ils casseraient la lecture de « list » et du chat
const TITRES_RESERVES = /^(serveur|discord|annonce)$/i;
// surnom = pseudo en plusieurs couleurs (codes §), posé avec « nicknamefor » de FTB Essentials ; mêmes lettres que le vrai pseudo.
const nomColore = nom => ({ text: pseudos.joueurs[nom]?.surnom ?? nom, color: pseudos.joueurs[nom]?.couleur ?? 'white' });
let pseudos = {
  joueurs: { LustyFR: { couleur: 'gold' }, GeoNight__: { couleur: 'aqua' }, Nehtars: { couleur: 'green' }, Aneyrah: { couleur: 'light_purple' } },
  liens: { '217255439111290880': 'GeoNight__', '186565250827419648': 'Nehtars' },
};
const titresVus = new Map(); // « [Boss] Nom » → « Nom », y compris les anciens titres
const noterTitres = () => { for (const [nom, c] of Object.entries(pseudos.joueurs)) if (c.titre) titresVus.set(`[${c.titre}] ${nom}`, nom); };
// Le serveur répond avec le nom affiché (titre compris) : on remet le vrai pseudo avant toute lecture.
const sansTitres = t => { t = t.replace(/§./g, ''); for (const [affiche, nom] of titresVus) t = t.replaceAll(affiche, nom); return t; };

async function chargerPseudos() {
  try { pseudos = JSON.parse(await fs.readFile(FICHIER_PSEUDOS, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; await sauverPseudos(); }
  noterTitres();
}
async function sauverPseudos() {
  await fs.writeFile(FICHIER_PSEUDOS + '.tmp', JSON.stringify(pseudos, null, 2));
  await fs.rename(FICHIER_PSEUDOS + '.tmp', FICHIER_PSEUDOS);
}
const prefixeTitre = c => c.titre
  ? { text: `[${c.titre}] `, color: c.couleurTitre ?? c.couleur ?? 'white', bold: /gras/.test(c.style ?? ''), italic: /italique/.test(c.style ?? '') } : '';
async function appliquerPseudo(nom, c) {
  if (c.titre) titresVus.set(`[${c.titre}] ${nom}`, nom);
  const equipe = 'pseudo_' + nom;
  await rcon('team add ' + equipe); // déjà créée : sans effet
  for (const cmd of [`team modify ${equipe} color ${c.couleur ?? 'reset'}`, `team modify ${equipe} prefix ${JSON.stringify(prefixeTitre(c))}`, `team join ${equipe} ${nom}`]) {
    const out = await rcon(cmd);
    if (/Unknown|Incorrect|Invalid|Expected|Malformed|<--\[HERE\]/i.test(out)) throw new Error(out.split('\n')[0]);
  }
}

// Règles communes à /pseudo (Discord) et !pseudo (chat du jeu). Renvoie { choix } ou { erreur }.
async function modifierPseudo(nom, action, { texte, couleur, style }, auteur) {
  let c = { ...pseudos.joueurs[nom] };
  if (action === 'couleur') c.couleur = couleur;
  else if (action === 'titre') {
    const titre = (texte ?? '').replace(/\s+/g, ' ').trim();
    if (titre && !TITRE.test(titre)) return { erreur: 'Titre invalide : 16 caractères max, lettres, chiffres, espaces et ! ? . & + * _ - \' seulement (pas d\'emoji ni de crochets).' };
    if (TITRES_RESERVES.test(titre)) return { erreur: 'Ce titre est réservé aux messages du serveur.' };
    if (titre) { c.titre = titre; if (couleur) c.couleurTitre = couleur; }
    else { delete c.titre; delete c.couleurTitre; delete c.style; }
  } else if (action === 'couleur-titre' || action === 'style') {
    if (!c.titre) return { erreur: 'Choisis d\'abord un titre.' };
    if (action === 'style') c.style = style; else c.couleurTitre = couleur;
  } else c = {};
  try {
    if (pseudos.joueurs[nom]?.surnom && (action === 'couleur' || action === 'reset')) {
      if (/No player/i.test(await rcon('nicknamefor ' + nom))) return { erreur: nom + ' doit être connecté en jeu pour changer sa couleur.' };
      delete c.surnom;
    }
    await appliquerPseudo(nom, c);
  } catch (e) { return { erreur: e.message }; }
  pseudos.joueurs[nom] = c;
  await sauverPseudos();
  console.log(`Pseudo de ${nom} modifié par ${auteur} : ${JSON.stringify(c)}`);
  return { choix: c };
}

// ---------- !pseudo dans le chat du jeu (lu dans le journal du serveur) ----------
const simple = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const choisir = (liste, t) => Object.keys(liste).find(k => simple(k) === simple(t) || simple(liste[k]) === simple(t));
const RE_PSEUDO_JEU = /^\[[^\]]+\] \[Server thread\/INFO\] \[net\.minecraft\.server\.MinecraftServer\/\]: (?:\[Not Secure\] )?<([A-Za-z0-9_]{3,16})> !pseudo\b\s*(.*)$/i;
const AIDE_PSEUDO = [
  ['!pseudo couleur rouge', 'couleur de ton pseudo'], ['!pseudo titre Boss', 'titre devant ton pseudo (vide = enlever)'],
  ['!pseudo couleur-titre or', 'couleur du titre'], ['!pseudo style gras', 'normal, gras, italique, gras italique'], ['!pseudo reset', 'pseudo de base'],
];

async function pseudoEnJeu(nom, demande) {
  const dire = (...morceaux) => rcon(`tellraw ${nom} ${JSON.stringify(['', ...morceaux])}`);
  const listeCouleurs = () => Object.entries(COULEURS).flatMap(([id, n], k) => [{ text: k ? ', ' : 'Couleurs : ', color: 'gray' }, { text: n, color: id }]);
  const [, mot, reste] = demande.trim().match(/^(\S*)\s*(.*)$/);
  const action = { couleur: 'couleur', titre: 'titre', 'couleur-titre': 'couleur-titre', style: 'style', reset: 'reset' }[mot.toLowerCase()];
  if (!action) {
    await dire({ text: 'Personnaliser ton pseudo :', color: 'gold' }, ...AIDE_PSEUDO.flatMap(([cmd, t]) => [{ text: '\n' + cmd, color: 'yellow' }, { text: ' » ' + t, color: 'gray' }]));
    return dire(...listeCouleurs());
  }
  const o = { texte: reste };
  if (action.startsWith('couleur') && !(o.couleur = choisir(COULEURS, reste))) return dire({ text: 'Couleur inconnue. ', color: 'red' }, ...listeCouleurs());
  if (action === 'style' && !(o.style = choisir(STYLES, reste))) return dire({ text: 'Style inconnu : normal, gras, italique ou gras italique.', color: 'red' });
  const r = await modifierPseudo(nom, action, o, nom + ' (en jeu)');
  if (r.erreur) return dire({ text: r.erreur, color: 'red' });
  const c = r.choix;
  return dire({ text: 'Ton pseudo : ', color: 'gray' }, prefixeTitre(c), nomColore(nom));
}

async function suivreChat(fichier = '/logs/latest.log') {
  let position = (await fs.stat(fichier).catch(() => null))?.size ?? 0, reste = Buffer.alloc(0);
  for (;; await pause(1000)) {
    try {
      const { size } = await fs.stat(fichier);
      if (size < position) { position = 0; reste = Buffer.alloc(0); } // nouveau journal (redémarrage du serveur)
      if (size === position) continue;
      const f = await fs.open(fichier);
      let lu;
      try { const b = Buffer.alloc(Math.min(size - position, 4 << 20)); lu = b.subarray(0, (await f.read(b, 0, b.length, position)).bytesRead); } finally { await f.close(); }
      position += lu.length;
      reste = Buffer.concat([reste, lu]);
      const fin = reste.lastIndexOf(10) + 1, lignes = reste.toString('utf8', 0, fin).split('\n');
      reste = Buffer.from(reste.subarray(fin));
      for (const l of lignes) {
        const m = sansTitres(l.trimEnd()).match(RE_PSEUDO_JEU);
        if (m) await pseudoEnJeu(m[1], m[2]).catch(e => console.log('!pseudo :', e.message));
      }
    } catch (e) { if (e.code !== 'ENOENT') console.log('Chat du jeu :', e.message); }
  }
}

// ---------- RCON (une connexion par commande) ----------
function rcon(cmd, delai = 5000) {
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
    s.on('error', e => fin(e));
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
        } else if (id === 2) return fin(null, sansBruit(cmd, sansTitres(corps.replace(/§./g, '')).trim()));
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
      const casse = e => { for (const [, a] of this.attente) a.reject(e); this.attente.clear(); this.prete = null; this.s = null; s.destroy(); reject(e); };
      s.on('error', casse); s.on('close', () => casse(new Error('RCON fermé')));
      s.on('connect', () => s.write(this.paquet(1, 3, RCON_PASSWORD)));
      s.on('data', d => {
        this.buf = Buffer.concat([this.buf, d]);
        while (this.buf.length >= 4) {
          const len = this.buf.readInt32LE(0);
          if (this.buf.length < len + 4) break;
          const id = this.buf.readInt32LE(4), corps = this.buf.toString('utf8', 12, len + 2);
          this.buf = this.buf.subarray(len + 4);
          if (id === 1) resolve();
          else if (id === -1) casse(new Error('RCON : mot de passe refusé'));
          else { const a = this.attente.get(id); if (a) { this.attente.delete(id); a.resolve(sansTitres(corps.replace(/§./g, '')).trim()); } }
        }
      });
    });
    return this.prete;
  }
  async envoyer(cmd) {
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

// ---------- Messages drôles à chaque mort (en jeu + Discord) ----------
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
const PHRASES_ARRIVEE = ['{n} débarque ! Cachez les diamants. 💎', '{n} est de retour. Les creepers tremblent. 💥', 'Un {n} sauvage apparaît ! 🌿', '{n} s\'est connecté. Qui a commandé des pizzas ? 🍕', '{n} est là. Tout le monde fait semblant de travailler. 👀', '{n} entre dans l\'arène. 🎺', '{n} a enfin quitté son lit. ☕'];
const PHRASES_DEPART = ['{n} est parti. Sûrement manger. 🍝', '{n} a quitté le navire. 🚢', '{n} s\'est déconnecté. Ses coffres sont sans surveillance… 👀', '{n} est allé toucher de l\'herbe. La vraie. 🌱', 'Bye {n} ! Le serveur est d\'un coup plus calme.', '{n} a ragequit. Ou pas. On ne saura jamais. 🤐', '{n} est parti en laissant le four allumé. 🔥'];
const PHRASES_DODO = ['{n} est allé faire dodo. 😴', '{n} compte les moutons… 🐑', '{n} s\'est glissé sous la couette. 🛏️', '{n} ronfle déjà. 💤', '{n} a dit « juste 5 minutes ». 🥱', '{n} rêve de diamants. 💎'];
let enLignePrecedent = null;
const dortPrecedent = new Map();

function direEnJeu(icone, couleur, phrase) {
  return hud.envoyer(`tellraw @a ${JSON.stringify(['', { text: `${icone} `, color: couleur }, { text: phrase, color: 'gray', italic: true }])}`).catch(() => {});
}
function direSurDiscord(phrase, couleur) {
  if (salonDiscord) salonDiscord.send({ embeds: [new EmbedBuilder().setColor(couleur).setDescription(phrase)], allowedMentions: { parse: [] } }).catch(() => {});
}
const auHasard = l => l[Math.floor(Math.random() * l.length)];
const mortsConnues = new Map();
let salonDiscord = null;

async function causeDeMort(nom) {
  const log = await fs.readFile('/logs/latest.log', 'utf8').catch(() => '');
  const lignes = sansTitres(log.slice(-60000)).split('\n').reverse();
  const l = lignes.find(x => x.includes(`MinecraftServer/]: ${nom} `) && !/ (joined|left) the game| has (made|reached|completed)| lost connection/.test(x));
  return l ? l.split(`MinecraftServer/]: `)[1].trim() : null;
}

async function annoncerMort(nom, total) {
  await pause(1500); // laisse le temps au message de mort d'arriver dans le journal
  const cause = await causeDeMort(nom) ?? '';
  const joueurs = [...mortsConnues.keys()].filter(x => x !== nom);
  const tueur = joueurs.find(k => cause.includes(` by ${k}`) || cause.includes(` ${k} `) || cause.endsWith(` ${k}`));
  let phrase = tueur ? auHasard(PHRASES_JOUEUR) : auHasard((PHRASES_MORT.find(([re]) => re.test(cause)) ?? [null, PHRASES_AUTRE])[1]);
  phrase = phrase.replaceAll('{n}', nom).replaceAll('{k}', tueur ?? '');
  const palier = PALIERS[total]?.replaceAll('{n}', nom);
  try {
    await hud.envoyer(`tellraw @a ${JSON.stringify(['', { text: '☠ ', color: 'dark_red' }, { text: phrase, color: 'gray', italic: true }])}`);
    if (palier) await hud.envoyer(`tellraw @a ${JSON.stringify(['', { text: '★ ', color: 'gold' }, { text: palier, color: 'gold' }])}`);
  } catch {}
  if (salonDiscord) {
    const em = new EmbedBuilder().setColor(0x2b2d31).setDescription(`☠️ **${phrase}**${palier ? `\n🏅 ${palier}` : ''}`)
      .setFooter({ text: `${cause || 'mort mystérieuse'} · ${total} mort${total > 1 ? 's' : ''} au compteur` });
    await salonDiscord.send({ embeds: [em], allowedMentions: { parse: [] } }).catch(e => console.log('Mort → Discord :', e.message));
  }
  console.log(`Mort de ${nom} (${total}) : ${cause}`);
}

// ---------- Affichage en jeu : cœurs + morts sous le pseudo, boussole des joueurs ----------
const hud = new RconPersistant();
const nombres = t => (t.match(/-?\d+(?:\.\d+)?(?:E-?\d+)?/gi) ?? []).map(Number);
const DIMENSIONS = { 'minecraft:overworld': 'Overworld', 'minecraft:the_nether': 'Nether', 'minecraft:the_end': 'End' };
const nomDimension = d => DIMENSIONS[d] ?? d.split(':').pop().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
const FLECHES = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
const dernierSousPseudo = new Map();
let hudEnCours = false;

async function initHud() {
  await hud.envoyer('scoreboard objectives add infos dummy ""');
  await hud.envoyer('scoreboard objectives setdisplay below_name infos');
}

const vraisNoms = t => [...(t ?? '').matchAll(/([A-Za-z0-9_]{3,16}) \([0-9a-f-]{36}\)/g)].map(m => m[1]);
async function tourHud() {
  if (hudEnCours) return;
  hudEnCours = true;
  try {
    // « list uuids » donne le vrai pseudo ; « list » donne le nom affiché (surnom, titre), d'où de fausses arrivées.
    const liste = (await hud.envoyer('list uuids')).split('\n').find(l => /^There are \d+ of a max of \d+ players online/.test(l.trim()));
    if (!liste) return; // réponse mélangée : on réessaie au prochain tour
    const m = liste.trim().match(/online:?\s*(.*)$/);
    const noms = vraisNoms(m?.[1]);
    // Arrivées et départs (rien au premier tour, pour ne pas tout annoncer au démarrage du bot)
    if (enLignePrecedent) {
      for (const n of noms.filter(x => !enLignePrecedent.has(x))) {
        const p = auHasard(PHRASES_ARRIVEE).replaceAll('{n}', n);
        setTimeout(() => direEnJeu('»', 'green', p), 2000);
        direSurDiscord(`➡️ **${p}**`, 0x57f287);
      }
      for (const n of [...enLignePrecedent].filter(x => !noms.includes(x))) {
        const p = auHasard(PHRASES_DEPART).replaceAll('{n}', n);
        direEnJeu('«', 'gray', p);
        direSurDiscord(`⬅️ ${p}`, 0x99aab5);
        dortPrecedent.delete(n);
      }
    }
    enLignePrecedent = new Set(noms);
    const joueurs = [];
    for (const nom of noms) {
      try {
        // Les réponses RCON peuvent contenir des lignes d'autres commandes : on ne garde que la ligne au format attendu.
        const D = `^${nom} has the following entity data: `;
        const lire = async (cmd, re) => { const m = (await hud.envoyer(cmd)).split('\n').map(s => s.trim()).map(s => s.match(re)).find(Boolean); return m ? m[1] : null; };
        const pos = await lire(`data get entity ${nom} Pos`, new RegExp(`${D}\\[(\\S+d, \\S+d, \\S+d)\\]$`));
        const rot = await lire(`data get entity ${nom} Rotation`, new RegExp(`${D}\\[(\\S+f, \\S+f)\\]$`));
        const vie = await lire(`data get entity ${nom} Health`, new RegExp(`${D}(-?[\\d.E-]+)f$`));
        const dim = await lire(`data get entity ${nom} Dimension`, new RegExp(`${D}"([^"]+)"$`));
        const morts = await lire(`scoreboard players get ${nom} morts`, new RegExp(`^${nom} has (-?\\d+) \\[☠ Morts\\]$`));
        const sommeil = await lire(`data get entity ${nom} SleepTimer`, new RegExp(`${D}(-?\\d+)s$`));
        if (pos && rot && vie != null && dim) {
          const p = nombres(pos), r = nombres(rot);
          joueurs.push({ nom, x: p[0], y: p[1], z: p[2], yaw: r[0], vie: +vie, dim,
            morts: morts != null ? +morts : (mortsConnues.get(nom) ?? 0), mortsLues: morts != null, dort: sommeil != null && +sommeil > 0 });
        }
      } catch {}
    }
    // Coucher : un joueur vient de se mettre au lit (50 % des joueurs de l'Overworld suffisent pour passer la nuit)
    const surTerre = joueurs.filter(j => j.dim === 'minecraft:overworld');
    const besoin = Math.max(1, Math.ceil(surTerre.length * 0.5));
    const dorment = surTerre.filter(j => j.dort).length;
    for (const j of joueurs) {
      if (j.dort && dortPrecedent.get(j.nom) === false) {
        const reste = besoin - dorment;
        const suite = reste > 0 ? ` Encore ${reste} joueur${reste > 1 ? 's' : ''} au lit pour passer la nuit.` : ' La nuit va passer ! ☀️';
        direEnJeu('☾', 'aqua', auHasard(PHRASES_DODO).replaceAll('{n}', j.nom) + suite);
      }
      dortPrecedent.set(j.nom, j.dort);
    }
    for (const j of joueurs) {
      // Mort détectée : le compteur a augmenté depuis le dernier tour
      if (j.mortsLues) {
        const avant = mortsConnues.get(j.nom);
        mortsConnues.set(j.nom, j.morts);
        if (avant != null && j.morts === avant + 1) annoncerMort(j.nom, j.morts).catch(() => {});
        else if (avant != null && j.morts > avant + 1) console.log(`Saut de morts ignoré pour ${j.nom} : ${avant} → ${j.morts}`);
      }
      // Sous le pseudo : ❤ vie · ☠ morts (envoyé seulement si ça change)
      const coeurs = Math.ceil(j.vie / 2);
      const cle = `${coeurs}|${j.morts}`;
      if (dernierSousPseudo.get(j.nom) !== cle) {
        await hud.envoyer(`scoreboard players set ${j.nom} infos 0`);
        await hud.envoyer(`scoreboard players display numberformat ${j.nom} infos fixed ${JSON.stringify(['', { text: `❤ ${coeurs}`, color: 'red' }, { text: '  ☠ ', color: 'dark_gray' }, { text: `${j.morts}`, color: 'gray' }])}`);
        dernierSousPseudo.set(j.nom, cle);
      }
      // Au-dessus de la hotbar : direction et distance des autres joueurs
      const autres = joueurs.filter(a => a.nom !== j.nom);
      if (!autres.length) continue;
      const morceaux = [];
      for (const a of autres) {
        if (morceaux.length) morceaux.push({ text: '   ' });
        morceaux.push(nomColore(a.nom), { text: ' ' });
        if (a.dim !== j.dim) { morceaux.push({ text: `(${nomDimension(a.dim)})`, color: 'gray' }); continue; }
        const dx = a.x - j.x, dz = a.z - j.z, dy = a.y - j.y;
        const cible = Math.atan2(-dx, dz) * 180 / Math.PI;
        const rel = ((cible - j.yaw) % 360 + 540) % 360 - 180;
        const dist = Math.round(Math.hypot(dx, dy, dz));
        morceaux.push({ text: `${FLECHES[(Math.round(rel / 45) + 8) % 8]} `, color: 'yellow' }, { text: `${dist} m`, color: 'white' });
      }
      await hud.envoyer(`title ${j.nom} actionbar ${JSON.stringify(['', ...morceaux])}`);
    }
    for (const nom of dernierSousPseudo.keys()) if (!noms.includes(nom)) dernierSousPseudo.delete(nom);
  } catch { enLignePrecedent = null; } finally { hudEnCours = false; }
}

// ---------- Actions exécutées par le VPS (sauvegarde, redémarrage) ----------
async function demanderAuVps(type, attente = 240000) {
  const id = randomUUID();
  await fs.writeFile(`/demandes/${id}.${type}`, '');
  for (const debut = Date.now(); Date.now() - debut < attente; await pause(2000)) {
    for (const ext of ['ok', 'erreur']) {
      try {
        const texte = await fs.readFile(`/demandes/${id}.${ext}`, 'utf8');
        await fs.rm(`/demandes/${id}.${ext}`, { force: true });
        return { ok: ext === 'ok', texte: texte.trim() };
      } catch {}
    }
  }
  return { ok: false, texte: 'pas de réponse du VPS' };
}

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
    const t = l.match(/([\d.]+) TPS \(([\d.]+) ms/);
    if (t) { etat.tps = +t[1]; etat.mspt = +t[2]; }
  } catch {}
  try {
    const mi = await fs.readFile('/proc/meminfo', 'utf8');
    const v = k => +mi.match(new RegExp(`${k}:\\s+(\\d+)`))[1] / 1048576;
    etat.memTotale = v('MemTotal'); etat.memUtilisee = etat.memTotale - v('MemAvailable');
  } catch {}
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
  const dossier = '/data/world/players/stats';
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
      const top = o => { const e = Object.entries(o ?? {}).sort((a, b) => b[1] - a[1])[0]; return e ? { nom: joli(e[0]), n: e[1] } : null; };
      joueurs.push({
        aPied: km_('walk', 'sprint', 'crouch'),
        nage: km_('swim', 'walk_under_water', 'walk_on_water'),
        vol: km_('fly', 'aviate'),
        monture: km_('horse', 'boat', 'minecart', 'pig', 'strider', 'happy_ghast'),
        chute: (c['minecraft:fall_one_cm'] ?? 0) / 100,
        blocFavori: top(s['minecraft:mined']),
        monstreFavori: top(s['minecraft:killed']),
        objetFavori: top(s['minecraft:crafted']),
        tueur: top(s['minecraft:killed_by']),
        coffresOuverts: c['minecraft:open_chest'] ?? 0,
        manges: Object.entries(s['minecraft:used'] ?? {}).filter(([k]) => /apple|bread|beef|pork|chicken|mutton|cod|salmon|potato|carrot|stew|pie|cookie|melon|berr|soup|steak|kelp/.test(k)).reduce((a, [, v]) => a + v, 0),
        nom: noms[uuid] ?? uuid.slice(0, 8),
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
const joli = id => id.split(':').pop().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
const duree = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
const nb = n => Math.round(n).toLocaleString('fr-BE');
const km = n => `${n.toLocaleString('fr-BE', { maximumFractionDigits: 1 })} km`;

// ---------- Message de statut épinglé ----------
async function majStatut(salon) {
  const embed = embedEtat(await lireEtat());
  let id = null;
  try { id = JSON.parse(await fs.readFile(ETAT, 'utf8')).messageId; } catch {}
  if (id) {
    try { const msg = await salon.messages.fetch(id); await msg.edit({ embeds: [embed] }); return; } catch {}
  }
  const msg = await salon.send({ embeds: [embed] });
  await msg.pin().catch(e => console.log('Épinglage impossible :', e.message));
  await fs.writeFile(ETAT, JSON.stringify({ messageId: msg.id }));
}

// ---------- Guide épinglé (mis à jour à chaque démarrage du bot) ----------
const AIDE = '/etat/aide.json';
function embedsAide() {
  return [
    new EmbedBuilder().setColor(0x1e7bff).setTitle('🎨 Personnaliser ton pseudo en jeu')
      .setDescription('Deux façons de faire, au choix. Le résultat se voit en jeu, ton pseudo Discord ne change pas.')
      .addFields(
        { name: '💬 Ici, sur Discord', value: '`/pseudo couleur` · la couleur de ton pseudo\n`/pseudo titre` · un titre devant, ex. **[Boss]** (sans texte : l\'enlève)\n`/pseudo style` · titre en gras ou en italique\n`/pseudo reset` · retour au pseudo de base' },
        { name: '🎮 Dans le chat du jeu', value: '`!pseudo` · l\'aide et les couleurs\n`!pseudo couleur rouge`\n`!pseudo titre Boss`\n`!pseudo couleur-titre or`\n`!pseudo style gras`\n`!pseudo reset`' },
        { name: 'Couleurs', value: Object.values(COULEURS).join(', ') },
        { name: 'Titre', value: '16 caractères max, sans emoji ni crochets.\nSi `/pseudo` dit que ton compte n\'est pas associé, demande à un admin, ou utilise `!pseudo` en jeu.' }),
    new EmbedBuilder().setColor(0x57f287).setTitle('📖 Commandes pour tout le monde')
      .setDescription('`/statut` · état du serveur, joueurs et performances\n`/joueurs` · qui est connecté\n`/stats` · classement des joueurs ; avec un pseudo, ses statistiques détaillées\n`/meteo` · météo et heure en jeu\n`/chunky` · avancement de la pré-génération de la carte\n`/pseudo` · personnaliser ton pseudo\n\n💬 Un message écrit dans ce salon s\'affiche dans le chat du jeu, et le chat du jeu s\'affiche ici.'),
    new EmbedBuilder().setColor(0xed4245).setTitle('🔒 Commandes réservées aux admins')
      .addFields(
        { name: 'Serveur', value: '`/sauvegarde` · lancer une sauvegarde\n`/sauvegardes` · liste des sauvegardes\n`/redemarrer` · redémarrer, joueurs prévenus 30 s avant\n`/performances` · TPS de chaque monde\n`/journal` · dernières erreurs du serveur\n`/commande` · commande dans la console\n`/meteo changer` · changer la météo' },
        { name: 'Joueurs', value: '`/annonce` · annonce à l\'écran et dans le chat\n`/whitelist` · liste, ajouter, retirer\n`/kick` · expulser\n`/ban` et `/deban` · bannir, débannir\n`/pseudo lier` · associer un membre Discord à son pseudo Minecraft\n`/pseudo` avec l\'option `joueur` · modifier le pseudo d\'un autre' }),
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
const optCouleur = o => o.addChoices(...Object.entries(COULEURS).map(([value, name]) => ({ name, value })));
const optJoueur = s => s.addStringOption(o => o.setName('joueur').setDescription('Pseudo Minecraft d\'un autre joueur (admins)'));
const commandes = [
  new SlashCommandBuilder().setName('statut').setDescription('État du serveur Minecraft'),
  new SlashCommandBuilder().setName('joueurs').setDescription('Joueurs connectés'),
  new SlashCommandBuilder().setName('sauvegarde').setDescription('Lancer une sauvegarde maintenant').setDefaultMemberPermissions(ADMIN),
  new SlashCommandBuilder().setName('redemarrer').setDescription('Redémarrer le serveur (prévient les joueurs 30 s avant)').setDefaultMemberPermissions(ADMIN),
  new SlashCommandBuilder().setName('commande').setDescription('Exécuter une commande dans la console du serveur')
    .addStringOption(o => o.setName('texte').setDescription('ex. time set day').setRequired(true)).setDefaultMemberPermissions(ADMIN),
  new SlashCommandBuilder().setName('whitelist').setDescription('Gérer la liste blanche').setDefaultMemberPermissions(ADMIN)
    .addSubcommand(s => s.setName('liste').setDescription('Voir la liste blanche'))
    .addSubcommand(s => s.setName('ajouter').setDescription('Ajouter un joueur').addStringOption(o => o.setName('pseudo').setDescription('Pseudo Minecraft').setRequired(true)))
    .addSubcommand(s => s.setName('retirer').setDescription('Retirer un joueur').addStringOption(o => o.setName('pseudo').setDescription('Pseudo Minecraft').setRequired(true))),
  new SlashCommandBuilder().setName('annonce').setDescription('Afficher une annonce en jeu (écran + chat)').setDefaultMemberPermissions(ADMIN)
    .addStringOption(o => o.setName('texte').setDescription('Texte de l\'annonce').setRequired(true).setMaxLength(200)),
  new SlashCommandBuilder().setName('kick').setDescription('Expulser un joueur').setDefaultMemberPermissions(ADMIN)
    .addStringOption(o => o.setName('pseudo').setDescription('Pseudo Minecraft').setRequired(true))
    .addStringOption(o => o.setName('raison').setDescription('Raison affichée au joueur').setMaxLength(150)),
  new SlashCommandBuilder().setName('ban').setDescription('Bannir un joueur').setDefaultMemberPermissions(ADMIN)
    .addStringOption(o => o.setName('pseudo').setDescription('Pseudo Minecraft').setRequired(true))
    .addStringOption(o => o.setName('raison').setDescription('Raison affichée au joueur').setMaxLength(150)),
  new SlashCommandBuilder().setName('deban').setDescription('Lever le bannissement d\'un joueur').setDefaultMemberPermissions(ADMIN)
    .addStringOption(o => o.setName('pseudo').setDescription('Pseudo Minecraft').setRequired(true)),
  new SlashCommandBuilder().setName('sauvegardes').setDescription('Liste des sauvegardes disponibles').setDefaultMemberPermissions(ADMIN),
  new SlashCommandBuilder().setName('journal').setDescription('Dernières erreurs du serveur depuis son démarrage').setDefaultMemberPermissions(ADMIN),
  new SlashCommandBuilder().setName('performances').setDescription('TPS de chaque monde').setDefaultMemberPermissions(ADMIN),
  new SlashCommandBuilder().setName('meteo').setDescription('Météo et heure en jeu (les admins peuvent changer la météo)')
    .addStringOption(o => o.setName('changer').setDescription('Changer la météo (admins)')
      .addChoices({ name: '☀️ Soleil', value: 'clear' }, { name: '🌧️ Pluie', value: 'rain' }, { name: '⛈️ Orage', value: 'thunder' })),
  new SlashCommandBuilder().setName('chunky').setDescription('Avancement de la pré-génération de la carte'),
  new SlashCommandBuilder().setName('stats').setDescription('Statistiques d\'un joueur, ou classement de tous les joueurs')
    .addStringOption(o => o.setName('pseudo').setDescription('Pseudo Minecraft (vide = classement)')),
  new SlashCommandBuilder().setName('pseudo').setDescription('Personnaliser ton pseudo en jeu : couleur, titre, style')
    .addSubcommand(s => optJoueur(s.setName('couleur').setDescription('Changer la couleur de ton pseudo').addStringOption(o => optCouleur(o.setName('couleur').setDescription('Couleur du pseudo').setRequired(true)))))
    .addSubcommand(s => optJoueur(s.setName('titre').setDescription('Mettre un titre devant ton pseudo, ex. [Boss]')
      .addStringOption(o => o.setName('texte').setDescription('Texte sans crochets, 16 caractères max (vide = enlever le titre)').setMaxLength(16))
      .addStringOption(o => optCouleur(o.setName('couleur').setDescription('Couleur du titre (sinon celle du pseudo)')))))
    .addSubcommand(s => optJoueur(s.setName('style').setDescription('Style du titre')
      .addStringOption(o => o.setName('style').setDescription('Gras, italique…').setRequired(true).addChoices(...Object.entries(STYLES).map(([value, name]) => ({ name, value }))))))
    .addSubcommand(s => optJoueur(s.setName('reset').setDescription('Revenir au pseudo de base')))
    .addSubcommand(s => s.setName('lier').setDescription('Associer un membre Discord à son pseudo Minecraft (admins)')
      .addUserOption(o => o.setName('membre').setDescription('Membre Discord').setRequired(true))
      .addStringOption(o => o.setName('joueur').setDescription('Pseudo Minecraft').setRequired(true))),
];
const RESERVEES = ['sauvegarde', 'redemarrer', 'commande', 'whitelist', 'annonce', 'kick', 'ban', 'deban', 'sauvegardes', 'journal', 'performances'];
const nettoyer = t => t.replace(/[\r\n]+/g, ' ').trim();
const taille = o => o >= 1073741824 ? `${(o / 1073741824).toFixed(1)} Go` : `${Math.round(o / 1048576)} Mo`;
const PSEUDO = /^[A-Za-z0-9_]{3,16}$/;

async function executer(i) {
  const admin = i.memberPermissions?.has(ADMIN);
  if (RESERVEES.includes(i.commandName) && !admin)
    return i.reply({ content: 'Commande réservée aux administrateurs du Discord.', flags: MessageFlags.Ephemeral });

  switch (i.commandName) {
    case 'statut':
      await i.deferReply();
      return i.editReply({ embeds: [embedEtat(await lireEtat())] });

    case 'joueurs': {
      const e = await lireEtat();
      if (!e.enLigne) return i.reply('🔴 Le serveur est hors ligne.');
      return i.reply(e.joueurs.length ? `🎮 **${e.joueurs.length}/${e.max}** connectés : ${e.joueurs.join(', ')}` : '😴 Personne n\'est connecté.');
    }

    case 'sauvegarde': {
      await i.deferReply();
      const r = await demanderAuVps('sauvegarde');
      return i.editReply(r.ok ? `💾 Sauvegarde réussie : \`${r.texte}\`` : `❌ Sauvegarde échouée : ${r.texte}`);
    }

    case 'redemarrer': {
      await i.deferReply();
      await i.editReply('🟠 Redémarrage dans 30 s, les joueurs sont prévenus…');
      const dire = t => rcon(`tellraw @a ${JSON.stringify({ text: `[Serveur] ${t}`, color: 'gold' })}`).catch(() => {});
      await dire(`Redémarrage dans 30 secondes (demandé par ${i.member?.displayName ?? i.user.username} sur Discord).`);
      await pause(20000);
      await dire('Redémarrage dans 10 secondes !');
      await pause(10000);
      const r = await demanderAuVps('redemarrer');
      return i.editReply(r.ok ? '✅ Serveur redémarré. Il sera jouable dans 1 à 2 minutes.' : `❌ Échec du redémarrage : ${r.texte}`);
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
        return i.editReply(`📢 Annonce affichée en jeu : ${texte}`);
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
        .setFooter({ text: 'Toutes les 6 h, gardées 3 jours. Restauration : à faire sur le VPS.' })], flags: MessageFlags.Ephemeral });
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
      const changer = i.options.getString('changer');
      if (changer && !admin) return i.reply({ content: 'Seuls les administrateurs du Discord peuvent changer la météo.', flags: MessageFlags.Ephemeral });
      await i.deferReply();
      try {
        if (changer) {
          await rcon(`weather ${changer}`);
          const qui = i.member?.displayName ?? i.user.username;
          const txt = { clear: 'fait revenir le soleil ☀️', rain: 'fait tomber la pluie 🌧️', thunder: 'déclenché un orage ⛈️' }[changer];
          await rcon(`tellraw @a ${JSON.stringify({ text: `[Discord] ${qui} a ${txt}`, color: 'aqua' })}`);
        }
        const teste = async c => (await rcon(`execute if predicate {condition:"minecraft:weather_check",${c}:true}`)).includes('Test passed');
        const orage = await teste('thundering'), pluie = await teste('raining');
        const t = +((await rcon('time query day')).match(/Timeline minecraft:day is at (\d+)/) ?? [])[1];
        const em = new EmbedBuilder().setColor(orage ? 0x4f545c : pluie ? 0x5865f2 : 0xfee75c)
          .setTitle(orage ? '⛈️ Orage' : pluie ? '🌧️ Pluie' : '☀️ Beau temps');
        if (!Number.isNaN(t)) {
          const tick = ((t % 24000) + 24000) % 24000;
          const h = Math.floor((tick / 1000 + 6) % 24), mn = Math.floor((tick % 1000) * 60 / 1000);
          const [phase, fin] = tick < 12000 ? ['🌤️ Jour', 12000] : tick < 13800 ? ['🌇 Coucher du soleil', 13800] : tick < 22200 ? ['🌙 Nuit', 22200] : ['🌅 Lever du soleil', 24000];
          const reste = Math.ceil((fin - tick) / 20 / 60);
          const suivant = { 12000: 'Le soleil se couche', 13800: 'La nuit tombe', 22200: 'Le jour se lève', 24000: 'Le jour se lève' }[fin];
          em.setDescription(`🕐 **${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}** · ${phase}\n${suivant} dans ~${reste} min${tick >= 13800 && tick < 22200 ? '\n🛏️ Il suffit que la moitié des joueurs dorment pour passer la nuit.' : ''}`);
        }
        if (orage) em.setFooter({ text: 'Pendant l\'orage, les monstres apparaissent même en plein jour.' });
        return i.editReply({ embeds: [em] });
      } catch (e) { return i.editReply(`❌ ${e.message}`); }
    }

    case 'chunky': {
      await i.deferReply();
      const props = Object.fromEntries((await fs.readFile('/data/config/chunky/tasks/minecraft/overworld.properties', 'utf8').catch(() => ''))
        .split('\n').map(l => l.split('=')).filter(p => p.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
      const journal = (await fs.readFile('/data/config/chunky/tasks.log', 'utf8').catch(() => '')).trim().split('\n').pop() ?? '';
      const rayon = +props.radius || 3000;
      const cote = 2 * Math.ceil(rayon / 16) + 1, total = props.shape === 'circle' ? Math.round(Math.PI * (cote / 2) ** 2) : cote * cote;
      let enCours = false, faits = +props.chunks || 0, eta = null, vitesse = null;
      try {
        const p = await rcon('chunky progress');
        const m = p.match(/Processed: (\d+) chunks \(([\d.]+)%\), ETA: ([\d:]+), Rate: ([\d.]+) cps/);
        if (m) { enCours = true; faits = +m[1]; eta = m[3]; vitesse = +m[4]; }
      } catch {}
      const fini = /completed|finished/i.test(journal) || faits >= total;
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
        ? { name: 'En ce moment', value: `${vitesse} chunks/s · fin estimée dans ${eta}`, inline: true }
        : { name: 'Temps restant estimé', value: reste ? `~${duree(reste)} de génération` : 'inconnu', inline: true });
      em.setFooter({ text: fini ? 'La carte est prête : l\'exploration ne ralentit plus le serveur.' : 'Chunky tourne seulement de 1 h à 9 h, pour ne pas gêner les parties.' });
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
        .setFooter({ text: `${pied.text} /stats pseudo pour le détail.` })] });
    }

    case 'pseudo': {
      const prive = content => i.reply({ content, flags: MessageFlags.Ephemeral });
      const sous = i.options.getSubcommand(), demande = i.options.getString('joueur')?.trim();
      if (demande && !admin) return prive('Seuls les administrateurs peuvent modifier le pseudo de quelqu\'un d\'autre.');
      if (demande && !PSEUDO.test(demande)) return prive('Pseudo Minecraft invalide.');
      // Respecte les majuscules d'un joueur déjà connu
      const connu = demande && (Object.keys(pseudos.joueurs).find(n => n.toLowerCase() === demande.toLowerCase()) ?? demande);
      if (sous === 'lier') {
        const membre = i.options.getUser('membre');
        pseudos.liens[membre.id] = connu;
        await sauverPseudos();
        return prive(`✅ ${membre} est associé à **${connu}** et peut utiliser /pseudo.`);
      }
      const nom = connu ?? pseudos.liens[i.user.id] ?? (i.user.id === i.guild?.ownerId ? 'LustyFR' : null);
      if (!nom) return prive('Ton compte Discord n\'est pas encore associé à un pseudo Minecraft. Demande à un admin de faire /pseudo lier.');
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      const r = await modifierPseudo(nom, sous, { texte: i.options.getString('texte'), couleur: i.options.getString('couleur'), style: i.options.getString('style') }, i.user.username);
      if (r.erreur) return i.editReply(`❌ ${r.erreur}`);
      const c = r.choix;
      return i.editReply(`✅ En jeu : **${c.titre ? `[${c.titre}] ` : ''}${nom}** · couleur : ${COULEURS[c.couleur] ?? 'de base'}${c.titre ? ` · titre : ${COULEURS[c.couleurTitre ?? c.couleur] ?? 'Blanc'}, ${STYLES[c.style ?? 'normal'].toLowerCase()}` : ''}`);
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

// ---------- Démarrage ----------
await chargerPseudos(); // avant l'affichage en jeu : sans les titres connus, les noms seraient mal lus
const lancerHud = async () => {
  try { await initHud(); for (const [nom, c] of Object.entries(pseudos.joueurs)) await appliquerPseudo(nom, c).catch(e => console.log('Pseudo de ' + nom + ' :', e.message)); } catch { return setTimeout(lancerHud, 10000); }
  console.log('Affichage en jeu actif');
  setInterval(tourHud, 1000);
  // Vision nocturne permanente : remise après une mort (ou du lait) à ceux qui ne l'ont plus
  const VISION = `execute as @a unless predicate {condition:"minecraft:entity_properties",entity:"this",predicate:{effects:{"minecraft:night_vision":{}}}} run effect give @s minecraft:night_vision infinite 0 true`;
  setInterval(() => hud.envoyer(VISION).catch(() => {}), 3000);
};
lancerHud();
suivreChat();
if (!DISCORD_TOKEN) {
  console.log('DISCORD_BOT_TOKEN absent du .env : le bot attend son jeton.');
  setInterval(() => {}, 1 << 30);
} else {
  const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });

  client.once(Events.ClientReady, async c => {
    console.log(`Connecté en tant que ${c.user.tag}`);
    const salon = await c.channels.fetch(DISCORD_SALON);
    salonDiscord = salon;
    await salon.guild.commands.set(commandes.map(x => x.toJSON()));
    console.log(`Commandes enregistrées sur ${salon.guild.name}`);
    await majAide(salon).catch(e => console.log('Guide :', e.message));
    const boucle = () => majStatut(salon).catch(e => console.log('Statut :', e.message));
    await boucle(); setInterval(boucle, 60000);
  });

  // Discord -> jeu
  client.on(Events.MessageCreate, async m => {
    if (m.channelId !== DISCORD_SALON || m.author.bot || m.webhookId) return;
    let texte = m.cleanContent.replace(/\s+/g, ' ').trim();
    if (m.attachments.size) texte += (texte ? ' ' : '') + '[pièce jointe]';
    if (!texte) return;
    const nom = m.member?.displayName ?? m.author.username;
    const json = JSON.stringify(['', { text: '[Discord] ', color: 'blue' }, { text: nom, color: 'aqua' }, { text: `: ${texte.slice(0, 240)}`, color: 'white' }]);
    try { await rcon(`tellraw @a ${json}`); console.log(`Discord → jeu : ${nom}`); }
    catch (e) { console.log(`Discord → jeu échoué (${nom}) : ${e.message}`); await m.react('⚠️').catch(() => {}); }
  });

  client.on(Events.InteractionCreate, async i => {
    if (!i.isChatInputCommand()) return;
    try { await executer(i); } catch (e) {
      console.log(`/${i.commandName} :`, e);
      const msg = { content: `❌ Erreur : ${e.message}`, flags: MessageFlags.Ephemeral };
      (i.deferred || i.replied ? i.followUp(msg) : i.reply(msg)).catch(() => {});
    }
  });

  client.login(DISCORD_TOKEN);
}
