package be.lusty.palma.mixin;

import com.mojang.brigadier.tree.CommandNode;
import com.mojang.brigadier.tree.RootCommandNode;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

// Liste des commandes envoyée à chaque joueur (une copie) : sans celles dont il ne peut rien faire.
// Des mods laissent voir le nom à tous et ne vérifient les droits que sur la suite, ex. /addmahou.
@Mixin(Commands.class)
public class CommandesMixin {
    @ModifyArg(method = "sendCommands", at = @At(value = "INVOKE", target = "Lnet/minecraft/network/protocol/game/ClientboundCommandsPacket;<init>(Lcom/mojang/brigadier/tree/RootCommandNode;)V"))
    private RootCommandNode<SharedSuggestionProvider> palma$utiles(RootCommandNode<SharedSuggestionProvider> liste) { palma$inutile(liste); return liste; }

    @Unique
    private static boolean palma$inutile(CommandNode<SharedSuggestionProvider> n) {
        n.getChildren().removeIf(CommandesMixin::palma$inutile);
        return n.getCommand() == null && n.getRedirect() == null && n.getChildren().isEmpty();
    }
}
