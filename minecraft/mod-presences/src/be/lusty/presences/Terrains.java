package be.lusty.presences;

import java.util.UUID;
import org.slf4j.LoggerFactory;

// FTB Chunks : même réglage que « /ftbchunks admin bypass_protection ». Par réflexion, pour compiler sans le mod.
final class Terrains {
    static void ouvrir(UUID id, boolean ouverts) {
        try {
            Object api = Class.forName("dev.ftb.mods.ftbchunks.api.FTBChunksAPI").getMethod("api").invoke(null);
            Object gestion = Class.forName("dev.ftb.mods.ftbchunks.api.FTBChunksAPI$API").getMethod("getManager").invoke(api);
            Class.forName("dev.ftb.mods.ftbchunks.api.ClaimedChunkManager").getMethod("setBypassProtection", UUID.class, boolean.class).invoke(gestion, id, ouverts);
        } catch (ReflectiveOperationException e) { LoggerFactory.getLogger("Palma").error("Mode admin : terrains protégés non changés", e); }
    }
}
