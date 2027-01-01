package be.lusty.palma.mixin;

import be.lusty.palma.PalmaServeur;
import net.minecraft.network.protocol.game.ServerboundMovePlayerPacket;
import net.minecraft.network.protocol.game.ServerboundMoveVehiclePacket;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.ServerGamePacketListenerImpl;
import net.minecraft.world.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

// Plus de « moved too quickly » pour personne : ce contrôle ramenait en arrière les avions, jetpacks et élytres.
// Seul un saut de plus de 100 blocs d'un coup reste refusé : c'est une position d'avant une téléportation, l'accepter annulerait la téléportation.
@Mixin(ServerGamePacketListenerImpl.class)
public abstract class VitesseMixin {
    @Shadow public ServerPlayer player;
    private static final double SAUT = 100 * 100;

    @Redirect(method = "handleMovePlayer", at = @At(value = "INVOKE", target = "Lnet/minecraft/server/network/ServerGamePacketListenerImpl;isSingleplayerOwner()Z"))
    private boolean palma$vitesseJoueur(ServerGamePacketListenerImpl soi, ServerboundMovePlayerPacket p) {
        return palma$libre(player, p.getX(player.getX()), p.getY(player.getY()), p.getZ(player.getZ()));
    }

    @Redirect(method = "handleMoveVehicle", at = @At(value = "INVOKE", target = "Lnet/minecraft/server/network/ServerGamePacketListenerImpl;isSingleplayerOwner()Z"))
    private boolean palma$vitesseVehicule(ServerGamePacketListenerImpl soi, ServerboundMoveVehiclePacket p) {
        return palma$libre(player.getRootVehicle(), p.getX(), p.getY(), p.getZ());
    }

    private boolean palma$libre(Entity e, double x, double y, double z) {
        return e.distanceToSqr(x, y, z) <= SAUT || PalmaServeur.estAdmin(player.getUUID()) || player.server.isSingleplayerOwner(player.getGameProfile());
    }
}
