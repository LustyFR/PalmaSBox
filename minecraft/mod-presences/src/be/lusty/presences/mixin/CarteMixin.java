package be.lusty.presences.mixin;

import be.lusty.presences.PalmaPresences;
import net.minecraft.server.level.ServerPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

// FTB Chunks montre les alliés lointains sur la carte : pas un joueur en mode admin. (celui qui regarde, celui qui est suivi, distance)
@Pseudo
@Mixin(targets = "dev.ftb.mods.ftbchunks.LongRangePlayerTracker", remap = false)
public class CarteMixin {
    @Inject(method = "shouldTrack", at = @At("HEAD"), cancellable = true, remap = false)
    private void palma$carte(ServerPlayer regarde, ServerPlayer suivi, int distance, CallbackInfoReturnable<Boolean> r) {
        if (PalmaPresences.estAdmin(suivi.getUUID())) r.setReturnValue(false);
    }
}
