// Fonctions du quotidien (demande de Lusty, 2026-12-24) : nettoyage des objets au sol, joueurs absents (AFK), [item] dans le chat, vote de redémarrage.
// Remis en place par maj-palma.sh après chaque mise à jour du pack. Rien à installer chez les joueurs.
(function () {
  var MC = 'net.minecraft.'
  var OBJET = Java.loadClass(MC + 'world.entity.EntityType').ITEM
  var MAIN = Java.loadClass(MC + 'world.InteractionHand').MAIN_HAND
  var SEUIL_OBJETS = 500       // objets au sol, tous mondes réunis, avant un nettoyage
  var ABSENT = 10 * 60         // secondes sans rien faire avant d'être absent
  var DUREE_VOTE = 60, REPOS_VOTE = 15 * 60 // secondes

  function cmd(s, c) { s.runCommandSilent(c) }
  function dire(s, qui, morceaux) { cmd(s, 'tellraw ' + qui + ' ' + JSON.stringify([''].concat(morceaux))) }
  var SERVEUR = { text: '[Serveur] ', color: 'gold' }
  function joueurs(s) { var l = []; s.players.forEach(p => { l.push(p) }); return l }
  // Une panne d'une fonction ne coupe pas les autres, et n'est écrite qu'une fois dans le journal
  var pannes = {}
  function essayer(nom, f) { if (pannes[nom]) return; try { f() } catch (e) { pannes[nom] = true; console.error('Palma, quotidien : ' + nom + ' arrêté. ' + e) } }

  // ---------- 1. objets au sol ----------
  var purge = 0 // tick du nettoyage annoncé, 0 = aucun
  var demande = false // lancé depuis le panel : le résultat va dans son historique
  function objets(s) {
    var l = []
    s.getAllLevels().forEach(m => { m.getEntities(OBJET, e => true).forEach(e => { l.push(e) }) })
    return l
  }
  // Au-dessus de la barre d'objets, jamais dans le chat (demande de Lusty, 2026-12-27)
  function prevenir(s, reste) { cmd(s, 'title @a actionbar ' + JSON.stringify({ text: 'Objets au sol supprimés dans ' + reste + ' s', color: 'yellow' })) }
  function surveillerObjets(s, t) {
    if (purge === 0) {
      if (t % 600 !== 0) return
      var n = objets(s).length
      if (n < SEUIL_OBJETS) return
      purge = t + 1200
      prevenir(s, 60)
    } else if (t < purge) {
      var reste = Math.round((purge - t) / 20)
      if (reste > 55 || reste <= 10) prevenir(s, reste)
    } else {
      purge = 0
      var k = 0
      // Âge en ticks : ce qui a été jeté depuis l'annonce reste. Les objets que le jeu garde pour toujours ont un âge négatif.
      objets(s).forEach(e => { if (e.getAge() >= 1200) { e.discard(); k++ } })
      console.info(demande ? '[Objets] ' + k : 'Palma, quotidien : ' + k + ' objets au sol supprimés') // [Objets] : lu par le bot (historique.js)
      demande = false
    }
  }
  // /nettoyerobjets : bouton du panel. Même annonce et même délai que le nettoyage automatique, sans attendre le seuil.
  // La réponse est lue par le bot (objets.js) : « lance N », « deja S », « vide » ou « panne ».
  function nettoyerObjets(ctx) {
    var s = ctx.source.server, t = s.tickCount, r
    if (pannes['objets au sol']) r = 'panne'
    else if (purge !== 0) r = 'deja ' + Math.max(1, Math.ceil((purge - t) / 20))
    else {
      var n = objets(s).length
      if (n === 0) r = 'vide'
      else { purge = t - t % 20 + 1200; demande = true; prevenir(s, 60); r = 'lance ' + n }
    }
    ctx.source.sendSystemMessage(Text.of('[Objets] ' + r))
    return 1
  }

  // ---------- 2. absents ----------
  var PRESENTS = '@a[tag=!sans_absences]' // chacun peut les masquer avec /tchat
  var suivis = {} // uuid : dernière activité et état
  function absent(p) { var v = suivis[String(p.getUuid())]; return !!v && v.absent }
  function teindre(s, p, gris) { // équipe d'affichage « pr_* » de palma_reglages.js ; la couleur choisie par le joueur est dans celle du pack, « palma_* »
    var sb = s.getScoreboard(), t = sb.getPlayersTeam(String(p.username))
    if (t === null || String(t.getName()).indexOf('pr_') !== 0) return
    var pack = sb.getPlayerTeam('palma_' + String(p.getUuid()).replace(/-/g, '').substring(0, 16))
    var voulue = gris ? 'dark_gray' : pack === null ? 'white' : String(pack.getColor().getName())
    if (String(t.getColor().getName()) !== voulue) cmd(s, 'team modify ' + t.getName() + ' color ' + voulue)
    // « [AFK] » devant l'équipe, dans la liste Tab. Le préfixe d'origine reste derrière (2e morceau) et revient tel quel.
    var prefixe = t.getPlayerPrefix(), marque = String(prefixe.getString()).indexOf('[AFK] ') === 0
    if (gris && !marque) t.setPlayerPrefix(Text.of('').append(Text.of('[AFK] ').gray()).append(prefixe))
    else if (!gris && marque) t.setPlayerPrefix(prefixe.getSiblings().size() > 1 ? prefixe.getSiblings().get(1) : Text.of(''))
  }
  function noter(p, oui) { console.info('[Absent] ' + p.username + (oui ? ' oui' : ' non')) } // lu par le bot (historique.js), qui l'annonce sur Discord
  function revenir(s, p, v) {
    noter(p, false)
    v.absent = false; v.calme = 0; v.delai = 0
    if (v.annonce) dire(s, PRESENTS, [{ text: p.username + ' est de retour.', color: 'gray', italic: true }])
    v.annonce = false
  }
  // /afk : absent tout de suite, annoncé à tous. Bouger ou refaire /afk pour revenir.
  function afk(ctx) {
    var p = ctx.source.player
    if (!p) return 0
    var s = p.server, v = suivis[String(p.getUuid())]
    if (!v) return 0 // connecté depuis moins d'une seconde
    if (v.absent) { revenir(s, p, v); teindre(s, p, false); return 1 }
    v.absent = true; v.annonce = true; v.delai = 3
    noter(p, true)
    teindre(s, p, true)
    dire(s, PRESENTS, [{ text: p.username + ' est AFK.', color: 'gray', italic: true }])
    return 1
  }
  function suivreAbsents(s, l) {
    l.forEach(p => {
      var id = String(p.getUuid()), v = suivis[id]
      // Une ferme ou un bateau déplace le joueur sans qu'il soit là : la position ne compte que s'il marche.
      var marche = p.onGround() && !p.isPassenger() && !p.isInWater()
      var trace = [p.getYaw().toFixed(1), p.getPitch().toFixed(1), String(p.getLastActionTime())].join()
      var x = p.getX(), z = p.getZ()
      if (!v) v = suivis[id] = { trace: trace, x: x, z: z, calme: 0, absent: false, delai: 0, annonce: false }
      var bouge = trace !== v.trace || (marche && Math.abs(x - v.x) + Math.abs(z - v.z) > 0.15)
      v.trace = trace; v.x = x; v.z = z
      if (v.delai > 0) { v.delai--; bouge = false } // juste après /afk : taper la commande compte comme une activité
      v.calme = bouge ? 0 : v.calme + 1
      if (!v.absent && v.calme >= ABSENT) { v.absent = true; noter(p, true); dire(s, p.username, [{ text: 'Tu es noté absent. Bouge pour revenir.', color: 'gray', italic: true }]) }
      else if (v.absent && bouge) revenir(s, p, v)
      teindre(s, p, v.absent)
    })
    sommeil(s, l)
  }
  // Le jeu ne sait pas ignorer un joueur au moment de dormir : on baisse le pourcentage demandé, juste ce qu'il faut.
  function sommeil(s, l) {
    var R = Java.loadClass(MC + 'world.level.GameRules').RULE_PLAYERS_SLEEPING_PERCENTAGE
    var Admin = null; try { Admin = Java.loadClass('be.lusty.palma.PalmaServeur') } catch (e) {} // en mode /admin, on ne bloque pas la nuit des autres
    var ici = l.filter(p => String(p.serverLevel().dimension) === 'minecraft:overworld' && !p.isSpectator())
    var partis = ici.filter(p => absent(p) || (Admin !== null && Admin.estAdmin(p.getUuid()) === true)).length, actuel = Number(s.getGameRules().getInt(R))
    var garde = String(s.persistentData.getString('palma_sommeil')) // réglage normal, gardé pendant qu'on le modifie
    var base = garde ? Number(garde) : actuel, voulu = base
    if (partis > 0 && partis < ici.length && base <= 100) voulu = Math.floor(100 * Math.max(1, Math.ceil((ici.length - partis) * base / 100)) / ici.length)
    if (voulu !== base && !garde) s.persistentData.putString('palma_sommeil', String(base))
    if (voulu !== actuel) cmd(s, 'gamerule playersSleepingPercentage ' + voulu)
    if (voulu === base && garde) s.persistentData.remove('palma_sommeil')
  }

  // ---------- 3. [item] dans le chat ----------
  PlayerEvents.chat(event => {
    var t = String(event.message), m = t.match(/\[(item|objet)\]/i)
    if (!m) return
    try {
      var pile = event.player.getItemInHand(MAIN)
      if (pile.isEmpty()) return
      var nom = pile.getDisplayName().copy() // déjà entre crochets, avec l'infobulle complète au survol
      if (pile.getCount() > 1) nom = nom.append(' x' + pile.getCount())
      // On change le texte sans annuler le message : un joueur muet reste muet, et Discord le reçoit comme les autres.
      event.component = Text.of(t.substring(0, m.index)).append(nom).append(Text.of(t.substring(m.index + m[0].length)))
    } catch (e) { essayer('[item]', () => { throw e }) }
  })

  // ---------- 4. vote de redémarrage ----------
  var vote = null, prochainVote = 0
  function votants(s) { return joueurs(s).filter(p => !absent(p)).map(p => String(p.username)) }
  function depouiller(s, t) {
    if (!vote) return
    var l = votants(s), manque = l.filter(n => !vote.oui[n])
    if (l.length > 0 && manque.length === 0) {
      vote = null; prochainVote = t + REPOS_VOTE * 20
      dire(s, '@a', [SERVEUR, { text: 'Vote accepté par tous.', color: 'green' }])
      console.info('[Vote] ' + l.join(' ')) // lu par le bot (historique.js), qui prévient puis redémarre
    } else if (t >= vote.fin || l.length === 0) {
      vote = null; prochainVote = t + REPOS_VOTE * 20
      if (manque.length) dire(s, '@a', [SERVEUR, { text: 'Vote terminé, pas de redémarrage. Sans réponse : ' + manque.join(', ') + '.', color: 'yellow' }])
    }
  }
  function voter(ctx, choix) {
    var p = ctx.source.player
    if (!p) return 0
    var s = p.server, t = s.tickCount, nom = String(p.username)
    if (!vote) {
      if (choix === 'non') { dire(s, nom, [{ text: 'Aucun vote en cours.', color: 'gray' }]); return 0 }
      if (t < prochainVote) { dire(s, nom, [{ text: 'Prochain vote possible dans ' + Math.ceil((prochainVote - t) / 1200) + ' min.', color: 'gray' }]); return 0 }
      vote = { oui: {}, fin: t + DUREE_VOTE * 20 }
      var bouton = (texte, couleur, c) => ({ text: texte, color: couleur, bold: true, clickEvent: { action: 'run_command', value: '/voteredemarrage ' + c } })
      if (votants(s).length > 1) dire(s, '@a', [SERVEUR, { text: nom + ' propose de redémarrer le serveur. ', color: 'yellow' }, bouton('[Oui]', 'green', 'oui'), ' ', bouton('[Non]', 'red', 'non'), { text: '\nIl faut l\'accord de tous, en ' + DUREE_VOTE + ' secondes. Les absents ne comptent pas.', color: 'gray' }])
    } else if (choix === 'non') {
      vote = null; prochainVote = t + REPOS_VOTE * 20
      dire(s, '@a', [SERVEUR, { text: nom + ' a voté non : pas de redémarrage.', color: 'yellow' }])
      return 1
    }
    if (vote.oui[nom]) return 1
    vote.oui[nom] = true
    var l = votants(s)
    if (l.length > 1) dire(s, '@a', [SERVEUR, { text: nom + ' a voté oui (' + l.filter(n => vote.oui[n]).length + '/' + l.length + ').', color: 'green' }])
    depouiller(s, t)
    return 1
  }
  ServerEvents.commandRegistry(event => {
    var C = event.commands
    event.register(C.literal('nettoyerobjets').requires(s => s.hasPermission(2)).executes(ctx => nettoyerObjets(ctx)))
    event.register(C.literal('afk').executes(ctx => afk(ctx)))
    event.register(C.literal('voteredemarrage').executes(ctx => voter(ctx, 'oui'))
      .then(C.literal('oui').executes(ctx => voter(ctx, 'oui')))
      .then(C.literal('non').executes(ctx => voter(ctx, 'non'))))
  })

  PlayerEvents.loggedOut(event => { delete suivis[String(event.player.getUuid())] })
  ServerEvents.tick(event => {
    var s = event.server, t = s.tickCount
    if (t % 20 !== 0) return
    essayer('objets au sol', () => { surveillerObjets(s, t) })
    essayer('absents', () => { suivreAbsents(s, joueurs(s)) })
    essayer('vote', () => { depouiller(s, t) })
  })
})()
