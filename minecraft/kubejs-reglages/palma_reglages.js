// Ajouts de Lusty au pack Palma (hors du pack : remis en place par maj-palma.sh après chaque mise à jour).
// Liste des joueurs (Tab) : joueurs groupés par équipe, une couleur différente par équipe, en-tête avec son équipe et le Discord.
// Les morts au-dessus des joueurs : objectif « morts » en below_name (réglage du monde, pas ici).
// Le pack crée une équipe de scores « palma_<joueur> » par joueur et y remet le joueur à chaque changement (nom, couleur, équipe).
// On la lit sans la modifier, et on place le joueur dans une copie « pr_<équipe>_<joueur> » : c'est ce nom qui trie la liste.
(function () {
  var MC = 'net.minecraft.'
  var PListe = Java.loadClass(MC + 'network.protocol.game.ClientboundTabListPacket')
  var FTB = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI')

  var DISCORD = 'discord.gg/J8RusaXqdd'
  var COULEURS = ['aqua', 'green', 'light_purple', 'yellow', 'red', 'blue', 'gold', 'dark_aqua', 'dark_green', 'dark_purple']
  var vus = {} // ce que chaque joueur voit déjà : on n'envoie que ce qui change
  var enErreur = false, quetesEnErreur = false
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

  // Mode /admin (mod palma-serveur) : « [Admin] » en rouge à la place de l'équipe, dans le chat et en haut de la liste
  var Admin = null
  try { Admin = Java.loadClass('be.lusty.palma.PalmaServeur') } catch (e) { console.warn('Palma, réglages : /admin absent. ' + e) }
  function enAdmin(p) { return Admin !== null && Admin.estAdmin(p.getUuid()) === true }

  // ---------- noms et tri de la liste ----------
  function ranger(serveur, p) {
    var sb = serveur.getScoreboard()
    var t = sb.getPlayersTeam(String(p.username))
    if (t === null) return
    var id = String(p.getUuid()).replace(/-/g, ''), admin = enAdmin(p), nom = String(t.getName())
    if (nom.indexOf('palma_') !== 0) {
      if (nom.indexOf('pr_') !== 0 || (nom.indexOf('pr_0admin_') === 0) === admin) return // déjà rangé
      t = sb.getPlayerTeam('palma_' + id.substring(0, 16)) // /admin vient de changer : on repart de l'équipe du pack
      if (t === null) return
    }
    if (admin) {
      var a = 'pr_0admin_' + id.substring(0, 12)
      cmd(serveur, 'team add ' + a)
      cmd(serveur, 'team modify ' + a + ' color ' + String(t.getColor().getName()))
      cmd(serveur, 'team modify ' + a + ' prefix ' + JSON.stringify({ text: '[Admin] ', color: 'red', bold: true }))
      cmd(serveur, 'team join ' + a + ' ' + p.username)
      return
    }
    var g = groupe(p)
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

  // ---------- en-tête et bas de la liste ----------
  function enTete(serveur, p, v, g, couleurG, n) {
    var fete = lire(serveur, 'palma_fete') // écrit par palma_noel.js, vide hors saison
    if (!fete.titre) fete = null
    var haut = !fete ? [['\n✦ ', 'gold'], ['Palma', 'yellow', true], [' ✦\n', 'gold']]
      : fete.noel ? [['\n❄ ', 'aqua'], ['✦ ', 'red'], ['Palma', 'white', true], [' ✦', 'green'], [' ❄\n', 'aqua'], [fete.titre + ' !\n', 'red', true], [fete.detail + '\n', 'white']]
      : [['\n✦ ', 'light_purple'], ['✦ ', 'aqua'], ['Palma', 'gold', true], [' ✦', 'aqua'], [' ✦\n', 'light_purple'], [fete.titre + ' !\n', 'yellow', true], [fete.detail + '\n', 'white']]
    if (g) haut.push([g.nom + '\n', couleurG])
    var bas = [['\n' + n + '/' + serveur.getMaxPlayers(), 'green'], ['  •  ', 'dark_gray'], ['palma.gldigital.be', 'aqua'], ['\nDiscord : ', 'gray'], [DISCORD + '\n', 'blue']]
    var cle = JSON.stringify([haut, bas])
    if (v.liste === cle) return
    envoyer(p, new PListe(texte(haut), texte(bas)))
    v.liste = cle
  }

  // ---------- quêtes finies ----------
  // Écrites dans le journal : le bot les lit, ajoute le titre, les annonce en jeu et sur Discord (historique.js).
  var faites = null
  function suivreQuetes(serveur) {
    var livre = Java.loadClass('dev.ftb.mods.ftbquests.quest.ServerQuestFile').INSTANCE
    if (!livre) return
    var Objet = Java.loadClass('dev.ftb.mods.ftbquests.quest.QuestObjectBase')
    var quetes = [], equipes = 0, premier = faites === null
    livre.forAllQuests(q => { quetes.push(q) })
    if (premier) faites = {}
    livre.getAllTeamData().forEach(t => {
      var id = String(t.getTeamId()), avant = faites[id], apres = {}, neuves = []
      equipes++
      for (var i = 0; i < quetes.length; i++) if (t.isCompleted(quetes[i])) { var code = String(Objet.getCodeString(quetes[i])); apres[code] = true; if (avant && !avant[code]) neuves.push(code) }
      faites[id] = apres
      if (neuves.length === 0 || neuves.length > 8) return // beaucoup d'un coup = progression recopiée en rejoignant une équipe
      var noms = []
      serveur.players.forEach(p => { var o = FTB.api().getManager().getTeamForPlayer(p); if (o.isPresent() && String(o.get().getId()) === id) noms.push(String(p.username)) })
      neuves.forEach(c => { console.info('[Quete] ' + JSON.stringify({ e: id, q: c, j: noms })) })
    })
    if (premier) console.info('Palma, réglages : suivi de ' + quetes.length + ' quêtes, ' + equipes + ' équipes')
  }

  function passer(serveur, joueurs) {
    joueurs.forEach(p => {
      var id = String(p.getUuid())
      if (!vus[id]) vus[id] = { liste: null }
      ranger(serveur, p)
      var g = groupe(p), c = 'gray'
      if (g) {
        var t = serveur.getScoreboard().getPlayersTeam(String(p.username))
        var pre = t === null ? null : t.getPlayerPrefix()
        if (pre !== null && String(pre.getString()).indexOf('[AFK] ') === 0 && pre.getSiblings().size() > 1) pre = pre.getSiblings().get(1) // posé par palma_quotidien.js
        var s = pre === null ? null : pre.getStyle().getColor()
        c = s === null ? couleur(serveur, g, null) : String(s.serialize())
      }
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
    if (t % 40 === 0 && !quetesEnErreur) try { suivreQuetes(event.server) } catch (e) { quetesEnErreur = true; console.error('Palma, réglages : suivi des quêtes arrêté. ' + e) }
  })
  // Commandes tapées en jeu par un op : pour l'historique du panel. Jamais les messages privés ni les commandes de tous les jours.
  var IGNOREES = ['msg', 'tell', 'w', 'r', 'reply', 'me', 'teammsg', 'tm', 'trigger', 'home', 'sethome', 'delhome', 'back', 'spawn', 'tpa', 'tpahere', 'tpaccept', 'tpdeny', 'rtp', 'afk', 'tchat', 'admin', 'help', 'list']
  var commandeEnErreur = false
  ServerEvents.command(event => {
    try {
      var j = event.parseResults.getContext().getSource().getPlayer()
      if (!j || !j.server.getPlayerList().isOp(j.getGameProfile())) return // op, en mode admin ou non
      var t = String(event.input).replace(/^\//, ''), mots = t.split(' ')
      if (IGNOREES.indexOf(mots[0].replace(/^.*:/, '')) >= 0 || (mots[0] === 'palma' && mots[1] !== 'admin')) return
      console.info('[Admin] ' + j.username + ' /' + t)
    } catch (e) { if (!commandeEnErreur) { commandeEnErreur = true; console.error('Palma, réglages : commandes non notées. ' + e) } }
  })
  // « !lier CODE » (compte Discord du panel) : lu par le bot dans le journal, jamais affiché dans le chat
  PlayerEvents.chat(event => {
    var t = String(event.message).trim()
    if (!/^!lier\b/i.test(t)) return
    console.info('[Lier] ' + event.player.username + ' ' + t.replace(/\D/g, '').substring(0, 6))
    event.cancel()
  })
  PlayerEvents.loggedIn(event => { delete vus[String(event.player.getUuid())] })
  PlayerEvents.loggedOut(event => { delete vus[String(event.player.getUuid())] })
})()
