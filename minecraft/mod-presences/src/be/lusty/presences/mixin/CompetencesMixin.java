package be.lusty.presences.mixin;

import be.lusty.presences.PalmaPresences;
import java.util.function.Function;
import net.minecraft.server.level.ServerPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// Mode admin : aucune expérience de compétence (Pufferfish's Skills). Les commandes marchent toujours.
@Pseudo
@Mixin(targets = "net.puffish.skillsmod.SkillsMod", remap = false)
public class CompetencesMixin {
    @Inject(method = "visitExperienceSources(Lnet/minecraft/server/level/ServerPlayer;Ljava/util/function/Function;)V", at = @At("HEAD"), cancellable = true, remap = false)
    private void palma$experience(ServerPlayer j, Function<?, Integer> source, CallbackInfo i) {
        if (PalmaPresences.estAdmin(j.getUUID())) i.cancel();
    }
}
