package be.lusty.palma;

import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Player;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.common.util.FakePlayer;
import net.neoforged.neoforge.common.util.TriState;
import net.neoforged.neoforge.event.entity.living.LivingSwapItemsEvent;
import net.neoforged.neoforge.event.entity.player.ItemEntityPickupEvent;

// Menus à boutons de KubeJS (/palma, boutiques de l'île). L'inventaire du joueur est mis de côté pendant qu'ils sont ouverts :
// un objet ramassé à ce moment-là serait perdu. Il reste donc au sol jusqu'à la fermeture.
public final class Menus {
    public static boolean ouvert(Player j) {
        return j.containerMenu.getClass().getName().startsWith("dev.latvian.mods.kubejs.gui.chest.");
    }

    static void preparer() {
        // Maj + F (accroupi + échange des mains) ouvre /palma : la seule façon d'avoir un raccourci sans rien installer chez les joueurs.
        // Chacun peut changer le F dans ses contrôles. Un spectateur n'envoie pas cette touche : en mode /admin, il reste /palma.
        NeoForge.EVENT_BUS.addListener((LivingSwapItemsEvent.Hands e) -> {
            if (!(e.getEntity() instanceof ServerPlayer j) || j instanceof FakePlayer || !j.isShiftKeyDown()) return;
            e.setCanceled(true);
            j.server.getCommands().performPrefixedCommand(j.createCommandSourceStack(), "palma");
        });
        NeoForge.EVENT_BUS.addListener((ItemEntityPickupEvent.Pre e) -> {
            if (ouvert(e.getPlayer())) e.setCanPickup(TriState.FALSE);
        });
    }
}
