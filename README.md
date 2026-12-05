# Vesperfall — The Unrung Bell

Vey, a cicada courier, arrives in a city where the warning bell has begun stealing voices. Speak to Iona in Ashbell Ward. The western kilns and upper choir are open from the start. Each holds a lost tone and a shortcut home.

## Play

Open `index.html` directly, or run `python -m http.server 4175 --bind 127.0.0.1` from this folder and open [the game](http://127.0.0.1:4175). The game uses HTML Canvas and Web Audio. All illustrations, fonts and game code load locally.

| Action | Input |
| --- | --- |
| Move and aim | A/D or ←/→ to move. W/S or ↑/↓ to aim. |
| Jump and dash | Space to jump. Hold for more height. Shift to dash. |
| Slash | J. Aim up for an upstroke or down in midair for a diagonal strike. A successful downstrike rebounds. |
| Mend or Pulse | Q to mend while standing still. K to release a damaging ring. Each uses three resonance. Land blade hits to replenish it. |
| Talk, inspect or travel | E. Press again to advance dialogue. |
| Echo Pin | F after earning it. Rest at the vigil bench to reload. |
| Map, journal and pause | M for the map, Tab from the game canvas for the journal, Esc to close a panel or pause. |

On a touchscreen, hold a direction while tapping a second control to jump or aim a slash. Tap the interaction prompt to speak or enter a doorway. Conversations and the map suspend combat. The vigil bench records a checkpoint for the current play session.

## Chapter and design

Seven connected rooms make up one short chapter. The two district routes work in either order. Orris’s missing tally is an optional errand with a combat-tool reward. The main story ends when Vey reaches the refuge and rings its bell.

The [design and research notes](RESEARCH.md) trace the reference material through to the level layout, combat economy, art and sound.

## Verification

Run `node engine.test.mjs` to check both routes, combat, the optional quest, checkpoint recovery and the ending. With a local web server, Chrome and Playwright available to Node, run `node tests/playthrough.cjs http://127.0.0.1:4175` to repeat the keyboard playthrough in a browser. The browser driver supplies animation timestamps to accelerate the run and reads game state for observations.

## Vercel

Import the folder as a static project, choose **Other** as the framework, leave the build command empty and serve the root directory. The project has no install step or runtime service. [Vercel build configuration](https://vercel.com/docs/builds/configure-a-build)
