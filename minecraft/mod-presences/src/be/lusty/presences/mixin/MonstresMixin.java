package be.lusty.presences.mixin;

import net.minecraft.world.entity.MobCategory;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

// 50 monstres par joueur au lieu de 70 (apparitions naturelles ; ni les générateurs, ni les événements)
@Mixin(MobCategory.class)
public class MonstresMixin {
    @Inject(method = "getMaxInstancesPerChunk", at = @At("HEAD"), cancellable = true)
    private void palma$limite(CallbackInfoReturnable<Integer> r) {
        if ((Object) this == MobCategory.MONSTER) r.setReturnValue(50);
    }
}
