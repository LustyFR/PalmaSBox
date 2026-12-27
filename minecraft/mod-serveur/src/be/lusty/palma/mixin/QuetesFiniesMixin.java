package be.lusty.palma.mixin;

import be.lusty.palma.Tchat;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// « X a terminé la quête [...] » est écrit joueur par joueur par palma_ile.js, un script du pack : Tchat.quete le reconnaît à son texte.
// Il devient « ✔ Équipe · Quête » (une quête se fait par équipe), ou rien pour qui les masque avec /tchat.
@Mixin(ServerPlayer.class)
public class QuetesFiniesMixin {
    @Inject(method = "sendSystemMessage(Lnet/minecraft/network/chat/Component;Z)V", at = @At("HEAD"), cancellable = true)
    private void palma$quete(Component message, boolean barre, CallbackInfo i) {
        if (!barre && Tchat.quete((ServerPlayer) (Object) this, message)) i.cancel();
    }
}
