# Toutes les 2 s : remplit la faim des joueurs qui sont sur l'île du spawn (même zone que le pack : rayon 52 autour de 0, 0)
execute in minecraft:overworld as @a[x=-52,y=226,z=-52,dx=104,dy=400,dz=104] at @s positioned 0.0 ~ 0.0 if entity @s[distance=..52] run effect give @s minecraft:saturation 1 19 true
schedule function palma_reglages:nourrir 2s replace
