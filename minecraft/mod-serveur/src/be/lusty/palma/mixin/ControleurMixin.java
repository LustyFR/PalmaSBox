package be.lusty.palma.mixin;

import java.util.function.BiConsumer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyArg;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// Contrôleur de Sophisticated Storage : ne range jamais la barre d'objets, seulement le reste de l'inventaire (double-clic).
@Pseudo
@Mixin(targets = "net.p3pp3rf1y.sophisticatedstorage.block.ControllerBlockEntity", remap = false)
public class ControleurMixin {
    // Double-clic : tout l'inventaire, cases 0 à 8 comprises
    @ModifyArg(method = "depositPlayerItems", index = 1, remap = false, at = @At(value = "INVOKE", remap = false,
        target = "Lnet/p3pp3rf1y/sophisticatedcore/util/InventoryHelper;iterate(Lnet/neoforged/neoforge/items/IItemHandler;Ljava/util/function/BiConsumer;)V"))
    private BiConsumer<Integer, ItemStack> palma$sansBarre(BiConsumer<Integer, ItemStack> ranger) {
        return (place, pile) -> { if (!Inventory.isHotbarSlot(place)) ranger.accept(place, pile); };
    }

    // Simple clic : l'objet en main, donc de la barre
    @Inject(method = "depositPlayerItems", cancellable = true, remap = false, at = @At(value = "INVOKE", remap = false,
        target = "Lnet/minecraft/world/entity/player/Player;getItemInHand(Lnet/minecraft/world/InteractionHand;)Lnet/minecraft/world/item/ItemStack;"))
    private void palma$sansMain(Player joueur, InteractionHand main, CallbackInfo c) {
        if (main == InteractionHand.MAIN_HAND) c.cancel();
    }
}
