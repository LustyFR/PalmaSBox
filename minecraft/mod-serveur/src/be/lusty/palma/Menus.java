package be.lusty.palma;

import net.minecraft.world.entity.player.Player;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.common.util.TriState;
import net.neoforged.neoforge.event.entity.player.ItemEntityPickupEvent;

// Menus à boutons de KubeJS (/palma, boutiques de l'île). L'inventaire du joueur est mis de côté pendant qu'ils sont ouverts :
// un objet ramassé à ce moment-là serait perdu. Il reste donc au sol jusqu'à la fermeture.
public final class Menus {
    public static boolean ouvert(Player j) {
        return j.containerMenu.getClass().getName().startsWith("dev.latvian.mods.kubejs.gui.chest.");
    }

    static void preparer() {
        NeoForge.EVENT_BUS.addListener((ItemEntityPickupEvent.Pre e) -> {
            if (ouvert(e.getPlayer())) e.setCanPickup(TriState.FALSE);
        });
    }
}
