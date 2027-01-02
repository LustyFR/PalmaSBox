// node --test minecraft/essais/panel.test.mjs   (sans serveur Minecraft, sans Discord)
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path';
import { Chunky } from '../bot/chunky.js'; import { Historique } from '../bot/historique.js'; import { Crashs, lireRapport } from '../bot/crashs.js'; import { Verrou } from '../bot/verrou.js'; import { Nouveautes, NOUVEAUTES } from '../bot/nouveautes.js'; import { Reglages } from '../bot/reglages.js'; import { nettoyerObjets } from '../bot/objets.js';
const dossier = () => fs.mkdtemp(path.join(os.tmpdir(), 'palma-'));
const RAPPORT = `---- Minecraft Crash Report ----
// Oops

Time: 2027-01-01 22:31:17
Description: Exception ticking world

java.lang.NullPointerException: Cannot invoke "X.getLevel()"
	at TRANSFORMER/minecraft@1.21.1/net.minecraft.Truc.a(Truc.java:1) ~[server.jar%23!/:?] {}
	at TRANSFORMER/enderio@8.2.15-beta/com.enderio.Banque.onMerged(Banque.java:309) ~[enderio.jar%23559!/:8.2.15-beta] {re:classloading}
	at TRANSFORMER/endercore@8.2.15-beta/com.enderio.core.Reseau.b(Reseau.java:3) ~[c.jar!/:?] {}

A detailed walkthrough of the error, its code path and all known details is as follows:

-- Affected level --
Details:
	All players: 2 total; []
	Level dimension: minecraft:overworld
-- System Details --
Details:
	Mod List: 
		enderio-8.2.15-beta.jar          |Ender IO              |enderio               |8.2.15-beta         |Manifest: NOSIGNATURE
		endercore-8.2.15-beta.jar        |Ender Core            |endercore             |8.2.15-beta         |Manifest: NOSIGNATURE
	NeoForge: 21.1.268
	Joueur vu a 81.12.13.14:5555
`;
test('rapport : mod suspect, erreur, monde', () => {
  const x = lireRapport(RAPPORT);
  assert.deepEqual(x.suspects.map(m => m.nom), ['Ender IO', 'Ender Core']); assert.equal(x.suspects[0].version, '8.2.15-beta');
  assert.equal(x.monde, 'minecraft:overworld'); assert.equal(x.joueurs, '2'); assert.equal(x.neoforge, '21.1.268'); assert.equal(new Date(x.t).getHours(), 22);
});
test('rapport : la cause profonde passe devant, et un mixin désigne son mod', () => {
  const x = lireRapport(RAPPORT.replace('\n\nA detailed', '\nCaused by: java.lang.Error: fond\n\tat TRANSFORMER/minecraft@1.21.1/net.minecraft.Truc.handler$abc000$endercore$coucou(Truc.java:2) ~[x]\n\nA detailed'));
  assert.equal(x.erreur, 'java.lang.Error: fond'); assert.equal(x.suspects[0].id, 'endercore');
});
test('rapport illisible : pas de panne', () => { assert.equal(lireRapport('').suspects.length, 0); });
test('liste : rapport relié à l\'arrêt, arrêt sans rapport, répétitions, IP masquées, pas de chemin', async () => {
  const data = await dossier(), etat = await dossier(), t = new Date(2027, 0, 1, 22, 31, 17).getTime() / 1000;
  await fs.mkdir(`${data}/crash-reports`); await fs.mkdir(`${etat}/arrets`);
  await fs.writeFile(`${data}/crash-reports/crash-2027-01-01_22.31.17-server.txt`, RAPPORT);
  await fs.writeFile(`${data}/crash-reports/crash-2027-01-01_22.49.07-server.txt`, RAPPORT.replace('22:31:17', '22:49:07'));
  await fs.writeFile(`${etat}/arrets/${t + 20}-1.txt`, '0.17.0\nligne du journal\n'); await fs.writeFile(`${etat}/arrets/${t + 9000}-3.txt`, '0.17.0\nTerminating due to java.lang.OutOfMemoryError\n');
  const c = new Crashs({ data, etat }), l = await c.lister();
  assert.equal(l.length, 3); assert.equal(l[0].description, 'Mémoire du jeu pleine'); assert.equal(l[0].rapport, false);
  assert.equal(l[2].fois, 2); assert.equal(l[2].pack, '0.17.0'); assert.match(l[2].texte, /ligne du journal/); assert.match(l[2].texte, /Ender IO \(enderio 8\.2\.15-beta\)/); assert.equal(l[1].pack, null);
  assert.match(await c.complet('crash-2027-01-01_22.31.17-server.txt'), /<ip>/); assert.equal(await c.complet('../server.properties'), null);
  assert.equal((await c.nouveaux()).length, 0);
});
test('verrou : seuls les choisis restent, l\'état survit, rien sans verrou', async () => {
  const etat = await dossier(), cmds = [], rcon = async c => { cmds.push(c); return ''; }, v = new Verrou({ etat, rcon });
  assert.deepEqual(await v.expulser(['LustyFR', 'Aneyrah']), ['LustyFR', 'Aneyrah']); assert.equal(cmds.length, 0);
  await v.verrouiller({ joueurs: ['LustyFR'], motif: 'Test\ndu pack' }, 'Lusty');
  const w = new Verrou({ etat, rcon }); await w.charger();
  assert.deepEqual(await w.expulser(['LustyFR', 'Aneyrah']), ['LustyFR']); assert.match(cmds[0], /^kick Aneyrah Serveur en test.*Test du pack/); assert.equal(cmds.length, 1);
  await assert.rejects(v.verrouiller({ joueurs: ['@a'] }, 'x'), /invalide/); await assert.rejects(v.verrouiller({ joueurs: [{}] }, 'x'), /invalide/);
  await w.ouvrir(); const z = new Verrou({ etat, rcon }); await z.charger(); assert.equal(z.lire(), null);
});
test('nouveautés : une fois par compte, points d\'admin cachés aux joueurs', async () => {
  const etat = await dossier(), n = new Nouveautes({ etat });
  assert.equal(n.lire('1', true).neuves, 1); assert.ok(n.lire('1', false).liste[0].points.length < n.lire('1', true).liste[0].points.length); assert.ok(!JSON.stringify(n.lire('1', false)).includes('Verrouiller'));
  await n.vu('1', true); const m = new Nouveautes({ etat }); await m.charger(); assert.equal(m.lire('1', true).neuves, 0); assert.equal(m.lire('2', true).neuves, 1);
  const p = new Nouveautes({ etat, liste: [{ id: 'z', date: '2027-02-01', points: [{ titre: 'a', texte: 'b' }] }, ...NOUVEAUTES] }); await p.charger(); assert.equal(p.lire('1', true).neuves, 1);
});
test('objets au sol : délai donné par le jeu, 60 s avec l\'ancien script', async () => {
  assert.match(await nettoyerObjets(async () => '[Objets] lance 12 10'), /dans 10 s.*: 12\./); assert.match(await nettoyerObjets(async () => '[Objets] lance 12'), /dans 60 s/);
});
test('réglages du bot : contrôlés, gardés, salons d\'origine par défaut', async () => {
  const etat = await dossier(), base = { discussion: '100000000000000001', annonce: '100000000000000002' }, r = new Reglages({ etat, salons: base }), ok = { alertes: { tps: 15, minutes: 5, mention: false } };
  assert.equal(r.salon('annonce'), base.annonce); assert.equal(r.actif('morts'), true);
  await assert.rejects(r.changer({ ...ok, salons: { annonce: '999999999999999999' } }, []), /ne peut pas écrire/); await assert.rejects(r.changer({ alertes: { tps: 40, minutes: 3 } }, []), /TPS/);
  assert.deepEqual(await r.changer({ ...ok, salons: { discussion: base.discussion, annonce: '100000000000000003' }, messages: { morts: false }, phrases: [' Une  phrase ', ''] }, ['100000000000000003']), ['annonce']);
  const s = new Reglages({ etat, salons: base }); await s.charger();
  assert.equal(s.salon('annonce'), '100000000000000003'); assert.equal(s.actif('morts'), false); assert.equal(s.actif('crashs'), true); assert.deepEqual(s.d.phrases, ['Une phrase']); assert.deepEqual(s.alertes, { tps: 15, minutes: 5, mention: false });
});
test('changement de monde : la pré-génération et les quêtes suivent leur monde', async () => {
  const etat = await dossier(), c = new Chunky({ rcon: async () => '', etat }); await c.charger();
  c.d.file = [{ monde: 'minecraft:overworld', x: 0, z: 0, rayon: 100 }]; c.d.programme = { heure: '03:00' };
  await c.changerMonde('nouveau'); assert.equal(c.d.file.length, 0); assert.ok(c.d.programme);
  await c.changerMonde('retour'); assert.equal(c.d.file.length, 1);
  const h = new Historique({ etat, logs: etat }), q = (t, src) => ({ t, type: 'quete', q: 'a', eq: 'e', src });
  await h.ajouter([q(1000, 'log')]); assert.equal(h.dejaLa(q(9e9, 'import')), true);
  await h.ajouter([{ t: 2000, type: 'serveur', texte: 'Nouveau monde', monde: true }]); assert.equal(h.dejaLa(q(9e9, 'import')), false); assert.equal(h.dejaLa(q(1000, 'import')), true);
});
