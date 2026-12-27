// Nouvel An (demande de Lusty), tout seul chaque année, les 31 décembre et 1er janvier seulement :
//   à la connexion : feu d'artifice, « Bonne année » à l'écran et dans le chat, petit air. Décompte le 31 à 23 h 59 min 50, puis bouquet jusqu'à 0 h 05.
//   Message de la liste des serveurs aussi. La liste des joueurs (Tab) est dans palma_reglages.js.
//   Du 27 au 30 décembre : seulement « Bientôt 20xx » dans la liste des serveurs et dans Tab.
// Plus de neige ni de feux en continu depuis le 2026-12-27.
// Les fusées explosent loin des joueurs : leur explosion blesse à moins de 5 blocs.
(function () {
  var MC = 'net.minecraft.'
  var SOL = Java.loadClass(MC + 'world.level.levelgen.Heightmap$Types').MOTION_BLOCKING
  var MONDES = ['minecraft:overworld', 'twilightforest:twilight_forest', 'aether:the_aether']

  // null hors saison, sinon { titre, detail, bientot }
  function fete() {
    var d = new Date(), mois = d.getMonth() + 1, jour = d.getDate()
    if (mois === 12 && jour === 31) return { titre: 'Bonne année ' + (d.getFullYear() + 1), detail: 'Rendez-vous à minuit' }
    if (mois === 12 && jour > 26) return { titre: 'Bientôt ' + (d.getFullYear() + 1), detail: 'Rendez-vous le 31 à minuit', bientot: true }
    if (mois === 1 && jour === 1) return { titre: 'Bonne année ' + d.getFullYear(), detail: 'Santé, bonheur et diamants' }
    return null
  }

  // ---------- feux d'artifice ----------
  var FORMES = ['small_ball', 'large_ball', 'large_ball', 'star', 'burst']
  var TEINTES = [16766720, 16733525, 5636095, 16733695, 5635925, 16777215, 11141375, 16755200]
  function tirer(p, liste, devant) { // devant : là où le joueur regarde, assez loin et bas pour tenir à l'écran
    var monde = p.serverLevel(), id = String(monde.dimension)
    if (MONDES.indexOf(id) < 0) return
    var a = devant ? (p.getYaw() + 90 + (Math.random() * 2 - 1) * 32) * Math.PI / 180 : Math.random() * 6.283, r = (devant ? 24 : 16) + Math.random() * (devant ? 8 : 14)
    var x = Math.floor(p.getX() + Math.cos(a) * r), z = Math.floor(p.getZ() + Math.sin(a) * r)
    var sol = monde.getHeight(SOL, x, z)
    if (sol > p.getY() + 25) return // joueur sous terre
    if (liste.some(j => Math.abs(j.getX() - x) < 10 && Math.abs(j.getZ() - z) < 10)) return
    var teinte = () => TEINTES[Math.floor(Math.random() * TEINTES.length)]
    p.server.runCommandSilent('execute in ' + id + ' run summon minecraft:firework_rocket ' + x + ' ' + Math.floor(Math.max(sol, p.getY()) + (devant ? 3 : 10)) + ' ' + z
      + ' {LifeTime:' + (16 + Math.floor(Math.random() * 10)) + ',FireworksItem:{id:"minecraft:firework_rocket",count:1,components:{"minecraft:fireworks":{flight_duration:1,explosions:[{shape:"'
      + FORMES[Math.floor(Math.random() * FORMES.length)] + '",colors:[I;' + teinte() + ',' + teinte() + '],fade_colors:[I;' + teinte() + '],has_trail:true,has_twinkle:true}]}}}}')
  }
  // Bouquet du 1er janvier, de 0 h à 0 h 05
  function bouquet(liste, t) {
    var d = new Date()
    if (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 5 && t % 12 === 0) liste.forEach(p => { tirer(p, liste) })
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
  function accueillir(serveur, nom) {
    var f = fete()
    if (!f || f.bientot) return
    var c = t => { serveur.runCommandSilent(t) }
    c('title ' + nom + ' times 10 80 20')
    c('title ' + nom + ' subtitle ' + JSON.stringify({ text: f.detail, color: 'white' }))
    var signe = '✦', teinte = 'light_purple'
    c('title ' + nom + ' title ' + JSON.stringify([{ text: signe + ' ', color: teinte }, { text: f.titre, color: 'gold', bold: true }, { text: ' ' + signe, color: teinte }]))
    c('tellraw ' + nom + ' ' + JSON.stringify([{ text: signe + ' ', color: teinte }, { text: f.titre + ', ' + nom + ' !', color: 'gold' }, { text: ' Lève les yeux, ça pétille au-dessus de Palma.', color: 'white' }]))
    c('execute at ' + nom + ' run particle minecraft:firework ~ ~1.5 ~ 1.2 1 1.2 0.08 80 normal ' + nom)
    for (var i = 0; i < 8; i++) serveur.scheduleInTicks(10 + i * 12, () => { serveur.players.forEach(p => { if (String(p.username) === nom) tirer(p, [p], true) }) });
    AN.forEach(n => {
      serveur.scheduleInTicks(n[0] + 1, () => { c('execute at ' + nom + ' run playsound minecraft:block.note_block.bell master ' + nom + ' ~ ~ ~ 0.6 ' + Math.pow(2, (n[1] - 12) / 12).toFixed(3)) })
    })
  }
  PlayerEvents.loggedIn(event => {
    var serveur = event.server, nom = String(event.player.username)
    serveur.scheduleInTicks(80, () => { try { accueillir(serveur, nom) } catch (e) { console.error('Palma, Nouvel An : accueil. ' + e) } })
  })

  // ---------- message de la liste des serveurs ----------
  var motd = null // celui de docker-compose.yml, remis à la fin des fêtes
  function annoncer(serveur) {
    var f = fete()
    serveur.persistentData.putString('palma_fete', JSON.stringify(f || {})) // lu par palma_reglages.js pour la liste des joueurs
    if (motd === null) motd = String(serveur.getMotd())
    serveur.setMotd(f ? '§d✦ §6§lPalma §d✦ §8| §bpalma.gldigital.be\n§6' + f.titre + ' ! §8• §f' + f.detail : motd)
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
      bouquet(l, t)
    } catch (e) { enErreur = true; console.error('Palma, Nouvel An : arrêté. ' + e) } // une seule fois, pour ne pas remplir le journal
  })
})()
