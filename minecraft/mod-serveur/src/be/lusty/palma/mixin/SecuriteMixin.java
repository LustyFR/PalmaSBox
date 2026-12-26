package be.lusty.palma.mixin;

import be.lusty.palma.PalmaServeur;
import net.minecraft.world.entity.player.Player;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

// Mode admin : les blocs de SecurityCraft s'ouvrent comme s'ils étaient à lui
@Pseudo
@Mixin(targets = "net.geforcemods.securitycraft.api.IOwnable", remap = false)
public interface SecuriteMixin {
    @Inject(method = "isOwnedBy(Lnet/minecraft/world/entity/player/Player;Z)Z", at = @At("HEAD"), cancellable = true, remap = false)
    private void palma$proprietaire(Player j, boolean masque, CallbackInfoReturnable<Boolean> r) {
        if (j != null && PalmaServeur.estAdmin(j.getUUID())) r.setReturnValue(true);
    }
}
