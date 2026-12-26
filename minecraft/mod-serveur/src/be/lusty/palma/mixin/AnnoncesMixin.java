package be.lusty.palma.mixin;

import be.lusty.palma.Tchat;
import java.util.function.Function;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.players.PlayerList;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

// Chacun peut masquer ces annonces et les succès des autres avec /tchat.
// « X a rejoint la partie » devient « + X », « X a quitté la partie » devient « − X », comme sur Discord.
// Seul ce que voient les joueurs change : le journal garde « joined the game », lu par le bot (historique.js).
@Mixin(PlayerList.class)
public class AnnoncesMixin {
    @ModifyVariable(
        method = "broadcastSystemMessage(Lnet/minecraft/network/chat/Component;Ljava/util/function/Function;Z)V",
        at = @At("HEAD"), argsOnly = true)
    private Function<ServerPlayer, Component> palma$presences(Function<ServerPlayer, Component> pourChacun, Component message) {
        if (!(message.getContents() instanceof TranslatableContents t) || t.getArgs().length == 0) return pourChacun;
        if (t.getKey().startsWith("chat.type.advancement.") && t.getArgs()[0] instanceof Component qui) {
            String auteur = qui.getStyle().getInsertion();
            return j -> Tchat.cache(j, "succes") && !j.getScoreboardName().equals(auteur) ? null : pourChacun.apply(j);
        }
        boolean arrivee = t.getKey().startsWith("multiplayer.player.joined");
        if (!arrivee && !t.getKey().equals("multiplayer.player.left")) return pourChacun;
        if (!(t.getArgs()[0] instanceof Component nom)) return pourChacun;
        // Minecraft range le pseudo seul (sans l'équipe) dans « insertion » ; le style garde la couleur, le survol et le clic
        String pseudo = nom.getStyle().getInsertion();
        Component ligne = Component.empty()
            .append(Component.literal(arrivee ? "+ " : "− ").withStyle(arrivee ? ChatFormatting.GREEN : ChatFormatting.RED, ChatFormatting.BOLD))
            .append(pseudo == null ? nom : Component.literal(pseudo).withStyle(nom.getStyle()));
        return j -> Tchat.cache(j, "arrivees") ? null : ligne;
    }
}
