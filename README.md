# Echoes of Merevale

A short third-person Three.js adventure. A bell has fallen silent, and the ferry keeper’s daughter is trying to find her way home through the fog. Talk to Orin in the south meadow. The watermill and the forest shrine can be solved in either order. Their echoes bring the north bell back to life.

## Play

From this directory, start a static web server, then open [the game](http://127.0.0.1:4175/).

```sh
python -m http.server 4175 --bind 127.0.0.1
```

Use a browser with WebGL 2. Three.js r187, the character models, terrain textures and other runtime assets are served locally. The main story is designed to fit within five minutes. You can continue roaming after the ending.

| Action | Control |
| --- | --- |
| Walk / sprint | WASD or arrows / hold Shift |
| Look / zoom | Drag the scenery or hold Q or Z / scroll |
| Center camera behind the traveler | R |
| Jump / roll | X / Space |
| Talk or use a landmark | E |
| Ocarina / notes | O / 1, 2, 3 |
| World map / pause | M / Esc |

Touch controls include a movement stick, drag camera, jump, roll, and tap-to-interact. The pause menu has a lower graphics setting. The ferry quest is saved in this browser after each discovery. **Start over** resets that quest.

## Inside the valley

The castle gate, volcanic spring, sandstone market, ranch, stone bridge and forest passage share a continuous 3D terrain. Buildings, trees and riverbanks affect where the character can walk. Hot rock drains hearts, and the fairy returns the traveler to the meadow when the last heart is lost.

The traveler is the supplied `Adult_Link_Hero_of_Time.blend`, exported as a rigged GLB. Source and character credits are in [the character notes](assets/characters/CREDITS.md). The art direction and gameplay references are recorded in [the research notes](RESEARCH.md).

## Verification

Serve the game as above. A Node environment with Playwright and a Chrome browser can run the keyboard playthrough.

```sh
node tests/playthrough.cjs http://127.0.0.1:4175/
```

Set `ARTIFACT_DIR` to choose where screenshots are written.
