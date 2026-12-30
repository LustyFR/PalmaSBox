package be.lusty.tchat;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.PlainTextContents;
import net.minecraft.network.chat.contents.TranslatableContents;

/** Un onglet : ceux de base, toujours là, et un par discussion privée ouverte (« joueur » est alors son pseudo). */
public final class Onglet {
    public static final Onglet TOUT = new Onglet("tout", null), JOUEURS = new Onglet("joueurs", null), EQUIPE = new Onglet("equipe", null),
        SUCCES = new Onglet("succes", null), SERVEUR = new Onglet("serveur", null);
    public static final List<Onglet> FIXES = List.of(TOUT, JOUEURS, EQUIPE, SUCCES, SERVEUR);
    /** Discussions privées ouvertes, dans l'ordre d'ouverture. */
    public static final List<Onglet> PRIVES = new ArrayList<>();

    /** Format « Joueur : message » du mod Palma Serveur */
    static final String MESSAGE = "%s : %s", PRIVE = "✉ ", PRIVE_ENVOYE = "✉ toi > ", PRIVE_JEU = "commands.message.display.";
    static final String SANS_EQUIPE = "palma_tchat.sans_equipe", HORS_LIGNE = "palma_tchat.hors_ligne";

    private final String cle;
    public final String joueur;
    public int nonLus;
    private Onglet(String cle, String joueur) { this.cle = cle; this.joueur = joueur; }

    public Component titre() { return joueur != null ? Component.literal(joueur) : Component.translatable("palma_tchat." + cle); }

    /** L'onglet de la discussion avec ce joueur, ou null si elle n'est pas ouverte. */
    static Onglet cherche(String joueur) {
        for (Onglet o : PRIVES) if (o.joueur.equalsIgnoreCase(joueur)) return o;
        return null;
    }

    static Onglet ouvre(String joueur) {
        Onglet o = cherche(joueur);
        if (o == null) PRIVES.add(o = new Onglet(null, joueur));
        return o;
    }

    public static boolean prive(Component m) { return m.getContents() instanceof TranslatableContents t && (t.getKey().startsWith(PRIVE) || t.getKey().startsWith(PRIVE_JEU)); }

    static boolean priveEnvoye(Component m) { return m.getContents() instanceof TranslatableContents t && (t.getKey().startsWith(PRIVE_ENVOYE) || t.getKey().equals(PRIVE_JEU + "outgoing")); }

    /** Avec qui est ce message privé. Le pseudo est dans le nom, pour le clic, quels que soient l'équipe et les couleurs. Null pour la console ou une créature. */
    static String interlocuteur(Component m) {
        if (!(m.getContents() instanceof TranslatableContents t) || t.getArgs().length == 0) return null;
        if (t.getKey().equals(HORS_LIGNE)) return t.getArgs()[0].toString();
        if (!prive(m) || !(t.getArgs()[0] instanceof Component nom)) return null;
        for (Component c : nom.toFlatList()) {
            String pseudo = c.getStyle().getInsertion();
            if (pseudo != null) return pseudo.matches("[A-Za-z0-9_]{1,16}") ? pseudo : null;
        }
        return null;
    }

    /** Message de FTB Teams, en morceaux : « < », joueur, «  @ », équipe, « > », texte. Un joueur ne peut pas l'imiter en l'écrivant. */
    public static boolean equipe(Component m) {
        var s = m.getSiblings();
        return m.getContents() instanceof PlainTextContents p && p.text().equals("<") && s.size() == 5 && s.get(1).getString().equals(" @") && s.get(3).getString().equals("> ");
    }

    /** Un message privé se voit aussi dans tous les onglets de base ; une discussion privée ne montre qu'elle. */
    public boolean montre(Component m) { return this == TOUT || de(m) == this || joueur == null && prive(m); }

    /** Où ranger un message. Les formes viennent du jeu, du mod Palma Serveur (« ★ », « ✔ ») et du bot (« [Discord] »). */
    public static Onglet de(Component message) {
        if (equipe(message)) return EQUIPE;
        if (message.getContents() instanceof TranslatableContents t) {
            String cle = t.getKey(), avec = interlocuteur(message);
            Onglet discussion = avec == null ? null : cherche(avec);
            if (discussion != null) return discussion;
            if (cle.equals(SANS_EQUIPE)) return EQUIPE;
            if (cle.startsWith("chat.type.advancement.")) return SUCCES;
            if (cle.equals("chat.type.text") || cle.equals(MESSAGE) || prive(message) || cle.equals(HORS_LIGNE) || cle.equals("chat.type.emote") || cle.startsWith("chat.type.team.") || cle.startsWith("multiplayer.player.")) return JOUEURS;
        }
        String texte = message.getString();
        if (texte.startsWith("★ ") || texte.startsWith("✔ ")) return SUCCES;
        if (texte.matches("[+−] [A-Za-z0-9_]{1,16}")) return JOUEURS; // arrivées et départs
        if (texte.startsWith("[Discord] ") || texte.matches("(?s)^(\\[[^\\]]{1,40}\\] ?)?<[^>\\n]{1,60}> .*")) return JOUEURS;
        return texte.contains(" a terminé la quête [") || texte.contains(" has completed the quest [") ? SUCCES : SERVEUR;
    }
}
