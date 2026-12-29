package be.lusty.tchat;

import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.PlainTextContents;
import net.minecraft.network.chat.contents.TranslatableContents;

public enum Onglet {
    TOUT, JOUEURS, EQUIPE, SUCCES, SERVEUR;

    /** Format « Joueur : message » du mod Palma Serveur */
    static final String MESSAGE = "%s : %s", PRIVE = "✉ ", SANS_EQUIPE = "palma_tchat.sans_equipe";
    public int nonLus;
    public Component titre() { return Component.translatable("palma_tchat." + name().toLowerCase(java.util.Locale.ROOT)); }

    /** Un message privé se voit dans tous les onglets. */
    public static boolean prive(Component m) { return m.getContents() instanceof TranslatableContents t && (t.getKey().startsWith(PRIVE) || t.getKey().startsWith("commands.message.display.")); }

    /** Message de FTB Teams, en morceaux : « < », joueur, «  @ », équipe, « > », texte. Un joueur ne peut pas l'imiter en l'écrivant. */
    public static boolean equipe(Component m) {
        var s = m.getSiblings();
        return m.getContents() instanceof PlainTextContents p && p.text().equals("<") && s.size() == 5 && s.get(1).getString().equals(" @") && s.get(3).getString().equals("> ");
    }

    /** Où ranger un message. Les formes viennent du jeu, du mod Palma Serveur (« ★ », « ✔ ») et du bot (« [Discord] »). */
    public static Onglet de(Component message) {
        if (equipe(message)) return EQUIPE;
        if (message.getContents() instanceof TranslatableContents t) {
            String cle = t.getKey();
            if (cle.equals(SANS_EQUIPE)) return EQUIPE;
            if (cle.startsWith("chat.type.advancement.")) return SUCCES;
            if (cle.equals("chat.type.text") || cle.equals(MESSAGE) || cle.startsWith(PRIVE) || cle.equals("chat.type.emote") || cle.startsWith("chat.type.team.") || cle.startsWith("multiplayer.player.") || cle.startsWith("commands.message.display.")) return JOUEURS;
        }
        String texte = message.getString();
        if (texte.startsWith("★ ") || texte.startsWith("✔ ")) return SUCCES;
        if (texte.matches("[+−] [A-Za-z0-9_]{1,16}")) return JOUEURS; // arrivées et départs
        if (texte.startsWith("[Discord] ") || texte.matches("(?s)^(\\[[^\\]]{1,40}\\] ?)?<[^>\\n]{1,60}> .*")) return JOUEURS;
        return texte.contains(" a terminé la quête [") || texte.contains(" has completed the quest [") ? SUCCES : SERVEUR;
    }
}
