const TEXTES = {
  refus: 'Ce compte n\'est pas sur le Discord de Palma. Rejoins discord.gg/J8RusaXqdd, puis réessaie.',
  connexion: 'La connexion avec Discord n\'a pas abouti. Réessaie.',
  config: 'La connexion Discord n\'est pas encore configurée sur le serveur (secret-panel.sh).',
};
const t = TEXTES[new URLSearchParams(location.search).get('erreur')];
if (t) { const e = document.getElementById('erreur'); e.textContent = t; e.hidden = false; }
