// Vrais noms des objets, blocs et créatures (bot-etat/noms-fr.json, écrit par traductions/generer.py). Inconnu : l'identifiant, rendu lisible.
import fs from 'node:fs/promises';
export const joli = id => String(id).replace(/^[^:]*:/, '').replace(/[_/]/g, ' ').replace(/^./, c => c.toUpperCase());
let noms = { objets: {}, creatures: {} }, date = 0;
export async function chargerNoms(fichier = '/etat/noms-fr.json') {
  const st = await fs.stat(fichier).catch(() => null); if (!st || st.mtimeMs === date) return;
  try { noms = { objets: {}, creatures: {}, ...JSON.parse(await fs.readFile(fichier, 'utf8')) }; date = st.mtimeMs; } catch (e) { console.log('Noms des objets :', e.message); }
}
const lire = (t, id) => Object.hasOwn(t, id) ? t[id] : null;
export const nomObjet = id => lire(noms.objets, id) ?? joli(id);
export const nomCreature = id => lire(noms.creatures, id) ?? joli(id);
const simple = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function chercherObjets(texte, nombre = 12) { // par nom (sans accents) ou par identifiant ; le plus proche d'abord
  const q = simple(String(texte)).trim(); if (q.length < 2) return [];
  return Object.entries(noms.objets).map(([id, nom]) => { const n = simple(nom), i = id.indexOf(q); return { id, nom, rang: n === q || id === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : i >= 0 ? 3 : 9 }; })
    .filter(x => x.rang < 9).sort((a, b) => a.rang - b.rang || (b.id.startsWith('minecraft:') - a.id.startsWith('minecraft:')) || a.nom.length - b.nom.length || a.id.localeCompare(b.id)).slice(0, nombre).map(({ id, nom }) => ({ id, nom }));
}
export function nomsDesStats(stats) { // seulement ceux dont la page a besoin
  const r = {}; for (const [cat, l] of Object.entries(stats ?? {})) if (cat !== 'minecraft:custom') { const f = /killed/.test(cat) ? nomCreature : nomObjet; r[cat] = Object.fromEntries(Object.keys(l).map(id => [id, f(id)])); }
  return r;
}
