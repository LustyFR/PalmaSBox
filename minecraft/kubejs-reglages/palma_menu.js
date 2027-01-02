// /palma seul : menu à cliquer avec toutes les commandes des joueurs (demande de Lusty, 2027-01-02). Avant : une liste de texte (palma_ile.js, du pack).
// En mode /admin : seulement les commandes des admins. Sinon : seulement celles des joueurs, et l'entrée du mode admin pour un op.
// Rien à installer chez les joueurs. Une commande que le joueur n'a pas le droit d'utiliser n'apparaît pas.
// Le nom du fichier compte : lu après palma_ile.js, son /palma remplace celui du pack. Les /palma <mot> restent ceux du pack.
(function () {
  var occupe = {} // un clic à la fois par joueur
  // [colonne, ligne, objet, titre, explication, commande, commande au clic droit]. « @… » : ouvre une liste de joueurs.
  var MENU = [
    [1, 0, 'minecraft:compass', 'Spawn', 'Retourner au point de départ', 'spawn'],
    [2, 0, 'minecraft:red_bed', 'Maison', 'Clic gauche : y aller\nClic droit : enregistrer ta maison ici', 'home', 'sethome'],
    [3, 0, 'minecraft:recovery_compass', 'Retour en arrière', 'Revenir où tu étais avant ta mort ou ta téléportation', 'back'],
    [4, 0, 'minecraft:ender_pearl', 'Téléportation au hasard', 'Partir explorer un endroit inconnu', 'rtp'],
    [5, 0, 'minecraft:player_head', 'Rejoindre un joueur', 'Lui envoyer une demande de téléportation', '@tpa'],
    [6, 0, 'minecraft:jungle_sapling', 'Île de Palma', 'Clic gauche : aller sur l\'île\nClic droit : revenir d\'où tu viens', 'palma ile', 'palma retour'],
    [7, 0, 'minecraft:iron_pickaxe', 'Mine', 'Aller à la mine', 'palma mine'],

    [1, 1, 'minecraft:gold_ingot', 'Mes Palmes', 'Voir ton solde', 'palma solde'],
    [2, 1, 'minecraft:gold_nugget', 'Envoyer des Palmes', 'Choisir un joueur, puis écrire le montant', '@payer'],
    [3, 1, 'minecraft:golden_helmet', 'Classement', 'Les meilleurs joueurs', 'palma classement'],
    [4, 1, 'minecraft:chest', 'Quête communautaire', 'Où en est la quête de la semaine', 'palma communaute'],
    [5, 1, 'minecraft:book', 'Album', 'Ouvrir ton album', 'palma album'],
    [6, 1, 'minecraft:spyglass', 'Joueurs', 'Qui est là', 'palma joueurs'],
    [7, 1, 'minecraft:sunflower', 'Météo', 'Le temps qu\'il fait et qu\'il va faire', 'palma meteo'],

    [2, 2, 'minecraft:clock', 'Passer la nuit', 'Lancer un vote, ou voter oui\nClic droit : voter non', 'votejour oui', 'votejour non'],
    [3, 2, 'minecraft:bell', 'Redémarrer le serveur', 'Lancer un vote, ou voter oui : il faut l\'accord de tous\nClic droit : voter non', 'voteredemarrage oui', 'voteredemarrage non'],
    [5, 2, 'minecraft:white_bed', 'Absent', 'Dire que tu es AFK. Bouge pour revenir', 'afk'],
    [6, 2, 'minecraft:name_tag', 'Discord', 'Le lien du Discord', 'palma discord'],

    [1, 3, 'minecraft:writable_book', 'Messages du tchat', 'Choisir ce que tu vois dans le tchat', 'tchat'],
    [2, 3, 'minecraft:cyan_dye', 'Couleur', 'La couleur de ton pseudo et de ton équipe', 'palma couleur'],
    [3, 3, 'minecraft:globe_banner_pattern', 'Langue', 'La langue des textes de Palma', 'palma langue'],
    [4, 3, 'minecraft:bundle', 'Inventaire', 'Passer de l\'inventaire Palma à celui de Minecraft', 'palma inventaire'],
    [5, 3, 'minecraft:music_disc_cat', 'Musique', 'Couper ou remettre la musique', 'palma musique'],
    [6, 3, 'minecraft:firework_rocket', 'Farces', 'Couper ou remettre les farces', 'palma farces'],
    [7, 3, 'minecraft:command_block', 'Mode admin', 'Spectateur et invisible. Refaire pour arrêter', 'admin']
  ]

  // « JOUEUR » est remplacé par le joueur choisi. « ? » au début : la commande est proposée dans le tchat, à compléter.
  var MENU_ADMIN = [
    [1, 0, 'minecraft:ender_pearl', 'Aller vers un joueur', 'Te téléporter sur lui', 'tp @s JOUEUR'],
    [2, 0, 'minecraft:lead', 'Amener un joueur', 'Le téléporter sur toi', 'tp JOUEUR @s'],
    [3, 0, 'minecraft:golden_apple', 'Soigner un joueur', 'Rendre la vie et la faim', 'effect give JOUEUR minecraft:instant_health 1 10', null, 'effect give JOUEUR minecraft:saturation 1 20'],
    [4, 0, 'minecraft:chest', 'Donner un objet', 'Choisir un joueur, puis écrire l\'objet', '?give JOUEUR '],
    [5, 0, 'minecraft:experience_bottle', 'Donner des niveaux', 'Choisir un joueur, puis écrire le nombre', '?xp add JOUEUR '],
    [6, 0, 'minecraft:gold_ingot', 'Donner des Palmes', 'Écrire le montant, puis le joueur', '?palma admin give money '],
    [7, 0, 'minecraft:iron_door', 'Expulser un joueur', 'Choisir un joueur, puis écrire la raison', '?kick JOUEUR '],

    [1, 1, 'minecraft:sunflower', 'Matin', 'Mettre le matin', 'time set day'],
    [2, 1, 'minecraft:clock', 'Nuit', 'Mettre la nuit', 'time set night'],
    [3, 1, 'minecraft:dandelion', 'Beau temps', 'Arrêter la pluie', 'weather clear'],
    [4, 1, 'minecraft:water_bucket', 'Pluie', 'Faire pleuvoir', 'weather rain'],
    [5, 1, 'minecraft:lightning_rod', 'Orage', 'Lancer un orage', 'weather thunder'],
    [6, 1, 'minecraft:hopper', 'Nettoyer les objets au sol', 'Supprimés après le compte à rebours', 'nettoyerobjets'],
    [7, 1, 'minecraft:emerald', 'Renouveler la boutique', 'Changer les articles du jour pour tout le monde', 'palma admin reload shop'],

    [3, 2, 'minecraft:goat_horn', 'Écrire à tous', 'Un message au nom du serveur', '?say '],
    [4, 2, 'minecraft:barrier', 'Quitter le mode admin', 'Redevenir un joueur normal', 'admin'],
    [5, 2, 'minecraft:golden_carrot', 'Vision nocturne', 'Pendant 10 minutes', 'effect give @s minecraft:night_vision 600 0 true']
  ]

  // Le joueur a-t-il cette commande ? Parcourt les mots fixes de la commande, avec ses droits à lui.
  function estAdmin(j) { try { return Java.loadClass('be.lusty.palma.PalmaServeur').estAdmin(j.getUuid()) === true } catch (e) { return false } }
  function permise(p, commande) {
    var n = p.server.getCommands().getDispatcher().getRoot(), source = p.createCommandSourceStack()
    return commande.split(' ').every(mot => { n = n.getChild(mot); return n !== null && n !== undefined && n.canUse(source) })
  }
  function lancer(p, commande) { p.server.getCommands().performPrefixedCommand(p.createCommandSourceStack(), commande) } // avec ses droits et sa réponse dans le tchat
  // Le menu est fermé avant d'agir : KubeJS met l'inventaire du joueur de côté tant qu'il est ouvert
  function ensuite(p, action) {
    var id = String(p.getUuid())
    if (occupe[id]) return
    occupe[id] = true
    p.closeMenu()
    p.server.scheduleInTicks(3, () => {
      delete occupe[id]
      if (!p.isAlive() || p.hasDisconnected()) return
      try { action() } catch (e) { console.error('Palma, menu : ' + e) }
    })
  }
  function bouton(p, gui, x, y, objet, titre, aide, gauche, droite) {
    var c = gui.getSlot(x, y)
    c.setItem(objet.withCustomName(Text.of(titre).gold().italic(false)).withLore(aide.split('\n').map(l => Text.of(l).gray().italic(false))))
    c.setLeftClicked(e => { ensuite(p, gauche) })
    c.setRightClicked(e => { ensuite(p, droite || gauche) })
  }
  function autres(p) { var l = []; p.server.players.forEach(j => { if (String(j.getUuid()) !== String(p.getUuid()) && (estAdmin(p) || !estAdmin(j))) l.push(String(j.username)) }); return l.sort() } // un joueur en mode /admin est invisible, ici aussi
  function choisir(p, titre, action) {
    var l = autres(p).slice(0, 45)
    if (l.length === 0) { p.tell(Text.of('Aucun autre joueur connecté.').gray()); return }
    p.openChestGUI(Text.of(titre), Math.ceil(l.length / 9), gui => {
      l.forEach((nom, i) => { bouton(p, gui, i % 9, Math.floor(i / 9), Item.of('minecraft:player_head'), nom, 'Cliquer pour choisir', () => { action(nom) }) })
    })
  }
  // Propose une commande à compléter : un clic l'écrit dans le tchat, Entrée l'envoie
  function proposer(p, commande) {
    p.server.runCommandSilent('tellraw ' + p.username + ' ' + JSON.stringify(['', { text: '[Palma] ', color: 'gold' }, { text: '[Cliquer pour compléter : /' + commande + '…]', color: 'green', bold: true, clickEvent: { action: 'suggest_command', value: '/' + commande } }]))
  }
  var LISTES = {
    '@tpa': { commande: 'tpa', ouvrir: p => choisir(p, 'Rejoindre qui ?', nom => { lancer(p, 'tpa ' + nom) }) },
    '@payer': { commande: 'palma payer', ouvrir: p => choisir(p, 'Envoyer des Palmes à qui ?', nom => { proposer(p, 'palma payer ' + nom + ' ') }) }
  }
  function menuAdmin(p) {
    p.openChestGUI(Text.of('Palma, mode admin'), 3, gui => {
      MENU_ADMIN.forEach(m => {
        var ecrire = m[5].charAt(0) === '?', commande = ecrire ? m[5].substring(1) : m[5]
        if (!permise(p, commande.split(' ')[0])) return
        var faire = nom => {
          if (!estAdmin(p)) return // sorti du mode admin entre-temps
          var c = commande.replace('JOUEUR', nom)
          if (ecrire) proposer(p, c); else lancer(p, c)
          if (m[7]) lancer(p, m[7].replace('JOUEUR', nom))
        }
        bouton(p, gui, m[0], m[1], Item.of(m[2]), m[3], m[4], () => { if (commande.indexOf('JOUEUR') >= 0) choisir(p, m[3], faire); else faire('') })
      })
    })
  }
  function menu(p) {
    if (estAdmin(p)) { menuAdmin(p); return }
    p.openChestGUI(Text.of('Palma'), 4, gui => {
      MENU.forEach(m => {
        var liste = LISTES[m[5]]
        if (!permise(p, liste ? liste.commande : m[5])) return
        bouton(p, gui, m[0], m[1], Item.of(m[2]), m[3], m[4], () => { if (liste) liste.ouvrir(p); else lancer(p, m[5]) }, m[6] ? () => { lancer(p, m[6]) } : null)
      })
    })
  }
  ServerEvents.commandRegistry(event => {
    event.register(event.commands.literal('palma').executes(ctx => { var p = ctx.source.player; if (!p) return 0; menu(p); return 1 }))
  })
  PlayerEvents.loggedOut(event => { delete occupe[String(event.player.getUuid())] })
})()
