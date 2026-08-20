# Magic Shot

A polished, addictive mobile puzzle game inspired by Water Sort Puzzle mechanics, reimagined with an original magical fantasy theme. Sort glowing magical liquids into enchanted glass bottles until every bottle holds a single color.

No build step required — it's plain HTML/CSS/JS with ES modules.

## Run it locally

```
npx serve -l 5173 .
```

Then open `http://127.0.0.1:5173` in a browser. (Opening `index.html` directly via `file://` won't work reliably because of ES module import restrictions — use a local server.)

## Project structure

```
index.html              Screens/markup
css/styles.css           All visual styling, animations, theming
js/
  core/                  Pure game logic, no DOM
    pourLogic.js          Pour validation + state transitions
    solver.js             BFS solver — validates levels & powers hints
    levelGenerator.js     Procedural, difficulty-scaled, solver-validated levels
    colors.js             Original magical color palette
    saveSystem.js         localStorage persistence
    currency.js           Coins/rewards
    powerUps.js           Magic Power definitions
  ui/                     DOM rendering + animation, no game rules
    bottleView.js          Bottle rendering, pour/selection animations
    levelMap.js            Level select screen
    popups.js               Modals (level complete, daily reward, settings)
    tutorial.js             Guided first-level tutorial
  audio/audioManager.js    Synthesized SFX/music via WebAudio (no external assets)
  game.js                  Orchestrator: state machine + screen wiring
  main.js                  Bootstrap
```

## Notes

- Every level is procedurally generated and validated solvable by a BFS solver before it's shown to the player — unsolvable candidates are rejected and regenerated.
- Audio is synthesized at runtime (no external audio files to license).
- This is a browser build; wrapping with Capacitor/Cordova is the natural next step for an app-store release.
