package be.lusty.palma.mixin;

import be.lusty.palma.PalmaServeur;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.ServerGamePacketListenerImpl;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

// Mode admin : pas de « moved too quickly », le contrôle qui ramène en arrière un vol trop rapide. Le jeu en dispense déjà le propriétaire d'une partie solo.
@Mixin(ServerGamePacketListenerImpl.class)
public abstract class VitesseMixin {
    @Shadow public ServerPlayer player;

    @Redirect(method = {"handleMovePlayer", "handleMoveVehicle"}, at = @At(value = "INVOKE", target = "Lnet/minecraft/server/network/ServerGamePacketListenerImpl;isSingleplayerOwner()Z"))
    private boolean palma$vitesse(ServerGamePacketListenerImpl soi) { return PalmaServeur.estAdmin(player.getUUID()) || player.server.isSingleplayerOwner(player.getGameProfile()); }
}
