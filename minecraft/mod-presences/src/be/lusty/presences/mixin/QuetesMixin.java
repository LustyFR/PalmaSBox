package be.lusty.presences.mixin;

import be.lusty.presences.PalmaPresences;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Player;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

// Mode admin : FTB Quests l'ignore comme un faux joueur (lieux, dimensions, monstres, blocs, objets). Une case cochée à la main compte encore.
@Pseudo
@Mixin(targets = {"dev.ftb.mods.ftbquests.FTBQuestsEventHandler", "dev.ftb.mods.ftbquests.util.FTBQuestsInventoryListener"}, remap = false)
public class QuetesMixin {
    @Redirect(method = {"playerKill", "playerInteract", "playerTick", "changedDimension", "detect"},
        at = @At(value = "INVOKE", target = "Ldev/architectury/hooks/level/entity/PlayerHooks;isFake(Lnet/minecraft/world/entity/player/Player;)Z", remap = false), remap = false)
    private static boolean palma$ignorer(Player j) { return PalmaPresences.estAdmin(j.getUUID()) || (j instanceof ServerPlayer && j.getClass() != ServerPlayer.class); }
}
