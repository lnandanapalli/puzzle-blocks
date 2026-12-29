# Puzzle Blocks
An ad-free block puzzle that installs to the home screen and works offline. Everything is saved on the device.

Play: https://lnandanapalli.github.io/puzzle-blocks/

- `js/engine.js` rules and piece dealing · `js/levels.js` 200 adventure levels and daily puzzles
- `js/board.js` board drawing and dragging · `js/game.js` game flow · `js/ui.js` screens
- `js/meta.js` coins, missions, awards · `js/art.js` block styles, boards, icons · `js/audio.js` sound · `js/store.js` saving
- `node tools/sim.mjs` plays thousands of games to check difficulty

No build step. After any change, raise the number in `CACHE` in `sw.js` so installed copies update.
Fonts: Lilita One and Nunito (SIL Open Font License, see `fonts/`).
