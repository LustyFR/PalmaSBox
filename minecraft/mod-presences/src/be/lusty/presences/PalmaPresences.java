package be.lusty.presences;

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
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.GameType;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;

// /admin (opérateurs seulement) : créatif, vol, invisible et terrains protégés ouverts. Refaire /admin pour redevenir comme avant.
// Le « [Admin] » du chat et de la liste Tab est posé par palma_reglages.js, qui lit estAdmin().
@Mod("palma_presences")
public class PalmaPresences {
    private static final String CLE = "palma_admin"; // mode de jeu d'avant ; gardé avec le joueur, même après une mort ou un redémarrage
    private static final Set<UUID> ADMINS = ConcurrentHashMap.newKeySet();

    public PalmaPresences() {
        NeoForge.EVENT_BUS.addListener((RegisterCommandsEvent e) ->
            e.getDispatcher().register(Commands.literal("admin").requires(s -> s.hasPermission(2)).executes(PalmaPresences::basculer)));
        // Avant d'entrer dans le monde : sinon les autres le voient un instant à sa reconnexion
        NeoForge.EVENT_BUS.addListener((EntityJoinLevelEvent e) -> { if (e.getEntity() instanceof ServerPlayer j && garde(j).contains(CLE)) ADMINS.add(j.getUUID()); });
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedInEvent e) -> { if (e.getEntity() instanceof ServerPlayer j) arrivee(j); });
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedOutEvent e) -> ADMINS.remove(e.getEntity().getUUID()));
    }

    public static boolean estAdmin(UUID id) { return ADMINS.contains(id); }

    private static CompoundTag garde(ServerPlayer j) {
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
        activer(j);
        dire(j, "Mode admin activé : créatif, vol, invisible, terrains protégés ouverts. /admin pour arrêter.", ChatFormatting.GREEN);
    }

    private static void activer(ServerPlayer j) {
        ADMINS.add(j.getUUID());
        j.setGameMode(GameType.CREATIVE);
        j.getAbilities().flying = true;
        j.onUpdateAbilities();
        terrains(j, true);
        rafraichir(j);
    }

    private static void quitter(ServerPlayer j) {
        GameType avant = GameType.byName(garde(j).getString(CLE), GameType.SURVIVAL);
        garde(j).remove(CLE);
        ADMINS.remove(j.getUUID());
        if (!j.onGround() && avant.isSurvival()) j.addEffect(new MobEffectInstance(MobEffects.SLOW_FALLING, 600, 0, false, false)); // sorti en plein vol
        j.resetFallDistance();
        j.setGameMode(avant);
        terrains(j, false);
        rafraichir(j);
        dire(j, "Mode admin arrêté : tu es de nouveau visible.", ChatFormatting.YELLOW);
    }

    // Toujours en mode admin après une reconnexion ; s'il n'est plus opérateur, il redevient normal
    private static void arrivee(ServerPlayer j) {
        if (!garde(j).contains(CLE)) return;
        if (!j.hasPermissions(2)) { quitter(j); return; }
        activer(j);
        dire(j, "Tu es toujours en mode admin. /admin pour arrêter.", ChatFormatting.GREEN);
    }

    // Recalcule tout de suite qui voit ce joueur, et qui il voit
    private static void rafraichir(ServerPlayer j) { j.serverLevel().getChunkSource().move(j); }

    private static void terrains(ServerPlayer j, boolean ouverts) { if (ModList.get().isLoaded("ftbchunks")) Terrains.ouvrir(j.getUUID(), ouverts); }

    private static void dire(ServerPlayer j, String texte, ChatFormatting couleur) {
        j.sendSystemMessage(Component.literal("[Admin] ").withStyle(ChatFormatting.RED).append(Component.literal(texte).withStyle(couleur)));
    }
}
