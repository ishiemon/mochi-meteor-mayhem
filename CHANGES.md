# Changes Summary

## Modified
- `main.ts`: Updated the top header comment (lines 1–13) to describe **MOCHI METEOR MAYHEM** while preserving `buildDossier` and all verification logic unchanged.
- `shots.json`: Updated to the 4 deterministic shot entries (`1-start.jpg`, `2-play.jpg`, `3-training.jpg`, `4-end.jpg`).
- `game/index.html`: Rewrote page title, dark indigo background, accessible canvas description, and module script boot for MOCHI METEOR MAYHEM.
- `game/src/config.js`: Defined field/player/boss/enemy/power-up/Golden Mochi/palette constants, 12 waves (96 patterns, boss waves 6 & 12), 24 trials, and live `computeScaleStats()` / `formatScaleBanner()` helpers.
- `game/src/random.js`: Preserved mulberry32 PRNG and added deterministic `.range()`, `.int()`, and `.pick()` helpers.
- `game/src/input.js`: Implemented WASD/Arrow/mouse movement, Space/click hold-to-fire, Shift dash, M mute, T training toggle, P/Esc pause, and Enter restart.
- `game/src/world.js`: Implemented wave spawning, 6 enemy movement/attack behaviors, 2-phase SUMI-O boss with breakable Ink Crown, Paper Star collisions, Golden Mochi & 3 power-up effects, combo multiplier, trial evaluation, event log, live commentary formatting, per-wave history/deciders, and bullet-clear loop safety fix.
- `game/src/render.js`: Implemented folded-paper night-market backdrop, giant PUN (42.2% frame height in play), SUMI-O + cracked crown, 6 origami enemies, always-visible play HUD, separate headline & commentary strip layers, title screen with scale banner, training dojo (hitboxes + frame-data table + 24-trial checklist), and game-over screen (score-per-wave graph + wave decider labels).
- `game/src/shots.js`: Implemented deterministic `start`, `play`, `training`, and `end` shot staging scenes.
- `game/src/main.js`: Implemented fixed-timestep loop, screen transitions (Title, Play, Training, Paused, Game Over), sound event flushing, localStorage best score, and `?shot=` capture readiness hook.

## Created
- `game/src/sound.js`: Procedural WebAudio oscillator sound synthesizer with mute toggle.
- `tests/run-tests.mjs`: Zero-dependency Node test suite (syntax check, module loading, data integrity, scripted scoring/combo simulation, determinism check, and 10,000-frame chaos/fuzz test).
- `screenshots/1-start.jpg`, `screenshots/2-play.jpg`, `screenshots/3-training.jpg`, `screenshots/4-end.jpg`: Fresh 1280x720 Playwright captures.
- `REVIEW.md`: Test, fuzz, visual review, screenshot, and dossier verification report.
- `CHANGES.md`: Summary of created, modified, and removed files.

## Removed
- `screenshots/3-end.jpg`: Removed starter Block Dodger screenshot (replaced by `3-training.jpg` and `4-end.jpg`).
