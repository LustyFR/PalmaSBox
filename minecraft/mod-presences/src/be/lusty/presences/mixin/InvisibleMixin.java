package be.lusty.presences.mixin;

import be.lusty.presences.PalmaPresences;
import net.minecraft.server.level.ServerPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

// Un joueur en mode admin n'est pas envoyé aux autres : ni corps, ni armure, ni objet en main. Deux admins en mode admin se voient.
@Mixin(ServerPlayer.class)
public class InvisibleMixin {
    @Inject(method = "broadcastToPlayer", at = @At("HEAD"), cancellable = true)
    private void palma$invisible(ServerPlayer autre, CallbackInfoReturnable<Boolean> r) {
        ServerPlayer moi = (ServerPlayer) (Object) this;
        if (PalmaPresences.estAdmin(moi.getUUID()) && !PalmaPresences.estAdmin(autre.getUUID())) r.setReturnValue(false);
    }
}
