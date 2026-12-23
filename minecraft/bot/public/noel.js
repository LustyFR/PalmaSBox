// Fêtes, mêmes dates que palma_noel.js : neige du 1er au 27 décembre, feux d'artifice du 30 décembre au 2 janvier. Hors saison, ce fichier ne fait rien.
(() => {
  const essai = new URLSearchParams(location.search).get('fete'); // aperçu : ?fete=noel ou ?fete=an
  const d = essai === 'an' ? new Date(2027, 0, 1) : essai === 'noel' ? new Date(2026, 11, 25) : new Date(), mois = d.getMonth() + 1, jour = d.getDate();
  const noel = mois === 12 && jour <= 27, an = (mois === 12 && jour >= 30) || (mois === 1 && jour <= 2);
  if (!noel && !an) return;
  const voeu = mois === 1 ? `Bonne année ${d.getFullYear()}` : jour === 24 ? 'Joyeux réveillon' : jour === 25 ? 'Joyeux Noël' : jour === 31 ? 'Bon réveillon' : an ? 'Bientôt la nouvelle année' : 'Joyeuses fêtes';
  document.documentElement.classList.add(noel ? 'noel' : 'nouvel-an');
  const theme = noel ? 'noel' : 'an';
  document.querySelectorAll('img[src="/logo.png"]').forEach(i => { i.src = `/logo-${theme}.png`; });
  document.querySelector('link[rel=icon]').href = `/icone-${theme}.png`;
  document.title = `${noel ? '❄' : '✦'} ${voeu} · Palma`;

  const guirlande = document.createElement('div');
  guirlande.className = 'guirlande'; guirlande.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 40; i++) guirlande.append(document.createElement('i'));
  const mot = document.createElement('p');
  mot.className = 'voeu'; mot.textContent = jour === 30 ? `${voeu} !` : `${voeu} à toute l'île !`;
  const barre = document.querySelector('.barre');
  if (barre) { barre.append(guirlande); const decompte = () => { const j = Math.ceil((new Date(noel ? d.getFullYear() : mois === 1 ? d.getFullYear() : d.getFullYear() + 1, noel ? 11 : 0, noel ? 25 : 1) - d) / 864e5); return j > 1 ? ` ${noel ? 'Noël' : 'Nouvel An'} dans ${j} jours.` : j === 1 ? ` ${noel ? 'Noël' : 'Le Nouvel An'}, c'est demain.` : ''; }; mot.textContent += decompte(); barre.after(mot); }
  else { document.body.append(guirlande); document.querySelector('.porte h1').before(mot); }

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const toile = document.createElement('canvas');
  toile.className = 'neige'; toile.setAttribute('aria-hidden', 'true'); document.body.append(toile);
  const c = toile.getContext('2d');
  let l, h, flocons = [], avant = 0, eclats = [], prochain = 0;
  const flocon = y => ({ x: Math.random() * l, y, r: 1 + Math.random() * 2.2, v: 22 + Math.random() * 38, p: Math.random() * 6.3 });
  const tailler = () => {
    const e = Math.min(devicePixelRatio || 1, 2);
    l = innerWidth; h = innerHeight; toile.width = l * e; toile.height = h * e; c.setTransform(e, 0, 0, e, 0, 0);
    flocons = Array.from({ length: Math.min(110, Math.round(l / 12)) }, () => flocon(Math.random() * h));
  };
  addEventListener('resize', tailler); tailler();
  const TEINTES = ['#f3c456', '#ff8a78', '#4cc3d9', '#7ccf5b', '#c9a4ff', '#f7ecd4'];
  const feux = (t, dt) => {
    c.clearRect(0, 0, l, h);
    if (t > prochain) {
      prochain = t + 1400 + Math.random() * 1800;
      const x = l * (.1 + Math.random() * .8), y = h * (.12 + Math.random() * .35), k = TEINTES[Math.floor(Math.random() * TEINTES.length)], f = 60 + Math.random() * 70;
      for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, v = f * (.55 + Math.random() * .45); eclats.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: 1, k }); }
    }
    eclats = eclats.filter(e => (e.vie -= dt / 1.7) > 0);
    for (const e of eclats) {
      e.vx *= 1 - dt; e.vy = e.vy * (1 - dt) + 38 * dt; e.x += e.vx * dt; e.y += e.vy * dt;
      c.globalAlpha = e.vie * .85; c.fillStyle = e.k; c.beginPath(); c.arc(e.x, e.y, 1.9, 0, 6.3); c.fill();
    }
  };
  const dessiner = t => { // en pause toute seule quand l'onglet est caché
    const dt = Math.min(.05, (t - avant) / 1000); avant = t;
    if (!noel) { feux(t, dt); requestAnimationFrame(dessiner); return; }
    c.clearRect(0, 0, l, h); c.fillStyle = '#fff';
    for (const f of flocons) {
      f.y += f.v * dt; f.x += Math.sin(t / 1400 + f.p) * 12 * dt;
      if (f.y > h + 4) Object.assign(f, flocon(-4));
      c.globalAlpha = .2 + f.r / 7; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.3); c.fill();
    }
    requestAnimationFrame(dessiner);
  };
  requestAnimationFrame(dessiner);
})();
