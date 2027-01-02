// /palma seul : menu à cliquer avec toutes les commandes des joueurs (demande de Lusty, 2027-01-02). Avant : une liste de texte (palma_ile.js, du pack).
// En mode /admin : seulement les commandes des admins. Sinon : seulement celles des joueurs, et l'entrée du mode admin pour un op.
// Raccourci : Maj + F, détecté par le mod serveur (Menus.java). Rien à installer chez les joueurs. Une commande que le joueur n'a pas le droit d'utiliser n'apparaît pas.
// Le nom du fichier compte : lu après palma_ile.js, son /palma remplace celui du pack. Les /palma <mot> restent ceux du pack.
(function () {
  var occupe = {} // un clic à la fois par joueur
  // Décor du pack : image « PALMA » de la police palma:gui (celle de la table Palma), déjà chez tous les joueurs. 5 rangées de 9 cases, sans case en haut à l'avant-dernière place.
  var DECOR = { text: '\uF801\uE008', font: 'palma:gui', color: 'white' }, RANGEES = 5
  // [colonne, ligne, objet, titre, explication, commande, commande au clic droit]. « @… » : ouvre un autre menu (MENUS plus bas).
  // Les attentes écrites ici sont celles de config/ftbessentials.snbt et config/palma.json : à changer ensemble.
  var MENU = [
    // Se déplacer
    [0, 0, 'minecraft:compass', 'Spawn', 'Retourner au point de départ\nAttente : 10 s', 'spawn'],
    [1, 0, 'minecraft:red_bed', 'Mes maisons', 'Y aller, en ajouter ou en supprimer\nAttente : 10 s', '@maisons'],
    [2, 0, 'minecraft:iron_pickaxe', 'Monde minage', 'Y aller, ou en revenir\nAttente : 1 min', 'palma mine'],
    [3, 0, 'minecraft:jungle_sapling', 'Île de Palma', 'Clic gauche : aller sur l\'île\nClic droit : revenir d\'où tu viens\nAttente : 1 min', 'palma ile', 'palma retour'],
    [4, 0, 'minecraft:ender_pearl', 'Téléportation au hasard', 'Partir au hasard, à 5 000 blocs au plus\nDepuis le monde normal. Attente : 20 min', 'rtp'],
    [5, 0, 'minecraft:recovery_compass', 'Retour en arrière', 'Revenir où tu étais avant ta mort ou ta téléportation\nAttente : 30 s', 'back'],
    [8, 0, 'minecraft:command_block', 'Mode admin', 'Spectateur et invisible\nLe menu montre alors les commandes des admins', 'admin'],
    // Les autres joueurs
    [0, 1, 'minecraft:player_head', 'Rejoindre un joueur', 'Lui demander de te téléporter sur lui\nAttente : 10 s', '@tpa'],
    [1, 1, 'minecraft:lead', 'Inviter un joueur', 'Lui demander de venir sur toi\nAttente : 10 s', '@tpahere'],
    [2, 1, 'minecraft:spyglass', 'Joueurs', 'Qui est là', 'palma joueurs'],
    [3, 1, 'minecraft:paper', 'Message privé', 'Choisir un joueur, puis écrire', '@msg'],
    [4, 1, 'minecraft:name_tag', 'Discord', 'Le lien du Discord', 'palma discord'],
    [5, 1, 'minecraft:white_bed', 'Absent', 'Dire que tu es AFK. Avance de 5 blocs pour revenir', 'afk'],
    // Palmes et progression
    [0, 2, 'minecraft:gold_ingot', 'Mes Palmes', 'Voir ton solde', 'palma solde'],
    [1, 2, 'minecraft:gold_nugget', 'Envoyer des Palmes', 'Choisir un joueur, puis le montant', '@payer'],
    [2, 2, 'minecraft:golden_helmet', 'Classement', 'Les meilleurs joueurs', 'palma classement'],
    [3, 2, 'minecraft:chest', 'Quête communautaire', 'Où en est la quête de la semaine', 'palma communaute'],
    [4, 2, 'minecraft:book', 'Album', 'Ouvrir ton album', 'palma album'],
    [5, 2, 'minecraft:clock', 'Temps de jeu', 'Qui a joué le plus longtemps', 'leaderboard time_played'],
    [6, 2, 'minecraft:skeleton_skull', 'Morts', 'Qui est mort le plus souvent', 'leaderboard deaths'],
    // Serveur
    [0, 3, 'minecraft:yellow_bed', 'Passer la nuit', 'Lancer un vote, ou voter oui\nClic droit : voter non', 'votejour oui', 'votejour non'],
    [1, 3, 'minecraft:bell', 'Redémarrer le serveur', 'Lancer un vote, ou voter oui : il faut l\'accord de tous\nClic droit : voter non', 'voteredemarrage oui', 'voteredemarrage non'],
    [2, 3, 'minecraft:sunflower', 'Météo', 'Le temps qu\'il fait et qu\'il va faire', 'palma meteo'],
    // Réglages
    [0, 4, 'minecraft:writable_book', 'Messages du tchat', 'Choisir ce que tu vois dans le tchat', 'tchat'],
    [1, 4, 'minecraft:cyan_dye', 'Couleur', 'La couleur de ton pseudo et de ton équipe', 'palma couleur'],
    [2, 4, 'minecraft:globe_banner_pattern', 'Langue', 'La langue des textes de Palma', 'palma langue'],
    [3, 4, 'minecraft:bundle', 'Inventaire', 'Passer de l\'inventaire Palma à celui de Minecraft', 'palma inventaire'],
    [4, 4, 'minecraft:music_disc_cat', 'Musique', 'Couper ou remettre la musique', 'palma musique'],
    [5, 4, 'minecraft:firework_rocket', 'Farces', 'Couper ou remettre les farces', 'palma farces']
  ]
  // « JOUEUR » est remplacé par le joueur choisi. « ? » au début : la commande est proposée dans le tchat, à compléter.
  var MENU_ADMIN = [
    // Joueurs
    [0, 0, 'minecraft:ender_pearl', 'Aller vers un joueur', 'Te téléporter sur lui', 'tp @s JOUEUR'],
    [1, 0, 'minecraft:lead', 'Amener un joueur', 'Le téléporter sur toi', 'tp JOUEUR @s'],
    [2, 0, 'minecraft:golden_apple', 'Soigner un joueur', 'Rendre la vie', 'heal JOUEUR'],
    [3, 0, 'minecraft:cooked_beef', 'Nourrir un joueur', 'Rendre la faim', 'feed JOUEUR'],
    [4, 0, 'minecraft:chest', 'Voir un inventaire', 'Ouvrir l\'inventaire d\'un joueur', 'invsee JOUEUR'],
    [5, 0, 'minecraft:ender_chest', 'Voir un coffre de l\'Ender', 'Ouvrir celui d\'un joueur', 'enderchest JOUEUR'],
    [8, 0, 'minecraft:barrier', 'Quitter le mode admin', 'Redevenir un joueur normal', 'admin'],
    // Donner
    [0, 1, 'minecraft:bundle', 'Donner un objet', 'Choisir un joueur, puis écrire l\'objet', '?give JOUEUR '],
    [1, 1, 'minecraft:experience_bottle', 'Donner des niveaux', 'Choisir un joueur, puis écrire le nombre, avec « levels » à la fin', '?xp add JOUEUR '],
    [2, 1, 'minecraft:gold_ingot', 'Donner des Palmes', 'Écrire le montant, puis le joueur', '?palma admin give money '],
    // Sanctions
    [0, 2, 'minecraft:paper', 'Rendre muet', 'Choisir un joueur, puis écrire la durée', '?mute JOUEUR '],
    [1, 2, 'minecraft:bell', 'Rendre la parole', 'Enlever le mode muet d\'un joueur', 'unmute JOUEUR'],
    [2, 2, 'minecraft:iron_door', 'Expulser un joueur', 'Choisir un joueur, puis écrire la raison', '?kick JOUEUR '],
    [3, 2, 'minecraft:iron_bars', 'Bannir un joueur', 'Choisir un joueur, puis écrire la raison', '?ban JOUEUR '],
    // Monde
    [0, 3, 'minecraft:sunflower', 'Matin', 'Mettre le matin', 'time set day'],
    [1, 3, 'minecraft:clock', 'Nuit', 'Mettre la nuit', 'time set night'],
    [2, 3, 'minecraft:dandelion', 'Beau temps', 'Arrêter la pluie', 'weather clear'],
    [3, 3, 'minecraft:water_bucket', 'Pluie', 'Faire pleuvoir', 'weather rain'],
    [4, 3, 'minecraft:lightning_rod', 'Orage', 'Lancer un orage', 'weather thunder'],
    // Serveur
    [0, 4, 'minecraft:hopper', 'Nettoyer les objets au sol', 'Supprimés après le compte à rebours', 'nettoyerobjets'],
    [1, 4, 'minecraft:emerald', 'Renouveler la boutique', 'Changer les articles du jour pour tout le monde', 'palma admin reload shop'],
    [2, 4, 'minecraft:goat_horn', 'Écrire à tous', 'Un message au nom du serveur', '?say '],
    [3, 4, 'minecraft:golden_carrot', 'Vision nocturne', 'Pendant 10 minutes', 'effect give @s minecraft:night_vision 600 0 true']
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
  function ouvrir(p, remplir) { p.openChestGUI(Text.of(DECOR), RANGEES, remplir) }
  function choisir(p, action) {
    var l = autres(p).slice(0, 27)
    if (l.length === 0) { p.tell(Text.of('Aucun autre joueur connecté.').gray()); return }
    ouvrir(p, gui => {
      bouton(p, gui, 8, 0, Item.of('minecraft:arrow'), 'Retour', 'Revenir au menu', () => { menu(p) })
      l.forEach((nom, i) => { bouton(p, gui, i % 9, 1 + Math.floor(i / 9), Item.of('minecraft:player_head'), nom, 'Cliquer pour choisir', () => { action(nom) }) })
    })
  }
  // Maisons de FTB Essentials : clic gauche pour y aller, clic droit pour supprimer (avec confirmation)
  function nomsMaisons(p) {
    var l = [], d = Java.loadClass('dev.ftb.mods.ftbessentials.util.FTBEPlayerData')['getOrCreate(net.minecraft.world.entity.player.Player)'](p)
    if (d.isPresent()) d.get().homeManager().getNames().forEach(n => { l.push(String(n)) })
    return l.sort()
  }
  function maisons(p) {
    var l = nomsMaisons(p)
    ouvrir(p, gui => {
      bouton(p, gui, 8, 0, Item.of('minecraft:arrow'), 'Retour', 'Revenir au menu', () => { menu(p) })
      bouton(p, gui, 0, 0, Item.of('minecraft:lime_bed'), 'Ajouter une maison ici', 'Écrire son nom. Un nom déjà pris la déplace ici', () => { proposer(p, 'sethome ') })
      l.slice(0, 27).forEach((nom, i) => {
        bouton(p, gui, i % 9, 1 + Math.floor(i / 9), Item.of('minecraft:red_bed'), nom, 'Clic gauche : y aller\nClic droit : la supprimer', () => { lancer(p, 'home ' + nom) }, () => { supprimer(p, nom) })
      })
    })
  }
  function supprimer(p, nom) {
    ouvrir(p, gui => {
      bouton(p, gui, 3, 2, Item.of('minecraft:lime_wool'), 'Garder ' + nom, 'Revenir à tes maisons', () => { maisons(p) })
      bouton(p, gui, 5, 2, Item.of('minecraft:red_wool'), 'Supprimer ' + nom, 'Le lieu ne change pas, seule la téléportation disparaît', () => { lancer(p, 'delhome ' + nom); maisons(p) })
    })
  }
  // Palmes du joueur, lues là où palma_ile.js (pack) les enregistre. null si illisible : /palma payer vérifie de toute façon.
  function solde(p) {
    try {
      var d = p.server.persistentData, n = Number(d.getInt('palma_n')), texte = ''
      for (var i = 0; i < n; i++) texte += String(d.getString('palma_' + i))
      var s = Math.floor(JSON.parse(texte).j[String(p.getUuid())].solde)
      return s >= 0 ? s : null
    } catch (e) { return null }
  }
  function nombre(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') }
  function palmes(n) { return nombre(n) + (n > 1 ? ' Palmes' : ' Palme') }
  // Montant réglé au clic, sans fermer le menu. Rien ne part avant « Envoyer ».
  function payer(p, nom) {
    var bourse = solde(p), montant = 0
    if (bourse === 0) { p.tell(Text.of('Tu n\'as pas de Palmes à envoyer.').gray()); return }
    ouvrir(p, gui => {
      var poser = (x, y, objet, titre, aide) => { gui.getSlot(x, y).setItem(Item.of(objet).withCustomName(Text.of(titre).gold().italic(false)).withLore(aide.split('\n').map(l => Text.of(l).gray().italic(false)))) }
      var afficher = () => {
        poser(4, 2, 'palma:piece_or', palmes(montant), 'Pour ' + nom + (bourse === null ? '' : '\nIl te restera ' + palmes(bourse - montant)))
        poser(6, 4, montant > 0 ? 'minecraft:lime_wool' : 'minecraft:gray_wool', montant > 0 ? 'Envoyer ' + palmes(montant) : 'Envoyer', montant > 0 ? 'À ' + nom : 'Choisis d\'abord un montant')
      }
      var regler = (x, y, objet, titre, aide, calcul) => {
        poser(x, y, objet, titre, aide)
        var clic = e => { montant = Math.max(0, Math.min(calcul(), bourse === null ? 1000000 : bourse)); afficher() }
        gui.getSlot(x, y).setLeftClicked(clic)
        gui.getSlot(x, y).setRightClicked(clic)
      }
      bouton(p, gui, 8, 0, Item.of('minecraft:arrow'), 'Retour', 'Choisir un autre joueur', () => { MENUS['@payer'].ouvrir(p) })
      ;[['palma:piece_cuivre', 1], ['palma:piece_argent', 10], ['palma:piece_or', 100], ['minecraft:gold_block', 1000]].forEach((c, i) => {
        regler(3 - i, 2, c[0], 'Enlever ' + nombre(c[1]), 'Baisser le montant', () => montant - c[1])
        regler(5 + i, 2, c[0], 'Ajouter ' + nombre(c[1]), 'Augmenter le montant', () => montant + c[1])
      })
      regler(2, 4, 'minecraft:red_wool', 'Remettre à zéro', 'Recommencer le montant', () => 0)
      if (bourse !== null) regler(4, 4, 'minecraft:gold_ingot', 'Tout mon solde', palmes(bourse), () => bourse)
      var envoyer = e => {
        if (montant <= 0) return
        ensuite(p, () => {
          if (autres(p).indexOf(nom) < 0) { p.tell(Text.of(nom + ' n\'est plus connecté : rien n\'a été envoyé.').gray()); return }
          lancer(p, 'palma payer ' + nom + ' ' + montant)
        })
      }
      gui.getSlot(6, 4).setLeftClicked(envoyer)
      gui.getSlot(6, 4).setRightClicked(envoyer)
      afficher()
    })
  }
  // Propose une commande à compléter : un clic l'écrit dans le tchat, Entrée l'envoie
  function proposer(p, commande) {
    p.server.runCommandSilent('tellraw ' + p.username + ' ' + JSON.stringify(['', { text: '[Palma] ', color: 'gold' }, { text: '[Cliquer pour compléter : /' + commande + '…]', color: 'green', bold: true, clickEvent: { action: 'suggest_command', value: '/' + commande } }]))
  }
  var MENUS = {
    '@maisons': { commande: 'home', ouvrir: maisons },
    '@tpa': { commande: 'tpa', ouvrir: p => choisir(p, nom => { lancer(p, 'tpa ' + nom) }) },
    '@tpahere': { commande: 'tpahere', ouvrir: p => choisir(p, nom => { lancer(p, 'tpahere ' + nom) }) },
    '@msg': { commande: 'msg', ouvrir: p => choisir(p, nom => { proposer(p, 'msg ' + nom + ' ') }) },
    '@payer': { commande: 'palma payer', ouvrir: p => choisir(p, nom => { payer(p, nom) }) }
  }
  function menuAdmin(p) {
    ouvrir(p, gui => {
      MENU_ADMIN.forEach(m => {
        var ecrire = m[5].charAt(0) === '?', commande = ecrire ? m[5].substring(1) : m[5]
        if (!permise(p, commande.split(' ')[0])) return
        var faire = nom => {
          if (!estAdmin(p)) return // sorti du mode admin entre-temps
          var c = commande.replace('JOUEUR', nom)
          if (ecrire) proposer(p, c); else lancer(p, c)
        }
        bouton(p, gui, m[0], m[1], Item.of(m[2]), m[3], m[4], () => { if (commande.indexOf('JOUEUR') >= 0) choisir(p, faire); else faire('') })
      })
    })
  }
  function menu(p) {
    if (estAdmin(p)) { menuAdmin(p); return }
    ouvrir(p, gui => {
      MENU.forEach(m => {
        var liste = MENUS[m[5]]
        if (!permise(p, liste ? liste.commande : m[5])) return
        bouton(p, gui, m[0], m[1], Item.of(m[2]), m[3], m[4], () => { if (liste) liste.ouvrir(p); else lancer(p, m[5]) }, m[6] ? () => { lancer(p, m[6]) } : null)
      })
    })
  }
  ServerEvents.commandRegistry(event => {
    event.register(event.commands.literal('palma').executes(ctx => { var p = ctx.source.player; if (!p) return 0; menu(p); return 1 }))
  })
  // Le raccourci est annoncé une seule fois à chacun
  PlayerEvents.loggedIn(event => {
    var p = event.player, d = p.persistentData
    if (d.contains('palma_menu_vu')) return
    d.putBoolean('palma_menu_vu', true)
    p.server.scheduleInTicks(200, () => { if (!p.hasDisconnected()) p.tell(Text.of('[Palma] ').gold().append(Text.of('Nouveau : appuie sur Maj + F pour ouvrir le menu Palma (ou tape /palma).').white())) })
  })
  PlayerEvents.loggedOut(event => { delete occupe[String(event.player.getUuid())] })
})()
