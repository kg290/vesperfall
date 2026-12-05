# Ocarina of Time gameplay and visual references

The user supplied nine gameplay references for this version. They guided the silhouette, camera height, visibility of landmarks, distribution of plants and rocks, color changes between regions, and the placement of the HUD.

## Gameplay research

The PC fan-remake walkthrough indexes Kokiri Forest at 1:08 and Hyrule Field at 34:00. I used those two locations to structure the transition from a sheltered grove to an open field where a player can navigate by the skyline. The videos were identified through their indexed chapters and descriptions. The supplied screenshots provided the visual reference. [Forest chapter](https://www.youtube.com/watch?v=SDRKrckVEfo&t=68s) · [Field chapter](https://www.youtube.com/watch?v=SDRKrckVEfo&t=2040s)

The original game's action button changes with nearby objects and people. Its fairy assists the player, and playing an instrument is a world interaction. In Merevale, one button approaches a villager, operates a sluice, or rings the bell. The player can practice the ocarina anywhere. Its three-note phrase changes the state of the shrine when played there. [Ocarina of Time instruction manual](https://manuals.plus/m/440190e37c0e17c667d563c75c1e6bccba087d5b5dbee5b849d4ba8258c2a850)

## From the nine images to playable locations

| Reference | In Merevale |
| --- | --- |
| 1 · Volcanic rock and embers | Ashfall Ridge has a molten spring, fissures, particles, local haze and a heat hazard. |
| 2 · Split mountain over grassland | A two-summit volcano is visible from the valley, with successive ridges behind the field. |
| 3 · Stream, grotto and moving traveler | The traveler can jump, roll, and follow the river to its stone bridge. A winged fairy points toward an unfinished objective. |
| 4 · Castle beyond a meadow | Pale round towers, flags, crenellations, a gate and a hilltop keep break the horizon north of the bridge. |
| 5 · Cave approach | A boulder-framed root passage opens beside the western trail. |
| 6 · Overgrown stone clearing | Ferns, irregular stones, forest mist and drifting lights enclose the musical shrine. |
| 7 · Sunlit sandstone street | Ochre Market has terraces, shop fronts, pottery, fabric awnings and hanging goods. |
| 8 · Wooded stairs | The grove trail rises through a short stone stair and a hollow passage. |
| 9 · Ranch on the horizon | Follow the eastern road to the fenced farm and working windmill. |

The heart row, stamina bar, instrument slot, context prompt and player marker all respond to game state. The west and east puzzles may be visited in either order, and the player can explore beyond the main route.

## Three.js implementation

The requested scene, glTF and materials guides informed the matching local import map, timer-based render loop, shadow and pixel budgets, animated GLB loading, camera framing and lighting. The same Three.js r187 release supplies the core runtime and its addons. [Game-development skill collection](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) · [Web engine skills](https://gamedev-skills.github.io/awesome-gamedev-agent-skills/web-engines/)

The ferry story, geography, environmental geometry, map art, plant textures and musical phrases were made for this project. Link's appearance comes from the Blender file supplied with the request.
