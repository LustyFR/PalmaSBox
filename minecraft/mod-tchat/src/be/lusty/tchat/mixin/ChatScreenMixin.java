package be.lusty.tchat.mixin;

import be.lusty.tchat.PalmaTchat;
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
public class ChatScreenMixin implements PalmaTchat.Saisie {
    @Shadow protected EditBox input;
    @Override public String palma$texte() { return input == null ? "" : input.getValue(); }

    // Avant les bulles d'aide, dessinées à la fin de render
    @Inject(method = "render", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/components/EditBox;render(Lnet/minecraft/client/gui/GuiGraphics;IIF)V"))
    private void palma$onglets(GuiGraphics g, int x, int y, float t, CallbackInfo i) { PalmaTchat.dessiner((Screen) (Object) this, g, x, y); }

    @Inject(method = "handleChatInput", at = @At("HEAD"))
    private void palma$envoi(String texte, boolean garder, CallbackInfo i) { if (!texte.isBlank()) PalmaTchat.envoye(texte.strip()); }
}
