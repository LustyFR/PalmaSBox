// Fonctions du quotidien (demande de Lusty, 2026-12-24) : nettoyage des objets au sol, joueurs absents (AFK), [item] dans le chat, votes (redémarrage, nuit).
// Remis en place par maj-palma.sh après chaque mise à jour du pack. Rien à installer chez les joueurs.
(function () {
  var MC = 'net.minecraft.'
  var OBJET = Java.loadClass(MC + 'world.entity.EntityType').ITEM
  var MAIN = Java.loadClass(MC + 'world.InteractionHand').MAIN_HAND
  var SEUIL_OBJETS = 500       // objets au sol, tous mondes réunis, avant un nettoyage
  var CYCLE = 120              // secondes entre deux nettoyages réguliers, même sous le seuil (demande de Lusty, 2026-12-28)
  var DELAI_OBJETS = 10        // secondes de compte à rebours avant la suppression
  var ABSENT = 10 * 60         // secondes sans rien faire avant d'être absent
  var RETOUR = 5               // blocs à parcourir à pied pour ne plus être absent (demande de Lusty, 2027-01-02)
  var IMMOBILE = 5             // secondes de calme après /afk avant d'être protégé : /afk ne sauve pas en plein combat
  var REPIT = 3                // secondes de protection au retour, le temps de reprendre la main
  var DUREE_VOTE = 60, REPOS_VOTE = 15 * 60 // secondes
  var DUREE_NUIT = 30, REPOS_NUIT = 2 * 60  // secondes ; attente après un refus seulement

  function cmd(s, c) { s.runCommandSilent(c) }
  function dire(s, qui, morceaux) { cmd(s, 'tellraw ' + qui + ' ' + JSON.stringify([''].concat(morceaux))) }
  var SERVEUR = { text: '[Serveur] ', color: 'gold' }
  function joueurs(s) { var l = []; s.players.forEach(p => { l.push(p) }); return l }
  // Une panne d'une fonction ne coupe pas les autres, et n'est écrite qu'une fois dans le journal
  var pannes = {}
  function essayer(nom, f) { if (pannes[nom]) return; try { f() } catch (e) { pannes[nom] = true; console.error('Palma, quotidien : ' + nom + ' arrêté. ' + e) } }

  // ---------- 1. objets au sol ----------
  var purge = 0 // tick du nettoyage annoncé, 0 = aucun
  var cycle = false // nettoyage régulier : annoncé seulement les 10 dernières secondes, et s'il y a quelque chose à supprimer
  var prochain = 0 // tick du prochain nettoyage régulier
  var demande = false // lancé depuis le panel : le résultat va dans son historique
  function objets(s) {
    var l = []
    s.getAllLevels().forEach(m => { m.getEntities(OBJET, e => true).forEach(e => { l.push(e) }) })
    return l
  }
  // Au-dessus de la barre d'objets, jamais dans le chat (demande de Lusty, 2026-12-27)
  function prevenir(s, reste) { cmd(s, 'title @a actionbar ' + JSON.stringify({ text: 'Objets au sol supprimés dans ' + reste + ' s', color: 'yellow' })) }
  function surveillerObjets(s, t) {
    if (prochain === 0) prochain = t + CYCLE * 20
    if (purge === 0) {
      if (t >= prochain - 200) {
        if (objets(s).some(e => e.getAge() >= 1000)) { purge = t + 200; cycle = true; prevenir(s, 10) } // auront 60 s au moment du nettoyage
        else prochain = t + CYCLE * 20
        return
      }
      if (t % 600 !== 0) return
      var n = objets(s).length
      if (n < SEUIL_OBJETS) return
      purge = t + DELAI_OBJETS * 20
      prevenir(s, DELAI_OBJETS)
    } else if (t < purge) {
      prevenir(s, Math.round((purge - t) / 20))
    } else {
      purge = 0
      prochain = t + CYCLE * 20
      var k = 0
      // Âge en ticks : ce qui a été jeté depuis l'annonce reste. Les objets que le jeu garde pour toujours ont un âge négatif.
      objets(s).forEach(e => { if (e.getAge() >= DELAI_OBJETS * 20) { e.discard(); k++ } })
      if (!cycle) console.info(demande ? '[Objets] ' + k : 'Palma, quotidien : ' + k + ' objets au sol supprimés') // [Objets] : lu par le bot (historique.js)
      demande = false; cycle = false
    }
  }
  // /nettoyerobjets : bouton du panel. Même annonce et même délai que le nettoyage automatique, sans attendre le seuil.
  // La réponse est lue par le bot (objets.js) : « lance N délai », « deja S », « vide » ou « panne ».
  function nettoyerObjets(ctx) {
    var s = ctx.source.server, t = s.tickCount, r
    if (pannes['objets au sol']) r = 'panne'
    else if (purge !== 0) r = 'deja ' + Math.max(1, Math.ceil((purge - t) / 20))
    else {
      var n = objets(s).length
      if (n === 0) r = 'vide'
      else { purge = t - t % 20 + DELAI_OBJETS * 20; demande = true; prevenir(s, DELAI_OBJETS); r = 'lance ' + n + ' ' + DELAI_OBJETS }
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
  // Un absent ne peut pas mourir (demande de Lusty, 2026-12-28) : aucun dégât, les monstres l'ignorent, faim et souffle figés. Il reste à sa place, sans passer en spectateur.
  // « Invulnerable » est enregistré avec le joueur : « palma_abri » permet de l'enlever à la connexion si le serveur s'est arrêté net.
  function proteger(p, v) {
    v.garde = true; v.repit = 0; v.vie = Math.max(1, p.getHealth()); v.faim = p.getFoodData().getFoodLevel()
    p.persistentData.putBoolean('palma_abri', true)
    p.setInvulnerable(true)
  }
  function exposer(p, v) {
    v.garde = false; v.repit = 0
    p.setInvulnerable(false)
    p.persistentData.remove('palma_abri')
    p.clearFire()
  }
  function abriter(s, p, v) {
    if (v.repit > 0) { if (--v.repit === 0) exposer(p, v) } // refaire /afk pendant le répit ne le prolonge pas
    else if (v.garde && !v.absent) v.repit = REPIT
    else if (!v.garde && v.absent && v.calme >= IMMOBILE) {
      proteger(p, v)
      dire(s, p.username, [{ text: 'Tu es protégé : rien ne peut te blesser. Avance de ' + RETOUR + ' blocs pour revenir.', color: 'gray', italic: true }])
    }
    if (!v.garde) return
    if (p.getFoodData().getFoodLevel() < v.faim) p.getFoodData().setFoodLevel(v.faim)
    p.setAirSupply(p.getMaxAirSupply())
  }
  function gardeDe(p) { var v = suivis[String(p.getUuid())]; return v && v.garde ? v : null }
  // Ce que « Invulnerable » laisse passer : le vide, /kill et certains mods. Pas de try ici : cancel() s'arrête par une exception.
  EntityEvents.beforeHurt('minecraft:player', event => { if (gardeDe(event.entity)) event.cancel() })
  EntityEvents.death('minecraft:player', event => {
    var v = gardeDe(event.entity)
    if (!v) return
    event.entity.setHealth(v.vie)
    event.cancel()
  })
  function noter(p, oui) { console.info('[Absent] ' + p.username + (oui ? ' oui' : ' non')) } // lu par le bot (historique.js), qui l'annonce sur Discord
  function revenir(s, p, v) {
    noter(p, false)
    v.absent = false; v.calme = 0; v.delai = 0
    if (v.annonce) dire(s, PRESENTS, [{ text: p.username + ' est de retour.', color: 'gray', italic: true }])
    v.annonce = false
  }
  // /afk : absent tout de suite, annoncé à tous. Marcher RETOUR blocs ou refaire /afk pour revenir.
  function afk(ctx) {
    var p = ctx.source.player
    if (!p) return 0
    var s = p.server, v = suivis[String(p.getUuid())]
    if (!v) return 0 // connecté depuis moins d'une seconde
    if (v.absent) { revenir(s, p, v); teindre(s, p, false); return 1 }
    v.absent = true; v.annonce = true; v.delai = 3; v.calme = 0; v.dx = 0; v.dz = 0
    noter(p, true)
    teindre(s, p, true)
    dire(s, PRESENTS, [{ text: p.username + ' est AFK.', color: 'gray', italic: true }])
    return 1
  }
  // Protégé, on ne se bat pas et on ne construit pas : frapper, casser ou poser un bloc fait revenir tout de suite.
  function agit(p) { var v = p ? suivis[String(p.getUuid())] : null; if (v && v.absent) { revenir(p.server, p, v); teindre(p.server, p, false) } }
  EntityEvents.beforeHurt(event => { var a = event.source.actual; if (a && a.isPlayer()) agit(a) })
  BlockEvents.broken(event => { agit(event.player) })
  BlockEvents.placed(event => { agit(event.player) })
  function suivreAbsents(s, l) {
    l.forEach(p => {
      var id = String(p.getUuid()), v = suivis[id]
      // Une ferme ou un bateau déplace le joueur sans qu'il soit là : la position ne compte que s'il marche.
      var marche = p.onGround() && !p.isPassenger() && !p.isInWater()
      var trace = [p.getYaw().toFixed(1), p.getPitch().toFixed(1), String(p.getLastActionTime())].join()
      var x = p.getX(), z = p.getZ()
      if (!v) {
        v = suivis[id] = { trace: trace, x: x, z: z, calme: 0, absent: false, delai: 0, annonce: false, garde: false, repit: 0, dx: 0, dz: 0 }
        if (p.persistentData.contains('palma_abri')) exposer(p, v)
      }
      var px = x - v.x, pz = z - v.z, pas = Math.sqrt(px * px + pz * pz)
      var bouge = trace !== v.trace || (marche && pas > 0.15)
      // Absent, tourner la tête ou faire un petit pas ne suffit pas : on compte les blocs depuis l'endroit où il s'est arrêté.
      // Moins d'un bloc par seconde ne compte pas : un animal qui pousse le joueur ne doit pas lui enlever sa protection.
      if (v.absent && v.delai === 0 && marche && pas > 1) { v.dx += px; v.dz += pz }
      v.trace = trace; v.x = x; v.z = z
      if (v.delai > 0) { v.delai--; bouge = false } // juste après /afk : taper la commande compte comme une activité
      v.calme = bouge ? 0 : v.calme + 1
      if (!v.absent && v.calme >= ABSENT) { v.absent = true; v.dx = 0; v.dz = 0; noter(p, true) }
      else if (v.absent && v.dx * v.dx + v.dz * v.dz >= RETOUR * RETOUR) revenir(s, p, v)
      abriter(s, p, v)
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

  // ---------- 5. vote pour passer la nuit ----------
  // /votejour (demande de Lusty, 2027-01-02) : à la place du lit. La majorité des réponses décide ; sans réponse, on ne compte pas.
  var nuit = null, prochaineNuit = 0
  function heureDuJour(s) { return Number(s.overworld().getDayTime()) % 24000 }
  function faitNuit(s) { var h = heureDuJour(s); return h >= 12542 && h < 23460 } // les heures où le jeu laisse dormir
  function passerLaNuit(s) {
    cmd(s, 'time add ' + (24000 - heureDuJour(s)))
    if (s.overworld().isRaining()) cmd(s, 'weather clear') // comme après un lit
    var S = Java.loadClass(MC + 'stats.Stats')
    joueurs(s).forEach(p => { p.resetStat(S.CUSTOM.get(S.TIME_SINCE_REST)) }) // sinon les phantoms viennent à qui ne dort jamais
  }
  function depouillerNuit(s, t) {
    if (!nuit) return
    if (!faitNuit(s)) { nuit = null; return } // des joueurs ont dormi, ou le jour s'est levé
    var l = votants(s), oui = l.filter(n => nuit.voix[n] === 'oui').length, non = l.filter(n => nuit.voix[n] === 'non').length, reste = l.length - oui - non
    var fini = t >= nuit.fin
    if (oui > non + reste || (fini && oui > non)) {
      nuit = null
      passerLaNuit(s)
      dire(s, '@a', [SERVEUR, { text: 'Vote accepté (' + oui + ' oui, ' + non + ' non) : le jour se lève.', color: 'green' }])
    } else if (fini || non >= oui + reste) {
      nuit = null; prochaineNuit = t + REPOS_NUIT * 20
      dire(s, '@a', [SERVEUR, { text: 'Vote refusé (' + oui + ' oui, ' + non + ' non) : la nuit continue.', color: 'yellow' }])
    }
  }
  function voterNuit(ctx, choix) {
    var p = ctx.source.player, s = ctx.source.server, t = s.tickCount, nom = p ? String(p.username) : 'Un admin' // sans joueur : bouton du panel, qui propose sans voter
    if (!p && nuit) { ctx.source.sendSystemMessage(Text.of('Un vote est déjà en cours.')); return 0 }
    if (!nuit) {
      var refus = choix === 'non' ? 'Aucun vote en cours.' : votants(s).length === 0 ? 'Aucun joueur présent pour voter.' : !faitNuit(s) ? 'Il ne fait pas encore nuit.' : t < prochaineNuit ? 'Prochain vote possible dans ' + Math.ceil((prochaineNuit - t) / 20) + ' s.' : null
      if (refus) { ctx.source.sendSystemMessage(Text.of(refus).gray()); return 0 }
      nuit = { voix: {}, fin: t + DUREE_NUIT * 20 }
      var bouton = (texte, couleur, c) => ({ text: texte, color: couleur, bold: true, clickEvent: { action: 'run_command', value: '/votejour ' + c }, hoverEvent: { action: 'show_text', contents: 'Cliquer pour voter ' + c } })
      if (!p || votants(s).length > 1) dire(s, '@a', [SERVEUR, { text: nom + ' propose de passer la nuit. ', color: 'yellow' }, bouton('[Oui]', 'green', 'oui'), ' ', bouton('[Non]', 'red', 'non'), { text: '\nLa majorité des réponses décide, en ' + DUREE_NUIT + ' secondes.', color: 'gray' }])
    }
    if (!p) { ctx.source.sendSystemMessage(Text.of('Vote lancé, ' + DUREE_NUIT + ' secondes pour répondre.')); return 1 }
    if (nuit.voix[nom] === choix) return 1
    nuit.voix[nom] = choix // on peut changer d'avis jusqu'à la fin
    if (votants(s).length > 1) dire(s, '@a', [SERVEUR, { text: nom + ' a voté ' + choix + '.', color: choix === 'oui' ? 'green' : 'red' }])
    depouillerNuit(s, t)
    return 1
  }
  ServerEvents.commandRegistry(event => {
    var C = event.commands
    event.register(C.literal('nettoyerobjets').requires(s => s.hasPermission(2)).executes(ctx => nettoyerObjets(ctx)))
    event.register(C.literal('afk').executes(ctx => afk(ctx)))
    event.register(C.literal('voteredemarrage').executes(ctx => voter(ctx, 'oui'))
      .then(C.literal('oui').executes(ctx => voter(ctx, 'oui')))
      .then(C.literal('non').executes(ctx => voter(ctx, 'non'))))
    ;['votejour', 'voteday'].forEach(nom => {
      event.register(C.literal(nom).executes(ctx => voterNuit(ctx, 'oui'))
        .then(C.literal('oui').executes(ctx => voterNuit(ctx, 'oui')))
        .then(C.literal('non').executes(ctx => voterNuit(ctx, 'non'))))
    })
  })

  PlayerEvents.loggedOut(event => { var v = gardeDe(event.player); if (v) exposer(event.player, v); delete suivis[String(event.player.getUuid())] })
  ServerEvents.tick(event => {
    var s = event.server, t = s.tickCount
    if (t % 20 !== 0) return
    essayer('objets au sol', () => { surveillerObjets(s, t) })
    essayer('absents', () => { suivreAbsents(s, joueurs(s)) })
    essayer('vote', () => { depouiller(s, t) })
    essayer('vote de la nuit', () => { depouillerNuit(s, t) })
  })
})()
