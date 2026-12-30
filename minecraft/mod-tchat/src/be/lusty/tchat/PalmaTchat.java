package be.lusty.tchat;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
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
            Screen s = e.getScreen();
            int bouton = e.getButton();
            if (!visibles(s) || bouton != GLFW.GLFW_MOUSE_BUTTON_LEFT && bouton != GLFW.GLFW_MOUSE_BUTTON_MIDDLE) return;
            Place p = sous(s, e.getMouseX(), e.getMouseY());
            if (Prives.ouvert(s) && (p == null || p.o != null) && Prives.clic(s, e.getMouseX(), e.getMouseY())) { e.setCanceled(true); return; }
            if (p == null || bouton == GLFW.GLFW_MOUSE_BUTTON_MIDDLE && (p.o == null || p.o.joueur == null)) return;
            if (p.o == null) Prives.basculer(s, p.x);
            else if (bouton == GLFW.GLFW_MOUSE_BUTTON_MIDDLE || p.croix(e.getMouseX())) fermer(p.o);
            else choisir(p.o);
            clac();
            e.setCanceled(true);
        });
        NeoForge.EVENT_BUS.addListener((ScreenEvent.MouseScrolled.Pre e) -> {
            if (!visibles(e.getScreen()) || !Prives.dessus(e.getMouseX(), e.getMouseY())) return;
            Prives.defiler(e.getScrollDeltaY());
            e.setCanceled(true);
        });
        NeoForge.EVENT_BUS.addListener((ScreenEvent.KeyPressed.Pre e) -> {
            if (e.getKeyCode() == GLFW.GLFW_KEY_ESCAPE && visibles(e.getScreen()) && Prives.ouvert(e.getScreen())) { Prives.fermer(); e.setCanceled(true); return; }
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
        NeoForge.EVENT_BUS.addListener((ClientPlayerNetworkEvent.LoggingOut e) -> { vue = Onglet.TOUT; Onglet.PRIVES.clear(); for (Onglet o : Onglet.FIXES) o.nonLus = 0; });
    }

    static void clac() { Minecraft.getInstance().getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK.value(), 1f, 0.25f)); }

    /** « Équipe » seulement si FTB Teams est là. */
    private static List<Onglet> fixes() {
        boolean equipe = Equipe.disponible();
        return Onglet.FIXES.stream().filter(o -> o != Onglet.EQUIPE || equipe).toList();
    }
    private static List<Onglet> onglets() {
        List<Onglet> liste = new ArrayList<>(fixes());
        liste.addAll(Onglet.PRIVES);
        return liste;
    }

    /** Ferme une discussion privée. Ses messages restent dans « Tout », et reviennent si on la rouvre. */
    static void fermer(Onglet o) {
        Onglet.PRIVES.remove(o);
        if (vue == o) choisir(Onglet.TOUT);
    }

    public static void choisir(Onglet o) {
        o.nonLus = 0;
        if (vue == o) return;
        vue = o;
        Minecraft.getInstance().gui.getChat().rescaleChat(); // refait la liste affichée, filtrée par ChatComponentMixin
    }

    public static void recu(Component message) {
        String avec = Onglet.prive(message) ? Onglet.interlocuteur(message) : null;
        if (avec != null) Onglet.ouvre(avec); // on nous écrit, ou on écrit avec /msg : la discussion s'ouvre, sans changer d'onglet
        Onglet o = Onglet.de(message);
        if (o == vue || deMoi(message)) return;
        if (o.joueur != null || vue == Onglet.TOUT || !vue.montre(message)) o.nonLus++;
    }

    private static boolean deMoi(Component m) {
        var moi = Minecraft.getInstance().player;
        if (Onglet.priveEnvoye(m)) return true;
        if (moi != null && Onglet.equipe(m)) return moi.getScoreboardName().equals(m.getSiblings().get(0).getString());
        return moi != null && m.getContents() instanceof TranslatableContents t && (t.getKey().equals("chat.type.text") || t.getKey().equals(Onglet.MESSAGE))
            && t.getArgs().length > 0 && t.getArgs()[0] instanceof Component nom && moi.getScoreboardName().equals(nom.getStyle().getInsertion());
    }

    /** Ce qu'on écrit dans cet onglet n'est pas pour le tchat public. */
    public static boolean reserve() { return vue == Onglet.EQUIPE || vue.joueur != null; }
    public static void envoyerReserve(String texte) { if (vue.joueur != null) Prives.envoyer(vue.joueur, texte); else Equipe.envoyer(texte); }

    /** On écrit depuis un onglet qui ne montrerait pas le résultat : retour à « Tout ». */
    public static void envoye(String texte) {
        if (vue == Onglet.EQUIPE && (!texte.startsWith("/") || texte.startsWith("/ftbteams msg "))) return;
        if (vue.joueur != null && (!texte.startsWith("/") || texte.toLowerCase(Locale.ROOT).matches("/(msg|tell|w) " + vue.joueur.toLowerCase(Locale.ROOT) + " .*"))) return;
        boolean commande = texte.startsWith("/"), prive = texte.matches("(?i)/(msg|tell|w|r|me|teammsg|tm)\\b.*");
        if (vue == Onglet.TOUT || (commande && !prive ? vue == Onglet.SERVEUR : vue == Onglet.JOUEURS)) return;
        choisir(Onglet.TOUT);
    }

    /** Cachés pendant qu'on tape une commande : les propositions du jeu s'affichent au même endroit. */
    private static boolean visibles(Screen s) { return s instanceof ChatScreen c && !((Saisie) c).palma$texte().startsWith("/"); }

    static String compte(int n) { return n == 0 ? "" : n > 99 ? "99+" : String.valueOf(n); }
    private static String compte(Onglet o) { return o == Onglet.TOUT ? "" : compte(o.nonLus); }

    private static final String PLUS = "+", CROIX = "×";
    private static int largeur(Font f, Component titre, String n, boolean croix) { return MARGE * 2 + f.width(titre) + (n.isEmpty() ? 0 : 4 + f.width(n)) + (croix ? 4 + f.width(CROIX) : 0); }
    private static int largeur(Font f, Onglet o) { return largeur(f, o.titre(), compte(o), o.joueur != null); }

    /** Un onglet à l'écran ; sans onglet, c'est le bouton « + », qui compte les non lus des discussions qui n'ont pas la place. */
    private record Place(Onglet o, Component titre, String n, int x, int l) {
        boolean croix(double sx) { return o != null && o.joueur != null && sx >= x + l - MARGE - 8; }
    }

    static int haut(Screen s) { return s.height - 15 - HAUTEUR; }

    private static List<Place> places(Screen s) {
        Font f = Minecraft.getInstance().font;
        List<Onglet> prives = new ArrayList<>(Onglet.PRIVES);
        int libre = s.width - 4 - 30; // 30 : le bouton « + » et son compte
        for (Onglet o : fixes()) libre -= largeur(f, o) + ECART;
        for (Onglet o : prives) libre -= largeur(f, o) + ECART;
        // Pas assez de place : les plus anciennes discussions sont cachées, jamais celle qu'on lit. Ctrl+Tab et « + » y mènent toujours.
        int caches = 0;
        for (Onglet o : Onglet.PRIVES) {
            if (libre >= 0) break;
            if (o == vue) continue;
            prives.remove(o);
            caches += o.nonLus;
            libre += largeur(f, o) + ECART;
        }
        List<Onglet> liste = new ArrayList<>(fixes());
        liste.addAll(prives);
        List<Place> places = new ArrayList<>();
        int x = 2;
        for (Onglet o : liste) {
            int l = largeur(f, o);
            places.add(new Place(o, o.titre(), compte(o), x, l));
            x += l + ECART;
        }
        Component plus = Component.literal(PLUS);
        places.add(new Place(null, plus, compte(caches), x, largeur(f, plus, compte(caches), false)));
        return places;
    }

    private static Place sous(Screen s, double x, double y) {
        if (y < haut(s) || y >= haut(s) + HAUTEUR) return null;
        for (Place p : places(s)) if (x >= p.x && x < p.x + p.l) return p;
        return null;
    }

    public static void dessiner(Screen s, GuiGraphics g, int sx, int sy) {
        if (!visibles(s)) return;
        Font f = Minecraft.getInstance().font;
        int haut = haut(s);
        g.pose().pushPose();
        g.pose().translate(0, 0, 60); // au-dessus de la barre d'objets
        for (Place p : places(s)) {
            int x = p.x, l = p.l, droite = x + l - MARGE;
            boolean actif = p.o == null ? Prives.ouvert(s) : p.o == vue, survol = sy >= haut && sy < haut + HAUTEUR && sx >= x && sx < x + l;
            boolean surBarre = x + l > s.width / 2 - 92 && x < s.width / 2 + 92; // barre d'objets dessous : fond plein, sinon illisible
            g.fill(x, haut, x + l, haut + HAUTEUR, (actif ? 0x202020 : survol ? 0x303030 : surBarre ? 0x101010 : 0) | (surBarre ? 0xFF : actif ? 0xE0 : survol ? 0xC0 : 0xA0) << 24);
            if (actif) g.fill(x, haut + HAUTEUR - 1, x + l, haut + HAUTEUR, p.o != null && p.o.joueur != null ? 0xFFFF55FF : 0xFFFFC53D); // rose, comme les messages privés
            g.drawString(f, p.titre, x + MARGE, haut + 3, actif ? 0xFFFFFF : survol ? 0xE0E0E0 : 0xA8A8A8, false);
            if (p.o != null && p.o.joueur != null) {
                g.drawString(f, CROIX, droite - f.width(CROIX), haut + 3, survol && p.croix(sx) ? 0xFF5555 : 0x808080, false);
                droite -= 4 + f.width(CROIX);
            }
            if (!p.n.isEmpty()) g.drawString(f, p.n, droite - f.width(p.n), haut + 3, 0xFFC53D, false);
        }
        Prives.dessiner(s, g, sx, sy);
        g.pose().popPose();
        // Rappel de qui va lire, juste après le curseur
        if (!((Saisie) s).palma$texte().isEmpty()) return;
        if (vue == Onglet.EQUIPE) g.drawString(f, Component.translatable("palma_tchat.ecrire_equipe"), 12, s.height - 12, 0x808080, false);
        else if (vue.joueur != null) g.drawString(f, Component.translatable("palma_tchat.ecrire_joueur", vue.joueur), 12, s.height - 12, 0x808080, false);
    }

    /** Ce qui est écrit dans la zone de saisie (ChatScreenMixin). */
    public interface Saisie { String palma$texte(); }
}
