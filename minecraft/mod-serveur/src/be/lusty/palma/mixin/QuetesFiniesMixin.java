package be.lusty.palma.mixin;

import be.lusty.palma.Tchat;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// « X a terminé la quête [...] » est écrit joueur par joueur par palma_ile.js, un script du pack : on le reconnaît à son texte. Ses propres quêtes restent.
@Mixin(ServerPlayer.class)
public class QuetesFiniesMixin {
    @Inject(method = "sendSystemMessage(Lnet/minecraft/network/chat/Component;Z)V", at = @At("HEAD"), cancellable = true)
    private void palma$quete(Component message, boolean barre, CallbackInfo i) {
        ServerPlayer j = (ServerPlayer) (Object) this;
        if (barre || !Tchat.cache(j, "quetes")) return;
        String t = message.getString();
        int p = t.indexOf(" a terminé la quête ["); if (p < 0) p = t.indexOf(" a ouvert une nouvelle porte : ["); if (p < 0) p = t.indexOf(" has completed the quest ["); if (p < 0) p = t.indexOf(" has opened a new ");
        if (p >= 0 && !t.contains(">") && !t.substring(0, p).endsWith(j.getScoreboardName())) i.cancel();
    }
}
