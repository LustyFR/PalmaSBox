// Fêtes de fin d'année (demande de Lusty, 2026-12-23), toutes seules chaque année :
//   Noël, 1er au 27 décembre : neige 24 h/24 à l'écran.   Nouvel An, 30 décembre au 2 janvier : feux d'artifice.
// Pour les deux : accueil à la connexion et message de la liste des serveurs. La liste des joueurs (Tab) est dans palma_reglages.js.
// La neige est faite de particules : la vraie météo ferait pleuvoir hors des biomes froids, et refroidir les biomes gèlerait l'eau.
// Rien n'est posé dans le monde. Les fusées explosent loin des joueurs : leur explosion blesse à moins de 5 blocs.
// Joueur qui rame : Options > Vidéo > Particules > Minimales.
(function () {
  var MC = 'net.minecraft.'
  var FLOCON = Java.loadClass(MC + 'core.particles.ParticleTypes').SNOWFLAKE
  var SOL = Java.loadClass(MC + 'world.level.levelgen.Heightmap$Types').MOTION_BLOCKING
  var MONDES = ['minecraft:overworld', 'twilightforest:twilight_forest', 'aether:the_aether']
  var RAYON = 18, COLONNES = 26, HAUT = 13 // autour du joueur, toutes les 4 ticks

  // null hors saison, sinon { noel, titre, detail }
  function fete() {
    var d = new Date(), mois = d.getMonth() + 1, jour = d.getDate()
    if (mois === 12) {
      if (jour < 24) return { noel: true, titre: 'Joyeuses fêtes', detail: 'Noël dans ' + (25 - jour) + ' jours' }
      if (jour === 24) return { noel: true, titre: 'Joyeux réveillon', detail: 'Noël, c\'est demain' }
      if (jour === 25) return { noel: true, titre: 'Joyeux Noël', detail: 'Le Père Noël est passé' }
      if (jour <= 27) return { noel: true, titre: 'Joyeuses fêtes', detail: 'Il reste des chocolats' }
      if (jour === 30) return { noel: false, titre: 'Bientôt ' + (d.getFullYear() + 1), detail: 'Plus que 2 jours' }
      if (jour === 31) return { noel: false, titre: 'Bon réveillon', detail: 'Rendez-vous à minuit' }
    }
    if (mois === 1 && jour <= 2) return { noel: false, titre: 'Bonne année ' + d.getFullYear(), detail: 'Santé, bonheur et diamants' }
    return null
  }

  function neiger(p) {
    var monde = p.serverLevel()
    if (MONDES.indexOf(String(monde.dimension)) < 0) return
    var x = p.getX(), y = p.getY(), z = p.getZ()
    for (var i = 0; i < COLONNES; i++) {
      var cx = x + (Math.random() * 2 - 1) * RAYON, cz = z + (Math.random() * 2 - 1) * RAYON
      var sol = monde.getHeight(SOL, Math.floor(cx), Math.floor(cz)) // premier bloc libre à ciel ouvert : pas de neige sous un toit
      var bas = Math.max(sol + 2.5, y - 6)
      if (bas > y + HAUT) continue
      monde.sendParticles(p, FLOCON, false, cx, bas + Math.random() * (y + HAUT - bas), cz, 3, 0.8, 0.5, 0.8, 0.01)
    }
  }

  // ---------- feux d'artifice ----------
  var FORMES = ['small_ball', 'large_ball', 'large_ball', 'star', 'burst']
  var TEINTES = [16766720, 16733525, 5636095, 16733695, 5635925, 16777215, 11141375, 16755200]
  function tirer(p, liste) {
    var monde = p.serverLevel(), id = String(monde.dimension)
    if (MONDES.indexOf(id) < 0) return
    var a = Math.random() * 6.283, r = 16 + Math.random() * 14
    var x = Math.floor(p.getX() + Math.cos(a) * r), z = Math.floor(p.getZ() + Math.sin(a) * r)
    var sol = monde.getHeight(SOL, x, z)
    if (sol > p.getY() + 25) return // joueur sous terre
    if (liste.some(j => Math.abs(j.getX() - x) < 10 && Math.abs(j.getZ() - z) < 10)) return
    var teinte = () => TEINTES[Math.floor(Math.random() * TEINTES.length)]
    p.server.runCommandSilent('execute in ' + id + ' run summon minecraft:firework_rocket ' + x + ' ' + Math.floor(Math.max(sol, p.getY()) + 10) + ' ' + z
      + ' {LifeTime:' + (16 + Math.floor(Math.random() * 10)) + ',FireworksItem:{id:"minecraft:firework_rocket",count:1,components:{"minecraft:fireworks":{flight_duration:1,explosions:[{shape:"'
      + FORMES[Math.floor(Math.random() * FORMES.length)] + '",colors:[I;' + teinte() + ',' + teinte() + '],fade_colors:[I;' + teinte() + '],has_trail:true,has_twinkle:true}]}}}}')
  }
  // Une fusée par joueur : toutes les 5 s la nuit, 20 s le jour, et bouquet final du 1er janvier de 0 h à 0 h 05.
  function feux(serveur, liste, t) {
    var d = new Date()
    var minuit = d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 5
    var heure = Number(serveur.overworld().getDayTime()) % 24000
    if (t % (minuit ? 12 : heure > 12500 && heure < 23500 ? 100 : 400) === 0) liste.forEach(p => { tirer(p, liste) })
  }

  // ---------- décompte du 31 décembre, 23 h 59 min 50 s ----------
  var derniere = -1
  function compter(serveur) { // vrai à minuit pile : le titre passe à la nouvelle année tout de suite
    var d = new Date(), s = d.getSeconds()
    if (s === derniere) return false
    derniere = s
    var c = t => { serveur.runCommandSilent(t) }
    if (d.getMonth() === 11 && d.getDate() === 31 && d.getHours() === 23 && d.getMinutes() === 59 && s >= 50) {
      c('title @a times 0 25 5')
      c('title @a title ' + JSON.stringify({ text: String(60 - s), color: s >= 57 ? 'red' : 'gold', bold: true }))
      c('execute as @a at @s run playsound minecraft:block.note_block.pling master @s ~ ~ ~ 0.8 ' + (s >= 57 ? 1.6 : 1))
    }
    if (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() === 0 && s === 0) {
      c('title @a times 5 120 30')
      c('title @a subtitle ' + JSON.stringify({ text: 'Santé, bonheur et diamants', color: 'white' }))
      c('title @a title ' + JSON.stringify([{ text: '✦ ', color: 'light_purple' }, { text: 'Bonne année ' + d.getFullYear(), color: 'gold', bold: true }, { text: ' ✦', color: 'light_purple' }]))
      c('execute as @a at @s run playsound minecraft:ui.toast.challenge_complete master @s ~ ~ ~ 0.8 1')
      return true
    }
    return false
  }

  // ---------- accueil ----------
  var AN = [[0, 6], [8, 11], [18, 11], [22, 11], [30, 15], [38, 13], [48, 11], [52, 13], [60, 15], [68, 11], [78, 11], [82, 15], [90, 18], [98, 20]] // « Ce n'est qu'un au revoir »
  var AIR = [[0, 10], [5, 10], [10, 10], [20, 10], [25, 10], [30, 10], [40, 10], [45, 13], [50, 6], [55, 8], [60, 10]] // « Vive le vent » : [tick, note]
  function accueillir(serveur, nom) {
    var f = fete()
    if (!f) return
    var c = t => { serveur.runCommandSilent(t) }
    c('title ' + nom + ' times 10 80 20')
    c('title ' + nom + ' subtitle ' + JSON.stringify({ text: f.detail, color: 'white' }))
    var signe = f.noel ? '❄' : '✦', teinte = f.noel ? 'aqua' : 'light_purple'
    c('title ' + nom + ' title ' + JSON.stringify([{ text: signe + ' ', color: teinte }, { text: f.titre, color: f.noel ? 'red' : 'gold', bold: true }, { text: ' ' + signe, color: teinte }]))
    c('tellraw ' + nom + ' ' + JSON.stringify([{ text: signe + ' ', color: teinte }, { text: f.titre + ', ' + nom + ' !', color: 'gold' }, { text: f.noel ? ' Il neige sur Palma, couvre-toi bien.' : ' Lève les yeux, ça pétille au-dessus de Palma.', color: 'white' }]))
    c('execute at ' + nom + ' run particle minecraft:' + (f.noel ? 'snowflake' : 'firework') + ' ~ ~1.5 ~ 1.2 1 1.2 0.08 80 normal ' + nom)
    if (!f.noel) for (var i = 0; i < 5; i++) serveur.scheduleInTicks(10 + i * 15, () => { serveur.players.forEach(p => { if (String(p.username) === nom) tirer(p, [p]) }) });
    (f.noel ? AIR : AN).forEach(n => {
      serveur.scheduleInTicks(n[0] + 1, () => { c('execute at ' + nom + ' run playsound minecraft:block.note_block.bell master ' + nom + ' ~ ~ ~ 0.6 ' + Math.pow(2, (n[1] - 12) / 12).toFixed(3)) })
    })
  }
  PlayerEvents.loggedIn(event => {
    var serveur = event.server, nom = String(event.player.username)
    serveur.scheduleInTicks(80, () => { try { accueillir(serveur, nom) } catch (e) { console.error('Palma, Noël : accueil. ' + e) } })
  })

  // ---------- message de la liste des serveurs ----------
  var motd = null // celui de docker-compose.yml, remis à la fin des fêtes
  function annoncer(serveur) {
    var f = fete()
    serveur.persistentData.putString('palma_fete', JSON.stringify(f || {})) // lu par palma_reglages.js pour la liste des joueurs
    if (motd === null) motd = String(serveur.getMotd())
    var s = f && f.noel ? '§b❄' : '§d✦'
    serveur.setMotd(f ? s + ' §' + (f.noel ? 'c' : '6') + '§lPalma ' + s + ' §8| §bpalma.gldigital.be\n§6' + f.titre + ' ! §8• §f' + f.detail : motd)
  }

  var enErreur = false
  ServerEvents.tick(event => {
    var t = event.server.tickCount
    if (enErreur || t % 4 !== 0) return
    try {
      if (t % 1200 === 0 || motd === null) annoncer(event.server)
      if (compter(event.server)) annoncer(event.server)
      var f = fete()
      if (!f) return
      var l = []
      event.server.players.forEach(p => { l.push(p) })
      if (f.noel) l.forEach(p => { neiger(p) }); else feux(event.server, l, t)
    } catch (e) { enErreur = true; console.error('Palma, Noël : arrêté. ' + e) } // une seule fois, pour ne pas remplir le journal
  })
})()
