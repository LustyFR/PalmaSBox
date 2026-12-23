// Lecture seule des fichiers du monde : quêtes FTB, succès, statistiques, inventaire, Palmes et âges du pack.
import fs from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

// SNBT : le format texte de FTB (comme du JSON, virgules facultatives, nombres avec une lettre : 12L, 0.5d)
export function lireSnbt(t) {
  let p = 0;
  const blanc = () => { while (p < t.length && /[\s,]/.test(t[p])) p++; };
  const chaine = () => { const q = t[p++]; let r = ''; while (p < t.length && t[p] !== q) { if (t[p] === '\\') { p++; r += t[p] === 'n' ? '\n' : t[p]; p++; } else r += t[p++]; } p++; return r; };
  const mot = () => { const d = p; while (p < t.length && !/[\s,:{}\[\]]/.test(t[p])) p++; if (p === d) throw new Error(`SNBT illisible au caractère ${p}`); return t.slice(d, p); };
  const valeur = () => {
    blanc();
    if (t[p] === '{') { const o = {}; for (p++, blanc(); t[p] !== '}'; blanc()) { if (p >= t.length) throw new Error('SNBT coupé'); const k = /["']/.test(t[p]) ? chaine() : mot(); blanc(); if (t[p++] !== ':') throw new Error('SNBT : « : » attendu'); o[k] = valeur(); } p++; return o; }
    if (t[p] === '[') { p++; if (/^[BIL];/.test(t.slice(p, p + 2))) p += 2; const l = []; for (blanc(); t[p] !== ']'; blanc()) { if (p >= t.length) throw new Error('SNBT coupé'); l.push(valeur()); } p++; return l; }
    if (/["']/.test(t[p])) return chaine();
    const m = mot(); if (m === 'true' || m === 'false') return m === 'true';
    return /^-?[\d.]+(e-?\d+)?[bslfd]?$/i.test(m) ? parseFloat(m) : m;
  };
  return valeur();
}
// NBT : le format binaire de Minecraft
export function lireNbt(b) {
  if (b[0] === 0x1f) b = gunzipSync(b);
  let p = 0;
  const pas = (n, f) => () => { p += n; return b[f](p - n); };
  const T = { 1: pas(1, 'readInt8'), 2: pas(2, 'readInt16BE'), 3: pas(4, 'readInt32BE'), 4: () => Number(pas(8, 'readBigInt64BE')()), 5: pas(4, 'readFloatBE'), 6: pas(8, 'readDoubleBE'),
    7: () => { const n = T[3](); p += n; return null; }, 8: () => { const n = b.readUInt16BE(p); p += 2 + n; return b.toString('utf8', p - n, p); },
    9: () => { const t = b[p++], n = T[3](), l = []; for (let i = 0; i < n; i++) l.push(T[t]()); return l; },
    10: () => { const o = {}; for (let t; (t = b[p++]);) { const k = T[8](); o[k] = T[t](); } return o; },
    11: () => Array.from({ length: T[3]() }, () => T[3]()), 12: () => Array.from({ length: T[3]() }, () => T[4]()) };
  p = 1; T[8]();
  return T[10]();
}
export const joli = id => String(id).replace(/^[^:]*:/, '').replace(/[_/]/g, ' ').replace(/^./, c => c.toUpperCase());
const sansCodes = t => t.replace(/[§&][0-9a-fk-or]/gi, '');

export class Monde {
  constructor(data = '/data') { this.data = data; this.monde = `${data}/world`; this.livre = null; }
  lire = async f => fs.readFile(f, 'utf8').catch(() => '');
  json = async (f, d) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };

  // Livre des quêtes : relu seulement quand le pack change
  async quetes() {
    const d = `${this.data}/config/ftbquests/quests`, st = await fs.stat(`${d}/data.snbt`).catch(() => null);
    if (this.livre && this.livre.date === st?.mtimeMs) return this.livre;
    const lang = { ...await this.lire(`${d}/lang/en_us.snbt`).then(lireSnbt).catch(() => ({})), ...await this.lire(`${d}/lang/fr_fr.snbt`).then(lireSnbt).catch(() => ({})) };
    const chapitres = [], parId = new Map();
    for (const f of await fs.readdir(`${d}/chapters`).catch(() => [])) {
      let c; try { c = lireSnbt(await this.lire(`${d}/chapters/${f}`)); } catch (e) { console.log('Quêtes :', f, e.message); continue; }
      const chapitre = { id: c.id, ordre: c.order_index ?? 0, nom: sansCodes(lang[`chapter.${c.id}.title`] ?? joli(c.filename ?? f)), quetes: [] };
      for (const q of c.quests ?? []) {
        const t = q.tasks?.[0] ?? {}, item = typeof t.item === 'string' ? t.item : t.item?.id;
        const x = { id: q.id, nom: sansCodes(lang[`quest.${q.id}.title`] ?? lang[`task.${t.id}.title`] ?? (item ? joli(item) : t.advancement ? joli(t.advancement) : 'Quête sans titre')), chapitre: chapitre.nom, taches: (q.tasks ?? []).map(k => k.id) };
        chapitre.quetes.push(x); parId.set(x.id, x);
      }
      chapitres.push(chapitre);
    }
    chapitres.sort((a, b) => a.ordre - b.ordre);
    return this.livre = { date: st?.mtimeMs, chapitres, parId, total: parId.size };
  }
  async noms() { return Object.fromEntries((await this.json(`${this.data}/usercache.json`, [])).map(c => [c.uuid, c.name])); }
  // Équipes FTB (une vraie équipe = « party »), avec leurs membres ; les alliés n'en font pas partie
  async equipes() {
    const d = `${this.monde}/ftbteams/party`, noms = await this.noms(), l = [];
    for (const f of await fs.readdir(d).catch(() => [])) {
      let e; try { e = lireSnbt(await this.lire(`${d}/${f}`)); } catch { continue; }
      l.push({ id: e.id, nom: e.properties?.['ftbteams:display_name'] || 'Équipe', membres: Object.entries(e.ranks ?? {}).filter(([, r]) => ['owner', 'officer', 'member'].includes(r)).map(([uuid, rang]) => ({ uuid, rang, nom: noms[uuid] ?? uuid.slice(0, 8) })) });
    }
    return l;
  }
  async avancement(id) { const t = await this.lire(`${this.monde}/ftbquests/${id}.snbt`); try { return t ? lireSnbt(t) : null; } catch { return null; } }
  async progression(id) {
    const [livre, a] = await Promise.all([this.quetes(), this.avancement(id)]), fait = a?.completed ?? {}, cours = a?.started ?? {}, taches = a?.task_progress ?? {};
    const chapitres = livre.chapitres.map(c => { const quetes = c.quetes.map(q => ({ nom: q.nom, fait: fait[q.id] ?? null, enCours: !fait[q.id] && (cours[q.id] != null || q.taches.some(t => taches[t])) })); return { nom: c.nom, total: quetes.length, faites: quetes.filter(q => q.fait).length, quetes }; });
    return { total: livre.total, faites: chapitres.reduce((n, c) => n + c.faites, 0), chapitres };
  }
  async pageQuetes() { // une ligne par équipe ou par joueur seul
    const eq = await this.equipes(), noms = await this.noms(), pris = new Set(eq.flatMap(e => e.membres.map(m => m.uuid))), l = [];
    for (const e of eq) l.push({ nom: e.nom, membres: e.membres.map(m => m.nom), ...await this.progression(e.id) });
    for (const [u, n] of Object.entries(noms)) if (!pris.has(u)) { const p = await this.progression(u); if (p.faites) l.push({ nom: n, membres: [n], ...p }); }
    return { equipes: l.sort((a, b) => b.faites - a.faites), palma: await this.palma().then(p => ({ commu: p.commu ? { objectif: p.commu.but, fait: p.commu.fait, cagnotte: p.commu.pot } : null })) };
  }
  // Quêtes déjà finies, avec leur vraie date : elles remplissent l'historique d'avant le panel
  async quetesFinies() {
    const [livre, eq, noms] = await Promise.all([this.quetes(), this.equipes(), this.noms()]), vues = new Set(), l = [];
    const ids = [...eq.map(e => ({ id: e.id, equipe: e.nom, joueurs: e.membres.map(m => m.nom) })), ...Object.entries(noms).map(([u, n]) => ({ id: u, joueurs: [n] }))];
    for (const x of ids) for (const [q, t] of Object.entries((await this.avancement(x.id))?.completed ?? {})) {
      const d = livre.parId.get(q); if (!d || vues.has(q + t)) continue; vues.add(q + t); // la progression d'un joueur seul est recopiée dans son équipe
      l.push({ t, type: 'quete', q, eq: x.id, equipe: x.equipe, joueurs: x.joueurs, texte: d.nom, detail: d.chapitre });
    }
    return l;
  }
  async palma() { // données du pack : Palmes, âges, missions (découpées en morceaux par palma_ile.js)
    try { const d = lireNbt(await fs.readFile(`${this.monde}/kubejs_persistent_data.nbt`)); let t = ''; for (let i = 0; i < d.palma_n; i++) t += d[`palma_${i}`]; return JSON.parse(t); } catch { return {}; }
  }
  nbt = async (f, d = {}) => { try { return lireNbt(await fs.readFile(`${this.monde}/${f}`)); } catch { return d; } };
  // Compétences du pack (Puffish Skills) : points gagnés et améliorations débloquées, avec leur nom français
  async competences(uuid) {
    const j = (await this.nbt('data/puffish_skills.dat')).data?.players?.[uuid]?.categories ?? {}, dossier = `${this.data}/config/puffish_skills/categories`, l = [];
    const texte = t => typeof t === 'string' ? t : t ? (t.fallback ?? t.text ?? '') + (t.extra ?? []).map(texte).join('') : '';
    for (const c of await fs.readdir(dossier).catch(() => [])) {
      const [cat, noeuds, defs] = await Promise.all(['category', 'skills', 'definitions'].map(f => this.json(`${dossier}/${c}/${f}.json`, {}))), x = j[`puffish_skills:${c}`];
      const pris = (x?.unlocked_skills ?? []).filter(k => k !== 'racine' && noeuds[k]);
      l.push({ nom: texte(cat.title) || joli(c), niveau: x?.points?.['puffish_skills:experience'] ?? 0, prises: pris.length, total: Object.keys(noeuds).filter(k => k !== 'racine').length,
        liste: pris.map(k => { const d = defs[noeuds[k].definition] ?? {}; return { nom: texte(d.title), effet: texte(d.description) }; }).sort((a, b) => a.nom.localeCompare(b.nom)) });
    }
    return l;
  }
  async tombes(uuid) { // une par mort, écrite par le mod Graveless
    const l = [];
    for (const f of await fs.readdir(`${this.monde}/graveless/${uuid}`).catch(() => [])) { const x = await this.nbt(`graveless/${uuid}/${f}`, null); if (x?.pos) l.push({ t: x.epoch_millis, pos: x.pos.pos, dimension: joli(x.pos.dimension), xp: x.xp ?? 0, objets: x.entries?.length ?? 0 }); }
    return l.sort((a, b) => b.t - a.t).slice(0, 15);
  }
  async maisons(uuid) {
    let x; try { x = lireSnbt(await this.lire(`${this.monde}/ftbessentials/playerdata/${uuid}.snbt`)); } catch { return []; }
    return Object.entries(x.homes ?? {}).map(([nom, h]) => ({ nom, pos: [h.x, h.y, h.z].map(Math.round), dimension: joli(h.dim) }));
  }
  async waystones() {
    const net = n => { try { const t = JSON.parse(n || '""'); return typeof t === 'string' ? t : t.text ?? ''; } catch { return String(n); } };
    return ((await this.nbt('data/waystones.dat')).data?.Waystones ?? []).map(w => ({ nom: net(w.NameV2), joueur: w.OwnerUsername ?? null, pos: w.BlockPos, dimension: joli(w.World) }));
  }
  async regles() { return (await this.nbt('level.dat')).Data?.GameRules ?? {}; }
  async carte() { // admins : zones protégées, waystones et colonies
    const eq = await this.equipes(), noms = await this.noms(), zones = [];
    for (const f of await fs.readdir(`${this.monde}/ftbchunks`).catch(() => [])) {
      let x; try { x = lireSnbt(await this.lire(`${this.monde}/ftbchunks/${f}`)); } catch { continue; }
      const id = f.slice(0, -5), e = eq.find(y => y.id === id), c = Object.entries(x.chunks ?? {}).flatMap(([dim, l]) => l.map(k => ({ dim, ...k }))); if (!c.length) continue;
      const parDim = Object.entries(Object.groupBy(c, k => k.dim)).map(([dim, l]) => ({ dimension: joli(dim), n: l.length, de: [Math.min(...l.map(k => k.x)) * 16, Math.min(...l.map(k => k.z)) * 16], a: [Math.max(...l.map(k => k.x)) * 16 + 15, Math.max(...l.map(k => k.z)) * 16 + 15] }));
      zones.push({ nom: e?.nom ?? noms[id] ?? 'Zone du serveur', n: c.length, max: x.max_claim_chunks ?? 0, charges: c.filter(k => k.force_loaded).length, maxCharges: x.max_force_load_chunks ?? 0, parDim });
    }
    const colonies = (await this.nbt('data/minecolonies_colony_manager.dat')).data?.minecolonies?.colonies ?? [];
    return { zones: zones.sort((a, b) => b.n - a.n), waystones: (await this.waystones()).sort((a, b) => !a.nom - !b.nom || a.nom.localeCompare(b.nom)), colonies: colonies.map(c => ({ nom: c.name ?? 'Colonie', pos: Array.isArray(c.center) ? c.center : null })) };
  }
  async succes(uuid, progres = [], ids = {}) { // ids : titres français par identifiant
    const l = [];
    for (const [id, a] of Object.entries(await this.json(`${this.monde}/advancements/${uuid}.json`, {}))) {
      const c = Object.entries(a?.criteria ?? {}); if (!a?.done || /recipe/i.test(id) || c.every(([k]) => k === 'has_the_recipe')) continue;
      const t = Math.max(...c.map(([, d]) => new Date(d.replace(/^(\S+) (\S+) ([+-]\d\d)(\d\d)$/, '$1T$2$3:$4')).getTime()));
      const cache = progres.filter(p => Math.abs(p.t - t) < 2500); // le journal donne le vrai titre affiché en jeu
      l.push({ mod: id.split(':')[0], id, t, nom: Object.hasOwn(ids, id) ? ids[id] : cache.length === 1 ? cache[0].texte : joli(id.replace(/\/root$/, ' (début)')) });
    }
    return l.sort((a, b) => b.t - a.t);
  }
  async fiche(uuid, historique, enLigne) {
    const nom = (await this.noms())[uuid]; if (!nom) return null;
    const [stats, eq, palma, livre] = await Promise.all([this.json(`${this.monde}/stats/${uuid}.json`, {}), this.equipes(), this.palma(), this.quetes()]);
    const equipe = eq.find(e => e.membres.some(m => m.uuid === uuid)) ?? null, evts = historique.liste.filter(e => e.joueur === nom || e.joueurs?.includes(nom));
    let etat = null;
    try {
      const f = `${this.monde}/playerdata/${uuid}.dat`, d = lireNbt(await fs.readFile(f)), objets = l => (l ?? []).map(o => ({ id: o.id, nom: joli(o.id), n: o.count ?? 1, place: o.Slot }));
      const m = d.LastDeathLocation;
      etat = { date: (await fs.stat(f)).mtimeMs, vie: d.Health, faim: d.foodLevel, niveau: d.XpLevel, xp: d.XpTotal, dimension: joli(d.Dimension ?? ''), pos: d.Pos?.map(Math.round), mode: ['Survie', 'Créatif', 'Aventure', 'Spectateur'][d.playerGameType] ?? 'Inconnu',
        mort: m?.pos ? { dimension: joli(m.dimension ?? ''), pos: [...m.pos] } : null, inventaire: objets(d.Inventory), ender: objets(d.EnderItems),
        nutrition: Object.entries(d['neoforge:attachments']?.['nutritional:player_nutrition']?.values ?? {}).map(([k, v]) => ({ nom: { grain: 'Céréales', vegetable: 'Légumes', dairy: 'Laitages', protein: 'Protéines', fruit: 'Fruits' }[k.split(':')[1]] ?? joli(k), v: Math.round(v) })),
        palier: { haven: 'Refuge', frontier: 'Frontière', ascent: 'Ascension', summit: 'Sommet', pinnacle: 'Apogée' }[d['neoforge:attachments']?.['apotheosis:world_tier']] ?? null,
        tombes: await this.tombes(uuid), maisons: await this.maisons(uuid), waystones: (await this.waystones()).filter(w => w.joueur === nom) };
    } catch {}
    const pj = palma.j?.[uuid], missions = l => (l ?? []).map(x => ({ nom: joli(x.i), fait: x.f, but: x.q, prix: x.p }));
    return { uuid, nom, enLigne: enLigne.includes(nom), equipe: equipe && { nom: equipe.nom, membres: equipe.membres.map(m => m.nom) }, etat,
      palma: pj ? { solde: pj.solde, age: pj.age, nomAge: livre.chapitres.find(c => c.ordre === pj.age)?.nom ?? null, jour: missions(pj.jour?.l), semaine: missions(pj.sem?.l) } : null,
      competences: await this.competences(uuid), quetes: await this.progression(equipe?.id ?? uuid), succes: await this.succes(uuid, evts.filter(e => e.type === 'progres'), (await historique.titresSucces()).ids), stats: stats.stats ?? {},
      sessions: historique.sessions(nom, enLigne).slice(-20).reverse(), morts: evts.filter(e => e.type === 'mort').slice(-30).reverse(), presences: historique.presences(14, Date.now(), enLigne).jours.map(j => ({ jour: j.jour, joueurs: j.joueurs[nom] ? { [nom]: j.joueurs[nom] } : {} })) };
  }
}
