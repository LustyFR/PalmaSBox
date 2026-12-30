package be.lusty.tchat;

import java.util.Comparator;
import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.PlayerFaceRenderer;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.network.chat.Component;

// Discussions privées : le menu du bouton « + », et l'envoi. Tout passe par le /msg du jeu, l'autre joueur n'a donc pas besoin du mod.
public final class Prives {
    private static final int LIGNE = 12, LIGNES = 10, BORD = 3;
    private static Screen ouvertSur; // fermé tout seul avec le tchat : l'écran suivant n'est plus le même
    private static int gauche, defile;

    static boolean ouvert(Screen s) { return s != null && s == ouvertSur; }
    static void fermer() { ouvertSur = null; }
    static void basculer(Screen s, int x) {
        ouvertSur = ouvert(s) ? null : s;
        gauche = x;
        defile = 0;
    }

    /** Les autres joueurs connectés, comme dans la liste Tab. */
    private static List<PlayerInfo> joueurs() {
        var moi = Minecraft.getInstance().player;
        if (moi == null) return List.of();
        return moi.connection.getListedOnlinePlayers().stream().filter(j -> !j.getProfile().getId().equals(moi.getUUID()))
            .sorted(Comparator.comparing(j -> j.getProfile().getName(), String.CASE_INSENSITIVE_ORDER)).toList();
    }

    /** Messages pas encore lus de ce joueur, utile quand son onglet n'a pas la place. */
    private static String nonLus(PlayerInfo j) {
        Onglet o = Onglet.cherche(j.getProfile().getName());
        return o == null ? "" : PalmaTchat.compte(o.nonLus);
    }

    private record Cadre(int x, int y, int l, int h) {
        boolean contient(double sx, double sy) { return sx >= x && sx < x + l && sy >= y && sy < y + h; }
    }
    private static Cadre cadre(Screen s, List<PlayerInfo> liste) {
        Font f = Minecraft.getInstance().font;
        int l = f.width(liste.isEmpty() ? Component.translatable("palma_tchat.personne") : Component.translatable("palma_tchat.choisir"));
        for (PlayerInfo j : liste) {
            String n = nonLus(j);
            l = Math.max(l, 11 + f.width(j.getProfile().getName()) + (n.isEmpty() ? 0 : 6 + f.width(n)));
        }
        l += BORD * 2 + 4;
        int h = LIGNE * (1 + Math.min(liste.size(), LIGNES)) + BORD;
        return new Cadre(Math.max(2, Math.min(gauche, s.width - l - 2)), PalmaTchat.haut(s) - 2 - h, l, h);
    }

    /** Souris sur le menu ouvert : le tchat dessous ne doit ni réagir ni montrer ses bulles. */
    public static boolean dessus(double x, double y) {
        Screen s = Minecraft.getInstance().screen;
        return ouvert(s) && cadre(s, joueurs()).contient(x, y);
    }

    private static int ligne(Cadre c, int nombre, double x, double y) {
        if (!c.contient(x, y) || y < c.y + LIGNE) return -1;
        int n = (int) ((y - c.y - LIGNE) / LIGNE);
        return n < Math.min(nombre, LIGNES) && n + defile < nombre ? n + defile : -1;
    }

    /** Clic pendant que le menu est ouvert : vrai s'il était dessus. À côté, le menu se ferme. */
    static boolean clic(Screen s, double x, double y) {
        List<PlayerInfo> liste = joueurs();
        Cadre c = cadre(s, liste);
        if (!c.contient(x, y)) { fermer(); return false; }
        int n = ligne(c, liste.size(), x, y);
        if (n < 0) return true;
        PalmaTchat.choisir(Onglet.ouvre(liste.get(n).getProfile().getName()));
        PalmaTchat.clac();
        fermer();
        return true;
    }

    static void defiler(double pas) { defile = borne(defile - (int) Math.signum(pas), joueurs().size()); }
    private static int borne(int n, int nombre) { return Math.max(0, Math.min(n, nombre - LIGNES)); }

    static void dessiner(Screen s, GuiGraphics g, int sx, int sy) {
        if (!ouvert(s)) return;
        Font f = Minecraft.getInstance().font;
        List<PlayerInfo> liste = joueurs();
        defile = borne(defile, liste.size()); // un joueur a pu partir
        Cadre c = cadre(s, liste);
        int survol = ligne(c, liste.size(), sx, sy);
        g.fill(c.x, c.y, c.x + c.l, c.y + c.h, 0xF0181818);
        g.renderOutline(c.x, c.y, c.l, c.h, 0xFF505050);
        g.drawString(f, Component.translatable(liste.isEmpty() ? "palma_tchat.personne" : "palma_tchat.choisir"), c.x + BORD + 1, c.y + 3, 0xA8A8A8, false);
        for (int i = 0; i < Math.min(liste.size(), LIGNES); i++) {
            PlayerInfo j = liste.get(i + defile);
            int y = c.y + LIGNE * (i + 1);
            if (i + defile == survol) g.fill(c.x + 1, y, c.x + c.l - 1, y + LIGNE, 0xFF383838);
            PlayerFaceRenderer.draw(g, j.getSkin(), c.x + BORD + 1, y + 2, 8);
            g.drawString(f, j.getProfile().getName(), c.x + BORD + 12, y + 2, i + defile == survol ? 0xFFFFFF : 0xD0D0D0, false);
            String n = nonLus(j);
            if (!n.isEmpty()) g.drawString(f, n, c.x + c.l - 5 - f.width(n), y + 2, 0xFFC53D, false);
        }
        if (liste.size() <= LIGNES) return;
        int h = LIGNE * LIGNES, barre = Math.max(8, h * LIGNES / liste.size()), y = c.y + LIGNE + (h - barre) * defile / (liste.size() - LIGNES);
        g.fill(c.x + c.l - 3, y, c.x + c.l - 1, y + barre, 0xFF808080);
    }

    /** Écrit à ce joueur. Déconnecté, rien ne part : jamais dans le tchat public. */
    static void envoyer(String joueur, String texte) {
        Minecraft jeu = Minecraft.getInstance();
        if (jeu.player == null) return;
        if (jeu.player.connection.getPlayerInfo(joueur) != null) jeu.player.connection.sendCommand("msg " + joueur + " " + texte);
        else jeu.gui.getChat().addMessage(Component.translatable(Onglet.HORS_LIGNE, joueur).withStyle(ChatFormatting.GRAY));
    }
}
