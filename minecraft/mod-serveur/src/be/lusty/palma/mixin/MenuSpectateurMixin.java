package be.lusty.palma.mixin;

import be.lusty.palma.Menus;
import be.lusty.palma.PalmaServeur;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.ServerGamePacketListenerImpl;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

// Minecraft ignore les clics d'un spectateur dans un coffre. En mode admin (spectateur), on les laisse passer,
// seulement dans les menus à boutons de KubeJS (/palma) : ils ne contiennent aucun vrai objet.
@Mixin(ServerGamePacketListenerImpl.class)
public class MenuSpectateurMixin {
    @Redirect(method = "handleContainerClick", at = @At(value = "INVOKE", target = "Lnet/minecraft/server/level/ServerPlayer;isSpectator()Z"))
    private boolean palma$clic(ServerPlayer j) {
        return j.isSpectator() && !(Menus.ouvert(j) && PalmaServeur.estAdmin(j.getUUID()));
    }
}
