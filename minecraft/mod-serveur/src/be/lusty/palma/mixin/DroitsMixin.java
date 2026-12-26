package be.lusty.palma.mixin;

import be.lusty.palma.PalmaServeur;
import com.mojang.authlib.GameProfile;
import net.minecraft.server.MinecraftServer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

// Tous les droits d'un joueur passent par ici. Hors du mode admin, un opérateur n'en a aucun ; la console et le panel ne changent pas.
@Mixin(MinecraftServer.class)
public class DroitsMixin {
    @Inject(method = "getProfilePermissions", at = @At("HEAD"), cancellable = true)
    private void palma$droits(GameProfile joueur, CallbackInfoReturnable<Integer> r) {
        if (!PalmaServeur.estAdmin(joueur.getId())) r.setReturnValue(0);
    }
}
