package be.lusty.tchat;

import java.lang.reflect.Method;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.neoforged.fml.ModList;
import org.slf4j.LoggerFactory;

// FTB Teams, par réflexion : le mod est facultatif et il n'en faut pas le jar pour compiler.
public final class Equipe {
    private static Method api, charge, gestion, valide, mienne, groupe;
    private static boolean lisible;

    static {
        if (ModList.get().isLoaded("ftbteams")) try {
            Class<?> type = Class.forName("dev.ftb.mods.ftbteams.api.FTBTeamsAPI$API"), joueurs = Class.forName("dev.ftb.mods.ftbteams.api.client.ClientTeamManager");
            api = Class.forName("dev.ftb.mods.ftbteams.api.FTBTeamsAPI").getMethod("api");
            charge = type.getMethod("isClientManagerLoaded");
            gestion = type.getMethod("getClientManager");
            valide = joueurs.getMethod("isValid");
            mienne = joueurs.getMethod("selfTeam");
            groupe = Class.forName("dev.ftb.mods.ftbteams.api.Team").getMethod("isPartyTeam");
            lisible = true;
        } catch (ReflectiveOperationException e) { LoggerFactory.getLogger("Palma Tchat").error("FTB Teams illisible, onglet Équipe caché", e); }
    }

    private static Object gestion() throws ReflectiveOperationException {
        Object a = lisible ? api.invoke(null) : null;
        if (a == null || !(boolean) charge.invoke(a)) return null;
        Object g = gestion.invoke(a);
        return (boolean) valide.invoke(g) ? g : null;
    }

    /** FTB Teams est là, chez le joueur et sur le serveur. */
    public static boolean disponible() {
        try { return gestion() != null; } catch (ReflectiveOperationException e) { return false; }
    }

    /** Le joueur est dans une équipe créée ou rejointe (seul, FTB Teams lui donne une équipe à son nom). */
    private static boolean membre() {
        try {
            Object g = gestion(), t = g == null ? null : mienne.invoke(g);
            return t != null && (boolean) groupe.invoke(t);
        } catch (ReflectiveOperationException e) { return false; }
    }

    /** Écrit à l'équipe. Sans équipe, rien ne part : jamais dans le tchat public. */
    public static void envoyer(String texte) {
        Minecraft jeu = Minecraft.getInstance();
        if (jeu.player == null) return;
        if (membre()) jeu.player.connection.sendCommand("ftbteams msg " + texte);
        else jeu.gui.getChat().addMessage(Component.translatable(Onglet.SANS_EQUIPE).withStyle(net.minecraft.ChatFormatting.GRAY));
    }
}
