package be.lusty.tchat;

import java.util.Arrays;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.sounds.SoundEvents;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import org.lwjgl.glfw.GLFW;

// Onglets du tchat, chez le joueur seulement : rien n'est perdu, seule la vue est triée.
// Clic, ou Ctrl+Tab (Ctrl+Maj+Tab dans l'autre sens). L'onglet choisi reste actif une fois le tchat fermé.
@Mod(value = "palma_tchat", dist = Dist.CLIENT)
public class PalmaTchat {
    private static final int HAUTEUR = 13, MARGE = 5, ECART = 2;
    public static Onglet vue = Onglet.TOUT;

    public PalmaTchat() {
        NeoForge.EVENT_BUS.addListener((ScreenEvent.MouseButtonPressed.Pre e) -> {
            if (!visibles(e.getScreen()) || e.getButton() != 0) return;
            Onglet o = sous(e.getScreen(), e.getMouseX(), e.getMouseY());
            if (o == null) return;
            choisir(o);
            Minecraft.getInstance().getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK.value(), 1f, 0.25f));
            e.setCanceled(true);
        });
        NeoForge.EVENT_BUS.addListener((ScreenEvent.KeyPressed.Pre e) -> {
            if (!(e.getScreen() instanceof ChatScreen) || e.getKeyCode() != GLFW.GLFW_KEY_TAB || (e.getModifiers() & GLFW.GLFW_MOD_CONTROL) == 0) return;
            List<Onglet> liste = onglets();
            int n = liste.size(), pas = (e.getModifiers() & GLFW.GLFW_MOD_SHIFT) != 0 ? n - 1 : 1;
            choisir(liste.get((Math.max(liste.indexOf(vue), 0) + pas) % n));
            e.setCanceled(true);
        });
        // Au-dessus de la tête, le serveur ne peut poser que 16 couleurs : le nom de Lusty reprend ici celles de son logo (Tchat.logo du mod serveur)
        NeoForge.EVENT_BUS.addListener((PlayerEvent.NameFormat e) -> {
            if ("LustyFR".equals(e.getEntity().getGameProfile().getName())) e.setDisplayname(Component.empty()
                .append(Component.literal("Lusty").withStyle(s -> s.withColor(0xF4F8FF).withBold(true)))
                .append(Component.literal("FR").withStyle(s -> s.withColor(0x2E7BFF).withBold(true))));
        });
        // Autre serveur ou autre monde : on repart de « Tout »
        NeoForge.EVENT_BUS.addListener((ClientPlayerNetworkEvent.LoggingOut e) -> { vue = Onglet.TOUT; for (Onglet o : Onglet.values()) o.nonLus = 0; });
    }

    /** « Équipe » seulement si FTB Teams est là. */
    private static List<Onglet> onglets() {
        boolean equipe = Equipe.disponible();
        return Arrays.stream(Onglet.values()).filter(o -> o != Onglet.EQUIPE || equipe).toList();
    }

    public static void choisir(Onglet o) {
        o.nonLus = 0;
        if (vue == o) return;
        vue = o;
        Minecraft.getInstance().gui.getChat().rescaleChat(); // refait la liste affichée, filtrée par ChatComponentMixin
    }

    public static void recu(Component message) {
        Onglet o = Onglet.de(message);
        if (o != vue && !deMoi(message) && !(vue != Onglet.TOUT && Onglet.prive(message))) o.nonLus++;
    }

    private static boolean deMoi(Component m) {
        var moi = Minecraft.getInstance().player;
        if (moi != null && Onglet.equipe(m)) return moi.getScoreboardName().equals(m.getSiblings().get(0).getString());
        return moi != null && m.getContents() instanceof TranslatableContents t && (t.getKey().equals("chat.type.text") || t.getKey().equals(Onglet.MESSAGE))
            && t.getArgs().length > 0 && t.getArgs()[0] instanceof Component nom && moi.getScoreboardName().equals(nom.getStyle().getInsertion());
    }

    /** On écrit depuis un onglet qui ne montrerait pas le résultat : retour à « Tout ». */
    public static void envoye(String texte) {
        if (vue == Onglet.EQUIPE && (!texte.startsWith("/") || texte.startsWith("/ftbteams msg "))) return;
        boolean commande = texte.startsWith("/"), prive = texte.matches("(?i)/(msg|tell|w|r|me|teammsg|tm)\\b.*");
        if (vue == Onglet.TOUT || (commande && !prive ? vue == Onglet.SERVEUR : vue == Onglet.JOUEURS)) return;
        choisir(Onglet.TOUT);
    }

    /** Cachés pendant qu'on tape une commande : les propositions du jeu s'affichent au même endroit. */
    private static boolean visibles(Screen s) { return s instanceof ChatScreen c && !((Saisie) c).palma$texte().startsWith("/"); }

    private static String compte(Onglet o) { return o == Onglet.TOUT || o.nonLus == 0 ? "" : o.nonLus > 99 ? "99+" : String.valueOf(o.nonLus); }
    private static int largeur(Font f, Onglet o) { String n = compte(o); return MARGE * 2 + f.width(o.titre()) + (n.isEmpty() ? 0 : 4 + f.width(n)); }

    private static Onglet sous(Screen s, double x, double y) {
        int haut = s.height - 15 - HAUTEUR, gauche = 2;
        if (y < haut || y >= haut + HAUTEUR) return null;
        for (Onglet o : onglets()) {
            int l = largeur(Minecraft.getInstance().font, o);
            if (x >= gauche && x < gauche + l) return o;
            gauche += l + ECART;
        }
        return null;
    }

    public static void dessiner(Screen s, GuiGraphics g, int sx, int sy) {
        if (!visibles(s)) return;
        Font f = Minecraft.getInstance().font;
        Onglet survol = sous(s, sx, sy);
        int haut = s.height - 15 - HAUTEUR, x = 2;
        g.pose().pushPose();
        g.pose().translate(0, 0, 60); // au-dessus de la barre d'objets
        for (Onglet o : onglets()) {
            int l = largeur(f, o);
            boolean actif = o == vue;
            g.fill(x, haut, x + l, haut + HAUTEUR, actif ? 0xE0202020 : o == survol ? 0xC0303030 : 0xA0000000);
            if (actif) g.fill(x, haut + HAUTEUR - 1, x + l, haut + HAUTEUR, 0xFFFFC53D);
            g.drawString(f, o.titre(), x + MARGE, haut + 3, actif ? 0xFFFFFF : o == survol ? 0xE0E0E0 : 0xA8A8A8, false);
            String n = compte(o);
            if (!n.isEmpty()) g.drawString(f, n, x + l - MARGE - f.width(n), haut + 3, 0xFFC53D, false);
            x += l + ECART;
        }
        g.pose().popPose();
        // Rappel de qui va lire, juste après le curseur
        if (vue == Onglet.EQUIPE && ((Saisie) s).palma$texte().isEmpty()) g.drawString(f, Component.translatable("palma_tchat.ecrire_equipe"), 12, s.height - 12, 0x808080, false);
    }

    /** Ce qui est écrit dans la zone de saisie (ChatScreenMixin). */
    public interface Saisie { String palma$texte(); }
}
