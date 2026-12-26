package be.lusty.presences.mixin;

import be.lusty.presences.PalmaPresences;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.stats.Stat;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// Mode admin : distances, blocs et monstres ne comptent pas dans les statistiques
@Mixin(ServerPlayer.class)
public class StatistiquesMixin {
    @Inject(method = "awardStat", at = @At("HEAD"), cancellable = true)
    private void palma$stat(Stat<?> stat, int nombre, CallbackInfo i) {
        if (PalmaPresences.estAdmin(((ServerPlayer) (Object) this).getUUID())) i.cancel();
    }
}
