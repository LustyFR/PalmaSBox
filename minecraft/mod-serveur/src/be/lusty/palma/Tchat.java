package be.lusty.palma;

import net.minecraft.ChatFormatting;
import net.minecraft.commands.Commands;
import net.minecraft.nbt.CompoundTag;
import java.util.Optional;
import java.util.regex.Pattern;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.ChatType;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.TextColor;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.tick.PlayerTickEvent;

// /tchat : chacun choisit ce qu'il voit. Un choix coupé pose l'étiquette « sans_<nom> » sur le joueur : AnnoncesMixin la lit,
// les scripts et le bot écrivent à @a[tag=!sans_<nom>]. Les messages des joueurs, du serveur et ses propres succès restent toujours.
public class Tchat {
    private static final String CLE = "palma_tchat";
    private static final String[][] CHOIX = {
        {"succes", "Succès des autres"}, {"quetes", "Quêtes terminées"}, {"arrivees", "Arrivées et départs"}, {"absences", "Absences (AFK)"}};

    // Phrases de palma_ile.js (q_fini et q_porte, en français et en anglais)
    private static final String[] MARQUES = {" a terminé la quête ", " a ouvert une nouvelle porte : ", " has completed the quest ", " has opened a new gate: "};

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
        // Le nom de Lusty partout où le jeu l'affiche (morts, succès, arrivées, commandes)
        NeoForge.EVENT_BUS.addListener((PlayerEvent.NameFormat e) -> { if (LOGO.equals(e.getEntity().getGameProfile().getName())) e.setDisplayname(logo()); });
        // Liste Tab : un nom posé ici remplace l'équipe, on la remet donc devant. Absent (AFK) : rien, il reste gris comme les autres
        NeoForge.EVENT_BUS.addListener((PlayerEvent.TabListNameFormat e) -> {
            if (!LOGO.equals(e.getEntity().getGameProfile().getName())) return;
            var equipe = e.getEntity().getTeam();
            if (equipe == null) e.setDisplayName(logo());
            else if (!equipe.getPlayerPrefix().getString().startsWith("[AFK]")) e.setDisplayName(equipe.getFormattedName(logo()));
        });
        // L'équipe, [Admin] et [AFK] changent sans prévenir : on relit chaque seconde, rien n'est envoyé si c'est pareil
        NeoForge.EVENT_BUS.addListener((PlayerTickEvent.Post e) -> { if (e.getEntity() instanceof ServerPlayer j && j.tickCount % 20 == 0 && LOGO.equals(j.getScoreboardName())) j.refreshTabListName(); });
        // À la connexion et après une mort : le choix est gardé avec le joueur
        NeoForge.EVENT_BUS.addListener((EntityJoinLevelEvent e) -> { if (e.getEntity() instanceof ServerPlayer j) etiqueter(j); });
    }

    public static boolean cache(ServerPlayer j, String nom) { return j.getTags().contains("sans_" + nom); }

    private static Optional<Holder.Reference<ChatType>> format(ServerPlayer j, String nom) {
        return j.registryAccess().registryOrThrow(Registries.CHAT_TYPE).getHolder(ResourceKey.create(Registries.CHAT_TYPE, ResourceLocation.fromNamespaceAndPath("palma_serveur", nom)));
    }
    private static void sonner(ServerPlayer j) { j.playNotifySound(SoundEvents.NOTE_BLOCK_CHIME.value(), SoundSource.PLAYERS, 0.7f, 1.6f); }
    private static Component sansEquipe(Component nom) {
        String pseudo = nom.getStyle().getInsertion();
        return pseudo == null ? nom : pseudo(pseudo).withStyle(nom.getStyle()); // le clic propose toujours de lui écrire
    }

    /** Le pseudo de Lusty comme sur son logo : « Lusty » en blanc, « FR » en bleu électrique, en gras. */
    private static final String LOGO = "LustyFR";
    /** Un pseudo seul, prêt à recevoir sa couleur ; celui de Lusty a déjà les siennes. */
    public static MutableComponent pseudo(String nom) { return LOGO.equals(nom) ? logo() : Component.literal(nom); }
    private static MutableComponent logo() {
        return Component.empty().append(Component.literal("Lusty").withStyle(s -> s.withColor(0xF4F8FF).withBold(true)))
            .append(Component.literal("FR").withStyle(s -> s.withColor(0x2E7BFF).withBold(true)));
    }

    /** Couleur choisie avec /palma couleur : NeoForge la pose sur un morceau du nom, pas sur le nom entier. */
    private static TextColor couleur(Component nom, String pseudo) {
        for (Component c : nom.toFlatList()) if (c.getStyle().getColor() != null && c.getString().equals(pseudo)) return c.getStyle().getColor();
        return nom.getStyle().getColor();
    }

    /** Même message, sans l'équipe ni les chevrons : le pseudo garde sa couleur, l'équipe se lit au survol. « [Admin] » reste. */
    public static ChatType.Bound leger(ServerPlayer lecteur, ChatType.Bound type, String texte) {
        // Messages privés : en rose, avec un son pour qui le reçoit
        boolean recu = type.chatType().is(ChatType.MSG_COMMAND_INCOMING);
        if (recu || type.chatType().is(ChatType.MSG_COMMAND_OUTGOING)) {
            if (recu) sonner(lecteur);
            var prive = format(lecteur, recu ? "prive_recu" : "prive_envoye");
            return prive.isEmpty() ? type : new ChatType.Bound(prive.get(), sansEquipe(type.name()), type.targetName().map(Tchat::sansEquipe));
        }
        String pseudo = type.name().getStyle().getInsertion();
        if (!type.chatType().is(ChatType.CHAT) || pseudo == null) return type;
        // Son pseudo cité par quelqu'un d'autre : en doré, avec un son
        String moi = lecteur.getScoreboardName();
        boolean cite = !moi.equals(pseudo) && Pattern.compile("(?<![A-Za-z0-9_])" + Pattern.quote(moi) + "(?![A-Za-z0-9_])", Pattern.CASE_INSENSITIVE).matcher(texte).find();
        if (cite) sonner(lecteur);
        var format = format(lecteur, cite ? "mention" : "tchat");
        if (format.isEmpty()) return type;
        ServerPlayer a = lecteur.server.getPlayerList().getPlayerByName(pseudo);
        String equipe = a == null ? null : Equipes.nom(a.getUUID());
        TextColor teinte = couleur(type.name(), pseudo);
        MutableComponent nom = pseudo(pseudo).withStyle(type.name().getStyle()).withStyle(s -> s.withColor(teinte))
            .withStyle(s -> s.withHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_TEXT, Component.literal((equipe == null ? "" : "Équipe : " + equipe + "\n") + "Clique pour lui écrire en privé"))));
        if (a != null && PalmaServeur.estAdmin(a.getUUID()))
            nom = Component.empty().withStyle(s -> s.withInsertion(pseudo)).append(Component.literal("[Admin] ").withStyle(ChatFormatting.RED, ChatFormatting.BOLD)).append(nom);
        return new ChatType.Bound(format.get(), nom, type.targetName());
    }

    /** « ★ Aneyrah · Carbone concentré » : le nom en retrait, le titre en couleur, sa description au survol. */
    public static Component ligne(String signe, ChatFormatting couleur, Component qui, Component titre) {
        return Component.empty().withStyle(ChatFormatting.GRAY)
            .append(Component.literal(signe + " ").withStyle(couleur)).append(qui).append(Component.literal(" · ")).append(titre);
    }

    /** Vrai si ce message annonçait une quête finie : il a alors été réécrit, ou masqué. */
    public static boolean quete(ServerPlayer lecteur, Component message) {
        String t = message.getString(), marque = null;
        for (String m : MARQUES) if (t.contains(m)) { marque = m; break; }
        if (marque == null || t.contains(">") || !t.endsWith("]")) return false; // « > » : un joueur qui écrit la même phrase
        String avant = t.substring(0, t.indexOf(marque)), auteur = avant.substring(avant.lastIndexOf(' ') + 1);
        ServerPlayer a = lecteur.server.getPlayerList().getPlayerByName(auteur);
        String equipe = a == null ? null : Equipes.nom(a.getUUID());
        boolean sienne = lecteur == a || equipe != null && equipe.equals(Equipes.nom(lecteur.getUUID()));
        if (cache(lecteur, "quetes") && !sienne) return true;
        String nom = equipe == null ? auteur : equipe;
        MutableComponent qui = pseudo(nom);
        for (Component c : message.toFlatList()) if (c.getStyle().getColor() != null && c.getString().contains(nom)) { qui.withStyle(s -> s.withColor(c.getStyle().getColor())); break; }
        Component fin = message.getSiblings().isEmpty() ? message : message.getSiblings().getLast(); // garde la couleur et la description au survol
        String titre = t.substring(t.indexOf(marque) + marque.length() + 1, t.length() - 1);
        boolean porte = marque.contains("porte") || marque.contains("gate");
        lecteur.sendSystemMessage(ligne("✔", porte ? ChatFormatting.LIGHT_PURPLE : ChatFormatting.AQUA, qui,
            Component.literal((!porte ? "" : marque.contains("porte") ? "Nouvelle porte : " : "New gate: ") + titre).withStyle(fin.getStyle())), false);
        return true;
    }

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
