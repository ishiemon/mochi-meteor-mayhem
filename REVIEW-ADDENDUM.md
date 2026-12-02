# MOCHI METEOR MAYHEM — Review Addendum (v2)

## Change 1 — Scale Banner (`game/src/config.js`, `game/src/render.js`, `tests/run-tests.mjs`)
- **Computed `totalEnemies`**: `476` (sum of `p.count` over all `96` patterns across all `12` waves in `WAVES`).
- **Before**:
  `12 WAVES · 6 ENEMY KINDS · 96 PATTERNS · 24 TRIALS · 3 POWER-UPS`
- **After**:
  `12 WAVES · 476 ENEMIES · 6 ENEMY KINDS · 96 PATTERNS · 24 TRIALS · 3 POWER-UPS`
- All values in `computeScaleStats()` (`waves`, `totalEnemies`, `enemyKinds`, `patterns`, `trials`, `powerups`) are computed live from `WAVES`, `ENEMY_KINDS`, `TRIALS`, and `POWERUPS`.

## Change 2 — Play Scene (`?shot=play&seed=1` — `game/src/shots.js`, `game/src/world.js`, `game/src/render.js`)
- **Boss Overlap**: **None**.
  - **PUN** is placed left-of-centre at `(360, 496)` (horizontal span `256..464`, vertical span `344..648`, full `304 px` height).
  - **SUMI-O** is placed on the right at `(935, 326)` (horizontal span `781..1085`, vertical span `206..488`), completely inside the `1280x720` frame with a `317 px` horizontal separation from PUN.
- **Distinct Enemy Kinds Visible Simultaneously**: **5** distinct kinds drawn at normal scale:
  1. `Ink Drop` (`(150, 240)`)
  2. `Lantern Ghost` (`(218, 368)`)
  3. `Paper Bat` (`(595, 245)`)
  4. `Star Jelly` (`(565, 398)`)
  5. `Mochi Thief` (`(1160, 368)`)
- **Projectiles & Pickups**: `4` enemy bullets in flight (`SUMI-O` x2, `Star Jelly`, `Lantern Ghost`), `3` active player Paper Stars (after the 4th star strikes SUMI-O's crown on the staged step), `1` Golden Mochi (`(665, 505)`), and `1` Star Burst pickup (`(124, 518)`).
- **Live Boss Threat Callout (in-scene)**:
  - `SUMI-O · CROWN 3/3 CRACKED`
  - `CROWN VOLLEY IN 18 FRAMES`
  - Derived directly from `boss.crownCrackStage`, `boss.crownStages`, `boss.nextMoveName`, and `boss.nextMoveFrames` in `world.js` (`syncBossThreat`).
- **Preserved HUD & Overlays**: Top-left hearts + `SHIELD` + `RAPID 4.2s`, top-centre score (`009800` / `20-HIT COMBO x3.5`), top-right `WAVE 6 / 12`, headline `INK KING CRACKED!` (`350 PTS · 20-HIT COMBO`), and bottom commentary strip.

## Change 3 — End Scene (`?shot=end&seed=1` — `game/src/shots.js`, `game/src/world.js`, `game/src/render.js`)
- **Final Verdict Headline**:
  `VERDICT: NIGHT FALLS — PUN FALLS AT WAVE 7` (with `FINAL SCORE: 22350` prominent in the summary bar; victory runs render `VERDICT: THE MARKET STANDS — PUN PREVAILS`).
- **Wave Verdict Stamps List** (derived via `deriveWaveVerdict(rec)` from each wave's simulated outcome data):
  - `W1`: `PERFECT` (`damageTaken: 0`, `cleared: true`)
  - `W2`: `CLEARED` (`damageTaken: 1`, `cleared: true`)
  - `W3`: `PERFECT` (`damageTaken: 0`, `cleared: true`)
  - `W4`: `CLEARED` (`damageTaken: 1`, `cleared: true`)
  - `W5`: `PERFECT` (`damageTaken: 0`, `cleared: true`)
  - `W6`: `BOSS DOWN` (`bossDefeated: true`, `cleared: true`)
  - `W7`: `FELLED` (`cleared: false`, run-ending wave)
- **Totals Strip Values** (computed from the simulated run's `waveSummaries` / `state.stats`):
  `ENEMIES FELLED 195 · MAX COMBO 24 · MOCHI SAVED 3`

## Verification Results
- **Syntax Check (`node --check`)**: `8 / 8` modules in `game/src/` exited `0` (`config.js`, `input.js`, `main.js`, `random.js`, `render.js`, `shots.js`, `sound.js`, `world.js`).
- **Test Suite (`node tests/run-tests.mjs`)**: `ALL_TESTS_PASSED (6 suites)`:
  - Suite 1: `syntax check (8 modules via node --check)` — PASS
  - Suite 1b: `module exports load cleanly in Node` — PASS
  - Suite 2: `wave, enemy, powerup, trial & scale data integrity` (`totalEnemies === 476`, exact new banner string) — PASS
  - Suite 3: `scripted scoring, combo, mochi, shield, boss crown & commentary` — PASS
  - Suite 4: `deterministic simulation across identical seeds` — PASS
  - Suite 5: `chaos/fuzz 10,000 frames without NaN, bounds violations, or exceptions` (`10000` frames, `10` game-over resets, `17` cycles, final score `1260`, trials done `2/24`) — PASS
- **Regenerated Screenshots (1280×720 JPEG, all ≤ 256 KiB / 262,144 bytes)**:
  - `screenshots/1-start.jpg`: `1280x720`, `91,275` bytes (`89.1 KiB`)
  - `screenshots/2-play.jpg`: `1280x720`, `108,262` bytes (`105.7 KiB`)
  - `screenshots/3-training.jpg`: `1280x720`, `144,899` bytes (`141.5 KiB`)
  - `screenshots/4-end.jpg`: `1280x720`, `132,569` bytes (`129.5 KiB`)
- **Hand-In Dossier (`MAKEFUN_OUTPUT_DIR=out node main.ts`)**:
  - Exit code `0`, `out/dossier.json` (`746,180` bytes), `out/game/` (`9` files, `105,955` total bytes), `out/screenshots/` synced with all 4 regenerated screenshots.
