// Nombre de coeurs restants, devant la barre de vie : 15, 17,5... Demande de Lusty, 2026-12-28.
// Cote joueur : a mettre dans kubejs/client_scripts.
(function () {
  var ROUGE = 0xFF5555
  var ECART = 3 // entre le nombre et le premier coeur
  var marche = true // passe a faux a la premiere erreur, pour ne jamais gener le jeu
  var vie = -1, texte = null, largeur = 0
  try {
    var Texte = Java.loadClass('net.minecraft.network.chat.Component')
    NativeEvents.onEvent('net.neoforged.neoforge.client.event.RenderGuiEvent$Post', event => {
      if (!marche) return
      try {
        var p = Client.player
        // Cache avec la barre de vie : F1, creatif, spectateur
        if (!p || Client.options.hideGui || !Client.gameMode.canHurtPlayer()) return
        var v = Math.ceil(Number(p.getHealth())) // en demi-coeurs, arrondi comme la barre
        if (v !== vie) {
          if (vie < 0) console.info('Palma : nombre de coeurs affiche (' + v / 2 + ')')
          texte = Texte.literal(String(v / 2).replace('.', ','))
          largeur = Client.font.width(texte)
          vie = v
        }
        var g = event.getGuiGraphics()
        // Place de la barre de vie dans le jeu : 91 a gauche du milieu, 39 au-dessus du bas
        g.drawString(Client.font, texte, Math.floor(g.guiWidth() / 2) - 91 - ECART - largeur, g.guiHeight() - 38, ROUGE)
      } catch (e) { marche = false; console.warn('Palma : nombre de coeurs coupe. ' + e) }
    })
  } catch (e) { console.warn('Palma : nombre de coeurs absent. ' + e) }
})()
