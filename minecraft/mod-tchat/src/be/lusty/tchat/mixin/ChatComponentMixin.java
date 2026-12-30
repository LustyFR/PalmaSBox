package be.lusty.tchat.mixin;

import be.lusty.tchat.PalmaTchat;
import be.lusty.tchat.Prives;
import net.minecraft.client.GuiMessage;
import net.minecraft.client.gui.components.ChatComponent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Constant;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyConstant;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(ChatComponent.class)
public class ChatComponentMixin {
    @Inject(method = "addMessageToDisplayQueue", at = @At("HEAD"), cancellable = true)
    private void palma$trier(GuiMessage m, CallbackInfo i) {
        if (!PalmaTchat.vue.montre(m.content())) i.cancel();
    }

    @Inject(method = "addMessageToQueue", at = @At("HEAD"))
    private void palma$compter(GuiMessage m, CallbackInfo i) { PalmaTchat.recu(m.content()); }

    // Menu du bouton « + » ouvert par-dessus : ni clic ni bulle pour le message caché dessous
    @Inject(method = {"getClickedComponentStyleAt", "getMessageTagAt"}, at = @At("HEAD"), cancellable = true)
    private void palma$dessous(double x, double y, CallbackInfoReturnable<?> i) { if (Prives.dessus(x, y)) i.setReturnValue(null); }

    // Le jeu ne garde que 100 messages, tous genres confondus : trop peu pour relire un seul onglet
    @ModifyConstant(method = {"addMessageToQueue", "addMessageToDisplayQueue"}, constant = @Constant(intValue = 100))
    private int palma$garder(int max) { return Math.max(max, 1000); }
}
