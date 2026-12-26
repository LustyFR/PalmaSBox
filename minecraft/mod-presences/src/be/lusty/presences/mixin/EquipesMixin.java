package be.lusty.presences.mixin;

import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.monster.Enemy;
import org.objectweb.asm.Opcodes;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

// Un monstre qui ramasse un objet reste compté dans la limite et disparaît comme les autres, avec l'objet.
// Les affaires d'un joueur mort sont dans sa tombe (Graveless), jamais au sol. Va avec despawnWhenHoldingItems = false (Utilitarian), sinon l'objet retombe.
@Mixin(Mob.class)
public abstract class EquipesMixin {
    @Shadow private boolean persistenceRequired;

    @Redirect(method = "setItemSlotAndDropWhenKilled", at = @At(value = "FIELD", target = "Lnet/minecraft/world/entity/Mob;persistenceRequired:Z", opcode = Opcodes.PUTFIELD))
    private void palma$garde(Mob mob, boolean valeur) {
        if (!(mob instanceof Enemy)) persistenceRequired = valeur;
    }
}
