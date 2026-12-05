# Characters

The active traveler was converted from the supplied `Adult_Link_Hero_of_Time.blend`. Its tunic, cap, boots, shield, scabbard, and sheathed hilt are drawn from the source. Its runtime armature and Idle, Walk, and Run animations were created for this game. The procedural Blender surfaces use the source’s base colors, metallic values, and roughness in glTF.

Orin, the ferry keeper, uses the supplied body as a base. His russet coat, ochre shoulder wrap, short watch cap, silver beard, and ferry pole distinguish him from the traveler. His stationary rig carries a separate idle animation.

His daughter pilots the returning ferry. Her blue coat, tied-back chestnut hair, red neckerchief, and boat pole are separately modeled or adapted from the supplied source. Her deck idle shifts her weight with the ferry.

The backup hooded traveler comes from Kay Lousberg’s [KayKit Adventurers 1.0](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0) and is distributed under [CC0](./KAYKIT-LICENSE.txt). This copy retains its embedded texture and original rig.

To use another character, point `model` in `avatar.json` to its self-contained GLB. The game centers the feet and scales it to 1.75 world units. Set `forward` to `"-Z"` if the character was authored facing negative Z. Named Idle, Walk, Run, and Roll clips are recognized automatically.
