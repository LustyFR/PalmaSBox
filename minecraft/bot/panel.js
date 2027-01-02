// Panel web (https://palma.gldigital.be), servi par le bot derrière Caddy. Connexion par compte Discord.
// Deux rôles : admin (liste ADMINS, tout) et joueur (membre du serveur Discord, lecture seule de ce qui n'est pas privé).
import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { regrouper, parJoueurs, derniereMesure } from './systeme.js';
import { nomCreature, nomsDesStats, chercherObjets } from './noms.js';
import { pipeline } from 'node:stream/promises';
import { randomBytes, randomInt, createHash, timingSafeEqual } from 'node:crypto';

const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg', png: 'image/png' };
const DUREE = 7 * 864e5;
const PSEUDO = /^[A-Za-z0-9_]{3,16}$/;
const hache = x => createHash('sha256').update(x).digest('hex');
const lireJson = async (f, defaut) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return defaut; } };

export async function demarrerPanel({ admins, gestionAdmins = null, chunky = null, crashs = null, verrou = null, nouveautes = null, botDiscord = null, rcon = async () => '', systeme = null, estMembre = async () => false, prevenir = () => {}, clientId, secret, origine, port = 8090, etat = '/etat', data = '/data', sauvegardes = '/sauvegardes', logs = '/logs', pages = '/app/public', historique, lireEtat, lireStats, agir, outil, monde, lireVersions, chercher = fetch }) {
  const fichiers = new Map();
  for (const f of await fs.readdir(pages)) fichiers.set('/' + f, { type: TYPES[f.split('.').pop()] ?? 'application/octet-stream', corps: await fs.readFile(`${pages}/${f}`) });
  const F_SESSIONS = `${etat}/sessions-panel.json`;
  const sessions = new Map(Object.entries(await lireJson(F_SESSIONS, {})).filter(([, s]) => s.fin > Date.now()));
  const garder = () => fs.writeFile(F_SESSIONS, JSON.stringify(Object.fromEntries(sessions)), { mode: 0o600 }).catch(() => {});
  const cookies = q => Object.fromEntries((q.headers.cookie ?? '').split(';').map(c => c.trim().split('=')).filter(c => c.length === 2));
  const membresVus = new Map(); // appartenance au serveur Discord, revérifiée toutes les 10 min
  const membre = async id => { const c = membresVus.get(id); if (c && Date.now() - c.t < 6e5) return c.ok; const ok = await estMembre(id).catch(() => null); if (ok === null) return c?.ok ?? false; membresVus.set(id, { t: Date.now(), ok }); return ok; };
  const fondateur = id => gestionAdmins ? gestionAdmins.fondateurs.includes(id) : admins.includes(id); // un admin nommé qui quitte le Discord perd l'accès
  const session = async q => { // seule l'empreinte du cookie est gardée ; le rôle est recalculé à chaque requête
    const id = cookies(q)['__Host-panel']; if (!id) return null;
    const s = sessions.get(hache(id)); if (!s || s.fin <= Date.now()) return null;
    const admin = admins.includes(s.id); return fondateur(s.id) || await membre(s.id) ? { ...s, admin, uuid: comptes[s.id] ?? null } : null;
  };
  // Lien Discord → Minecraft : le joueur écrit « !lier CODE » dans le chat du jeu, ce qui prouve que le compte est à lui
  const F_COMPTES = `${etat}/comptes.json`, comptes = await lireJson(F_COMPTES, {}), codes = new Map();
  historique.surChat = async e => {
    const c = e.texte.trim().match(/^!lier\s+(\d{6})$/)?.[1], x = c && codes.get(c); if (!x) return;
    codes.delete(c); if (x.fin < Date.now()) return;
    const uuid = Object.entries(await monde.noms()).find(([, n]) => n === e.joueur)?.[0]; if (!uuid) return;
    comptes[x.id] = uuid; await fs.writeFile(F_COMPTES, JSON.stringify(comptes), { mode: 0o600 });
    prevenir(e.joueur, `Compte lié au Discord de ${x.nom}. Ton profil est sur le panel.`);
  };
  const RETOUR = `${origine}/connexion/retour`;

  const cacheOutils = new Map();
  let cacheEntites = null;
  let cacheEtat = null; // plusieurs pages ouvertes = une seule lecture du serveur toutes les 5 s
  const etatServeur = () => { if (!cacheEtat || Date.now() - cacheEtat.t > 5000) cacheEtat = { t: Date.now(), p: lireEtat() }; return cacheEtat.p; };

  async function listeSauvegardes() {
    const l = [];
    for (const nom of await fs.readdir(sauvegardes).catch(() => [])) {
      const st = nom.startsWith('.') ? null : await fs.stat(`${sauvegardes}/${nom}`).catch(() => null);
      if (st?.isFile()) l.push({ nom, date: st.mtimeMs, taille: st.size, enCours: Date.now() - st.mtimeMs < 6e4 });
    }
    return l.sort((a, b) => b.date - a.date);
  }
  async function equipes() {
    const r = {};
    for (const e of await monde.equipes()) for (const m of e.membres) r[m.uuid] = { nom: e.nom, rang: m.rang };
    return r;
  }
  async function membres() {
    const [e, stats, wl, ops, bans, cache, eq] = await Promise.all([etatServeur(), lireStats(), lireJson(`${data}/whitelist.json`, []), lireJson(`${data}/ops.json`, []), lireJson(`${data}/banned-players.json`, []), lireJson(`${data}/usercache.json`, []), equipes()]);
    const { vu } = historique.presences(1, Date.now(), e.joueurs), m = new Map();
    for (const x of [...cache, ...wl, ...ops, ...bans]) if (x.uuid) m.set(x.uuid, { uuid: x.uuid, nom: x.name });
    return [...m.values()].map(x => {
      const s = stats.find(j => j.nom === x.nom), ban = bans.find(b => b.uuid === x.uuid);
      return { ...x, enLigne: e.joueurs.includes(x.nom), whitelist: wl.some(w => w.uuid === x.uuid), op: ops.some(o => o.uuid === x.uuid), banni: ban ? { raison: ban.reason, date: ban.created } : null, equipe: eq[x.uuid] ?? null, temps: s?.temps ?? 0, morts: s?.morts ?? 0, vu: vu[x.nom] ?? null };
    }).sort((a, b) => b.enLigne - a.enLigne || b.temps - a.temps || a.nom.localeCompare(b.nom));
  }
  function prochainRedemarrage() { const d = new Date(); if (d.getHours() >= 5) d.setDate(d.getDate() + 1); d.setHours(5, 0, 0, 0); return d.getTime(); }

  const LECTURE = {
    async moi(s) { return { nom: s.nom, admin: s.admin, uuid: s.uuid, pseudo: s.uuid ? (await monde.noms())[s.uuid] ?? null : null }; },
    async accueil(s) {
      const [e, sv] = await Promise.all([etatServeur(), listeSauvegardes()]);
      const reste = { memTotale: undefined, memUtilisee: undefined, admin: undefined, verrou: e.verrou ? { motif: e.verrou.motif } : null, ferme: e.ferme ? { t: e.ferme.t } : null, mesures: historique.mesures.filter(m => m.t > Date.now() - 864e5).map(({ t, n, tps }) => ({ t, n, tps })) };
      const tout = { ...e, versions: { pack: (await lireVersions()).PACK_VERSION }, sauvegarde: sv[0] ?? null, nbSauvegardes: sv.length, redemarrage: prochainRedemarrage(), demarre: historique.chercher({ types: ['serveur'], texte: 'démarré', nombre: 1 })[0]?.t ?? null,
        mesures: historique.mesures.filter(m => m.t > Date.now() - 864e5), jeu: historique.chercher({ types: ['connexion', 'deconnexion', 'mort', 'progres', 'quete', 'serveur'], nombre: 8 }), admin: historique.chercher({ types: ['admin'], nombre: 6 }) };
      return s.admin ? tout : { ...tout, ...reste };
    },
    async membres(s) { const l = await membres(); return s.admin ? l : l.filter(m => m.whitelist && !m.banni).map(m => ({ ...m, banni: null })); },
    async stats(s) {
      const e = await etatServeur();
      return { joueurs: await lireStats(), presences: historique.presences(14, Date.now(), e.joueurs).jours, mesures: historique.mesures.filter((m, i, l) => l.length < 1500 || i % 6 === 0).map(m => s.admin ? m : { t: m.t, n: m.n, tps: m.tps }) };
    },
    async historique(s, p) {
      let types = (p.get('types') ?? '').split(',').filter(Boolean);
      if (!s.admin) { types = types.filter(t => PUBLIC.includes(t)); if (!types.length) types = PUBLIC; }
      return historique.chercher({ types: types.length ? types : null, joueur: p.get('joueur') || null, texte: (p.get('texte') ?? '').slice(0, 60) || null, avant: +p.get('avant') || Infinity, nombre: 60 });
    },
    async joueur(s, p) {
      const u = p.get('uuid') ?? ''; if (!/^[0-9a-f-]{36}$/.test(u)) throw Object.assign(new Error('Joueur inconnu.'), { code: 404 });
      const f = await monde.fiche(u, historique, (await etatServeur()).joueurs); if (!f) throw Object.assign(new Error('Joueur inconnu.'), { code: 404 });
      if (f.stats) f.noms = nomsDesStats(f.stats);
      return s.admin || s.uuid === u ? f : { ...f, etat: null, prive: true }; // position, vie et inventaire : au joueur et aux admins seulement
    },
    objets: (s, p) => chercherObjets((p.get('texte') ?? '').slice(0, 60)),
    crashs: () => crashs.lister(),
    'monde-avant': () => fs.readFile(`${etat}/monde-avant.json`, 'utf8').then(JSON.parse).catch(() => null), // écrit par monde.sh
    async performances(s, p) { // mesures prises toutes les 5 minutes, gardées 30 jours
      const jours = { 1: 1, 7: 7, 30: 30 }[p.get('jours')] ?? 1, l = historique.mesures.filter(m => m.t > Date.now() - jours * 864e5), jour = historique.mesures.filter(m => m.t > Date.now() - 864e5);
      if (!cacheEntites || Date.now() - cacheEntites.t > 60000) cacheEntites = { t: Date.now(), l: [...(await rcon('neoforge entity list').catch(() => '')).replace(/\x1b\[[0-9;]*m/g, '').matchAll(/^\s*(\d+): ([a-z0-9_.-]+:[a-z0-9_./-]+)/gm)].map(m => ({ n: +m[1], id: m[2], nom: nomCreature(m[2]) })) };
      const e = await etatServeur();
      return { jours, points: regrouper(l), joueurs: parJoueurs(l), derniere: derniereMesure(historique.mesures), gels: { n: jour.reduce((a, m) => a + (m.gels ?? 0), 0), max: Math.max(0, ...jour.map(m => m.gelMax ?? 0)) },
        mondes: (e.mondes ?? []).slice(0, 8), memTotale: e.memTotale ?? null, memUtilisee: e.memUtilisee ?? null, tps: e.tps, mspt: e.mspt, enLigne: e.enLigne, entites: cacheEntites.l.slice(0, 12), ...await systeme?.maintenant() };
    },
    'bot-discord': () => botDiscord.lire(),
    async 'crash-complet'(s, p) { const t = await crashs.complet(p.get('id') ?? ''); if (t === null) throw Object.assign(new Error('Rapport introuvable.'), { code: 404 }); return { texte: t }; },
    verrou: s => { const v = verrou.lire(); return v && (s.admin ? v : { motif: v.motif }); },
    nouveautes: s => nouveautes.lire(s.id, s.admin),
    quetes: () => monde.pageQuetes(),
    carte: () => monde.carte(),
    chunky: () => chunky.lire(),
    admins: () => gestionAdmins.lire(),
    discord: (s, p) => gestionAdmins.chercher(p.get('texte')),
    async outil(s, p) { // mêmes réponses que les commandes Discord en lecture, gardées 20 s
      const nom = p.get('nom'); if (!['meteo', 'performances', 'chunky'].includes(nom)) throw Object.assign(new Error('Inconnu.'), { code: 404 });
      const c = cacheOutils.get(nom); if (c && Date.now() - c.t < 20000) return c.p;
      const x = { t: Date.now(), p: outil(nom, s) }; cacheOutils.set(nom, x); x.p.catch(() => cacheOutils.delete(nom)); return x.p;
    },
    async reglages() {
      const t = await fs.readFile(`${data}/server.properties`, 'utf8').catch(() => ''), v = k => t.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1] ?? null;
      return { whitelist: v('white-list') === 'true', difficulte: v('difficulty'), max: v('max-players'), regles: await reglesActuelles() };
    },
    sauvegardes: listeSauvegardes,
    async journal(s, p) {
      const f = await fs.open(`${logs}/latest.log`).catch(() => null); if (!f) return [];
      try {
        const { size } = await f.stat(), n = Math.min(size, 400000), b = Buffer.alloc(n);
        await f.read(b, 0, n, size - n);
        return b.toString('utf8').split('\n').slice(1).filter(l => l && !/RCON (Client|Listener)/.test(l) && (p.get('erreurs') !== '1' || /\/(ERROR|FATAL|WARN)\]/.test(l))).slice(-150)
          .map(l => l.replace(/\x1b\[[0-9;]*m|§./g, '').replace(/\/?\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, '<ip>').slice(0, 400));
      } finally { await f.close(); }
    },
  };

  const PUBLIC = ['connexion', 'deconnexion', 'mort', 'progres', 'quete', 'serveur'];
  const LECTURE_JOUEUR = ['moi', 'accueil', 'membres', 'stats', 'historique', 'joueur', 'quetes', 'outil', 'verrou', 'nouveautes']; // tout le reste est refusé aux joueurs

  // Actions : les mêmes que les commandes du bot. [commande du bot, options], contrôlées ici.
  const pseudo = b => { if (!PSEUDO.test(b.pseudo ?? '')) throw Object.assign(new Error('Pseudo Minecraft invalide.'), { code: 400 }); return b.pseudo; };
  const phrase = (x, n, obligatoire) => { const t = String(x ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, n); if (obligatoire && !t) throw Object.assign(new Error('Texte vide.'), { code: 400 }); return t; };
  const ACTIONS = {
    'whitelist-ajouter': b => ['whitelist', { sous: 'ajouter', pseudo: pseudo(b) }],
    'whitelist-retirer': b => ['whitelist', { sous: 'retirer', pseudo: pseudo(b) }],
    op: b => ['commande', { texte: `op ${pseudo(b)}` }],
    deop: b => ['commande', { texte: `deop ${pseudo(b)}` }],
    kick: b => ['kick', { pseudo: pseudo(b), raison: phrase(b.raison, 150) }],
    ban: b => ['ban', { pseudo: pseudo(b), raison: phrase(b.raison, 150) }],
    deban: b => ['deban', { pseudo: pseudo(b) }],
    message: b => ['message', { texte: phrase(b.texte, 240, true) }],
    annonce: b => ['annonce', { texte: phrase(b.texte, 200, true) }],
    commande: b => ['commande', { texte: phrase(b.texte, 1000, true) }],
    'admin-nommer': b => ['admins-action', { quoi: 'nommer', id: String(b.id ?? '') }],
    'admin-retirer': b => ['admins-action', { quoi: 'retirer', id: String(b.id ?? '') }],
    chunky: b => ['chunky-action', { quoi: String(b.quoi ?? ''), monde: String(b.monde ?? ''), rayon: b.rayon, x: b.x, z: b.z, duree: b.duree, heure: String(b.heure ?? '') }],
    'nettoyer-objets': () => ['objets-action', {}],
    sauvegarde: () => ['sauvegarde', {}, true],
    redemarrer: () => ['redemarrer', {}, true],
    arreter: () => ['arreter', {}, true],
    demarrer: () => ['demarrer', {}, true],
    verrouiller: b => ['verrou-action', { quoi: 'fermer', joueurs: b.joueurs, motif: phrase(b.motif, 100) }],
    deverrouiller: () => ['verrou-action', { quoi: 'ouvrir' }],
    'monde-nouveau': b => {
      const graine = String(b.graine ?? '').trim();
      if (b.confirmation !== 'NOUVEAU MONDE') throw Object.assign(new Error('Écris exactement NOUVEAU MONDE pour confirmer.'), { code: 400 });
      if (!/^[A-Za-z0-9 _-]{0,32}$/.test(graine)) throw Object.assign(new Error('Graine refusée : lettres sans accent, chiffres, espaces et tirets, 32 au plus.'), { code: 400 });
      return ['monde-action', { quoi: 'nouveau', graine }, true];
    },
    'sauvegarde-restaurer': b => {
      if (b.confirmation !== 'RESTAURER') throw Object.assign(new Error('Écris exactement RESTAURER pour confirmer.'), { code: 400 });
      if (!/^world-[0-9-]{1,30}\.tar\.gz$/.test(b.nom ?? '')) throw Object.assign(new Error('Sauvegarde introuvable.'), { code: 404 });
      return ['monde-action', { quoi: 'restaurer', graine: b.nom }, true]; // monde.sh : 2e ligne = graine, ou nom de la sauvegarde
    },
    'monde-retour': () => ['monde-action', { quoi: 'retour' }, true],
    'monde-supprimer': b => { if (b.confirmation !== 'SUPPRIMER') throw Object.assign(new Error('Écris exactement SUPPRIMER pour confirmer.'), { code: 400 }); return ['monde-action', { quoi: 'supprimer' }, true]; },
    maj: () => ['maj', {}],
    'maj-forcer': b => { // version que la détection automatique ne voit pas, ou plus ancienne : page de la version, ou de son pack serveur ; le VPS vérifie que le fichier est bien du projet Palma
      const n = String(b.lien ?? '').trim().match(/^https:\/\/(?:www\.)?curseforge\.com\/minecraft\/modpacks\/palma\/(?:files|download)\/(\d{1,12})(?:[/?#]\S*)?$/)?.[1];
      if (!n) throw Object.assign(new Error('Lien refusé. Ouvre la version sur la page CurseForge de Palma et copie l\'adresse, du type https://www.curseforge.com/minecraft/modpacks/palma/files/10809952'), { code: 400 });
      return ['maj', { fichier: n }];
    },
    regle: b => { // la liste des règles vient du monde lui-même : mods compris, et rien d'inventé
      const nom = String(b.nom ?? ''), v = String(b.valeur ?? '');
      if (!/^[\w.:-]{1,80}$/.test(nom) || !/^(true|false|\d{1,9})$/.test(v)) throw Object.assign(new Error('Valeur refusée : il faut un nombre entier positif.'), { code: 400 });
      if (nom === 'randomTickSpeed' && +v > 100) throw Object.assign(new Error('100 au plus : au-delà, le serveur se fige.'), { code: 400 });
      return ['commande', { texte: `gamerule ${nom} ${v}` }];
    },
    'reglages-bot': b => ['reglages-bot', { salons: b.salons, messages: b.messages, alertes: b.alertes, phrases: b.phrases }],
  };

  const LONGUES = { 'monde-action': 'C\'est lancé. Le résultat arrive dans l\'historique, en 5 à 10 minutes pour un changement de monde.', sauvegarde: 'Sauvegarde lancée. Le résultat arrive dans l\'historique.', redemarrer: 'Redémarrage dans 30 secondes, les joueurs sont prévenus.', arreter: 'Fermeture du serveur : dans 30 secondes si quelqu\'un joue, tout de suite sinon. Le résultat arrive dans l\'historique.', demarrer: 'Démarrage lancé. Le serveur sera jouable dans 2 à 3 minutes.' };

  // Téléchargement d'une sauvegarde (10 Go) : envoyée au fil de l'eau, avec reprise. Deux à la fois au plus, pour ne pas gêner le jeu.
  let envois = 0;
  async function envoyerSauvegarde(s, nom, q, r) {
    const f = (await listeSauvegardes()).find(x => x.nom === nom); // nom pris dans la liste : jamais un chemin
    if (!f) throw Object.assign(new Error('Sauvegarde introuvable.'), { code: 404 });
    if (f.enCours) throw Object.assign(new Error('Cette sauvegarde est en cours d\'écriture. Réessaie dans quelques minutes.'), { code: 409 });
    if (envois >= 2) throw Object.assign(new Error('Deux téléchargements sont déjà en cours.'), { code: 429 });
    const etag = `"${f.taille}-${Math.round(f.date)}"`, m = (!q.headers['if-range'] || q.headers['if-range'] === etag) && q.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const debut = m ? +m[1] : 0, fin = m && m[2] ? Math.min(+m[2], f.taille - 1) : f.taille - 1;
    if (debut > fin) { r.writeHead(416, { 'Content-Range': `bytes */${f.taille}` }); return r.end(); }
    envois++;
    try {
      if (!debut) historique.noter(s.nom, 'Panel', `Téléchargement de la sauvegarde ${nom}`);
      r.writeHead(m ? 206 : 200, { 'Content-Type': 'application/gzip', 'Content-Length': fin - debut + 1, 'Content-Disposition': `attachment; filename="${nom.replace(/[^\w.-]/g, '_')}"`, 'Accept-Ranges': 'bytes', ETag: etag, 'Cache-Control': 'no-store', ...(m ? { 'Content-Range': `bytes ${debut}-${fin}/${f.taille}` } : {}) });
      await pipeline(createReadStream(`${sauvegardes}/${nom}`, { start: debut, end: fin }), r);
    } catch (e) { if (e.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.log('Sauvegarde, envoi :', e.message); r.destroy(); } finally { envois--; }
  }

  // Règles : level.dat n'est écrit que toutes les 5 minutes, donc les changements faits ici passent devant jusqu'à la prochaine écriture
  const reglesChangees = new Map();
  async function reglesActuelles() {
    const l = await monde.regles(), ecrit = (await fs.stat(`${data}/world/level.dat`).catch(() => null))?.mtimeMs ?? 0;
    for (const [k, x] of reglesChangees) if (x.t > ecrit) l[k] = x.v; else reglesChangees.delete(k);
    return l;
  }

  async function traiter(q, r) {
    const u = new URL(q.url, origine), chemin = u.pathname;
    const envoyer = (code, corps, entetes = {}) => { r.writeHead(code, { 'Cache-Control': 'no-store', ...entetes }); r.end(corps); };
    const json = (code, o) => envoyer(code, JSON.stringify(o), { 'Content-Type': 'application/json; charset=utf-8' });
    const aller = (ou, entetes = {}) => envoyer(302, '', { Location: ou, ...entetes });
    r.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https://mc-heads.net https://cdn.discordapp.com; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Referrer-Policy', 'no-referrer'); r.setHeader('X-Robots-Tag', 'noindex');
    r.setHeader('Strict-Transport-Security', 'max-age=31536000');

    if (q.method === 'GET') {
      if (chemin === '/') return envoyer(200, fichiers.get(await session(q) ? '/index.html' : '/connexion.html').corps, { 'Content-Type': TYPES.html });
      if (chemin === '/connexion') {
        if (!secret) return aller('/?erreur=config');
        const etatOauth = randomBytes(24).toString('hex');
        return aller('https://discord.com/oauth2/authorize?' + new URLSearchParams({ client_id: clientId, response_type: 'code', scope: 'identify', redirect_uri: RETOUR, state: etatOauth, prompt: 'none' }), { 'Set-Cookie': `__Host-etat=${etatOauth}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax` });
      }
      if (chemin === '/connexion/retour') {
        const attendu = Buffer.from(cookies(q)['__Host-etat'] ?? ''), recu = Buffer.from(u.searchParams.get('state') ?? '');
        if (!u.searchParams.get('code') || !attendu.length || attendu.length !== recu.length || !timingSafeEqual(attendu, recu)) return aller('/?erreur=connexion');
        try {
          const t = await chercher('https://discord.com/api/v10/oauth2/token', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId, client_secret: secret, grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: RETOUR }) });
          if (!t.ok) throw new Error(`jeton ${t.status}`);
          const jeton = (await t.json()).access_token;
          const p = await chercher('https://discord.com/api/v10/users/@me', { signal: AbortSignal.timeout(10000), headers: { Authorization: `Bearer ${jeton}` } });
          if (!p.ok) throw new Error(`profil ${p.status}`);
          const d = await p.json();
          if (!fondateur(d.id) && !await membre(d.id)) { console.log(`Panel : accès refusé à ${d.username} (${d.id})`); return aller('/?erreur=refus'); }
          const id = randomBytes(32).toString('hex'), nom = d.global_name ?? d.username;
          sessions.set(hache(id), { id: d.id, nom, avatar: d.avatar ? `https://cdn.discordapp.com/avatars/${d.id}/${d.avatar}.png?size=64` : null, fin: Date.now() + DUREE });
          await garder(); if (admins.includes(d.id)) historique.noter(nom, 'Panel', 'Connexion au panel');
          return aller('/', { 'Set-Cookie': [`__Host-panel=${id}; Path=/; Max-Age=${DUREE / 1000}; HttpOnly; Secure; SameSite=Lax`, '__Host-etat=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax'] });
        } catch (e) { console.log('Panel, connexion :', e.message); return aller('/?erreur=connexion'); }
      }
      if (chemin.startsWith('/api/')) {
        const s = await session(q); if (!s) return json(401, { erreur: 'Session expirée.' });
        if (chemin === '/api/sauvegarde-fichier') { if (!s.admin) return json(403, { erreur: 'Réservé aux admins.' }); return envoyerSauvegarde(s, u.searchParams.get('nom'), q, r); }
        const nom = chemin.slice(5); if (!Object.hasOwn(LECTURE, nom)) return json(404, { erreur: 'Inconnu.' });
        if (!s.admin && (!LECTURE_JOUEUR.includes(nom) || (nom === 'outil' && u.searchParams.get('nom') === 'performances'))) return json(403, { erreur: 'Réservé aux admins.' });
        return json(200, await LECTURE[nom](s, u.searchParams));
      }
      const f = fichiers.get(chemin); if (f && !chemin.endsWith('.html')) return envoyer(200, f.corps, { 'Content-Type': f.type, 'Cache-Control': 'public, max-age=300' });
      return envoyer(404, 'Introuvable', { 'Content-Type': 'text/plain; charset=utf-8' });
    }

    if (q.method !== 'POST') return json(405, { erreur: 'Méthode refusée.' });
    if (q.headers.origin !== origine || !/^application\/json\b/.test(q.headers['content-type'] ?? '')) return json(403, { erreur: 'Origine refusée.' });
    const s = await session(q); if (!s) return json(401, { erreur: 'Session expirée.' });
    let brut = ''; for await (const c of q) { brut += c; if (brut.length > 20000) { json(413, { erreur: 'Trop long.' }); return q.destroy(); } }
    let b; try { b = JSON.parse(brut || '{}'); } catch { return json(400, { erreur: 'Demande illisible.' }); }
    if (chemin === '/api/deconnexion') { sessions.delete(hache(cookies(q)['__Host-panel'])); await garder(); return envoyer(200, '{}', { 'Content-Type': 'application/json', 'Set-Cookie': '__Host-panel=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' }); }
    if (chemin === '/api/nouveautes-vues') { await nouveautes.vu(s.id, s.admin); return json(200, {}); }
    if (chemin === '/api/lier') {
      for (const [c, x] of codes) if (x.id === s.id || x.fin < Date.now()) codes.delete(c);
      let code; do code = String(randomInt(1e5, 1e6)); while (codes.has(code));
      codes.set(code, { id: s.id, nom: s.nom, fin: Date.now() + 6e5 }); return json(200, { code });
    }
    if (!s.admin) return json(403, { erreur: 'Réservé aux admins.' });
    if (chemin !== '/api/action' || !Object.hasOwn(ACTIONS, b?.action ?? '')) return json(404, { erreur: 'Action inconnue.' });
    const [commande, options, longue] = ACTIONS[b.action](b);
    cacheEtat = null;
    if (longue) { // sauvegarde, redémarrage : trop long pour attendre la réponse, le résultat va dans l'historique
      agir(commande, options, s).then(t => historique.noter(s.nom, 'Panel', `Résultat : ${t}`)).catch(e => historique.noter(s.nom, 'Panel', `Échec : ${e.message}`));
      return json(200, { texte: LONGUES[commande] });
    }
    const texte = await agir(commande, options, s);
    const g = commande === 'commande' && options.texte.trim().match(/^\/?gamerule (\S+) (\S+)$/);
    if (g) { // on relit la valeur dans le jeu : une règle refusée ne s'affiche pas comme changée
      const vraie = (await rcon(`gamerule ${g[1]}`).catch(() => '')).match(/: (\S+)\s*$/)?.[1]?.replace(/\x1b.*$/, '');
      if (vraie) reglesChangees.set(g[1], { v: vraie, t: Date.now() });
      if (b.action === 'regle') { if (vraie !== g[2]) throw Object.assign(new Error('Le jeu a refusé cette règle.'), { code: 409 }); return json(200, { texte: 'Règle changée.' }); }
    }
    return json(200, { texte });
  }

  const serveur = http.createServer((q, r) => traiter(q, r).catch(e => {
    if (!e.code || typeof e.code !== 'number') console.log('Panel :', e.message);
    if (!r.headersSent) r.writeHead(typeof e.code === 'number' ? e.code : 500, { 'Content-Type': 'application/json; charset=utf-8' });
    r.end(JSON.stringify({ erreur: typeof e.code === 'number' ? e.message : 'Erreur du panel.' }));
  }));
  serveur.requestTimeout = 30000;
  await new Promise((ok, ko) => serveur.once('error', ko).listen(port, ok));
  console.log(`Panel actif sur le port ${port}${secret ? '' : ' (connexion Discord à configurer)'}`);
  return serveur;
}
