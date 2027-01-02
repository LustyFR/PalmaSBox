'use strict';
// Tout le texte passe par textContent : rien de ce que les joueurs écrivent ne peut devenir du code.
let moi = {}; // { nom, admin, uuid } ; les droits sont contrôlés par le serveur, ici on ne fait que cacher l'inutile
const $ = s => document.querySelector(s), page = $('#page');
function h(nom, props = {}, ...enfants) {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') Object.assign(e.style, v); else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...enfants.flat(9).filter(x => x != null && x !== false));
  if (/^(h[123]|button|legend)$/.test(nom) || (nom === 'a' && /\bbouton\b/.test(props?.class))) { const i = signe(e.firstChild?.nodeType === 3 ? e.firstChild.data : ''); if (i) e.prepend(i); }
  return e;
}
function s(nom, attrs = {}, ...enfants) { const e = document.createElementNS('http://www.w3.org/2000/svg', nom); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); e.append(...enfants.flat().filter(x => x != null)); return e; }
// Icône d'un texte connu de icones.js. « Succès (12) » et « TPS sur 24 h » prennent celle de « Succès » et « TPS ».
const dessin = (nom, couleur) => s('svg', { class: 'ic' + (couleur ? ' t-' + couleur : ''), viewBox: '0 0 24 24', 'aria-hidden': 'true' }, ICONES[nom].map(([g, a]) => s(g, a)));
function signe(texte) { const c = [texte, texte.replace(/( \(| sur \d|, sur ).*$/, '')].find(x => Object.hasOwn(SENS, x)); return c && dessin(...SENS[c].split(' ')); }

const nb = (n, d = 0) => (n ?? 0).toLocaleString('fr-BE', { maximumFractionDigits: d });
const duree = sec => { const H = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return H ? `${H} h ${String(m).padStart(2, '0')}` : `${m} min`; };
const taille = o => o >= 1073741824 ? `${nb(o / 1073741824, 1)} Go` : `${nb(o / 1048576)} Mo`;
const heure = t => new Date(t).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' });
const dateCourte = t => new Date(t).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' });
const jourLong = t => { const j = new Date(t).toDateString(); return j === new Date().toDateString() ? 'Aujourd\'hui' : j === new Date(Date.now() - 864e5).toDateString() ? 'Hier' : new Date(t).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' }); };
const depuis = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'à l\'instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h` : `il y a ${Math.floor(m / 1440)} j`; };

async function api(chemin, corps) {
  const r = await fetch('/api/' + chemin, corps ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) } : {});
  if (r.status === 401) { location.reload(); throw new Error('Session expirée.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erreur ?? 'Le panel ne répond pas. Réessaie dans un instant.');
  return d;
}
let minuterieAvis;
function avis(texte, faute) { clearTimeout(minuterieAvis); $('#avis').replaceChildren(h('div', { class: faute && 'faute' }, texte)); minuterieAvis = setTimeout(() => $('#avis').replaceChildren(), 7000); }
// Choix d'un objet par son nom. Un identifiant écrit en entier (minecraft:diamond) marche aussi.
function champObjet(c) {
  const id = h('input', { type: 'hidden', name: c.cle }), liste = h('div', { class: 'choix-objets', 'aria-live': 'polite' }); let att, num = 0;
  const choisir = o => { id.value = o.id; champ.value = o.nom; champ.setCustomValidity(''); liste.replaceChildren(h('p', { class: 'doux petit' }, `Choisi : ${o.nom} (${o.id})`)); champ.focus(); };
  const chercher = async () => { const n = ++num, texte = champ.value.trim(); if (texte.length < 2) return liste.replaceChildren();
    try { const l = await api('objets?texte=' + encodeURIComponent(texte)); if (n !== num) return;
      liste.replaceChildren(...(l.length ? l.map(o => h('button', { type: 'button', title: o.id, onclick: () => choisir(o) }, o.nom, h('span', { class: 'doux petit' }, o.id))) : [h('p', { class: 'doux petit' }, 'Aucun objet à ce nom.')])); } catch (e) { avis(e.message, true); } };
  const champ = h('input', { type: 'text', required: true, maxlength: 100, autocomplete: 'off', placeholder: 'diamant', oninput: () => { const entier = /^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(champ.value.trim()); num++; id.value = entier ? champ.value.trim() : ''; champ.setCustomValidity(entier ? '' : 'Choisis un objet dans la liste.'); clearTimeout(att); att = setTimeout(chercher, 250); } });
  return h('div', {}, h('label', {}, c.nom, champ), id, liste);
}
function demander({ titre, texte, bouton, danger, champs = [] }) {
  const d = $('#dialogue'), oui = d.querySelector('[value=oui]');
  d.querySelector('h2').textContent = titre; d.querySelector('p').textContent = texte ?? ''; d.querySelector('p').hidden = !texte;
  d.querySelector('.champs').replaceChildren(...champs.map(c => c.objet ? champObjet(c) : c.cases ? h('fieldset', { class: 'cases' }, h('legend', {}, c.nom), c.cases.map(([v, n, mis]) => h('label', {}, h('input', { type: 'checkbox', name: c.cle, value: v, checked: mis }), n))) : h('label', {}, c.nom, c.choix ? h('select', { name: c.cle }, Object.entries(c.choix).map(([v, n]) => h('option', { value: v, selected: v === c.valeur }, n))) : h('input', { name: c.cle, type: c.type ?? 'text', value: c.valeur ?? '', required: c.requis, maxlength: c.max, pattern: c.motif, title: c.aide, placeholder: c.exemple, autocomplete: 'off' }))));
  oui.textContent = bouton; oui.className = 'principal' + (danger ? ' danger' : '');
  d.returnValue = ''; d.showModal(); (d.querySelector('input:not([type=hidden]), select') ?? d.querySelector('[value=non]')).focus();
  return new Promise(ok => d.addEventListener('close', () => { const f = new FormData(d.querySelector('form')); ok(d.returnValue === 'oui' ? { ...Object.fromEntries(f), ...Object.fromEntries(champs.filter(c => c.cases).map(c => [c.cle, f.getAll(c.cle)])) } : null); }, { once: true }));
}
// Admins du panel : la liste, et la recherche d'un membre du Discord à nommer
function admins(liste) {
  const portrait = m => h('span', { class: 'joueur' }, m.avatar && h('img', { src: m.avatar, alt: '', width: 28, height: 28 }), m.nom), res = h('div', { class: 'lignes', 'aria-live': 'polite' });
  const champ = h('input', { type: 'search', 'aria-label': 'Nom Discord', placeholder: 'Nom sur le Discord', minlength: 2, maxlength: 32, required: true });
  const chercher = async e => {
    e.preventDefault();
    try {
      const l = await api('discord?texte=' + encodeURIComponent(champ.value));
      res.replaceChildren(...(l.length ? l.map(m => h('div', { class: 'mission' }, h('span', {}, portrait(m), h('span', { class: 'doux petit' }, ' ' + m.pseudo)), m.admin ? h('span', { class: 'etiquette op' }, 'Déjà admin') : h('button', { onclick: () => lancer('admin-nommer', { titre: `Nommer ${m.nom} admin ?`, texte: `Compte Discord : ${m.pseudo}. Accès à tout le panel (console, bannissements, redémarrage, admins) et aux commandes admin du bot.`, bouton: 'Nommer admin' }, { id: m.id }) }, 'Nommer admin'))) : [h('p', { class: 'doux' }, 'Personne à ce nom sur le Discord.')]));
    } catch (x) { avis(x.message, true); }
  };
  return h('section', { class: 'panneau' }, h('h2', {}, 'Admins du panel'), h('p', { class: 'doux' }, 'Ils ont accès à tout le panel et aux commandes admin du bot. Pour les commandes en jeu, utilise « Rendre op » dans la liste des joueurs.'),
    h('div', { class: 'lignes' }, liste.map(a => h('div', { class: 'mission' }, h('span', {}, portrait(a), h('span', { class: 'doux petit' }, a.fondateur ? '' : ` nommé par ${a.par}, le ${dateCourte(a.date)}${a.parti ? ', a quitté le Discord' : ''}`)), a.fondateur ? h('span', { class: 'etiquette' }, 'Fondateur') : h('button', { onclick: () => lancer('admin-retirer', { titre: `Retirer ${a.nom} des admins ?`, texte: 'L\'accès admin s\'arrête tout de suite. La consultation du panel reste possible pour un membre du Discord.', bouton: 'Retirer', danger: true }, { id: a.id }) }, 'Retirer')))),
    h('h3', {}, 'Ajouter un admin'), h('form', { class: 'filtres', onsubmit: chercher }, champ, h('button', {}, 'Chercher')), res);
}
// Pré-génération (Chunky) : état, lancement à la main, programme de nuit
function chunky(d) {
  const nombre = (cle, nom, valeur, aide) => ({ cle, nom, valeur: String(valeur), requis: true, max: 8, motif: '-?[0-9]+', aide });
  const zone = p => [{ cle: 'monde', nom: 'Monde', choix: d.mondes, valeur: p.monde }, nombre('rayon', 'Rayon en blocs (16 à 5000)', p.rayon, 'Un nombre'), nombre('x', 'Centre X', p.x, 'Un nombre'), nombre('z', 'Centre Z', p.z, 'Un nombre'), nombre('duree', 'Durée en minutes (10 à 180), puis pause', p.duree, 'Un nombre')];
  const defaut = { monde: 'minecraft:overworld', rayon: 1000, x: 0, z: 0, duree: 90, heure: '03:00', ...d.programme }, ou = t => `${d.mondes[t.monde] ?? t.monde}, rayon ${t.rayon} blocs autour de ${t.x}, ${t.z}`;
  const b = (nom, quoi, question, plus = {}, classe) => h('button', { class: classe, onclick: () => lancer('chunky', question, { quoi, ...plus }) }, nom);
  const a = d.actif, p = d.programme, bloc = (t, titre) => [h('h3', {}, titre), h('div', { class: 'mission' }, h('span', {}, t.rayon ? ou(t) : d.mondes[t.monde] ?? t.monde), h('span', { class: 'nombre doux' }, t.total ? `${nb(t.faits)}/${nb(t.total)} chunks` : `${nb(t.faits)} chunks`), jauge(t.faits, t.total ?? 0, titre))];
  return h('section', { class: 'panneau' }, h('div', { class: 'tete' }, h('h2', {}, 'Pré-génération (Chunky)'), h('span', { class: 'etiquette' + (a ? ' la' : '') }, !d.joignable ? 'Serveur fermé' : a ? 'En cours' : d.seance ? 'En attente' : 'À l\'arrêt')),
    h('p', { class: 'doux' }, 'Crée la carte à l\'avance, pour que l\'exploration ne ralentisse plus le jeu. Elle se met en pause dès qu\'un joueur arrive et reprend 2 minutes après le départ du dernier.'),
    a && [...bloc(a, 'En ce moment'), h('p', { class: 'doux petit' }, [a.vitesse != null && `${a.vitesse} chunks/s`, a.eta && `fin estimée dans ${a.eta}`, d.seance && `${d.seance.fin ? `pause automatique à ${heure(d.seance.fin)}, ` : ''}lancée par ${d.seance.par}`].filter(Boolean).join(', '))],
    d.taches.map(t => [...bloc(t, t.fini ? 'Terminée' : 'En pause'), !t.fini && !a && d.seance?.monde !== t.monde && b('Reprendre', 'reprendre', null, { monde: t.monde })]),
    d.faites.filter(z => ![a, ...d.taches].some(t => t && t.monde === z.monde && t.x === z.x && t.z === z.z && t.rayon === z.rayon)).map(z => bloc({ ...z, faits: z.total }, 'Terminée')),
    d.file.length > 0 && [h('h3', {}, `À suivre (${d.file.length})`), d.file.map((z, i) => h('div', { class: 'mission' }, h('span', {}, `${i + 1}. ${ou(z)}`), h('span', { class: 'nombre doux' }, `${nb(z.total)} chunks`))),
      h('p', { class: 'doux petit' }, 'Ces zones s\'enchaînent toutes seules, l\'une après l\'autre, quand le serveur est vide.')],
    !a && !d.taches.length && d.joignable && h('p', {}, 'Aucune pré-génération lancée pour l\'instant.'),
    h('div', { class: 'filtres' }, a || d.seance ? b(a ? 'Mettre en pause' : 'Annuler la reprise', 'pause') : d.joignable && b('Lancer maintenant', 'lancer', { titre: 'Lancer une pré-génération', texte: 'Elle ne tourne que quand personne ne joue, jusqu\'à la fin de la zone. Une ancienne tâche en pause sur ce monde est remplacée.', bouton: 'Lancer', champs: zone(defaut).filter(c => c.cle !== 'duree') }, {}, 'principal')),
    h('h3', {}, 'Programme de nuit'),
    p ? h('p', {}, `Chaque nuit à ${p.heure}, ${p.duree} min au plus : ${ou(p)}. `, h('strong', {}, p.ouverte ? 'Séance ouverte en ce moment.' : `Prochaine : ${dateCourte(p.prochain)} à ${heure(p.prochain)}.`)) : h('p', {}, 'Rien de programmé.'),
    h('p', { class: 'doux petit' }, 'Ne tourne que si personne n\'est connecté, et reprend la nuit suivante là où elle s\'est arrêtée.'),
    h('div', { class: 'filtres' }, b(p ? 'Modifier le programme' : 'Programmer', 'programmer', { titre: 'Programmer la pré-génération', texte: 'Conseillé : 03:00 pendant 90 min. Le redémarrage de 5 h libère ensuite la mémoire.', bouton: 'Enregistrer', champs: [{ cle: 'heure', nom: 'Heure de début', type: 'time', valeur: defaut.heure, requis: true }, ...zone(defaut)] }), p && b('Retirer le programme', 'deprogrammer', { titre: 'Retirer le programme de nuit ?', bouton: 'Retirer', danger: true })));
}
async function lancer(action, question, donnees = {}, rester = false) {
  const rep = question ? await demander(question) : {}; if (!rep) return;
  avis('En cours…');
  try { avis((await api('action', { action, ...donnees, ...rep })).texte || 'Fait.'); if (!rester) setTimeout(afficher, 600); } catch (e) { avis(e.message, true); }
}
const PSEUDO = { cle: 'pseudo', nom: 'Pseudo Minecraft', requis: true, max: 16, motif: '[A-Za-z0-9_]{3,16}', aide: '3 à 16 lettres, chiffres ou _' };
const A = {
  sauvegarde: () => lancer('sauvegarde', { titre: 'Sauvegarder maintenant ?', texte: 'Le serveur reste ouvert pendant la sauvegarde.', bouton: 'Sauvegarder' }),
  redemarrer: () => lancer('redemarrer', { titre: 'Redémarrer le serveur ?', texte: 'Les joueurs sont prévenus 30 secondes avant. Retour en ligne en 1 à 2 minutes.', bouton: 'Redémarrer', danger: true }),
  maj: () => lancer('maj', { titre: 'Mettre à jour le modpack ?', texte: 'Prend la dernière version sur CurseForge. Le serveur est sauvegardé, fermé, mis à jour puis rouvert. Les étapes s\'affichent sur Discord.', bouton: 'Mettre à jour', danger: true }),
  forcer: () => lancer('maj-forcer', { titre: 'Forcer une mise à jour du modpack', texte: 'Pour une version publiée que le serveur ne détecte pas : colle son lien CurseForge. Le serveur est sauvegardé puis fermé, 5 minutes après l\'avertissement si quelqu\'un joue. Une version plus ancienne marche aussi, mais les blocs et objets des mods qui n\'y sont pas disparaissent du monde.', bouton: 'Installer cette version', danger: true, champs: [{ cle: 'lien', nom: 'Lien CurseForge de la version', type: 'url', requis: true, max: 300, exemple: 'https://www.curseforge.com/minecraft/modpacks/palma/files/…' }] }),
  annonce: () => lancer('annonce', { titre: 'Faire une annonce en jeu', bouton: 'Annoncer', champs: [{ cle: 'texte', nom: 'Texte de l\'annonce', requis: true, max: 200 }] }),
  message: () => lancer('message', { titre: 'Écrire aux joueurs', texte: 'Le message part dans le chat du jeu et sur Discord, avec ton nom.', bouton: 'Envoyer', champs: [{ cle: 'texte', nom: 'Message', requis: true, max: 240 }] }),
  ajouter: () => lancer('whitelist-ajouter', { titre: 'Ajouter un joueur', texte: 'Il pourra rejoindre le serveur tout de suite.', bouton: 'Ajouter', champs: [PSEUDO] }),
};
Object.assign(A, {
  nouveauMonde: () => lancer('monde-nouveau', { titre: 'Repartir sur un nouveau monde ?', texte: 'Constructions, inventaires, quêtes, Palmes, compétences, équipes et colonies repartent de zéro pour tout le monde. L\'ancien monde est mis de côté et tu peux y revenir. La liste blanche, les admins, les bannis et les règles du jeu restent. Les joueurs sont prévenus 1 minute avant.', bouton: 'Créer le nouveau monde', danger: true, champs: [{ cle: 'graine', nom: 'Graine (au hasard si vide)', max: 32, motif: '[A-Za-z0-9 _\\-]*', aide: 'Lettres sans accent, chiffres, espaces et tirets' }, { cle: 'confirmation', nom: 'Écris NOUVEAU MONDE pour confirmer', requis: true, max: 13, motif: 'NOUVEAU MONDE', aide: 'NOUVEAU MONDE, en majuscules' }] }),
  ancienMonde: () => lancer('monde-retour', { titre: 'Revenir à l\'ancien monde ?', texte: 'L\'ancien monde reprend sa place, avec ses inventaires et ses quêtes. Le monde actuel est mis de côté à son tour. Les joueurs sont prévenus 1 minute avant.', bouton: 'Revenir à l\'ancien monde', danger: true }),
  restaurer: x => lancer('sauvegarde-restaurer', { titre: 'Restaurer cette sauvegarde ?', texte: `Le monde revient à l'état de la sauvegarde (${depuis(x.date)}) : constructions, inventaires et quêtes. Ce qui a été fait depuis reste dans le monde actuel, mis de côté, et tu peux y revenir. Les joueurs sont prévenus 1 minute avant la fermeture.`, bouton: 'Restaurer', danger: true, champs: [{ cle: 'confirmation', nom: 'Écris RESTAURER pour confirmer', requis: true, max: 9, motif: 'RESTAURER', aide: 'RESTAURER, en majuscules' }] }, { nom: x.nom }),
  supprimerMonde: () => lancer('monde-supprimer', { titre: 'Supprimer le monde mis de côté ?', texte: 'Il est effacé du serveur pour toujours. Le monde actuel n\'est pas touché.', bouton: 'Supprimer pour toujours', danger: true, champs: [{ cle: 'confirmation', nom: 'Écris SUPPRIMER pour confirmer', requis: true, max: 9, motif: 'SUPPRIMER', aide: 'SUPPRIMER, en majuscules' }] }),
  arreter: () => lancer('arreter', { titre: 'Arrêter le serveur ?', texte: 'Les joueurs connectés sont prévenus 30 secondes avant et le monde est enregistré. Le serveur reste fermé jusqu\'à ce que tu le démarres, ou jusqu\'à une mise à jour du modpack. Pas de sauvegarde automatique pendant ce temps.', bouton: 'Arrêter', danger: true }),
  demarrer: () => lancer('demarrer', { titre: 'Démarrer le serveur ?', texte: 'Il sera jouable dans 2 à 3 minutes.', bouton: 'Démarrer' }),
  async verrouiller() {
    try {
      const [m, v] = await Promise.all([api('membres'), api('verrou')]), noms = [...new Set([...m.filter(x => x.whitelist && !x.banni).map(x => x.nom), ...(v?.joueurs ?? [])])];
      await lancer('verrouiller', { titre: v ? 'Joueurs autorisés' : 'Verrouiller le serveur', texte: 'Coche les joueurs qui peuvent entrer. Les autres sont expulsés tout de suite et refusés jusqu\'au déverrouillage, même après un redémarrage.', bouton: v ? 'Enregistrer' : 'Verrouiller', danger: !v,
        champs: [{ cle: 'joueurs', nom: 'Peuvent entrer', cases: noms.map(n => [n, n, v ? v.joueurs.includes(n) : n === moi.pseudo]) }, { cle: 'motif', nom: 'Message aux autres joueurs (facultatif)', max: 100, valeur: v?.motif, exemple: 'Test de la mise à jour' }] });
    } catch (e) { avis(e.message, true); }
  },
  deverrouiller: () => lancer('deverrouiller', { titre: 'Déverrouiller le serveur ?', texte: 'Tous les joueurs de la liste blanche pourront de nouveau entrer.', bouton: 'Déverrouiller' }),
});
async function copier(texte, fait) {
  try { await navigator.clipboard.writeText(texte); avis(fait); }
  catch { avis('La copie est bloquée par le navigateur. Ouvre « Voir le texte », puis copie-le à la main.', true); }
}
// Bandeau : reste affiché tant que le serveur est verrouillé
async function bandeau() {
  const v = await api('verrou').catch(() => undefined); if (v === undefined) return;
  $('#bandeau').replaceChildren(...(!v ? [] : [h('span', {}, h('strong', {}, 'Serveur verrouillé. '), v.joueurs ? `Peuvent entrer : ${v.joueurs.join(', ') || 'personne'}.` : 'Un test est en cours, l\'entrée est limitée à quelques joueurs.', v.motif && ` ${v.motif}`), moi.admin && h('button', { onclick: A.verrouiller }, 'Modifier'), moi.admin && h('button', { onclick: A.deverrouiller }, 'Déverrouiller')].filter(Boolean)));
}
async function nouveautes(demande) {
  const { liste, neuves } = await api('nouveautes'), l = demande ? liste : liste.slice(0, neuves), d = $('#fenetre-nouveautes'); if (!l.length || d.open || $('#dialogue').open) return;
  d.querySelector('.liste-nouveautes').replaceChildren(...l.flatMap(n => [h('p', { class: 'doux petit' }, new Date(n.date + 'T12:00').toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' })), ...n.points.map(p => h('div', {}, h('h3', {}, p.titre), h('p', {}, p.texte)))]));
  d.addEventListener('close', () => { api('nouveautes-vues', {}).catch(() => {}); }, { once: true }); d.showModal(); d.querySelector('button').focus();
}

const TRACES = { connexion: 'M10 3h3v10h-3M2 8h7M6 5l3 3-3 3', deconnexion: 'M6 3H3v10h3M7 8h7M11 5l3 3-3 3', mort: 'M4 4l8 8M12 4l-8 8', progres: 'M8 2l1.8 3.9 4.2.5-3.1 2.9.8 4.2L8 11.4l-3.7 2.1.8-4.2L2 6.4l4.2-.5z', chat: 'M2 3h12v8H7l-3 3v-3H2z', discord: 'M2 3h12v8H7l-3 3v-3H2zM5 7h6', quete: 'M4 2h7l2 2v10H4zM6.5 8l1.5 1.5L11 6.5', serveur: 'M8 2v6M4.5 4.5a5 5 0 1 0 7 0', admin: 'M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4z' };
const icone = t => h('span', { class: 'genre ' + t, 'aria-hidden': 'true' }, s('svg', { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s('path', { d: TRACES[t] ?? '' })));
const tete = (nom, px = 28) => h('img', { class: 'tete-joueur', src: `https://mc-heads.net/avatar/${encodeURIComponent(nom)}/${px * 2}`, width: px, height: px, alt: '', loading: 'lazy' });
function phrase(e) {
  if (e.type === 'admin') return [h('strong', {}, e.par), ` (${e.via}) : `, e.texte];
  if (e.type === 'serveur') return e.texte;
  if (e.type === 'discord') return [h('strong', {}, e.joueur), ' (Discord) : ', e.texte];
  if (e.type === 'quete') return [h('strong', {}, e.joueurs?.join(' et ') || e.equipe), ` ${e.joueurs?.length > 1 ? 'ont' : 'a'} terminé la quête « `, e.texte, ' » ', h('span', { class: 'doux' }, e.detail)];
  if (e.type === 'chat') return [h('strong', {}, e.joueur), ' : ', e.texte];
  if (e.titre) return [e.titre, ' ', h('span', { class: 'doux petit' }, e.mod)];
  if (e.type === 'progres') return [h('strong', {}, e.joueur), ' a réussi « ', e.texte, ' »'];
  if (e.type === 'mort') return [h('strong', {}, e.joueur), ' est mort : ', h('span', { lang: 'en' }, e.texte)];
  return [h('strong', {}, e.joueur), ' ', e.texte];
}
const fil = (l, vide, quand = e => depuis(e.t)) => l.length ? h('ul', { class: 'fil' }, l.map(e => h('li', {}, icone(e.type), h('div', {}, phrase(e)), h('time', { datetime: new Date(e.t).toISOString(), title: new Date(e.t).toLocaleString('fr-BE') }, quand(e))))) : h('p', { class: 'doux' }, vide);

// ---------- Graphiques ----------
const COULEURS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)'];
function survol(svg, boite, W, n, position, contenu) {
  const bulle = h('div', { class: 'bulle', hidden: true });
  const montrer = i => { const x = position(i); bulle.replaceChildren(...contenu(i)); bulle.hidden = false; const l = x / W * boite.clientWidth; bulle.style.left = `${Math.max(0, Math.min(boite.clientWidth - bulle.offsetWidth, l + (l > boite.clientWidth / 2 ? -bulle.offsetWidth - 10 : 10)))}px`; };
  svg.addEventListener('pointermove', ev => { const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W; let i = 0; for (let k = 1; k < n; k++) if (Math.abs(position(k) - x) < Math.abs(position(i) - x)) i = k; montrer(i); });
  svg.addEventListener('pointerleave', () => { bulle.hidden = true; contenu(-1); });
  boite.append(bulle);
}
const TEINTES = { n: 'var(--s4)', mem: 'var(--s2)', cpu: 'var(--s3)', gels: 'var(--s5)', java: 'var(--or)', disque: 'var(--sable)' };
function courbe(mesures, cle, { titre, max, unite = '', d = 0, couleur = TEINTES[cle] ?? 'var(--s1)', repere = null, aide = null }) {
  const l = mesures.filter(m => m[cle] != null);
  if (l.length < 2) return h('section', { class: 'panneau' }, h('h2', {}, titre), h('p', { class: 'doux' }, 'La courbe apparaît après une dizaine de minutes de mesures (une toutes les 5 minutes).'));
  const W = 560, H = 190, g = 34, b = 24, t0 = l[0].t, t1 = l.at(-1).t, haut = max ?? Math.max(1, ...l.map(m => m[cle])) ;
  const X = t => g + (t - t0) / (t1 - t0) * (W - g - 8), Y = v => 8 + (1 - Math.min(v, haut) / haut) * (H - b - 8);
  let p = ''; l.forEach((m, i) => { p += `${i && m.t - l[i - 1].t < 36e5 ? 'L' : 'M'}${X(m.t).toFixed(1)} ${Y(m[cle]).toFixed(1)}`; });
  const long = t1 - t0 > 1728e5, trait = s('line', { y1: 8, y2: H - b, stroke: 'var(--brume)', visibility: 'hidden' }), point = s('circle', { r: 4.5, fill: couleur, stroke: 'var(--panneau)', 'stroke-width': 2, visibility: 'hidden' });
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${titre} : dernière valeur ${nb(l.at(-1)[cle], d)}${unite}` },
    [0, haut / 2, haut].flatMap(v => [s('line', { x1: g, x2: W - 8, y1: Y(v), y2: Y(v), stroke: 'var(--trait)' }), s('text', { x: g - 7, y: Y(v) + 4, 'text-anchor': 'end' }, nb(v, haut < 4 ? 1 : 0))]),
    [t0, t1].map((t, i) => s('text', { x: X(t), y: H - 5, 'text-anchor': i ? 'end' : 'start' }, long ? dateCourte(t) : heure(t))),
    repere && [s('line', { x1: g, x2: W - 8, y1: Y(repere.v), y2: Y(repere.v), stroke: 'var(--brume)', 'stroke-dasharray': '4 4' }), s('text', { x: W - 8, y: Y(repere.v) - 5, 'text-anchor': 'end' }, repere.nom)],
    s('path', { d: p, fill: 'none', stroke: couleur, 'stroke-width': 2, 'stroke-linejoin': 'round' }), trait, point, s('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' }));
  const boite = h('div', { class: 'graphe' }, svg);
  survol(svg, boite, W, l.length, i => X(l[i].t), i => {
    for (const e of [trait, point]) e.setAttribute('visibility', i < 0 ? 'hidden' : 'visible'); if (i < 0) return [];
    const m = l[i], x = X(m.t); trait.setAttribute('x1', x); trait.setAttribute('x2', x); point.setAttribute('cx', x); point.setAttribute('cy', Y(m[cle]));
    return [h('strong', {}, nb(m[cle], d) + unite), ` ${long ? 'le ' + dateCourte(m.t) + ' ' : ''}à ${heure(m.t)}`];
  });
  return h('section', { class: 'panneau' }, h('h2', {}, titre), aide && h('p', { class: 'doux petit' }, aide), boite);
}
function tempsParJour(jours) {
  const totaux = {}; for (const j of jours) for (const [n, m] of Object.entries(j.joueurs)) totaux[n] = (totaux[n] ?? 0) + m;
  const noms = Object.keys(totaux).sort(); // ordre fixe : la couleur suit le joueur, pas son rang
  const titre = h('h2', {}, 'Temps de jeu par jour');
  if (!noms.length) return h('section', { class: 'panneau' }, titre, h('p', { class: 'doux' }, 'Aucune partie sur les 14 derniers jours.'));
  const series = noms.slice(0, 5).map((n, i) => ({ nom: n, c: COULEURS[i], v: j => j.joueurs[n] ?? 0 }));
  if (noms.length > 5) series.push({ nom: 'Autres', c: 'var(--s0)', v: j => noms.slice(5).reduce((a, n) => a + (j.joueurs[n] ?? 0), 0) });
  const W = 1100, H = 240, g = 44, b = 26, haut = Math.max(1, Math.ceil(Math.max(...jours.map(j => series.reduce((a, x) => a + x.v(j), 0))) / 60)) * 60, pas = (W - g) / jours.length, larg = Math.min(26, pas * .6);
  const Y = v => 8 + (1 - v / haut) * (H - b - 8), X = i => g + pas * (i + .5), jour = j => new Date(j.jour + 'T12:00');
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Temps de jeu par jour et par joueur, détaillé dans le tableau' },
    [0, haut / 2, haut].flatMap(v => [s('line', { x1: g, x2: W, y1: Y(v), y2: Y(v), stroke: 'var(--trait)' }), s('text', { x: g - 8, y: Y(v) + 4, 'text-anchor': 'end' }, `${nb(v / 60, 1)} h`)]),
    jours.flatMap((j, i) => { let bas = 0; return [...series.filter(x => x.v(j) > 0).map(x => { const y = Y(bas + x.v(j)), H2 = Y(bas) - y; bas += x.v(j); return s('rect', { x: X(i) - larg / 2, y: y + 1, width: larg, height: Math.max(1, H2 - 2), rx: Math.min(3, H2 / 3), fill: x.c }); }), i % 2 ? null : s('text', { x: X(i), y: H - 6, 'text-anchor': 'middle' }, dateCourte(jour(j)))]; }),
    s('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' }));
  const boite = h('div', { class: 'graphe' }, svg), t = m => m ? duree(m * 60) : '0 min';
  survol(svg, boite, W, jours.length, X, i => i < 0 ? [] : [h('strong', {}, dateCourte(jour(jours[i]))), ...series.map(x => h('div', {}, h('i', { style: { background: x.c } }), `${x.nom} : ${t(x.v(jours[i]))}`))]);
  return h('section', { class: 'panneau' }, titre, h('div', { class: 'legende' }, series.map(x => h('span', {}, h('i', { style: { background: x.c } }), x.nom))), h('div', { class: 'defile' }, boite),
    h('details', {}, h('summary', {}, 'Voir les chiffres'), h('div', { class: 'defile' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Jour'), series.map(x => h('th', { class: 'nombre' }, x.nom)))), h('tbody', {}, jours.map(j => h('tr', {}, h('td', {}, dateCourte(jour(j))), series.map(x => h('td', { class: 'nombre' }, t(x.v(j)))))))))));
}

// ---------- Éléments communs ----------
const jauge = (fait, total, nom) => h('div', { class: 'jauge', role: 'progressbar', 'aria-label': nom, 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': fait }, h('span', { style: { width: `${total ? fait / total * 100 : 0}%` } }));
const OUTILS = [['meteo', 'Météo et heure'], ['chunky', 'Pré-génération de la carte'], ['performances', 'Performances par monde']];
// Vert, orange ou rouge selon le temps de calcul, comme sur Discord
const ETATS = [['circle-check', 'vert', 'Fluide'], ['circle-alert', 'orange', 'Proche de la limite'], ['triangle-alert', 'rouge', 'Trop lent']];
function sante(texte) { const ms = texte?.match(/ ([\d.]+) ms/)?.[1]; if (!ms) return null; const [i, c, n] = ETATS[+ms < 40 ? 0 : +ms < 50 ? 1 : 2], e = dessin(i, c); e.removeAttribute('aria-hidden'); e.setAttribute('role', 'img'); e.setAttribute('aria-label', n); return e; }
function mondes(texte) {
  const l = texte.split('\n').map(x => x.match(/^(.+) · ([\d.]+ TPS) · ([\d.]+ ms)$/)); if (!l.every(Boolean)) return h('p', {}, texte);
  return h('ul', { class: 'mondes' }, l.map(([ligne, nom, tps, ms]) => h('li', {}, sante(ligne), h('span', {}, /^[a-z0-9_.-]+:/.test(nom) ? lisible(nom) : nom), h('span', { class: 'doux petit nombre' }, tps), h('span', { class: 'nombre' }, ms))));
}
const zonesOutils = new Map(); // gardées entre deux rafraîchissements de l'accueil
function outils() {
  return h('div', { class: 'trois' }, OUTILS.filter(([nom]) => moi.admin || nom !== 'performances').map(([nom, titre]) => {
    const z = zonesOutils.get(nom) ?? h('div', { class: 'lignes' }, h('p', { class: 'doux' }, 'Lecture…')); zonesOutils.set(nom, z);
    api('outil?nom=' + nom).then(o => z.replaceChildren(...[h('strong', { class: 'intitule' }, signe(o.titre) ?? sante(o.titre), o.titre), o.texte && mondes(o.texte), ...o.champs.map(c => h('p', {}, h('span', { class: 'doux' }, c.nom + ' : '), c.valeur)), o.note && h('p', { class: 'doux petit' }, o.note)].filter(Boolean))).catch(() => z.replaceChildren(h('p', { class: 'doux' }, 'Indisponible pour l\'instant.')));
    return h('section', { class: 'panneau' }, h('h2', {}, titre), z);
  }));
}
const NOMS = { 'minecraft:play_time': ['Temps de jeu', v => duree(v / 20)], 'minecraft:total_world_time': ['Temps avec le monde ouvert', v => duree(v / 20)], 'minecraft:time_since_death': ['Temps depuis la dernière mort', v => duree(v / 20)], 'minecraft:time_since_rest': ['Temps depuis le dernier sommeil', v => duree(v / 20)], 'minecraft:sneak_time': ['Temps accroupi', v => duree(v / 20)],
  'minecraft:deaths': ['Morts'], 'minecraft:mob_kills': ['Créatures tuées'], 'minecraft:player_kills': ['Joueurs tués'], 'minecraft:damage_dealt': ['Dégâts infligés (cœurs)', v => nb(v / 20)], 'minecraft:damage_taken': ['Dégâts reçus (cœurs)', v => nb(v / 20)], 'minecraft:damage_blocked_by_shield': ['Dégâts parés (cœurs)', v => nb(v / 20)], 'minecraft:damage_absorbed': ['Dégâts absorbés (cœurs)', v => nb(v / 20)], 'minecraft:damage_resisted': ['Dégâts résistés (cœurs)', v => nb(v / 20)], 'minecraft:damage_dealt_resisted': ['Dégâts infligés résistés (cœurs)', v => nb(v / 20)], 'minecraft:damage_dealt_absorbed': ['Dégâts infligés absorbés (cœurs)', v => nb(v / 20)],
  'minecraft:jump': ['Sauts'], 'minecraft:leave_game': ['Déconnexions'], 'minecraft:drop': ['Objets jetés'], 'minecraft:sleep_in_bed': ['Nuits dormies'], 'minecraft:open_chest': ['Coffres ouverts'], 'minecraft:open_barrel': ['Tonneaux ouverts'], 'minecraft:open_enderchest': ['Coffres de l\'Ender ouverts'], 'minecraft:open_shulker_box': ['Boîtes de Shulker ouvertes'], 'minecraft:talked_to_villager': ['Discussions avec des villageois'], 'minecraft:traded_with_villager': ['Échanges avec des villageois'], 'minecraft:animals_bred': ['Animaux élevés'], 'minecraft:fish_caught': ['Poissons pêchés'], 'minecraft:enchant_item': ['Objets enchantés'], 'minecraft:bell_ring': ['Cloches sonnées'], 'minecraft:eat_cake_slice': ['Parts de gâteau mangées'], 'minecraft:raid_trigger': ['Raids déclenchés'], 'minecraft:raid_win': ['Raids gagnés'], 'minecraft:target_hit': ['Cibles touchées'],
  'minecraft:interact_with_crafting_table': ['Établis utilisés'], 'minecraft:interact_with_furnace': ['Fours utilisés'], 'minecraft:interact_with_blast_furnace': ['Hauts fourneaux utilisés'], 'minecraft:interact_with_smoker': ['Fumoirs utilisés'], 'minecraft:interact_with_anvil': ['Enclumes utilisées'],
  'lootr:looted_stat': ['Coffres pillés'], 'waystones:waystone_activated': ['Waystones activées'], 'littlejoys:dig_spots': ['Lieux de fouille trouvés'], 'littlejoys:gold_rushes': ['Ruées vers l\'or'] };
const TRAJETS = { walk: 'À pied', sprint: 'En courant', crouch: 'Accroupi', swim: 'À la nage', walk_under_water: 'Sous l\'eau', walk_on_water: 'Sur l\'eau', fly: 'En vol', aviate: 'En élytres', climb: 'En grimpant', fall: 'En chute', horse: 'À cheval', boat: 'En bateau', minecart: 'En wagonnet', pig: 'À dos de cochon', strider: 'À dos d\'arpenteur' };
const lisible = id => id.replace(/^[^:]*:/, '').replace(/[_/]/g, ' ').replace(/^./, c => c.toUpperCase());
function ligneStat(cat, id, v, noms) {
  if (cat !== 'minecraft:custom') return { nom: noms?.[cat]?.[id] ?? lisible(id), v, texte: nb(v) };
  const tr = id.match(/^minecraft:(\w+)_one_cm$/)?.[1]; if (tr) return { nom: `Distance : ${(TRAJETS[tr] ?? lisible(tr)).toLowerCase()}`, v, texte: v >= 1e5 ? `${nb(v / 1e5, 1)} km` : `${nb(v / 100)} m` };
  const [nom, f] = NOMS[id] ?? [lisible(id)]; return { nom, v, texte: (f ?? nb)(v) };
}
function toutesLesStats(stats, noms) {
  const CAT = [['minecraft:custom', 'Général'], ['minecraft:mined', 'Blocs minés'], ['minecraft:crafted', 'Fabriqués'], ['minecraft:used', 'Utilisés'], ['minecraft:picked_up', 'Ramassés'], ['minecraft:dropped', 'Jetés'], ['minecraft:broken', 'Outils cassés'], ['minecraft:killed', 'Créatures tuées'], ['minecraft:killed_by', 'Tué par']].filter(([c]) => stats[c]);
  if (!CAT.length) return h('section', { class: 'panneau' }, h('h2', {}, 'Toutes les statistiques'), h('p', { class: 'doux' }, 'Ce joueur n\'a pas encore joué.'));
  let cat = CAT[0][0], q = '', tout = false; const zone = h('div', {});
  const dessiner = () => {
    const l = Object.entries(stats[cat]).filter(([id, v]) => id !== 'minecraft:air' && v > 0).map(([id, v]) => ligneStat(cat, id, v, noms)).filter(x => x.nom.toLowerCase().includes(q)).sort((a, b) => cat === 'minecraft:custom' ? a.nom.localeCompare(b.nom) : b.v - a.v);
    const n = tout ? l.length : 24;
    zone.replaceChildren(h('p', { class: 'doux petit' }, cat === 'minecraft:custom' ? `${l.length} statistiques` : `${l.length} sortes, ${nb(l.reduce((a, x) => a + x.v, 0))} au total`), h('dl', { class: 'colonnes' }, l.slice(0, n).map(x => h('div', {}, h('dt', {}, x.nom), h('dd', { class: 'nombre' }, x.texte)))));
    if (l.length > n) zone.append(h('button', { onclick: () => { tout = true; dessiner(); } }, `Voir les ${l.length}`));
  };
  const b = CAT.map(([c, n]) => h('button', { 'aria-pressed': String(c === cat), onclick: e => { cat = c; tout = false; b.forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget))); dessiner(); } }, n));
  dessiner();
  return h('section', { class: 'panneau' }, h('h2', {}, 'Toutes les statistiques'), h('div', { class: 'filtres' }, b, h('input', { type: 'search', placeholder: 'Rechercher', 'aria-label': 'Rechercher une statistique', oninput: e => { q = e.target.value.toLowerCase(); dessiner(); } })), zone);
}
const chapitres = q => q.chapitres.map(c => h('details', { class: 'chapitre' }, h('summary', {}, h('span', { class: 'nom' }, c.nom), h('span', { class: 'nombre doux' }, `${c.faites}/${c.total}`), jauge(c.faites, c.total, c.nom)),
  h('ul', { class: 'quetes' }, [...c.quetes].sort((a, b) => (b.fait ?? 0) - (a.fait ?? 0) || b.enCours - a.enCours).map(x => h('li', { class: x.fait ? 'faite' : x.enCours && 'encours' }, h('span', {}, x.nom), h('span', { class: 'doux petit' }, x.fait ? `${dateCourte(x.fait)} à ${heure(x.fait)}` : x.enCours ? 'En cours' : 'À faire'))))));
const lieux = (titre, l, vide) => [h('h3', {}, titre), l.length ? h('ul', { class: 'quetes' }, l.map(x => h('li', {}, h('span', {}, x.nom || 'Sans nom'), h('span', { class: 'doux petit nombre' }, x.pos ? `${x.pos.join(', ')} (${x.dimension ?? 'Overworld'})` : '')))) : h('p', { class: 'doux' }, vide)];
const objets = (l, vide) => l.length ? h('ul', { class: 'objets' }, l.map(o => h('li', { title: o.id }, o.nom, h('span', { class: 'doux nombre' }, ` × ${o.n}`)))) : h('p', { class: 'doux' }, vide);

// ---------- Pages ----------
const mesure = (nom, valeur, detail) => h('div', {}, h('span', { class: 'doux petit intitule' }, signe(nom), nom), h('b', { class: 'nombre' }, valeur), h('span', { class: 'doux petit' }, detail));
// Boutons du serveur selon son état, l'action principale en premier
const serveur = e => [...(e.enLigne ? [['Sauvegarder', A.sauvegarde], ['Redémarrer', A.redemarrer], ['Arrêter', A.arreter]] : e.ferme ? [['Démarrer', A.demarrer]] : [['Redémarrer', A.redemarrer], ['Arrêter', A.arreter], ['Démarrer', A.demarrer]]),
  e.verrou ? ['Déverrouiller', A.deverrouiller] : ['Verrouiller', A.verrouiller], ['Mettre à jour le pack', A.maj]];
// Sous la liste des joueurs, page Membres
async function quetes() {
  const [d, l] = await Promise.all([api('quetes'), api('historique?types=quete')]), c = d.palma.commu;
  return [h('div', {}, h('h2', { class: 'grand' }, 'Quêtes'), h('p', { class: 'doux' }, 'Avancée de chaque équipe dans les neuf âges. Une quête finie est annoncée dans le jeu et sur Discord.')),
    c && h('section', { class: 'panneau' }, h('div', { class: 'tete' }, h('h2', {}, 'Quête communautaire de la semaine'), h('span', { class: 'nombre' }, `${nb(c.fait)}/${nb(c.objectif)}, ${nb(c.cagnotte)} Palmes à partager`)), jauge(c.fait, c.objectif, 'Quête communautaire')),
    d.equipes.length ? h('div', { class: 'deux' }, d.equipes.map(x => h('section', { class: 'panneau' }, h('div', { class: 'tete' }, h('h2', {}, dessin('users', 'lagon'), x.nom), h('span', { class: 'nombre' }, `${x.faites}/${x.total}`)), h('p', { class: 'doux' }, x.membres.join(', ')), chapitres(x)))) : h('p', { class: 'doux' }, 'Aucune quête terminée pour l\'instant.'),
    h('section', { class: 'panneau' }, h('div', { class: 'tete' }, h('h2', {}, 'Dernières quêtes terminées'), h('a', { href: '#historique/quete' }, 'Toutes')), fil(l.slice(0, 15), 'Aucune pour l\'instant.'))];
}
// Son propre nom ouvre son profil complet, avec le compte lié
const versJoueur = uuid => uuid === moi.uuid ? '#moi' : '#joueur/' + uuid;
const PAGES = {
  async accueil() {
    const e = await api('accueil'), sv = e.sauvegarde, n = e.joueurs.length, tps = e.tps;
    return [
      h('section', { class: 'horizon' + (e.enLigne ? '' : ' eteint') },
        h('div', {}, h('h1', {}, !e.enLigne ? 'Le serveur est hors ligne' : n ? `${n} joueur${n > 1 ? 's' : ''} sur l'île` : 'L\'île est calme'),
          h('p', { class: 'doux' }, e.enLigne ? `En ligne${e.demarre ? ` depuis ${heure(e.demarre)}, ${jourLong(e.demarre).toLowerCase()}` : ''}` : e.ferme ? `Fermé${e.ferme.par ? ` par ${e.ferme.par}` : ''} ${depuis(e.ferme.t)}.${moi.admin ? ' Utilise « Démarrer » pour le rouvrir.' : ''}` : moi.admin ? 'Il démarre peut-être. Sinon, regarde la page Crashs ou utilise « Redémarrer ».' : 'Il redémarre peut-être. Reviens dans quelques minutes.'),
          h('div', { class: 'presents' }, e.joueurs.map(j => h('span', { class: 'jeton' }, tete(j, 26), j)))),
        moi.admin ? h('div', { class: 'actions' }, h('button', { class: 'principal', onclick: serveur(e)[0][1] }, serveur(e)[0][0]), e.enLigne && h('button', { onclick: A.message }, 'Écrire aux joueurs'), e.enLigne && h('button', { onclick: A.annonce }, 'Annoncer'), serveur(e).slice(1).map(([n, f]) => h('button', { onclick: f }, n))) : h('div', { class: 'actions' }, h('a', { class: 'bouton principal', href: '#moi' }, 'Mon profil'), h('a', { class: 'bouton', href: '#stats' }, 'Classements'))),
      h('section', { class: 'mesures', 'aria-label': 'État du serveur' },
        mesure('Dernière sauvegarde', sv ? depuis(sv.date) : 'Aucune', sv ? `${taille(sv.taille)}, ${e.nbSauvegardes} gardée${e.nbSauvegardes > 1 ? 's' : ''}` : 'Aucune pour l\'instant'),
        mesure('Fluidité', tps == null ? 'Inconnue' : `${nb(tps, 1)} TPS`, tps == null ? 'Serveur injoignable' : tps >= 19 ? 'Parfait (20 au maximum)' : tps >= 15 ? 'Léger ralentissement' : 'Le serveur rame'),
        !moi.admin ? mesure('Joueurs en ligne', `${n}/${e.max}`, location.host) : mesure('Mémoire du VPS', e.memTotale ? `${nb(e.memUtilisee, 1)} Go` : 'Inconnue', e.memTotale ? `sur ${nb(e.memTotale, 1)} Go` : ''),
        mesure('Modpack Palma', e.versions.pack ?? 'Inconnue', `Redémarrage auto à ${heure(e.redemarrage)}`)),
      h('div', { class: 'deux' },
        h('section', { class: 'panneau' }, h('div', { class: 'tete' }, h('h2', {}, 'En jeu'), h('a', { href: '#historique' }, 'Tout l\'historique')), fil(e.jeu, 'Rien pour l\'instant.')),
        !moi.admin ? courbe(e.mesures, 'n', { titre: 'Joueurs en ligne sur 24 h' }) : h('section', { class: 'panneau' }, h('div', { class: 'tete' }, h('h2', {}, 'Actions des admins'), h('a', { href: '#historique/admin' }, 'Toutes les actions')), fil(e.admin, 'Aucune action enregistrée pour l\'instant.'))),
      outils(),
      h('div', { class: 'deux' }, courbe(e.mesures, 'tps', { titre: 'TPS sur 24 h', max: 20, d: 1 }), moi.admin && courbe(e.mesures, 'mem', { titre: 'Mémoire du VPS sur 24 h', max: Math.ceil(e.memTotale ?? 12), unite: ' Go', d: 1 })),
    ];
  },
  async membres() {
    const [l, adm, qu] = await Promise.all([api('membres'), moi.admin && api('admins'), quetes().catch(() => [h('p', { class: 'doux' }, 'Quêtes indisponibles pour l\'instant.')])]), q = (t, x, b, danger = true, champs) => ({ titre: t, texte: x, bouton: b, danger, champs }), raison = [{ cle: 'raison', nom: 'Raison (affichée au joueur)', max: 150 }];
    return [h('div', { class: 'tete' }, h('div', {}, h('h1', {}, 'Membres'), h('p', { class: 'doux' }, `${l.filter(x => x.whitelist).length} sur la liste blanche, ${l.filter(x => x.enLigne).length} en ligne`)), h('div', { class: 'filtres' }, !moi.uuid && h('a', { class: 'bouton', href: '#moi' }, 'Lier mon compte Minecraft'), moi.admin && h('button', { class: 'principal', onclick: A.ajouter }, 'Ajouter un joueur'))),
      h('section', { class: 'panneau membres' }, h('div', { class: 'defile' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Joueur', 'Statut', 'Équipe', 'Temps de jeu', 'Morts', 'Vu', ...(moi.admin ? [''] : [])].map((x, i) => h('th', { class: (i === 3 || i === 4) && 'nombre' }, x || h('span', { 'aria-label': 'Actions' }))))),
        h('tbody', {}, l.map(m => { const d = { pseudo: m.nom }; return h('tr', {},
          h('td', {}, h('a', { class: 'joueur', href: versJoueur(m.uuid) }, tete(m.nom), m.nom, m.uuid === moi.uuid && h('span', { class: 'doux petit' }, 'Mon profil'))),
          h('td', {}, h('span', { class: 'etiquettes' }, m.enLigne && h('span', { class: 'etiquette la' }, 'En ligne'), m.op && h('span', { class: 'etiquette op' }, 'Op'), m.banni && h('span', { class: 'etiquette ban', title: m.banni.raison }, 'Banni'), !m.whitelist && h('span', { class: 'etiquette' }, 'Hors liste blanche'))),
          h('td', { 'data-nom': 'Équipe' }, m.equipe ? m.equipe.nom + (m.equipe.rang === 'owner' ? ' (chef)' : '') : 'Aucune'),
          h('td', { class: 'nombre', 'data-nom': 'Temps de jeu' }, m.temps ? duree(m.temps) : 'Jamais'), h('td', { class: 'nombre', 'data-nom': 'Morts' }, nb(m.morts)),
          h('td', { class: 'petit', 'data-nom': 'Vu' }, m.enLigne ? 'maintenant' : m.vu ? depuis(m.vu) : 'pas encore'),
          moi.admin && h('td', {}, h('div', { class: 'outils' },
            m.whitelist ? h('button', { onclick: () => lancer('whitelist-retirer', q(`Retirer ${m.nom} ?`, 'Il ne pourra plus rejoindre le serveur, et sera déconnecté s\'il est en jeu.', 'Retirer'), d) }, 'Retirer') : !m.banni && h('button', { onclick: () => lancer('whitelist-ajouter', null, d) }, 'Autoriser'),
            m.op ? h('button', { onclick: () => lancer('deop', q(`Retirer les droits op de ${m.nom} ?`, 'Il ne pourra plus utiliser les commandes admin en jeu.', 'Retirer l\'op'), d) }, 'Retirer l\'op') : m.whitelist && h('button', { onclick: () => lancer('op', q(`Rendre ${m.nom} op ?`, 'Il pourra utiliser toutes les commandes en jeu.', 'Rendre op'), d) }, 'Rendre op'),
            m.enLigne && h('button', { onclick: () => lancer('kick', q(`Expulser ${m.nom} ?`, 'Il pourra revenir aussitôt.', 'Expulser', true, raison), d) }, 'Expulser'),
            m.banni ? h('button', { onclick: () => lancer('deban', q(`Débannir ${m.nom} ?`, `Raison du bannissement : ${m.banni.raison}`, 'Débannir', false), d) }, 'Débannir') : h('button', { class: 'danger', onclick: () => lancer('ban', q(`Bannir ${m.nom} ?`, 'Il sera déconnecté et ne pourra plus revenir.', 'Bannir', true, raison), d) }, 'Bannir')))); }))))),
      ...qu, adm && admins(adm)];
  },
  async moi() {
    moi = await api('moi');
    const lier = async () => { try { const { code } = await api('lier', {}); zone.replaceChildren(h('p', {}, 'Dans le chat du jeu, écris :'), h('p', { class: 'code' }, `!lier ${code}`), h('p', { class: 'doux' }, 'Le code marche une fois, pendant 10 minutes. Cette page s\'ouvre toute seule ensuite.')); clearInterval(attente);
      attente = setInterval(async () => { if (location.hash !== '#moi') return clearInterval(attente); const m = await api('moi').catch(() => null); if (m?.uuid && m.uuid !== avant) { clearInterval(attente); afficher(); } }, 4000); } catch (e) { avis(e.message, true); } };
    let attente; const avant = moi.uuid, zone = h('div', { class: 'lignes' }, h('div', {}, h('button', { class: moi.uuid ? '' : 'principal', onclick: lier }, moi.uuid ? 'Changer de compte Minecraft' : 'Lier mon compte Minecraft')));
    if (moi.uuid) try { return [...(await PAGES.joueur(moi.uuid)), h('section', { class: 'panneau' }, h('h2', {}, 'Compte lié'), h('p', { class: 'doux' }, `Ton Discord est lié à ${moi.pseudo ?? 'ce joueur'}.`), zone)]; } catch {}
    return [h('div', {}, h('h1', {}, 'Mon profil'), h('p', { class: 'doux' }, 'Lie ton compte Minecraft pour voir tes statistiques, tes quêtes, tes succès et ton inventaire.')), h('section', { class: 'panneau' }, zone)];
  },
  async joueur(uuid) {
    const j = await api('joueur?uuid=' + encodeURIComponent(uuid ?? '')), e = j.etat, p = j.palma, c = j.stats['minecraft:custom'] ?? {}, pos = x => `${x.pos.join(', ')} (${x.dimension})`;
    const missions = (t, l) => l.length > 0 && h('div', { class: 'lignes' }, h('h3', {}, t), l.map(m => h('div', { class: 'mission' }, h('span', {}, m.nom), h('span', { class: 'nombre doux' }, `${nb(m.fait)}/${nb(m.but)}, ${m.prix} Palmes`), jauge(m.fait, m.but, m.nom))));
    return [h('div', { class: 'tete' }, h('div', { class: 'identite' }, h('img', { class: 'corps', src: `https://mc-heads.net/body/${encodeURIComponent(j.nom)}/140`, height: 140, alt: '' }), h('div', {}, h('a', { href: '#membres' }, 'Tous les membres'), h('h1', {}, j.nom),
        h('p', { class: 'doux' }, [j.enLigne ? 'En ligne' : j.sessions[0]?.fin ? `Hors ligne, vu ${depuis(j.sessions[0].fin)}` : 'Hors ligne', j.equipe ? `équipe ${j.equipe.nom}` : 'sans équipe', p?.nomAge].filter(Boolean).join(', '))))),
      h('section', { class: 'mesures' }, mesure('Temps de jeu', duree((c['minecraft:play_time'] ?? 0) / 20), `${j.sessions.length} connexion${j.sessions.length > 1 ? 's' : ''} connue${j.sessions.length > 1 ? 's' : ''}`), mesure('Quêtes', `${j.quetes.faites}/${j.quetes.total}`, j.equipe?.membres.length > 1 ? 'Avec son équipe' : `${nb(j.quetes.faites / j.quetes.total * 100)} % du livre`), mesure('Succès', nb(j.succes.length), 'Hors recettes'), mesure('Palmes', p ? nb(p.solde) : 'Aucune', p?.nomAge ?? 'Pas encore d\'âge')),
      h('div', { class: 'deux' },
        h('section', { class: 'panneau' }, h('h2', {}, 'État du personnage'), j.prive ? h('p', { class: 'doux' }, 'Vie, position et inventaire ne sont visibles que par le joueur et les admins.') : e ? h('dl', { class: 'records' }, [['Vie', `${nb(e.vie / 2, 1)} cœurs`], ['Faim', `${e.faim}/20`], ['Niveau', `${e.niveau} (${nb(e.xp)} XP)`], ['Mode', e.mode], ['Difficulté Apotheosis', e.palier ?? 'Inconnue'], ['Position', e.pos && pos(e)], ['Dernière mort', e.mort ? pos(e.mort) : 'Aucune']].map(([k, v]) => h('div', {}, h('dt', {}, signe(k), k), h('dd', {}, v)))) : h('p', { class: 'doux' }, 'Pas encore venu sur le serveur.'), e && h('p', { class: 'doux petit' }, `Enregistré ${depuis(e.date)}`)),
        h('section', { class: 'panneau' }, h('h2', {}, 'Missions'), p && (p.jour.length || p.semaine.length) ? [missions('Aujourd\'hui', p.jour), missions('Cette semaine', p.semaine)] : h('p', { class: 'doux' }, 'Aucune mission en cours.'))),
      j.competences.length > 0 && h('section', { class: 'panneau' }, h('h2', {}, 'Compétences'), h('div', { class: 'deux serre' }, j.competences.map(c => h('details', { class: 'chapitre' }, h('summary', {}, h('span', { class: 'nom' }, `${c.nom}, niveau ${c.niveau}`), h('span', { class: 'nombre doux' }, `${c.prises}/${c.total}`), jauge(c.prises, c.total, c.nom)), c.liste.length ? h('ul', { class: 'quetes' }, c.liste.map(x => h('li', {}, h('span', {}, x.nom), h('span', { class: 'doux petit' }, x.effet)))) : h('p', { class: 'doux' }, 'Aucune amélioration débloquée.'))))),
      e && h('div', { class: 'deux' },
        h('section', { class: 'panneau' }, h('h2', {}, 'Nutrition'), e.nutrition.length ? e.nutrition.map(n => h('div', { class: 'mission' }, h('span', {}, n.nom), h('span', { class: 'nombre doux' }, `${n.v} %`), jauge(n.v, 100, n.nom))) : h('p', { class: 'doux' }, 'Pas encore de données.')),
        h('section', { class: 'panneau' }, h('h2', {}, 'Lieux'), lieux('Maisons', e.maisons, 'Aucune. En jeu : /sethome'), lieux('Waystones posées', e.waystones, 'Aucune.'), lieux('Dernières morts', e.tombes.map(x => ({ ...x, nom: `${dateCourte(x.t)} à ${heure(x.t)}, ${x.objets} objets, ${x.xp} XP` })), 'Aucune mort.'))),
      h('section', { class: 'panneau' }, h('h2', {}, 'Quêtes par âge'), chapitres(j.quetes)),
      toutesLesStats(j.stats, j.noms), tempsParJour(j.presences),
      h('div', { class: 'deux' },
        h('section', { class: 'panneau' }, h('h2', {}, `Succès (${j.succes.length})`), h('div', { class: 'defilant' }, fil(j.succes.map(x => ({ type: 'progres', t: x.t, titre: x.nom, mod: x.mod })), 'Aucun succès pour l\'instant.', x => `${dateCourte(x.t)} ${heure(x.t)}`))),
        h('section', { class: 'panneau' }, h('h2', {}, 'Dernières morts'), fil(j.morts, 'Aucune mort enregistrée.'), h('h2', {}, 'Dernières connexions'), j.sessions.length ? h('ul', { class: 'quetes' }, j.sessions.map(x => h('li', {}, h('span', {}, `${jourLong(x.debut)} à ${heure(x.debut)}`), h('span', { class: 'doux petit' }, x.fin ? duree((x.fin - x.debut) / 1000) : 'en cours')))) : h('p', { class: 'doux' }, 'Aucune connexion enregistrée.'))),
      e && h('div', { class: 'deux' }, h('section', { class: 'panneau' }, h('h2', {}, 'Inventaire'), objets(e.inventaire, 'Vide.')), h('section', { class: 'panneau' }, h('h2', {}, 'Coffre de l\'Ender'), objets(e.ender, 'Vide.')))];
  },
  quetes() { return PAGES.membres(); }, // ancienne adresse
  async carte() {
    const [d, c, av] = await Promise.all([api('carte'), api('chunky'), api('monde-avant')]);
    return [h('div', {}, h('h1', {}, 'Monde'), h('p', { class: 'doux' }, 'Pré-génération, zones protégées, waystones et colonies. Coordonnées visibles par les admins seulement.')),
      h('section', { class: 'panneau' }, h('h2', {}, 'Nouveau monde'),
        av ? h('p', {}, `Un autre monde est mis de côté (${taille(av.taille)}, changé ${depuis(av.t)}). Pour en créer un nouveau, reviens dessus ou supprime-le d'abord.`) : h('p', { class: 'doux' }, 'Repartir de zéro avec le même modpack, comme sur un nouveau serveur. Le monde actuel est gardé de côté.'),
        h('div', { class: 'filtres' }, av ? [h('button', { onclick: A.ancienMonde }, 'Revenir à l\'autre monde'), h('button', { onclick: A.supprimerMonde }, 'Supprimer le monde mis de côté')] : h('button', { onclick: A.nouveauMonde }, 'Créer un nouveau monde'))),
      chunky(c),
      h('section', { class: 'panneau' }, h('h2', {}, 'Zones protégées (FTB Chunks)'), d.zones.length ? h('div', { class: 'defile' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Équipe'), h('th', { class: 'nombre' }, 'Chunks'), h('th', { class: 'nombre' }, 'Gardés chargés'), h('th', {}, 'Où'))), h('tbody', {}, d.zones.map(z => h('tr', {}, h('td', {}, z.nom), h('td', { class: 'nombre' }, `${z.n}/${z.max}`), h('td', { class: 'nombre' }, `${z.charges}/${z.maxCharges}`), h('td', { class: 'petit' }, z.parDim.map(p => h('div', {}, `${p.dimension} : X ${p.de[0]} à ${p.a[0]}, Z ${p.de[1]} à ${p.a[1]}`)))))))) : h('p', { class: 'doux' }, 'Aucune zone protégée.')),
      h('div', { class: 'deux' }, h('section', { class: 'panneau' }, lieux(`Waystones (${d.waystones.length})`, d.waystones.map(w => ({ ...w, nom: (w.nom || 'Sans nom') + (w.joueur ? `, par ${w.joueur}` : '') })), 'Aucune.')), h('section', { class: 'panneau' }, lieux(`Colonies MineColonies (${d.colonies.length})`, d.colonies, 'Aucune colonie fondée.')))];
  },
  async commandes() {
    const [m, reg, etat] = await Promise.all([api('membres'), api('reglages'), api('accueil')]), cible = h('select', {}, h('option', { value: '@a' }, 'Tous les joueurs connectés'), m.filter(x => x.enLigne).map(x => h('option', { value: x.nom }, x.nom)));
    const nomCible = () => cible.value === '@a' ? 'tous les joueurs connectés' : cible.value;
    const cmd = (texte, q) => lancer('commande', q, { texte });
    const enJeu = m.filter(x => x.enLigne).map(x => x.nom), connus = m.map(x => x.nom), bannis = m.filter(x => x.banni).map(x => x.nom);
    const parmi = (nom, l) => ({ cle: 'pseudo', nom, choix: Object.fromEntries(l.map(n => [n, n])) });
    const avec = (l, vide, f) => () => l.length ? f() : avis(vide, true), PERSONNE = 'Personne n\'est connecté.'; // liste vide : on le dit au lieu d'ouvrir une fenêtre sans choix
    const raison = { cle: 'raison', nom: 'Raison (affichée au joueur)', max: 150 };
    const J = [['Soigner', () => cmd(`effect give ${cible.value} minecraft:instant_health 1 10`)], ['Nourrir', () => cmd(`effect give ${cible.value} minecraft:saturation 1 19`)], ['Vision nocturne 10 min', () => cmd(`effect give ${cible.value} minecraft:night_vision 600 0 true`)], ['Retirer les effets', () => cmd(`effect clear ${cible.value}`)],
      ['Téléporter au spawn', () => cmd(`execute as ${cible.value} in minecraft:overworld run tp @s 2.5 264 27.5`, { titre: `Téléporter ${nomCible()} au spawn ?`, bouton: 'Téléporter' })],
      ['Téléporter vers un joueur', avec(enJeu, PERSONNE, async () => { const r = await demander({ titre: `Téléporter ${nomCible()}`, bouton: 'Téléporter', champs: [parmi('Vers quel joueur', enJeu)] }); if (r) cmd(`tp ${cible.value} ${r.pseudo}`); })],
      ['Donner un objet', async () => { const r = await demander({ titre: `Donner un objet à ${nomCible()}`, bouton: 'Donner', champs: [{ cle: 'objet', nom: 'Objet', objet: true }, { cle: 'n', nom: 'Quantité (1 si vide)', max: 4, motif: '[0-9]*', aide: 'Un nombre' }] }); if (r) cmd(`give ${cible.value} ${r.objet} ${r.n || 1}`); }],
      ['Donner des niveaux', async () => { const r = await demander({ titre: `Donner des niveaux à ${nomCible()}`, bouton: 'Donner', champs: [{ cle: 'n', nom: 'Niveaux', requis: true, max: 3, motif: '[0-9]+', aide: 'Un nombre' }] }); if (r) cmd(`xp add ${cible.value} ${r.n} levels`); }],
      ['Mode survie', () => cmd(`gamemode survival ${cible.value}`)], ['Mode créatif', () => cmd(`gamemode creative ${cible.value}`, { titre: `Passer ${nomCible()} en créatif ?`, bouton: 'Passer en créatif', danger: true })]];
    const W = [['Vote pour passer la nuit', 'votejour'], ['Matin', 'time set day'], ['Nuit', 'time set night'], ['Beau temps', 'weather clear'], ['Pluie', 'weather rain'], ['Orage', 'weather thunder'],
      ['Nettoyer les objets au sol', () => lancer('nettoyer-objets', { titre: 'Nettoyer les objets au sol ?', texte: 'Les joueurs sont prévenus, puis les objets sont supprimés dans tous les mondes à la fin du compte à rebours. Impossible à annuler. Ce qui est jeté après l\'alerte reste.', bouton: 'Nettoyer', danger: true })]];
    const montant = { cle: 'n', nom: 'Palmes (négatif pour retirer)', requis: true, max: 7, motif: '-?[0-9]+', aide: 'Un nombre' };
    const P = [['Donner des Palmes', async () => { const r = await demander({ titre: 'Donner des Palmes', texte: 'Marche aussi si le joueur est hors ligne.', bouton: 'Donner', champs: [parmi('Joueur', connus), montant] }); if (r) cmd(`palma admin give money ${r.n} ${r.pseudo}`); }],
      ['Renouveler la boutique', () => cmd('palma admin reload shop', { titre: 'Renouveler la boutique ?', texte: 'Les articles du jour changent pour tout le monde.', bouton: 'Renouveler' })],
      ['Nouvelle quête communautaire', () => cmd('palma admin reload quest', { titre: 'Changer la quête communautaire ?', texte: 'La quête de la semaine et les dons déjà faits repartent de zéro.', bouton: 'Changer', danger: true })],
      ['Remettre les quêtes à zéro', avec(enJeu, PERSONNE, async () => { const r = await demander({ titre: 'Remettre les quêtes à zéro ?', texte: 'Le joueur et toute son équipe perdent leurs quêtes et leurs âges. Impossible à annuler. Le joueur doit être connecté.', bouton: 'Remettre à zéro', danger: true, champs: [parmi('Joueur connecté', enJeu)] }); if (r) cmd(`palma admin quest reboot ${r.pseudo} confirmer`); })],
      ['Remettre les compétences à zéro', avec(enJeu, PERSONNE, async () => { const r = await demander({ titre: 'Remettre les compétences à zéro ?', texte: 'Le joueur perd ses niveaux, son expérience et ses points dans les quatre arbres. Impossible à annuler. Le joueur doit être connecté.', bouton: 'Remettre à zéro', danger: true, champs: [parmi('Joueur connecté', enJeu)] }); if (r) cmd(`palma admin skill reset ${r.pseudo} confirmer`); })]];
    const M = [['Rendre muet', avec(enJeu, PERSONNE, async () => { const r = await demander({ titre: 'Rendre un joueur muet', bouton: 'Rendre muet', danger: true, champs: [parmi('Joueur connecté', enJeu)] }); if (r) cmd(`mute ${r.pseudo}`); })], ['Rendre la parole', avec(enJeu, PERSONNE, async () => { const r = await demander({ titre: 'Rendre la parole', bouton: 'Rendre la parole', champs: [parmi('Joueur connecté', enJeu)] }); if (r) cmd(`unmute ${r.pseudo}`); })],
      ['Expulser', avec(enJeu, PERSONNE, () => lancer('kick', { titre: 'Expulser un joueur', texte: 'Il pourra revenir aussitôt.', bouton: 'Expulser', danger: true, champs: [parmi('Joueur connecté', enJeu), raison] }))],
      ['Bannir', avec(connus, 'Aucun joueur connu.', () => lancer('ban', { titre: 'Bannir un joueur', texte: 'Il sera déconnecté et ne pourra plus revenir.', bouton: 'Bannir', danger: true, champs: [parmi('Joueur', m.filter(x => !x.banni).map(x => x.nom)), raison] }))],
      ['Débannir', avec(bannis, 'Personne n\'est banni.', () => lancer('deban', { titre: 'Débannir un joueur', bouton: 'Débannir', champs: [parmi('Joueur banni', bannis)] }))]];
    const MOTS = { 'Arrêter': 'stop fermer éteindre serveur', 'Démarrer': 'start ouvrir allumer serveur', 'Redémarrer': 'restart reboot serveur', 'Verrouiller': 'test lock fermer accès serveur', 'Déverrouiller': 'test unlock ouvrir accès serveur', 'Mettre à jour le pack': 'modpack maj curseforge', 'Forcer une mise à jour': 'modpack maj curseforge lien ancienne', 'Nouveau monde': 'reset régénérer graine seed zéro ancien', 'Télécharger ou restaurer une sauvegarde': 'backup', 'Réglages du bot Discord': 'salons messages', 'Enregistrer le monde': 'save sauvegarde', 'Performances': 'lag cpu processeur mémoire ram disque tps mesures', 'Rapports de crash': 'plantage erreur bug mod', 'Nettoyer les objets au sol': 'clear lag items', 'Expulser': 'kick', 'Bannir': 'ban', 'Débannir': 'unban pardon', 'Rendre muet': 'mute', 'Rendre la parole': 'unmute', 'Téléporter au spawn': 'tp', 'Téléporter vers un joueur': 'tp', 'Donner un objet': 'give', 'Donner des niveaux': 'xp expérience', 'Donner des Palmes': 'argent monnaie', 'Mode créatif': 'gamemode', 'Mode survie': 'gamemode', 'Matin': 'heure jour temps', 'Nuit': 'heure temps', 'Beau temps': 'météo soleil', 'Pluie': 'météo', 'Orage': 'météo' };
    const boutons = l => h('div', { class: 'filtres' }, l.map(([n, f]) => h('button', { 'data-mots': MOTS[n], onclick: typeof f === 'string' ? () => cmd(f) : f }, n)));
    const wl = m.filter(x => x.whitelist);
    const plat = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), rien = h('p', { class: 'doux', hidden: true }, 'Aucune commande ne correspond. Essaie un autre mot, ou la console.');
    const trier = ev => { // cache les boutons qui ne correspondent pas, puis les groupes vides. Le titre d'un groupe compte aussi.
      const q = plat(ev.target.value.trim()); let vus = 0;
      grille.querySelectorAll('.panneau').forEach(p => {
        const groupe = q && plat(p.querySelector('h2').textContent).includes(q); let n = 0;
        p.querySelectorAll('.filtres:not(.regle) > button, .regle').forEach(b => { const oui = !q || groupe || plat(`${b.textContent} ${b.dataset.mots ?? ''}`).includes(q); b.hidden = !oui; n += oui; });
        p.hidden = !n; vus += n;
      });
      rien.hidden = vus > 0;
    };
    const grille = h('div', { class: 'deux' },
        h('section', { class: 'panneau' }, h('h2', {}, 'Serveur'), h('p', { class: 'doux' }, etat.enLigne ? `En ligne, ${enJeu.length} joueur${enJeu.length > 1 ? 's' : ''} connecté${enJeu.length > 1 ? 's' : ''}.` : etat.ferme ? 'Fermé par un admin.' : 'Ne répond pas.'), boutons([...serveur(etat), ...(etat.enLigne ? [['Enregistrer le monde', 'save-all']] : []), ['Forcer une mise à jour', A.forcer], ['Performances', () => { location.hash = '#performances'; }], ['Rapports de crash', () => { location.hash = '#crashs'; }], ['Nouveau monde', () => { location.hash = '#carte'; }], ['Télécharger ou restaurer une sauvegarde', () => { location.hash = '#sauvegardes'; }], ['Réglages du bot Discord', () => { location.hash = '#bot'; }]])),
        h('section', { class: 'panneau' }, h('h2', {}, 'Joueurs'), h('label', {}, 'Pour qui', cible), !enJeu.length && h('p', { class: 'doux' }, 'Personne n\'est connecté : ces boutons n\'auront pas d\'effet.'), boutons(J)),
        h('section', { class: 'panneau' }, h('h2', {}, 'Communication'), boutons([['Écrire aux joueurs', A.message], ['Annonce à l\'écran', A.annonce]])),
        h('section', { class: 'panneau' }, h('h2', {}, 'Monde'), boutons(W)),
        h('section', { class: 'panneau' }, h('h2', {}, 'Palma'), boutons(P)),
        h('section', { class: 'panneau' }, h('h2', {}, 'Modération'), boutons(M)),
        h('section', { class: 'panneau' }, h('div', { class: 'tete' }, h('h2', {}, 'Liste blanche'), h('span', { class: 'etiquette ' + (reg.whitelist ? 'la' : 'ban') }, reg.whitelist ? 'Active' : 'Coupée')), h('p', {}, wl.map(x => x.nom).join(', ') || 'Personne.'),
          boutons([['Ajouter un joueur', A.ajouter], reg.whitelist ? ['Couper la liste blanche', () => cmd('whitelist off', { titre: 'Couper la liste blanche ?', texte: 'N\'importe qui pourra entrer sur le serveur, jusqu\'à ce que tu la réactives ou jusqu\'au prochain redémarrage.', bouton: 'Couper', danger: true })] : ['Activer la liste blanche', () => cmd('whitelist on')], ['Recharger', () => cmd('whitelist reload')]]), h('a', { href: '#membres' }, 'Gérer les membres')),
        h('section', { class: 'panneau' }, h('h2', {}, 'Règles du jeu'), h('p', { class: 'doux' }, 'Inventaire à la mort, feu, météo, apparition des monstres, difficulté, règles des mods.'), h('div', { class: 'filtres' }, h('button', { 'data-mots': 'gamerule difficulté phantoms keepInventory', onclick: () => { location.hash = '#regles'; } }, 'Changer les règles du jeu'))));
    return [h('div', { class: 'tete' }, h('div', {}, h('h1', {}, 'Commandes'), h('p', { class: 'doux' }, 'Chaque action est notée dans l\'historique avec ton nom.')), h('input', { type: 'search', class: 'recherche', 'aria-label': 'Chercher une commande', placeholder: 'Chercher une commande', oninput: trier })),
      rien, grille,
      h('p', { class: 'doux' }, 'Pour toute autre commande, utilise la ', h('a', { href: '#console' }, 'console'), '.')];
  },
  async stats() {
    const d = await api('stats'), J = d.joueurs, km = x => `${nb(x, 1)} km`;
    const COL = [['temps', 'Temps de jeu', duree], ['morts', 'Morts', nb], ['monstres', 'Monstres tués', nb], ['joueursTues', 'Joueurs tués', nb], ['mines', 'Blocs minés', nb], ['fabriques', 'Objets fabriqués', nb], ['distance', 'Distance', km], ['vol', 'En vol', km], ['coffres', 'Coffres pillés', nb], ['dodos', 'Nuits', nb], ['sauts', 'Sauts', nb]];
    const zone = h('div', { class: 'defile' }); let tri = triStats;
    const dessiner = () => zone.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Joueur'), COL.map(([k, n]) => h('th', { class: 'nombre', 'aria-sort': tri === k && 'descending' }, h('button', { onclick: () => { tri = triStats = k; dessiner(); } }, n))))),
      h('tbody', {}, [...J].sort((a, b) => b[tri] - a[tri]).map((j, i) => h('tr', { class: j.uuid === moi.uuid && 'moi-ligne' }, h('td', {}, h('a', { class: 'joueur', href: versJoueur(j.uuid) }, h('span', { class: 'doux nombre' }, i + 1), tete(j.nom), j.nom)), COL.map(([k, , f]) => h('td', { class: 'nombre' }, f(j[k]))))))));
    dessiner();
    const record = (n, k, f) => { const b = [...J].sort((x, y) => y[k] - x[k])[0]; return b?.[k] > 0 && h('div', {}, h('dt', {}, signe(n), n), h('dd', {}, `${b.nom}, ${f(b[k])}`)); };
    const fav = (n, x) => h('div', {}, h('dt', {}, signe(n), n), h('dd', {}, x ? `${x.nom} (${nb(x.n)})` : 'Aucun'));
    return [h('div', {}, h('h1', {}, 'Statistiques'), h('p', { class: 'doux' }, 'Chiffres du monde actuel, enregistrés par Minecraft environ toutes les 5 minutes.')),
      h('section', { class: 'panneau' }, h('h2', {}, 'Classement'), J.length ? zone : h('p', { class: 'doux' }, 'Personne n\'a encore joué.')),
      tempsParJour(d.presences),
      h('section', { class: 'panneau' }, h('h2', {}, 'Records'), h('dl', { class: 'records' }, record('Grand voyageur', 'distance', km), record('Mineur de l\'extrême', 'mines', v => `${nb(v)} blocs`), record('Chasseur de monstres', 'monstres', v => `${nb(v)} tués`), record('Abonné au respawn', 'morts', v => `${nb(v)} mort${v > 1 ? 's' : ''}`), record('Artisan', 'fabriques', v => `${nb(v)} objets`), record('Poisson', 'nage', km), record('Oiseau', 'vol', km), record('Kangourou', 'sauts', v => `${nb(v)} sauts`))),
      h('div', { class: 'deux' }, J.map(j => h('section', { class: 'panneau' }, h('h2', { class: 'joueur' }, tete(j.nom), j.nom), h('dl', { class: 'records' }, fav('Bloc le plus miné', j.blocFavori), fav('Monstre le plus tué', j.monstreFavori), fav('Objet le plus fabriqué', j.objetFavori), fav('Pire ennemi', j.tueur), h('div', {}, h('dt', {}, signe('À pied'), 'À pied'), h('dd', {}, km(j.aPied))), h('div', {}, h('dt', {}, signe('Dégâts infligés et reçus'), 'Dégâts infligés et reçus'), h('dd', {}, `${nb(j.degatsDonnes)} et ${nb(j.degatsRecus)} cœurs`)))))),
      h('div', { class: 'deux' }, courbe(d.mesures, 'n', { titre: 'Joueurs en ligne sur 30 jours' }), courbe(d.mesures, 'tps', { titre: 'TPS sur 30 jours', max: 20, d: 1 }))];
  },
  async historique(sous) {
    const FILTRES = [['', 'Tout'], ...(moi.admin ? [['admin', 'Admins']] : []), ['connexion,deconnexion', 'Connexions'], ['mort', 'Morts'], ['quete', 'Quêtes'], ['progres', 'Succès'], ...(moi.admin ? [['chat,discord', 'Chat']] : []), ['serveur', 'Serveur']];
    let types = ['admin', 'quete'].includes(sous) ? sous : '', joueur = '', texte = '', liste = [], demande = 0;
    const zone = h('section', { class: 'panneau' }), suite = h('button', { onclick: () => charger(true) }, 'Voir plus ancien');
    const boutons = FILTRES.map(([v, n]) => h('button', { 'aria-pressed': String(v === types), onclick: ev => { types = v; boutons.forEach(b => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); charger(); } }, n));
    async function charger(plus, discret) {
      const numero = ++demande;
      try {
        const l = await api('historique?' + new URLSearchParams({ types, joueur, texte, avant: plus ? liste.at(-1).t : '' })); if (numero !== demande) return;
        liste = plus ? [...liste, ...l] : l; suite.hidden = l.length < 60;
        const jours = Map.groupBy ? [...Map.groupBy(liste, e => jourLong(e.t))] : Object.entries(liste.reduce((o, e) => { (o[jourLong(e.t)] ??= []).push(e); return o; }, {}));
        zone.replaceChildren(...(liste.length ? jours.flatMap(([j, x]) => [h('h2', { class: 'jour' }, j), fil(x, '', e => heure(e.t))]) : [h('p', { class: 'doux' }, 'Rien ne correspond à ces filtres.')]));
      } catch (e) { if (!discret) avis(e.message, true); }
    }
    let att; const noms = (await api('membres')).map(m => m.nom);
    await charger(); zone.actualiser = () => liste.length <= 60 && charger(false, true); // pas pendant la lecture d'anciennes pages
    return [h('div', {}, h('h1', {}, 'Historique'), h('p', { class: 'doux' }, moi.admin ? 'Ce qui se passe en jeu et tout ce que font les admins, depuis Discord, le jeu ou ce panel.' : 'Ce qui se passe sur le serveur.')),
      h('div', { class: 'filtres' }, boutons, h('select', { 'aria-label': 'Joueur', onchange: e => { joueur = e.target.value; charger(); } }, h('option', { value: '' }, 'Tous les joueurs'), noms.map(n => h('option', {}, n))), h('input', { type: 'search', 'aria-label': 'Rechercher', placeholder: 'Rechercher', maxlength: 60, oninput: e => { texte = e.target.value; clearTimeout(att); att = setTimeout(() => charger(), 300); } })), zone, suite];
  },
  async sauvegardes() {
    const l = await api('sauvegardes');
    return [h('div', { class: 'tete' }, h('div', {}, h('h1', {}, 'Sauvegardes'), h('p', { class: 'doux' }, l.length ? `Dernière : ${depuis(l[0].date)}. ${l.length} en tout, ${taille(l.reduce((a, x) => a + x.taille, 0))}.` : 'Aucune sauvegarde pour l\'instant.')), h('button', { class: 'principal', onclick: A.sauvegarde }, 'Sauvegarder')),
      l.length > 0 && h('section', { class: 'panneau' }, h('div', { class: 'defile' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', { class: 'nombre' }, 'Taille'), h('th', {}, 'Fichier'), h('th', {}, h('span', { 'aria-label': 'Actions' })))), h('tbody', {}, l.map(x => h('tr', {}, h('td', {}, `${jourLong(x.date)} à ${heure(x.date)}`), h('td', { class: 'nombre' }, taille(x.taille)), h('td', { class: 'doux petit' }, x.nom), h('td', {}, x.enCours ? h('span', { class: 'etiquette' }, 'En cours') : h('a', { class: 'bouton', href: '/api/sauvegarde-fichier?nom=' + encodeURIComponent(x.nom), download: x.nom }, 'Télécharger'), !x.enCours && h('button', { onclick: () => A.restaurer(x) }, 'Restaurer')))))))),
      l.length > 0 && h('p', { class: 'doux' }, 'Garde les fichiers téléchargés pour toi : ils contiennent le monde, les inventaires et le mot de passe de la console.'),
      h('p', { class: 'doux' }, 'Une sauvegarde automatique toutes les 12 heures, gardée 2 jours. Pour revenir en arrière après une restauration : page Monde.')];
  },
  async regles() {
    const d = await api('reglages'), v = d.regles;
    const DIFF = { peaceful: 'Paisible', easy: 'Facile', normal: 'Normale', hard: 'Difficile' };
    const G = {
      'Mort et joueurs': { keepInventory: 'Garder l\'inventaire à la mort', 'accessories.keepAccessoryInventory': 'Garder les accessoires à la mort', doImmediateRespawn: 'Réapparaître sans écran de mort', naturalRegeneration: 'Récupérer la vie en mangeant', fallDamage: 'Dégâts de chute', fireDamage: 'Dégâts du feu', drowningDamage: 'Dégâts de noyade', freezeDamage: 'Dégâts du gel', enderPearlsVanishOnDeath: 'Les perles lancées disparaissent à la mort', playersSleepingPercentage: 'Joueurs qui doivent dormir (%)', spawnRadius: 'Distance d\'apparition autour du spawn (blocs)', doLimitedCrafting: 'Fabriquer seulement les recettes débloquées', disableElytraMovementCheck: 'Ne pas contrôler la vitesse en élytres' },
      'Monde': { doDaylightCycle: 'Cycle du jour', doWeatherCycle: 'Météo automatique', doFireTick: 'Le feu se propage', doVinesSpread: 'Les lianes poussent', randomTickSpeed: 'Vitesse de pousse des plantes (3 = normal)', snowAccumulationHeight: 'Épaisseur de neige au plus (couches)', waterSourceConversion: 'L\'eau crée des sources', lavaSourceConversion: 'La lave crée des sources', doTileDrops: 'Les blocs cassés donnent des objets', blockExplosionDropDecay: 'Les explosions de blocs perdent des objets', mobExplosionDropDecay: 'Les explosions de monstres perdent des objets', tntExplosionDropDecay: 'La TNT perd des objets', projectilesCanBreakBlocks: 'Les projectiles cassent certains blocs', playersNetherPortalDefaultDelay: 'Attente dans le portail du Nether (20 = 1 s)', playersNetherPortalCreativeDelay: 'La même en créatif (20 = 1 s)' },
      'Créatures': { doMobSpawning: 'Les créatures apparaissent', mobGriefing: 'Les monstres cassent des blocs', doMobLoot: 'Les créatures donnent des objets', doEntityDrops: 'Wagonnets, cadres et bateaux donnent des objets', doInsomnia: 'Phantoms', doPatrolSpawning: 'Patrouilles de pillards', disableRaids: 'Couper les raids de village', doTraderSpawning: 'Marchand ambulant', doWardenSpawning: 'Gardien (Warden)', forgiveDeadPlayers: 'Les créatures neutres se calment à la mort du joueur', universalAnger: 'Les créatures neutres attaquent tout le monde', maxEntityCramming: 'Créatures serrées dans un bloc avant étouffement' },
      'Messages': { announceAdvancements: 'Annoncer les succès', showDeathMessages: 'Annoncer les morts', globalSoundEvents: 'Sons des boss entendus partout', reducedDebugInfo: 'Cacher les coordonnées (F3)', sendCommandFeedback: 'Afficher la réponse des commandes', commandBlockOutput: 'Afficher la réponse des blocs de commande', logAdminCommands: 'Écrire les commandes des admins dans le journal' },
      'Palma et mods': { palmaMonnaie: 'Monnaie Palma (Palmes et boutique)', palmaIle: 'Construire l\'île de départ dans un nouveau monde', tfEnforcedProgression: 'Forêt du Crépuscule : ordre des boss imposé', playersTfPortalDefaultDelay: 'Attente dans le portail du Crépuscule (20 = 1 s)', playersTfPortalCreativeDelay: 'La même en créatif (20 = 1 s)', 'puffish_skills:announceNewPoints': 'Annoncer les points de compétence', 'brandonscore:allowSignEditing': 'Modifier les panneaux (Brandon\'s Core)', 'compactmachines.damage_oob': 'Machines compactes : dégâts hors de la pièce', 'compactmachines.damage_psd_on_exit': 'Machines compactes : user l\'outil en sortant', 'compactmachines.allow_survival_oob': 'Machines compactes : sortir de la pièce en survie', 'compactmachines.allow_creative_oob': 'Machines compactes : sortir de la pièce en créatif', 'compactmachines.allow_spectator_oob': 'Machines compactes : sortir de la pièce en spectateur' },
      'Technique': { spawnChunkRadius: 'Zone du spawn toujours chargée (chunks)', spectatorsGenerateChunks: 'Les spectateurs génèrent la carte', commandModificationBlockLimit: 'Blocs changés par une commande, au plus', maxCommandChainLength: 'Commandes à la suite, au plus', maxCommandForkCount: 'Cibles d\'une commande, au plus' },
    };
    const AIDE = { playersSleepingPercentage: 'Réglé tout seul par le serveur selon le nombre de joueurs : un changement ici ne tient pas.', randomTickSpeed: 'Au-dessus de 20, le serveur peut ramer.', spawnChunkRadius: 'Plus c\'est grand, plus le serveur travaille.', palmaMonnaie: 'Sur Non, la boutique et les Palmes ne marchent plus.' };
    const connues = new Set(Object.values(G).flatMap(Object.keys)), autres = Object.keys(v).filter(k => !connues.has(k)).sort(); if (autres.length) G['Autres règles'] = Object.fromEntries(autres.map(k => [k, k]));
    const changer = async (k, val) => { avis('En cours…'); try { avis((await api('action', { action: 'regle', nom: k, valeur: val })).texte); v[k] = val; return true; } catch (e) { avis(e.message, true); return false; } };
    const ligne = (k, n) => {
      const texte = h('div', {}, h('div', {}, n), h('div', { class: 'doux petit' }, AIDE[k] ? `${k}. ${AIDE[k]}` : k));
      if (['true', 'false'].includes(v[k])) { const b = ['true', 'false'].map(x => h('button', { 'aria-pressed': String(v[k] === x), 'aria-label': `${n} : ${x === 'true' ? 'Oui' : 'Non'}`, onclick: async () => { if (v[k] !== x && await changer(k, x)) b.forEach((e, i) => e.setAttribute('aria-pressed', String((i === 0) === (x === 'true')))); } }, x === 'true' ? 'Oui' : 'Non')); return h('div', { class: 'regle filtres' }, texte, h('div', { class: 'outils' }, b)); }
      const champ = h('input', { type: 'number', min: 0, max: 999999999, step: 1, required: true, value: v[k], 'aria-label': n });
      return h('form', { class: 'regle filtres', onsubmit: async ev => { ev.preventDefault(); if (champ.value !== v[k] && !await changer(k, String(+champ.value))) champ.value = v[k]; } }, texte, h('div', { class: 'outils' }, champ, h('button', {}, 'Changer')));
    };
    const plat = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), rien = h('p', { class: 'doux', hidden: true }, 'Aucune règle ne correspond.');
    const grille = h('div', { class: 'deux' }, h('section', { class: 'panneau' }, h('h2', {}, 'Difficulté'), h('div', { class: 'regle' }, h('label', {}, 'Difficulté du jeu', h('select', { onchange: e => lancer('commande', null, { texte: 'difficulty ' + e.target.value }, true) }, Object.entries(DIFF).map(([x, n]) => h('option', { value: x, selected: x === d.difficulte }, n)))), h('p', { class: 'doux petit' }, 'Revient à Normale au prochain redémarrage du serveur.'))),
      Object.entries(G).map(([t, l]) => { const k = Object.entries(l).filter(([k]) => k in v); return k.length > 0 && h('section', { class: 'panneau' }, h('h2', {}, t), k.map(([k, n]) => ligne(k, n))); }));
    const trier = ev => { const q = plat(ev.target.value.trim()); let vus = 0; grille.querySelectorAll('.panneau').forEach(p => { let n = 0; p.querySelectorAll('.regle').forEach(r => { r.hidden = !!q && !plat(r.textContent).includes(q); n += !r.hidden; }); p.hidden = !n; vus += n; }); rien.hidden = vus > 0; };
    return [h('div', { class: 'tete' }, h('div', {}, h('h1', {}, 'Règles du jeu'), h('p', { class: 'doux' }, 'Chaque changement agit tout de suite, pour tout le monde, et reste après un redémarrage.')), h('input', { type: 'search', class: 'recherche', 'aria-label': 'Chercher une règle', placeholder: 'Chercher une règle', oninput: trier })),
      !Object.keys(v).length && h('p', { class: 'doux' }, 'Règles illisibles pour l\'instant.'), rien, grille];
  },
  async bot() {
    const d = await api('bot-discord');
    const SALONS = [['discussion', 'Discussion', 'Chat du jeu, arrivées, morts, absences'], ['annonce', 'Annonces', 'Fiche du serveur, ouvertures, mises à jour, plantages'], ['succes', 'Succès', 'Succès et quêtes terminées'], ['commandes', 'Commandes', 'Seul salon où les commandes marchent. Alertes et sauvegardes'], ['changelog', 'Changelog', 'Notes de chaque version du modpack']];
    const GROUPES = [['Joueurs', [['arrivees', 'Arrivées et départs'], ['morts', 'Morts'], ['absences', 'Absences (AFK)'], ['succes', 'Succès obtenus'], ['quetes', 'Quêtes terminées']]], ['Chat', [['jeuVersDiscord', 'Messages du jeu vers Discord'], ['discordVersJeu', 'Messages de Discord vers le jeu']]], ['Serveur', [['fiche', 'Fiche du serveur, mise à jour chaque minute'], ['ouvertures', 'Ouvertures et fermetures'], ['sauvegardes', 'Sauvegardes réussies'], ['crashs', 'Détail des crashs'], ['lag', 'Alerte quand le serveur rame']]]];
    const libelle = c => `#${c.nom}${c.categorie ? ` (${c.categorie})` : ''}`, phrases = h('textarea', { name: 'phrases', 'aria-label': 'Phrases de statut, une par ligne', maxlength: 7000 }); phrases.value = (d.phrases ?? d.origine).join('\n');
    const envoyer = async ev => {
      ev.preventDefault(); const f = new FormData(ev.target), l = phrases.value.split('\n').map(x => x.trim()).filter(Boolean);
      await lancer('reglages-bot', null, { salons: Object.fromEntries(SALONS.map(([k]) => [k, f.get('salon-' + k)])), messages: Object.fromEntries(GROUPES.flatMap(([, x]) => x).map(([k]) => [k, f.has('message-' + k)])),
        alertes: { tps: f.get('tps'), minutes: f.get('minutes'), mention: f.has('mention') }, phrases: l.join('\n') === d.origine.join('\n') ? null : l }, true);
    };
    const salon = ([k, n, aide]) => h('label', {}, n, h('select', { name: 'salon-' + k }, !d.choix.some(c => c.id === d.salons[k]) && h('option', { value: d.salons[k] ?? '', selected: true }, 'Salon actuel (introuvable ou fermé au bot)'), d.choix.map(c => h('option', { value: c.id, selected: c.id === d.salons[k] }, libelle(c)))), h('span', { class: 'petit' }, aide));
    const coche = (nom, texte, mis) => h('label', {}, h('input', { type: 'checkbox', name: nom, checked: mis }), texte);
    return [h('div', { class: 'tete' }, h('div', {}, h('h1', {}, 'Bot Discord'), h('p', { class: 'doux' }, 'Où le bot écrit, et ce qu\'il annonce. Les changements s\'appliquent dès l\'enregistrement.')), h('span', { class: 'etiquette ' + (d.connecte ? 'la' : 'ban') }, d.connecte ? `${d.nom} connecté` : 'Déconnecté de Discord')),
      h('form', { class: 'reglages', onsubmit: envoyer }, h('div', { class: 'deux' },
        h('section', { class: 'panneau' }, h('h2', {}, 'Salons'), SALONS.map(salon), h('p', { class: 'doux petit' }, 'Seuls les salons où le bot peut écrire sont proposés.')),
        h('section', { class: 'panneau' }, h('h2', {}, 'Messages envoyés'), GROUPES.map(([n, l]) => h('fieldset', { class: 'cases' }, h('legend', {}, n), l.map(([k, t]) => coche('message-' + k, t, d.messages[k])))), h('p', { class: 'doux petit' }, 'Toujours envoyés : plantages, sauvegardes ratées, mises à jour et mémoire pleine.')),
        h('section', { class: 'panneau' }, h('h2', {}, 'Alerte de lenteur'), h('label', {}, 'Prévenir sous (TPS, 20 au maximum)', h('input', { type: 'number', name: 'tps', min: 5, max: 19, step: 1, required: true, value: d.alertes.tps })), h('label', {}, 'Pendant combien de minutes', h('input', { type: 'number', name: 'minutes', min: 1, max: 30, step: 1, required: true, value: d.alertes.minutes })), h('div', { class: 'cases' }, coche('mention', 'Mentionner les admins dans les alertes', d.alertes.mention)), h('a', { href: '#membres' }, 'Choisir les admins')),
        h('section', { class: 'panneau' }, h('h2', {}, 'Phrases de statut'), h('p', { class: 'doux' }, 'Une par ligne, affichées à tour de rôle sous le nom du bot. 50 au plus.'), phrases, h('div', {}, h('button', { type: 'button', onclick: () => { phrases.value = d.origine.join('\n'); } }, 'Remettre les phrases d\'origine')))),
        h('div', {}, h('button', { class: 'principal', disabled: !d.connecte }, 'Enregistrer')))];
  },
  async performances(jours = '1') {
    const d = await api('performances?jours=' + encodeURIComponent(jours)), P = d.points, m = d.derniere ?? {}, go = x => x == null ? '?' : `${nb(x, 1)} Go`, pc = x => x == null ? '?' : `${nb(x)} %`;
    const haut = (c, min) => Math.ceil(Math.max(min, ...P.map(x => x[c] ?? 0)) / 10) * 10, periode = { 1: 'sur 24 heures', 7: 'sur 7 jours', 30: 'sur 30 jours' }[d.jours];
    const tuile = (n, v, t) => mesure(n, v, t), ms = d.mspt;
    return [h('div', { class: 'tete' }, h('div', {}, h('h1', {}, 'Performances'), h('p', { class: 'doux' }, 'Une mesure toutes les 5 minutes, gardée 30 jours.')),
      h('div', { class: 'filtres', role: 'group', 'aria-label': 'Période' }, [[1, '24 heures'], [7, '7 jours'], [30, '30 jours']].map(([v, n]) => h('button', { 'aria-pressed': String(d.jours === v), onclick: () => { location.hash = '#performances/' + v; } }, n)))),
      h('section', { class: 'mesures six', 'aria-label': 'En ce moment' },
        tuile('Calcul du jeu', ms == null ? 'Hors ligne' : `${nb(ms, 1)} ms`, ms == null ? 'Le serveur ne répond pas' : ms < 40 ? 'Fluide, limite 50 ms' : ms < 50 ? 'Proche de la limite de 50 ms' : 'Trop lent, limite 50 ms'),
        tuile('Gels en 24 heures', nb(d.gels.n), d.gels.n ? `Le plus long : ${nb(d.gels.max / 1000, 1)} s` : 'Aucun'),
        tuile('Processeur du VPS', pc(m.cpu), d.coeurs ? `Moyenne de 5 min, ${d.coeurs} cœurs` : 'Moyenne de 5 min'),
        tuile('Mémoire du jeu', pc(m.java), 'Occupée après nettoyage'),
        tuile('Mémoire du VPS', go(d.memUtilisee), `sur ${go(d.memTotale)}, réservée par le jeu`),
        tuile('Disque', `${go(d.disqueLibre)} libres`, `sur ${go(d.disqueTotal)}`)),
      h('div', { class: 'deux' },
        courbe(P, 'ms', { titre: `Calcul du jeu ${periode}`, max: haut('ms', 60), unite: ' ms', d: 1, repere: { v: 50, nom: 'Limite' }, aide: 'Temps pour calculer un instant de jeu. Au-dessus de 50 ms, le jeu ralentit.' }),
        courbe(P, 'gels', { titre: `Gels ${periode}`, unite: ' gels', aide: 'Retards de 2 secondes ou plus. Ceux du démarrage ne comptent pas.' }),
        courbe(P, 'tps', { titre: `TPS les plus bas ${periode}`, max: 20, d: 1, aide: '20 est parfait.' }),
        courbe(P, 'n', { titre: `Joueurs ${periode}`, aide: 'À comparer avec les autres courbes.' }),
        courbe(P, 'cpu', { titre: `Processeur du VPS ${periode}`, max: 100, unite: ' %', aide: d.coeurs ? `Le jeu se calcule surtout sur un seul cœur : ${nb(100 / d.coeurs)} % peut déjà suffire à le saturer.` : null }),
        courbe(P, 'java', { titre: `Mémoire du jeu ${periode}`, max: 100, unite: ' %', repere: { v: 90, nom: 'Redémarrage si personne ne joue' } }),
        courbe(P, 'mem', { titre: `Mémoire du VPS ${periode}`, max: Math.ceil(d.memTotale ?? 12), unite: ' Go', d: 1 }),
        courbe(P, 'disque', { titre: `Disque utilisé ${periode}`, max: Math.ceil(d.disqueTotal ?? 100), unite: ' Go', d: 1 })),
      h('section', { class: 'panneau' }, h('h2', {}, `Selon le nombre de joueurs, ${periode}`), d.joueurs.length ? h('div', { class: 'defile' }, h('table', {}, h('thead', {}, h('tr', {}, ['Joueurs', 'Heures mesurées', 'Calcul habituel', 'Dans les pires moments', 'Gels par heure'].map(x => h('th', { class: 'nombre' }, x)))), h('tbody', {}, d.joueurs.map(x => h('tr', {}, [nb(x.n), nb(x.heures, 1), `${nb(x.ms, 1)} ms`, `${nb(x.msHaut, 1)} ms`, x.gels == null ? '?' : nb(x.gels, 1)].map(y => h('td', { class: 'nombre' }, y))))))) : h('p', { class: 'doux' }, 'Pas encore de mesure.')),
      h('div', { class: 'deux' }, h('section', { class: 'panneau' }, h('h2', {}, 'Mondes les plus lourds maintenant'), d.mondes.length ? h('table', {}, h('tbody', {}, d.mondes.map(x => h('tr', {}, h('td', {}, x.nom), h('td', { class: 'nombre' }, `${nb(x.ms, 1)} ms`))))) : h('p', { class: 'doux' }, 'Le serveur ne répond pas.')),
        h('section', { class: 'panneau' }, h('h2', {}, 'Entités les plus nombreuses'), h('p', { class: 'doux petit' }, 'Dans l\'Overworld, en ce moment.'), d.entites.length ? h('table', {}, h('tbody', {}, d.entites.map(x => h('tr', {}, h('td', { title: x.id }, x.nom), h('td', { class: 'nombre' }, nb(x.n)))))) : h('p', { class: 'doux' }, 'Liste indisponible.')))];
  },
  async crashs() {
    const l = await api('crashs');
    const telecharger = async x => { try { const u = URL.createObjectURL(new Blob([(await api('crash-complet?id=' + encodeURIComponent(x.id))).texte], { type: 'text/plain' })), a = h('a', { href: u, download: x.id }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); } catch (e) { avis(e.message, true); } };
    return [h('div', {}, h('h1', {}, 'Crashs'), h('p', { class: 'doux' }, l.length ? 'Les 20 derniers arrêts anormaux du serveur. « Copier pour Claude Code » prépare un message prêt à coller. Le mod suspect est une piste, pas une certitude.' : 'Aucun crash enregistré.')),
      l.map(x => h('section', { class: 'panneau crash' },
        h('div', { class: 'tete' }, h('h2', {}, dessin('bug', 'rouge'), x.suspects.length ? `${x.suspects[0].nom}${x.suspects[0].version ? ` ${x.suspects[0].version}` : ''}` : x.rapport ? 'Aucun mod désigné' : x.description), h('div', { class: 'etiquettes' }, x.fois > 1 && h('span', { class: 'etiquette op' }, `Vu ${x.fois} fois`), !x.rapport && h('span', { class: 'etiquette' }, 'Sans rapport'))),
        h('p', { class: 'doux' }, [`${jourLong(x.t)} à ${heure(x.t)}`, x.pack && `Palma ${x.pack}`, x.joueurs != null && `${x.joueurs} joueur${x.joueurs > 1 ? 's' : ''} connecté${x.joueurs > 1 ? 's' : ''}`, x.monde, x.rapport && x.description].filter(Boolean).join(', ')),
        x.erreur && h('code', { lang: 'en' }, x.erreur), x.suspects.length > 1 && h('p', { class: 'doux petit' }, `Aussi dans l'erreur : ${x.suspects.slice(1).map(m => m.nom).join(', ')}`),
        h('div', { class: 'filtres' }, h('button', { class: 'principal', onclick: () => copier(x.texte, 'Copié. Colle-le dans Claude Code.') }, 'Copier pour Claude Code'), x.rapport && h('button', { onclick: () => telecharger(x) }, 'Télécharger le rapport complet')),
        h('details', {}, h('summary', {}, 'Voir le texte'), h('pre', { tabindex: 0 }, x.texte))))];
  },
  async console() {
    const ecran = h('div', { class: 'terminal', tabindex: 0, role: 'log', 'aria-label': 'Journal du serveur' }), champ = h('input', { name: 'texte', autocomplete: 'off', spellcheck: 'false', maxlength: 1000, required: true, placeholder: 'time set day' });
    let erreurs = false; const passees = []; let rang = 0;
    const bas = () => { ecran.scrollTop = ecran.scrollHeight; };
    const lire = async discret => { try { const l = await api('journal' + (erreurs ? '?erreurs=1' : '')); ecran.replaceChildren(...l.map(x => h('div', { class: /\/(ERROR|FATAL)\]/.test(x) ? 'faute' : /\/WARN\]/.test(x) && 'attention' }, x))); if (!l.length) ecran.append('Rien à signaler.'); bas(); } catch (e) { if (discret !== true) avis(e.message, true); } };
    let tapee = 0; ecran.actualiser = () => Date.now() - tapee > 60000 && ecran.scrollHeight - ecran.scrollTop - ecran.clientHeight < 40 && lire(true); // laisse lire une réponse, ou plus haut dans le journal
    champ.addEventListener('keydown', e => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); rang = Math.max(0, Math.min(passees.length, rang + (e.key === 'ArrowUp' ? -1 : 1))); champ.value = passees[rang] ?? ''; });
    const envoyer = async ev => { ev.preventDefault(); const texte = champ.value.trim().replace(/^\//, ''); if (!texte) return; champ.value = ''; rang = passees.push(texte); tapee = Date.now();
      if (/^(stop|ban|ban-ip|kill|clear|op|deop|whitelist off|kubejs)\b/.test(texte) && !await demander({ titre: 'Lancer cette commande ?', texte: `/${texte}`, bouton: 'Lancer', danger: true })) return;
      ecran.append(h('div', { class: 'tape' }, `> ${texte}`)); bas();
      try { ecran.append(h('div', {}, (await api('action', { action: 'commande', texte })).texte)); } catch (e) { ecran.append(h('div', { class: 'faute' }, e.message)); } bas(); };
    await lire(); requestAnimationFrame(bas);
    return [h('div', { class: 'tete' }, h('div', {}, h('h1', {}, 'Console'), h('p', { class: 'doux' }, 'Les 150 dernières lignes du journal. Chaque commande est notée dans l\'historique.')),
      h('div', { class: 'filtres' }, h('button', { 'aria-pressed': 'false', onclick: e => { erreurs = !erreurs; e.currentTarget.setAttribute('aria-pressed', String(erreurs)); lire(); } }, 'Erreurs seulement'), h('button', { onclick: lire }, 'Actualiser'))),
      ecran, h('form', { class: 'ligne', onsubmit: envoyer }, h('label', {}, 'Commande', champ), h('button', { class: 'principal' }, 'Envoyer'))];
  },
};

let tour = 0, derniere = null;
// Actualisation automatique : en secondes selon la page. Jamais pendant une saisie, une lecture dépliée ou une fenêtre ouverte.
const RYTHME = { accueil: 15, membres: 30, historique: 15, console: 15, bot: 0 }; // les autres : 60, bot : jamais (formulaire)
let triStats = 'temps', empreinte = '', vuA = 0;
const signer = () => JSON.stringify([[...page.querySelectorAll('input, select, textarea')].map(e => e.type === 'checkbox' ? e.checked : e.value), [...page.querySelectorAll('details')].map(e => e.open), [...page.querySelectorAll('[aria-pressed]')].map(e => e.ariaPressed), derniere === 'accueil' ? 0 : [...page.querySelectorAll('*')].filter(e => !e.closest('.bulle')).length]);
const occupee = () => document.hidden || !!document.querySelector('dialog[open], .bulle:not([hidden])') || !!page.querySelector('input:focus, select:focus, textarea:focus') || (!getSelection().isCollapsed && page.contains(getSelection().anchorNode));
async function actualiser() {
  const s = RYTHME[derniere] ?? 60; if (!derniere || !s || Date.now() - vuA < s * 1000 || occupee()) return;
  const seule = [...page.querySelectorAll('.panneau, .terminal')].find(e => e.actualiser); // ne recharge que la liste : filtres et commande gardés
  if (seule) { vuA = Date.now(); return seule.actualiser(); }
  if (signer() === empreinte) await afficher(true);
}
setInterval(actualiser, 5000); document.addEventListener('visibilitychange', actualiser);
function remplacer(contenu) { // garde la place dans la page, les tableaux et au clavier
  const place = () => [...page.querySelectorAll('.defile, .terminal')], avant = place().map(e => [e.scrollLeft, e.scrollTop]), y = scrollY, liens = () => [...page.querySelectorAll('button, a')], k = liens().indexOf(document.activeElement), nom = document.activeElement?.textContent;
  page.replaceChildren(...contenu); place().forEach((e, i) => { if (avant[i]) [e.scrollLeft, e.scrollTop] = avant[i]; });
  const l = liens()[k]; if (l && l.textContent === nom) l.focus({ preventScroll: true }); scrollTo(0, y);
}
async function afficher(auto) {
  auto = auto === true; vuA = Date.now();
  const [nom, sous] = location.hash.slice(1).split('/'), cle = Object.hasOwn(PAGES, nom) ? nom : 'accueil', numero = ++tour, change = cle !== derniere;
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + (['joueur', 'moi', 'quetes'].includes(cle) ? 'membres' : cle) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.body.dataset.page = cle;
  if (change) page.replaceChildren(h('p', { class: 'doux' }, 'Chargement…'));
  bandeau();
  try { const c = await PAGES[cle](sous); if (numero !== tour || (auto && (occupee() || signer() !== empreinte))) return; if (change) page.replaceChildren(...c.flat().filter(Boolean)); else remplacer(c.flat().filter(Boolean)); derniere = cle; if (change) scrollTo(0, 0); empreinte = signer(); }
  catch (e) { if (numero === tour && !auto) page.replaceChildren(h('h1', {}, 'Page indisponible'), h('p', { class: 'doux' }, e.message), h('div', {}, h('button', { onclick: afficher }, 'Réessayer'))); }
}
addEventListener('hashchange', () => { derniere = null; afficher(); });
for (const a of document.querySelectorAll('nav a, #nouveautes')) a.prepend(signe(a.textContent) ?? '');
$('#sortir').addEventListener('click', async () => { await api('deconnexion', {}).catch(() => {}); location.href = '/'; });
async function demarrer() {
  try { moi = await api('moi'); } catch (e) { page.replaceChildren(h('p', {}, e.message)); return; }
  $('#moi').textContent = moi.nom;
  if (!moi.admin) document.querySelectorAll('[data-admin]').forEach(a => a.remove());
  $('#nouveautes').addEventListener('click', () => nouveautes(true).catch(e => avis(e.message, true)));
  await afficher(); nouveautes().catch(() => {});
}
demarrer();
