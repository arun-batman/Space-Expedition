# Space Expedition

A first-person trip to the Moon or Mars that runs in the browser. Walk aboard a rocket, learn what every part of the ship does, launch, float, land, and explore.

Play: https://arun-batman.github.io/Space-Expedition/

## Controls
- Phone: drag on the left to walk, on the right to look. Tap a label to walk there automatically.
- Computer: WASD or arrow keys to walk, drag to look, E to interact, Space to jump.

## Develop
`site/` is the finished game. `src/` is the code.

    npm install
    npm run build     # writes site/game.js
    npm start         # serves site/ on http://localhost:8123

The words on every card are in `src/content.js`. Pushing to `main` publishes the site.

Built with three.js (MIT). Fonts: Unbounded and Lexend (SIL Open Font License).
