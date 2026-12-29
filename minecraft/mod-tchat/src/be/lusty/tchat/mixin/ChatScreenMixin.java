package be.lusty.tchat.mixin;

import be.lusty.tchat.Equipe;
import be.lusty.tchat.Onglet;
import be.lusty.tchat.PalmaTchat;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.Screen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ChatScreen.class)
public abstract class ChatScreenMixin implements PalmaTchat.Saisie {
    @Shadow protected EditBox input;
    @Override public String palma$texte() { return input == null ? "" : input.getValue(); }

    // Avant les bulles d'aide, dessinées à la fin de render
    @Inject(method = "render", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/components/EditBox;render(Lnet/minecraft/client/gui/GuiGraphics;IIF)V"))
    private void palma$onglets(GuiGraphics g, int x, int y, float t, CallbackInfo i) { PalmaTchat.dessiner((Screen) (Object) this, g, x, y); }

    @Shadow public abstract String normalizeChatMessage(String texte);

    @Inject(method = "handleChatInput", at = @At("HEAD"), cancellable = true)
    private void palma$envoi(String brut, boolean garder, CallbackInfo i) {
        String texte = normalizeChatMessage(brut);
        if (texte.isEmpty()) return;
        PalmaTchat.envoye(texte);
        if (PalmaTchat.vue != Onglet.EQUIPE || texte.startsWith("/")) return;
        // Onglet Équipe : le message part à l'équipe, pas dans le tchat public
        i.cancel();
        if (garder) Minecraft.getInstance().gui.getChat().addRecentChat(texte);
        Equipe.envoyer(texte);
    }
}
