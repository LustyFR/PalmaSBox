package be.lusty.palma;

import net.minecraft.server.level.ServerLevel;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.tick.ServerTickEvent;

// Jour plus long ; crépuscule, nuit et aube gardent la vitesse de Minecraft.
// La vitesse vient de NeoForge, qui l'envoie aussi aux joueurs : le soleil avance sans à-coups.
final class Jour {
    private static final float MINUTES = 20; // durée du jour ; 10 dans Minecraft
    private static final float LENT = 10 / MINUTES, NORMAL = -1; // -1 : temps d'origine

    static void preparer() {
        NeoForge.EVENT_BUS.addListener((ServerTickEvent.Post e) -> {
            if (e.getServer().getTickCount() % 20 != 0) return;
            ServerLevel monde = e.getServer().overworld();
            monde.setDayTimePerTick(Math.floorMod(monde.getDayTime(), 24000L) < 12000 ? LENT : NORMAL); // ne fait rien si c'est déjà la bonne
        });
    }
}
