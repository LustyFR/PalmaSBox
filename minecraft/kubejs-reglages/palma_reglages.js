// Ajouts de Lusty au pack Palma (hors du pack : remis en place par maj-palma.sh après chaque mise à jour).
//  1. Tableau à droite : vie des membres et alliés connectés de SON équipe FTB. Chacun a le sien. /tableau pour le masquer.
//  2. Liste des joueurs (Tab) : joueurs groupés par équipe, une couleur différente par équipe, en-tête avec son équipe.
// Les morts au-dessus des joueurs : objectif « morts » en below_name (réglage du monde, pas ici).
// Le pack crée une équipe de scores « palma_<joueur> » par joueur et y remet le joueur à chaque changement (nom, couleur, équipe).
// On la lit sans la modifier, et on place le joueur dans une copie « pr_<équipe>_<joueur> » : c'est ce nom qui trie la liste.
(function () {
  var MC = 'net.minecraft.'
  var Objectif = Java.loadClass(MC + 'world.scores.Objective')
  var Critere = Java.loadClass(MC + 'world.scores.criteria.ObjectiveCriteria')
  var Rendu = Java.loadClass(MC + 'world.scores.criteria.ObjectiveCriteria$RenderType')
  var Place = Java.loadClass(MC + 'world.scores.DisplaySlot')
  var Fixe = Java.loadClass(MC + 'network.chat.numbers.FixedFormat')
  var PObjectif = Java.loadClass(MC + 'network.protocol.game.ClientboundSetObjectivePacket')
  var PPlace = Java.loadClass(MC + 'network.protocol.game.ClientboundSetDisplayObjectivePacket')
  var PScore = Java.loadClass(MC + 'network.protocol.game.ClientboundSetScorePacket')
  var PRetrait = Java.loadClass(MC + 'network.protocol.game.ClientboundResetScorePacket')
  var PListe = Java.loadClass(MC + 'network.protocol.game.ClientboundTabListPacket')
  var Optionnel = Java.loadClass('java.util.Optional')
  var FTB = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')
  var Rang = Java.loadClass('dev.ftb.mods.ftbteams.api.TeamRank')

  var NOM = 'pr_vie'
  var COULEURS = ['aqua', 'green', 'light_purple', 'yellow', 'red', 'blue', 'gold', 'dark_aqua', 'dark_green', 'dark_purple']
  var vus = {} // ce que chaque joueur voit déjà : on n'envoie que ce qui change
  var enErreur = false
  function envoyer(p, paquet) { p.connection.send(paquet) }

  function lire(serveur, cle) { try { return JSON.parse(String(serveur.persistentData.getString(cle)) || '{}') } catch (e) { return {} } }
  function ecrire(serveur, cle, v) { serveur.persistentData.putString(cle, JSON.stringify(v)) }
  function texte(morceaux) { var t = Text.of(''); morceaux.forEach(m => { var x = Text.of(m[0]).color(m[1]); if (m[2]) x = x.bold(); t = t.append(x) }); return t }
  function cmd(serveur, c) { serveur.runCommandSilent(c) }

  function groupe(p) { // vraie équipe FTB du joueur, ou null
    var o = FTB.api().getManager().getTeamForPlayer(p)
    if (!o.isPresent() || !o.get().isPartyTeam()) return null
    var e = o.get()
    var nom = String(e.getName().getString())
    return { id: String(e.getId()), nom: nom.length > 16 ? nom.substring(0, 15) + '…' : nom, e: e }
  }
  // Couleur de l'équipe : celle choisie avec /palma couleur equipe, sinon une couleur libre (le pack met « gold » à tout le monde par défaut).
  function couleur(serveur, g, choisie) {
    if (choisie && choisie !== 'gold') return choisie
    var c = lire(serveur, 'reglages_couleurs')
    if (!c[g.id]) {
      var prises = Object.keys(c).map(k => c[k])
      var libres = COULEURS.filter(x => prises.indexOf(x) < 0)
      c[g.id] = libres.length > 0 ? libres[0] : COULEURS[prises.length % COULEURS.length]
      ecrire(serveur, 'reglages_couleurs', c)
    }
    return c[g.id]
  }

  // ---------- noms et tri de la liste ----------
  function ranger(serveur, p) {
    var sb = serveur.getScoreboard()
    var t = sb.getPlayersTeam(String(p.username))
    if (t === null || String(t.getName()).indexOf('palma_') !== 0) return // déjà rangé
    var g = groupe(p)
    var id = String(p.getUuid()).replace(/-/g, '')
    var n = 'pr_' + (g ? '1' + g.id.substring(0, 8) : '2') + '_' + id.substring(0, 12)
    var style = t.getPlayerPrefix().getStyle().getColor()
    cmd(serveur, 'team add ' + n)
    cmd(serveur, 'team modify ' + n + ' color ' + String(t.getColor().getName()))
    cmd(serveur, 'team modify ' + n + ' prefix ' + JSON.stringify(g ? { text: '[' + g.nom + '] ', color: couleur(serveur, g, style === null ? null : String(style.serialize())) } : { text: '' }))
    cmd(serveur, 'team join ' + n + ' ' + p.username)
  }
  function menage(serveur) {
    var vides = []
    serveur.getScoreboard().getPlayerTeams().forEach(t => { if (String(t.getName()).indexOf('pr_') === 0 && t.getPlayers().isEmpty()) vides.push(String(t.getName())) })
    vides.forEach(n => { cmd(serveur, 'team remove ' + n) })
  }

  // ---------- tableau ----------
  function coeurs(q) {
    if (!q.isAlive()) return [['☠', 'dark_gray']]
    var v = Math.ceil(Number(q.getHealth())), m = Math.max(1, Number(q.getMaxHealth())), a = Math.ceil(Number(q.getAbsorptionAmount()))
    var l = [[String(v / 2) + ' ❤', v / m > 0.6 ? 'green' : v / m > 0.3 ? 'yellow' : 'red']]
    if (a > 0) l.push([' +' + (a / 2), 'gold'])
    return l
  }
  function objectif(serveur, titre) { return new Objectif(serveur.getScoreboard(), NOM, Critere.DUMMY, titre, Rendu.INTEGER, false, null) }
  function fermer(serveur, p, v) {
    if (v.titre) envoyer(p, new PObjectif(objectif(serveur, Text.of('')), 1))
    v.titre = null; v.lignes = {}
  }
  function tableau(serveur, p, joueurs, v, g, couleurG) {
    var rangs = g.e.getPlayersByRank(Rang.ALLY)
    var total = 0, la = 0, lignes = {}
    var membres = {}
    rangs.forEach((u, r) => { membres[String(u)] = r.isMemberOrBetter(); if (r.isMemberOrBetter()) total++ })
    joueurs.forEach(q => {
      var m = membres[String(q.getUuid())]
      if (m === undefined) return
      if (m) la++
      lignes[String(q.username)] = { score: (m ? 1000 : 0) + (q.isAlive() ? Math.ceil(Number(q.getHealth())) : 0), nom: [[String(q.username), m ? 'white' : 'gray']], vie: coeurs(q) }
    })
    var titre = [['❤ ', 'red'], [g.nom, couleurG, true], [' ' + la + '/' + total, 'gray']]
    var cle = JSON.stringify(titre)
    if (v.titre !== cle) {
      var o = objectif(serveur, texte(titre))
      envoyer(p, new PObjectif(o, v.titre ? 2 : 0))
      if (!v.titre) envoyer(p, new PPlace(Place.SIDEBAR, o))
      v.titre = cle
    }
    Object.keys(v.lignes).forEach(n => { if (!lignes[n]) { envoyer(p, new PRetrait(n, NOM)); delete v.lignes[n] } })
    Object.keys(lignes).forEach(n => {
      var l = lignes[n], c = JSON.stringify(l)
      if (v.lignes[n] === c) return
      envoyer(p, new PScore(n, NOM, l.score, Optionnel.of(texte(l.nom)), Optionnel.of(new Fixe(texte(l.vie)))))
      v.lignes[n] = c
    })
  }
  function enTete(serveur, p, v, g, couleurG, n) {
    var haut = [['\n✦ ', 'gold'], ['Palma', 'yellow', true], [' ✦\n', 'gold']]
    if (g) haut.push([g.nom + '\n', couleurG])
    var bas = [['\n' + n + '/' + serveur.getMaxPlayers(), 'green'], ['  •  ', 'dark_gray'], ['mc.gldigital.be\n', 'aqua']]
    var cle = JSON.stringify([haut, bas])
    if (v.liste === cle) return
    envoyer(p, new PListe(texte(haut), texte(bas)))
    v.liste = cle
  }

  function passer(serveur, joueurs) {
    var masques = lire(serveur, 'reglages_masques')
    joueurs.forEach(p => {
      var id = String(p.getUuid())
      if (!vus[id]) vus[id] = { titre: null, lignes: {}, liste: null }
      ranger(serveur, p)
      var g = groupe(p), c = 'gray'
      if (g) {
        var t = serveur.getScoreboard().getPlayersTeam(String(p.username))
        var s = t === null ? null : t.getPlayerPrefix().getStyle().getColor()
        c = s === null ? couleur(serveur, g, null) : String(s.serialize())
      }
      if (g && !masques[id]) tableau(serveur, p, joueurs, vus[id], g, c); else fermer(serveur, p, vus[id])
      enTete(serveur, p, vus[id], g, c, joueurs.length)
    })
  }

  ServerEvents.tick(event => {
    var t = event.server.tickCount
    if (t % 10 !== 0) return
    try {
      var l = []
      event.server.players.forEach(p => { l.push(p) })
      passer(event.server, l)
      if (t % 1200 === 0) menage(event.server)
    } catch (e) { if (!enErreur) { enErreur = true; console.error('Palma, réglages : ' + e) } } // une seule fois, pour ne pas remplir le journal
  })
  PlayerEvents.loggedIn(event => { delete vus[String(event.player.getUuid())] })
  PlayerEvents.loggedOut(event => { delete vus[String(event.player.getUuid())] })
  ServerEvents.commandRegistry(event => {
    event.register(event.commands.literal('tableau').executes(ctx => {
      var p = ctx.source.player
      if (!p) return 0
      var m = lire(p.server, 'reglages_masques'), id = String(p.getUuid())
      if (m[id]) delete m[id]; else m[id] = 1
      ecrire(p.server, 'reglages_masques', m)
      p.tell(m[id] ? '§6[Palma]§r Tableau de l\'équipe masqué. /tableau pour le remettre.' : '§6[Palma]§r Tableau de l\'équipe affiché.')
      return 1
    }))
  })
})()
