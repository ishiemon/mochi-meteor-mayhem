// Zero-dependency Node 22 test suite for MOCHI METEOR MAYHEM.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const srcDir = join(root, 'game', 'src');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// 1. Syntax & load check of every game JS module
const jsFiles = readdirSync(srcDir).filter((f) => f.endsWith('.js')).sort();
test(`1. syntax check (${jsFiles.length} modules via node --check)`, () => {
  assert.equal(jsFiles.length, 8, 'expected 8 JS modules in game/src');
  for (const file of jsFiles) {
    execFileSync(process.execPath, ['--check', join(srcDir, file)], { stdio: 'pipe' });
  }
});

const configMod = await import('../game/src/config.js');
const randomMod = await import('../game/src/random.js');
const soundMod = await import('../game/src/sound.js');
const inputMod = await import('../game/src/input.js');
const worldMod = await import('../game/src/world.js');
const renderMod = await import('../game/src/render.js');
const shotsMod = await import('../game/src/shots.js');

test('1b. module exports load cleanly in Node', () => {
  assert.equal(typeof configMod.computeScaleStats, 'function');
  assert.equal(typeof randomMod.createRandom, 'function');
  assert.equal(typeof soundMod.createSound, 'function');
  assert.equal(typeof inputMod.createInput, 'function');
  assert.equal(typeof worldMod.createWorld, 'function');
  assert.equal(typeof renderMod.createRenderer, 'function');
  assert.equal(typeof shotsMod.stageShot, 'function');
});

// 2. Wave & data integrity
test('2. wave, enemy, powerup, trial & scale data integrity', () => {
  const { WAVES, ENEMY_KINDS, ENEMY_BY_ID, POWERUPS, TRIALS, computeScaleStats, formatScaleBanner } = configMod;
  assert.equal(WAVES.length, 12);
  assert.equal(ENEMY_KINDS.length, 6);
  assert.equal(POWERUPS.length, 3);
  assert.equal(TRIALS.length, 24);
  assert.equal(WAVES[5].isBoss, true);
  assert.equal(WAVES[5].bossPhase, 1);
  assert.equal(WAVES[11].isBoss, true);
  assert.equal(WAVES[11].bossPhase, 2);

  let patternSum = 0;
  let enemyUnitSum = 0;
  for (const w of WAVES) {
    assert.equal(w.patterns.length, 8, `wave ${w.id} should have 8 patterns`);
    for (const p of w.patterns) {
      assert.ok(ENEMY_BY_ID[p.kind], `unknown enemy kind ${p.kind}`);
      assert.ok(p.count > 0, `pattern ${p.id} count must be > 0`);
      patternSum += 1;
      enemyUnitSum += p.count;
    }
  }
  const stats = computeScaleStats();
  assert.deepEqual(stats, { waves: 12, enemyKinds: 6, patterns: 96, trials: 24, powerups: 3 });
  assert.equal(patternSum, 96);
  assert.ok(enemyUnitSum > 300);
  const banner = formatScaleBanner(stats);
  assert.ok(banner.includes('12 WAVES') && banner.includes('6 ENEMY KINDS') && banner.includes('96 PATTERNS') && banner.includes('24 TRIALS') && banner.includes('3 POWER-UPS'));
});

// 3. Scoring, combo & commentary simulation over a scripted sequence with exact expected totals
test('3. scripted scoring, combo, mochi, shield, boss crown & commentary', () => {
  const { createWorld } = worldMod;
  const { createRandom } = randomMod;
  const { PLAYER } = configMod;
  const w = createWorld(createRandom(7));
  w.reset({ startWave: 1 });

  // Kill 3 Ink Drops (100 base each at combo 1,2,3 -> mult 1.0 -> 300)
  for (let i = 0; i < 3; i += 1) {
    const e = w.spawnEnemy('ink_drop', 300 + i * 40, 200);
    assert.equal(w.applyEnemyHit(e, 1), true);
  }
  assert.equal(w.state.combo, 3);
  assert.equal(w.state.score, 300);

  // Kill 4th enemy (Paper Bat, 150 base): combo becomes 4 -> mult 1.5 -> +225 -> total 525
  const bat = w.spawnEnemy('paper_bat', 460, 200);
  assert.equal(w.applyEnemyHit(bat, 1), true);
  assert.equal(w.state.combo, 4);
  assert.equal(w.state.score, 525);

  // Kill 4 more Ink Drops (combos 5,6,7 at 1.5x = 150*3 = 450; combo 8 at 2.0x = 200) -> +650 -> total 1175
  for (let i = 0; i < 4; i += 1) {
    const e = w.spawnEnemy('ink_drop', 500 + i * 30, 220);
    assert.equal(w.applyEnemyHit(e, 1), true);
  }
  assert.equal(w.state.combo, 8);
  assert.equal(w.state.score, 1175);

  // Golden Mochi when lives = 3 (< maxLives 5): heals to 4, +0 pts -> total 1175
  w.collectGoldenMochi();
  assert.equal(w.state.lives, 4);
  assert.equal(w.state.score, 1175);

  // Golden Mochi when lives = 5 (full): +500 pts -> total 1675
  w.state.lives = PLAYER.maxLives;
  w.collectGoldenMochi();
  assert.equal(w.state.lives, PLAYER.maxLives);
  assert.equal(w.state.score, 1675);

  // Spawn Wave 6 SUMI-O, crack crown (combo becomes 9 -> mult 2.0 -> 100 * 2.0 = 200 -> total 1875)
  w.spawnBoss(1);
  w.state.boss.crownHp = 1;
  w.state.boss.moveName = 'Ink Dive';
  w.state.boss.moveFrame = Math.max(0, w.state.frame - 12);
  w.applyBossHit(1, true);
  assert.equal(w.state.boss.crownCracked, true);
  assert.equal(w.state.combo, 9);
  assert.equal(w.state.score, 1875);
  assert.ok(/SUMI-O/.test(w.state.commentary) && /\d+/.test(w.state.commentary));

  // Shield absorbs hit without losing life or combo
  w.collectPowerup('shield');
  assert.equal(w.state.player.shield, true);
  w.damagePlayer('Ink Dart');
  assert.equal(w.state.player.shield, false);
  assert.equal(w.state.lives, PLAYER.maxLives);
  assert.equal(w.state.combo, 9);

  // Clear invuln and take an unshielded hit: resets combo, loses 1 life, clears nearby bullet
  w.state.player.invuln = 0;
  w.spawnEnemyBullet(w.state.player.x + 50, w.state.player.y, 0, 100, 'Lantern Ghost');
  w.damagePlayer('Lantern Ghost');
  assert.equal(w.state.lives, PLAYER.maxLives - 1);
  assert.equal(w.state.combo, 0);
  assert.equal(w.state.enemyBullets.length, 0);
  assert.ok(/Lantern Ghost/.test(w.state.commentary) && /PUN/.test(w.state.commentary));
});

// 4. Determinism: same seed produces identical spawn sequence & state
test('4. deterministic simulation across identical seeds', () => {
  const { createWorld } = worldMod;
  const { createRandom } = randomMod;
  const { STEP } = configMod;

  function runSim(seed) {
    const w = createWorld(createRandom(seed));
    w.reset({ startWave: 1 });
    for (let f = 0; f < 1200; f += 1) {
      const dx = Math.sin(f * 0.05) > 0.2 ? 1 : Math.sin(f * 0.05) < -0.2 ? -1 : 0;
      const dy = f % 140 < 40 ? -1 : f % 140 < 80 ? 1 : 0;
      w.step(STEP, { dx, dy, fire: f % 3 !== 0, dash: f % 120 === 60 }, 'play');
    }
    return {
      spawnLog: w.state.spawnLog,
      score: w.state.score,
      wave: w.state.wave,
      px: w.state.player.x,
      py: w.state.player.y,
      lives: w.state.lives,
    };
  }

  const a = runSim(42);
  const b = runSim(42);
  const c = runSim(99);
  assert.deepEqual(a, b);
  assert.ok(a.spawnLog.length >= 20);
  assert.notDeepEqual(a.spawnLog, c.spawnLog);
});

// 5. Chaos / fuzz: 10,000 frames of random inputs and random spawns
test('5. chaos/fuzz 10,000 frames without NaN, bounds violations, or exceptions', () => {
  const { createWorld } = worldMod;
  const { createRandom } = randomMod;
  const { ENEMY_KINDS, PLAYER, POWERUPS, STEP } = configMod;

  const fuzzRng = createRandom(20261202);
  const w = createWorld(createRandom(1337));
  w.reset({ startWave: 1 });

  const FRAMES = 10000;
  let resets = 0;
  let totalFuzzedWaves = 0;

  for (let f = 0; f < FRAMES; f += 1) {
    if (w.state.gameOver) {
      resets += 1;
      w.reset({ startWave: 1 + (f % 12) });
    }
    if (f % 97 === 0) {
      const k = ENEMY_KINDS[Math.floor(fuzzRng() * ENEMY_KINDS.length)];
      w.spawnEnemy(k.id, fuzzRng() * 1400 - 60, -20 + fuzzRng() * 200);
    }
    if (f % 211 === 0) {
      const pk = fuzzRng() < 0.4 ? 'golden_mochi' : POWERUPS[Math.floor(fuzzRng() * POWERUPS.length)].id;
      w.spawnPickup(pk, fuzzRng() * 1280, 120 + fuzzRng() * 180);
    }
    if (f % 600 === 0) totalFuzzedWaves += 1;

    const input = {
      dx: fuzzRng() < 0.33 ? -1 : fuzzRng() < 0.66 ? 1 : 0,
      dy: fuzzRng() < 0.33 ? -1 : fuzzRng() < 0.66 ? 1 : 0,
      fire: fuzzRng() < 0.75,
      dash: fuzzRng() < 0.06,
      pointerX: fuzzRng() < 0.2 ? fuzzRng() * 1280 : null,
      pointerY: fuzzRng() < 0.2 ? fuzzRng() * 720 : null,
    };

    w.step(STEP, input, 'play');

    const s = w.state;
    assert.ok(Number.isFinite(s.score) && s.score >= 0, `invalid score at frame ${f}`);
    assert.ok(Number.isInteger(s.lives) && s.lives >= 0 && s.lives <= PLAYER.maxLives, `lives out of bounds: ${s.lives}`);
    assert.ok(Number.isFinite(s.player.x) && Number.isFinite(s.player.y), `NaN player pos at frame ${f}`);
    assert.ok(s.player.x >= 0 && s.player.x <= 1280 && s.player.y >= 0 && s.player.y <= 720, `player out of frame`);
    assert.ok(Number.isFinite(s.combo) && s.combo >= 0);

    for (const e of s.enemies) {
      assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y), 'NaN enemy pos');
    }
    for (const b of s.bullets) {
      assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), 'NaN bullet pos');
    }
    for (const eb of s.enemyBullets) {
      assert.ok(Number.isFinite(eb.x) && Number.isFinite(eb.y), 'NaN enemyBullet pos');
    }
    if (s.boss) {
      assert.ok(Number.isFinite(s.boss.x) && Number.isFinite(s.boss.y), 'NaN boss pos');
    }
  }
  console.log(`   Fuzz summary: ${FRAMES} frames, ${resets} game-over resets, ${totalFuzzedWaves} cycles, final score ${w.state.score}, trials done ${Object.keys(w.state.trialsDone).length}/24`);
});

console.log(`ALL_TESTS_PASSED (${passed} suites)`);
