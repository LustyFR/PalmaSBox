package be.lusty.palma.mixin;

import be.lusty.palma.PalmaServeur;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Player;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

// Boussoles de l'explorateur et de la nature : téléportation en mode admin seulement.
// Elles lisent ops.json sans passer par getProfilePermissions : DroitsMixin ne suffit pas.
@Pseudo
@Mixin(targets = { "com.chaosthedude.explorerscompass.util.PlayerUtils", "com.chaosthedude.naturescompass.util.PlayerUtils" }, remap = false)
public class BoussolesMixin {
    @Inject(method = "isOp(Lnet/minecraft/world/entity/player/Player;)Z", at = @At("HEAD"), cancellable = true, remap = false)
    private static void palma$admin(Player j, CallbackInfoReturnable<Boolean> r) {
        if (j instanceof ServerPlayer) r.setReturnValue(PalmaServeur.estAdmin(j.getUUID()));
    }
}
