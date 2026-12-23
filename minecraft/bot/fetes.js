// Habille les salons AMIS et le profil du bot sur ce serveur Discord pendant les fêtes, puis remet tout comme avant (dates : fete() dans statuts.js).
// Les noms d'origine sont gardés dans bot-etat/fetes.json. L'avatar est celui du bot sur ce serveur seulement : son vrai avatar ne change pas.
import fs from 'node:fs/promises';
import { fete } from './statuts.js';
const FICHIER = '/etat/fetes.json';
const SALONS = { // identifiant : [Noël, Nouvel An]
  '1585344152105918547': ['🎁', '🎆'], // annonces
  '1585283551614599223': ['☕', '🥂'], // discussion-amis
  '1585283600994013194': ['⛄', '🎉'], // discussion-jeu
  '1585344324231495701': ['🌟', '🏆'], // succès
  '1585344347279327393': ['🔔', '🕛'], // commandes
  '1585283652202405989': ['🎶', '🪩'], // Vocal Amis
  '1585283287146827867': ['🎄', '🎇'], // catégorie AMIS
};
const image = async f => `data:image/png;base64,${(await fs.readFile(`${import.meta.dirname}/public/${f}.png`)).toString('base64')}`;
let enCours = false;
export async function habiller(client, guildId) {
  if (enCours) return; enCours = true;
  try {
    let e = { theme: null, noms: {} }; try { e = JSON.parse(await fs.readFile(FICHIER, 'utf8')); } catch {}
    const f = fete(), theme = f?.code ?? null;
    if (e.theme === theme) return;
    const garder = () => fs.writeFile(FICHIER, JSON.stringify(e, null, 1));
    let rate = false;
    for (const [id, signes] of Object.entries(SALONS)) {
      try {
        const s = await client.channels.fetch(id);
        if (f) {
          if (!e.noms[id]) { e.noms[id] = { avant: s.name }; await garder(); } // avant de renommer : rien ne peut se perdre
          const signe = signes[f.noel ? 0 : 1], base = e.noms[id].avant;
          const nom = s.type === 0 ? `${signe}・${base}` : `${signe} ${base.replace(/^[^\p{L}]+/u, '')}`;
          if (s.name !== nom) e.noms[id].pose = (await s.setName(nom, 'Thème des fêtes')).name;
        } else if (e.noms[id]) {
          if (s.name === e.noms[id].pose) await s.setName(e.noms[id].avant, 'Fin des fêtes'); // renommé à la main entre-temps : on n'y touche pas
          delete e.noms[id];
        }
        await garder();
      } catch (x) { rate = true; console.log(`Fêtes, salon ${id} :`, x.message); }
    }
    await client.rest.patch(`/guilds/${guildId}/members/@me`, { body: { avatar: f ? await image(`logo-${theme}`) : null, banner: f ? await image(`banniere-${theme}`) : null } })
      .catch(x => { rate = true; console.log('Fêtes, profil du bot :', x.message); });
    if (!rate) { e.theme = theme; await garder(); console.log('Fêtes :', theme ?? 'décorations retirées'); }
  } finally { enCours = false; }
}
