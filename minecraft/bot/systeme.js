// Mesures de la machine (processeur, disque) et résumé pour la page « Performances » du panel.
// Dans le conteneur, /proc/stat et le disque de /data sont ceux du VPS entier.
import fs from 'node:fs/promises';
const r1 = n => n == null ? null : Math.round(n * 10) / 10;

export class Systeme {
  constructor({ stat = '/proc/stat', data = '/data' } = {}) { Object.assign(this, { stat, data, avant: null }); }
  async compteurs() { const c = (await fs.readFile(this.stat, 'utf8')).match(/^cpu +(.+)$/m)[1].split(' ').map(Number); return { libre: c[3] + c[4], total: c.slice(0, 8).reduce((a, b) => a + b, 0) }; }
  async mesurer() { // processeur : moyenne depuis la mesure d'avant, tous les cœurs (100 % = tous occupés)
    const o = { cpu: null, disque: null };
    try { const c = await this.compteurs(), a = this.avant; this.avant = c; if (a && c.total > a.total) o.cpu = r1((1 - (c.libre - a.libre) / (c.total - a.total)) * 100); } catch {}
    try { const d = await fs.statfs(this.data); o.disque = r1((d.blocks - d.bfree) * d.bsize / 2 ** 30); } catch {}
    return o;
  }
  async maintenant() { const o = { coeurs: null, disqueTotal: null, disqueLibre: null }; // seulement ce qui ne se garde pas
    try { o.coeurs = (await fs.readFile(this.stat, 'utf8')).match(/^cpu\d+ /gm).length; } catch {}
    try { const d = await fs.statfs(this.data); o.disqueTotal = r1((d.blocks - d.bfree + d.bavail) * d.bsize / 2 ** 30); o.disqueLibre = r1(d.bavail * d.bsize / 2 ** 30); } catch {} return o; }
}

const rang = (l, p) => { const x = l.filter(v => v != null).sort((a, b) => a - b); return x.length ? x[Math.min(x.length - 1, Math.floor(x.length * p))] : null; };
// Regroupe les mesures (300 points au plus) : moyenne, sauf les TPS (le plus bas) et les gels (somme)
export function regrouper(mesures, points = 300) {
  if (!mesures.length) return [];
  const debut = mesures[0].t, pas = Math.max(3e5, Math.ceil((mesures.at(-1).t - debut) / points / 3e5) * 3e5), paquets = new Map();
  for (const m of mesures) { const k = Math.floor((m.t - debut) / pas); if (!paquets.has(k)) paquets.set(k, []); paquets.get(k).push(m); }
  return [...paquets.values()].map(l => {
    const v = c => l.map(m => m[c]).filter(x => x != null), moy = c => { const x = v(c); return x.length ? r1(x.reduce((a, b) => a + b, 0) / x.length) : null; };
    return { t: l.at(-1).t, n: v('n').length ? Math.max(...v('n')) : null, ms: moy('ms'), cpu: moy('cpu'), java: moy('java'), mem: moy('mem'), disque: moy('disque'), tps: v('tps').length ? r1(Math.min(...v('tps'))) : null, gels: v('gels').length ? v('gels').reduce((a, b) => a + b, 0) : null };
  });
}
export function parJoueurs(mesures) { // ce que coûte chaque joueur de plus
  const g = {}; for (const m of mesures) if (m.n != null && m.ms != null) (g[m.n] ??= []).push(m);
  return Object.entries(g).map(([n, l]) => ({ n: +n, heures: r1(l.length / 12), ms: r1(rang(l.map(m => m.ms), .5)), msHaut: r1(rang(l.map(m => m.ms), .95)), gels: l.some(m => m.gels != null) ? r1(l.reduce((a, m) => a + (m.gels ?? 0), 0) / (l.filter(m => m.gels != null).length / 12)) : null }));
}
// Dernière valeur connue de chaque mesure, sur 20 minutes au plus
export function derniereMesure(mesures, maintenant = Date.now()) {
  const l = mesures.slice(-4).filter(m => maintenant - m.t < 12e5).reverse(); if (!l.length) return null;
  return { ...l[0], cpu: l.find(m => m.cpu != null)?.cpu ?? null, java: l.find(m => m.java != null)?.java ?? null };
}
