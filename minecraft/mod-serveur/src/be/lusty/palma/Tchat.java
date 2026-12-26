package be.lusty.palma;

import net.minecraft.ChatFormatting;
import net.minecraft.commands.Commands;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;

// /tchat : chacun choisit ce qu'il voit. Un choix coupé pose l'étiquette « sans_<nom> » sur le joueur : AnnoncesMixin la lit,
// les scripts et le bot écrivent à @a[tag=!sans_<nom>]. Les messages des joueurs, du serveur et ses propres succès restent toujours.
public class Tchat {
    private static final String CLE = "palma_tchat";
    private static final String[][] CHOIX = {
        {"succes", "Succès des autres"}, {"quetes", "Quêtes terminées"}, {"arrivees", "Arrivées et départs"}, {"absences", "Absences (AFK)"}};

    static void preparer() {
        NeoForge.EVENT_BUS.addListener((RegisterCommandsEvent e) -> {
            var c = Commands.literal("tchat").executes(x -> { menu(x.getSource().getPlayerOrException()); return 1; });
            for (String[] ligne : CHOIX) c.then(Commands.literal(ligne[0]).executes(x -> {
                ServerPlayer j = x.getSource().getPlayerOrException();
                CompoundTag t = PalmaServeur.garde(j).getCompound(CLE);
                if (t.getBoolean(ligne[0])) t.remove(ligne[0]); else t.putBoolean(ligne[0], true);
                PalmaServeur.garde(j).put(CLE, t);
                etiqueter(j);
                menu(j);
                return 1;
            }));
            e.getDispatcher().register(c);
        });
        // À la connexion et après une mort : le choix est gardé avec le joueur
        NeoForge.EVENT_BUS.addListener((EntityJoinLevelEvent e) -> { if (e.getEntity() instanceof ServerPlayer j) etiqueter(j); });
    }

    public static boolean cache(ServerPlayer j, String nom) { return j.getTags().contains("sans_" + nom); }

    private static void etiqueter(ServerPlayer j) {
        CompoundTag t = PalmaServeur.garde(j).getCompound(CLE);
        for (String[] ligne : CHOIX) if (t.getBoolean(ligne[0])) j.addTag("sans_" + ligne[0]); else j.removeTag("sans_" + ligne[0]);
    }

    private static void menu(ServerPlayer j) {
        MutableComponent m = Component.literal("Tchat").withStyle(ChatFormatting.GOLD, ChatFormatting.BOLD)
            .append(Component.literal("  clique pour changer").withStyle(s -> s.withColor(ChatFormatting.GRAY).withBold(false)));
        for (String[] ligne : CHOIX) {
            boolean vu = !cache(j, ligne[0]);
            m.append(Component.literal("\n " + (vu ? "[Affiché] " : "[Masqué]  ")).withStyle(s -> s.withColor(vu ? ChatFormatting.GREEN : ChatFormatting.RED).withBold(false)
                .withClickEvent(new ClickEvent(ClickEvent.Action.RUN_COMMAND, "/tchat " + ligne[0]))
                .withHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_TEXT, Component.literal(vu ? "Masquer" : "Afficher"))))
                .append(Component.literal(ligne[1]).withStyle(ChatFormatting.WHITE)));
        }
        j.sendSystemMessage(m);
    }
}
