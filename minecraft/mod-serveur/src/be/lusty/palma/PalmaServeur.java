package be.lusty.palma;

import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.ChatFormatting;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.GameType;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import org.slf4j.LoggerFactory;

// /admin (opérateurs seulement) : spectateur, invisible, commandes et terrains protégés ouverts. Les objets se donnent avec /give. Refaire /admin pour redevenir comme avant.
// Hors de ce mode, un opérateur est un joueur normal : ni commandes d'admin, ni créatif, ni protection contournée (DroitsMixin).
// Chaque entrée et sortie est écrite dans le journal : le bot la montre dans l'historique du panel (historique.js).
// Le « [Admin] » du chat et de la liste Tab est posé par palma_reglages.js, qui lit estAdmin().
@Mod("palma_serveur")
public class PalmaServeur {
    private static final String CLE = "palma_admin"; // mode de jeu d'avant ; gardé avec le joueur, même après une mort ou un redémarrage
    private static final String DEBUT = "palma_admin_debut";
    private static final Set<UUID> ADMINS = ConcurrentHashMap.newKeySet();

    public PalmaServeur() {
        NeoForge.EVENT_BUS.addListener((RegisterCommandsEvent e) ->
            e.getDispatcher().register(Commands.literal("admin").requires(s -> s.getPlayer() != null && operateur(s.getPlayer())).executes(PalmaServeur::basculer)));
        Tchat.preparer();
        Jour.preparer();
        Menus.preparer();
        // Avant d'entrer dans le monde : sinon les autres le voient un instant à sa reconnexion
        NeoForge.EVENT_BUS.addListener((EntityJoinLevelEvent e) -> { if (e.getEntity() instanceof ServerPlayer j && garde(j).contains(CLE)) ADMINS.add(j.getUUID()); });
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedInEvent e) -> { if (e.getEntity() instanceof ServerPlayer j) arrivee(j); });
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedOutEvent e) -> {
            if (ADMINS.remove(e.getEntity().getUUID()) && e.getEntity() instanceof ServerPlayer j) noter(j, "s'est déconnecté, toujours en mode admin");
        });
    }

    private static void noter(ServerPlayer j, String quoi) { LoggerFactory.getLogger("Palma Serveur").info("[ModeAdmin] {} {}", j.getScoreboardName(), quoi); }
    private static String duree(ServerPlayer j) {
        long min = Math.max(0, (System.currentTimeMillis() - garde(j).getLong(DEBUT)) / 60000);
        return garde(j).contains(DEBUT) ? " après " + (min < 1 ? "moins d'une minute" : min < 60 ? min + " min" : min / 60 + " h " + min % 60 + " min") : "";
    }

    public static boolean estAdmin(UUID id) { return ADMINS.contains(id); }
    public static boolean operateur(ServerPlayer j) { return j.server.getPlayerList().isOp(j.getGameProfile()); } // dans ops.json, en mode admin ou non

    static CompoundTag garde(ServerPlayer j) {
        CompoundTag t = j.getPersistentData();
        if (!t.contains(Player.PERSISTED_NBT_TAG)) t.put(Player.PERSISTED_NBT_TAG, new CompoundTag());
        return t.getCompound(Player.PERSISTED_NBT_TAG);
    }

    private static int basculer(CommandContext<CommandSourceStack> c) throws CommandSyntaxException {
        ServerPlayer j = c.getSource().getPlayerOrException();
        if (estAdmin(j.getUUID())) quitter(j); else entrer(j);
        return 1;
    }

    private static void entrer(ServerPlayer j) {
        garde(j).putString(CLE, j.gameMode.getGameModeForPlayer().getName());
        garde(j).putLong(DEBUT, System.currentTimeMillis());
        activer(j);
        noter(j, "est passé en mode admin");
        annoncer(j, "est passé en mode admin");
        dire(j, "Mode admin activé : spectateur et invisible. Objets : /give. /admin pour arrêter.", ChatFormatting.GREEN);
    }

    private static void activer(ServerPlayer j) {
        ADMINS.add(j.getUUID());
        j.server.getPlayerList().sendPlayerPermissionLevel(j); // ses commandes d'admin apparaissent
        j.setGameMode(GameType.SPECTATOR);
        terrains(j, true);
        rafraichir(j);
    }

    private static void quitter(ServerPlayer j) {
        GameType avant = GameType.byName(garde(j).getString(CLE), GameType.SURVIVAL);
        if (!avant.isSurvival()) avant = GameType.SURVIVAL; // créatif et spectateur : seulement en mode admin
        if (garde(j).contains(CLE)) annoncer(j, "a quitté le mode admin");
        noter(j, garde(j).contains(CLE) ? "a quitté le mode admin" + duree(j) : "a été remis en survie (opérateur hors mode admin)");
        garde(j).remove(CLE);
        garde(j).remove(DEBUT);
        ADMINS.remove(j.getUUID());
        j.server.getPlayerList().sendPlayerPermissionLevel(j);
        degager(j);
        if (!j.onGround() && avant.isSurvival()) j.addEffect(new MobEffectInstance(MobEffects.SLOW_FALLING, 600, 0, false, false)); // sorti en plein vol
        j.resetFallDistance();
        j.setGameMode(avant);
        terrains(j, false);
        rafraichir(j);
        dire(j, "Mode admin arrêté : tu es de nouveau un joueur normal.", ChatFormatting.YELLOW);
    }

    // Toujours en mode admin après une reconnexion ; s'il n'est plus opérateur, il redevient normal
    private static void arrivee(ServerPlayer j) {
        if (!garde(j).contains(CLE)) {
            if (operateur(j) && (!j.gameMode.isSurvival() || (ModList.get().isLoaded("ftbchunks") && Terrains.ouverts(j.getUUID())))) quitter(j); // droits gardés d'avant cette règle
            return;
        }
        if (!operateur(j)) { quitter(j); return; }
        activer(j);
        noter(j, "s'est connecté en mode admin");
        annoncer(j, "s'est connecté en mode admin");
        dire(j, "Tu es toujours en mode admin. /admin pour arrêter.", ChatFormatting.GREEN);
    }

    // Un spectateur traverse les murs : sorti dans la roche, il y étoufferait. On le remonte à la première place libre.
    private static void degager(ServerPlayer j) {
        var taille = j.getDimensions(Pose.STANDING); var monde = j.serverLevel();
        if (monde.noCollision(taille.makeBoundingBox(j.position()))) return;
        for (int y = Math.max(j.getBlockY(), monde.getMinBuildHeight()) + 1; y <= monde.getMaxBuildHeight(); y++) {
            Vec3 p = new Vec3(j.getBlockX() + 0.5, y, j.getBlockZ() + 0.5);
            if (libre(j, taille.makeBoundingBox(p))) { j.teleportTo(p.x, p.y, p.z); return; }
        }
    }
    private static boolean libre(ServerPlayer j, AABB place) { return j.serverLevel().noCollision(place) && !j.serverLevel().containsAnyLiquid(place); }

    // Recalcule tout de suite qui voit ce joueur, et qui il voit
    private static void rafraichir(ServerPlayer j) { j.serverLevel().getChunkSource().move(j); }

    private static void terrains(ServerPlayer j, boolean ouverts) { if (ModList.get().isLoaded("ftbchunks")) Terrains.ouvrir(j.getUUID(), ouverts); }

    // Aux autres joueurs, en jeu seulement : ni le journal, ni Discord
    private static void annoncer(ServerPlayer j, String quoi) {
        Component m = Component.literal("[Admin] ").withStyle(ChatFormatting.RED).append(Tchat.pseudo(j.getScoreboardName()).withStyle(ChatFormatting.GRAY)).append(Component.literal(" " + quoi + ".").withStyle(ChatFormatting.GRAY));
        for (ServerPlayer autre : j.server.getPlayerList().getPlayers()) if (autre != j) autre.sendSystemMessage(m);
    }

    private static void dire(ServerPlayer j, String texte, ChatFormatting couleur) {
        j.sendSystemMessage(Component.literal("[Admin] ").withStyle(ChatFormatting.RED).append(Component.literal(texte).withStyle(couleur)));
    }
}
