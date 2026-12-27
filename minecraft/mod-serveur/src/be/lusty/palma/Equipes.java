package be.lusty.palma;

import java.util.Optional;
import java.util.UUID;
import net.minecraft.network.chat.Component;
import net.neoforged.fml.ModList;
import org.slf4j.LoggerFactory;

// FTB Teams, par réflexion pour compiler sans le mod.
public final class Equipes {
    /** Nom de l'équipe du joueur, ou null s'il joue seul. */
    public static String nom(UUID joueur) {
        if (!ModList.get().isLoaded("ftbteams")) return null;
        try {
            Object api = Class.forName("dev.ftb.mods.ftbteams.api.FTBTeamsAPI").getMethod("api").invoke(null);
            Object gestion = Class.forName("dev.ftb.mods.ftbteams.api.FTBTeamsAPI$API").getMethod("getManager").invoke(api);
            Optional<?> equipe = (Optional<?>) Class.forName("dev.ftb.mods.ftbteams.api.TeamManager").getMethod("getTeamForPlayerID", UUID.class).invoke(gestion, joueur);
            Class<?> type = Class.forName("dev.ftb.mods.ftbteams.api.Team");
            if (equipe.isEmpty() || !(boolean) type.getMethod("isPartyTeam").invoke(equipe.get())) return null;
            return ((Component) type.getMethod("getName").invoke(equipe.get())).getString();
        } catch (ReflectiveOperationException e) { LoggerFactory.getLogger("Palma").error("Équipe non lue", e); return null; }
    }
}
