package be.lusty.palma;

import java.util.UUID;
import org.slf4j.LoggerFactory;

// FTB Chunks : même réglage que « /ftbchunks admin bypass_protection ». Par réflexion, pour compiler sans le mod.
final class Terrains {
    static void ouvrir(UUID id, boolean ouverts) { appeler("setBypassProtection", new Class<?>[]{UUID.class, boolean.class}, id, ouverts); }
    static boolean ouverts(UUID id) { return Boolean.TRUE.equals(appeler("getBypassProtection", new Class<?>[]{UUID.class}, id)); }

    private static Object appeler(String methode, Class<?>[] types, Object... valeurs) {
        try {
            Object api = Class.forName("dev.ftb.mods.ftbchunks.api.FTBChunksAPI").getMethod("api").invoke(null);
            Object gestion = Class.forName("dev.ftb.mods.ftbchunks.api.FTBChunksAPI$API").getMethod("getManager").invoke(api);
            return Class.forName("dev.ftb.mods.ftbchunks.api.ClaimedChunkManager").getMethod(methode, types).invoke(gestion, valeurs);
        } catch (ReflectiveOperationException e) { LoggerFactory.getLogger("Palma").error("Mode admin : terrains protégés non lus ou non changés", e); return null; }
    }
}
