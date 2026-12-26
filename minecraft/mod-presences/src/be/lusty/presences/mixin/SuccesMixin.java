package be.lusty.presences.mixin;

import be.lusty.presences.PalmaPresences;
import net.minecraft.advancements.AdvancementHolder;
import net.minecraft.server.PlayerAdvancements;
import net.minecraft.server.level.ServerPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

// Mode admin : aucun succès, même en découvrant un biome ou une structure
@Mixin(PlayerAdvancements.class)
public class SuccesMixin {
    @Shadow private ServerPlayer player;

    @Inject(method = "award", at = @At("HEAD"), cancellable = true)
    private void palma$succes(AdvancementHolder succes, String critere, CallbackInfoReturnable<Boolean> r) {
        if (PalmaPresences.estAdmin(player.getUUID())) r.setReturnValue(false);
    }
}
