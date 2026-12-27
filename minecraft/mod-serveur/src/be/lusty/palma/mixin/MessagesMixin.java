package be.lusty.palma.mixin;

import be.lusty.palma.Tchat;
import net.minecraft.network.chat.ChatType;
import net.minecraft.network.chat.OutgoingChatMessage;
import net.minecraft.server.level.ServerPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

// « <[Équipe] Joueur> message » devient « Joueur : message » à l'écran. Le journal garde « <...> », lu par le bot et discord-notif.sh.
@Mixin(ServerPlayer.class)
public class MessagesMixin {
    @ModifyVariable(method = "sendChatMessage", at = @At("HEAD"), argsOnly = true)
    private ChatType.Bound palma$leger(ChatType.Bound type, OutgoingChatMessage message) { return Tchat.leger((ServerPlayer) (Object) this, type, message.content().getString()); }
}
