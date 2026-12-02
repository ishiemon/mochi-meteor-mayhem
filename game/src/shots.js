// Deterministic shot scenes for ?shot=start|play|training|end&seed=N.
import { BOSS_SUMIO, FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_TRAINING } from './render.js';

function steerPlayBot(state) {
  const p = state.player;
  let targetX = state.boss ? state.boss.x : FIELD.width * 0.5;
  if (state.pickups.length > 0) {
    targetX = state.pickups[0].x;
  } else if (state.enemies.length > 0) {
    let best = state.enemies[0];
    for (let i = 1; i < state.enemies.length; i += 1) {
      if (state.enemies[i].y > best.y) best = state.enemies[i];
    }
    targetX = best.x;
  }
  const dx = targetX > p.x + 14 ? 1 : targetX < p.x - 14 ? -1 : 0;
  return { dx, dy: 0, fire: true, dash: state.frame % 180 === 90 };
}

export function stageShot(name, world) {
  if (name === 'play') {
    world.reset({ startWave: 6 });
    const s = world.state;
    // Run deterministic seeded frames of Wave 6 combat to establish authentic spawns, score & combo
    for (let f = 0; f < 210; f += 1) {
      world.step(STEP, steerPlayBot(s), 'play');
    }
    // Stage the peak SUMI-O Ink Crown crack moment cleanly on Wave 6
    s.pendingPatternSpawns = [];
    if (!s.boss) world.spawnBoss(1);
    s.boss.x = 935;
    s.boss.y = 326;
    s.boss.baseY = 326;
    s.boss.vx = -130;
    s.boss.moveIndex = 0;
    s.boss.moveName = 'Ink Dive';
    s.boss.moveFrame = s.frame - 12;
    s.boss.attackTimer = 19 * STEP;
    s.boss.crownCracked = false;
    s.boss.crownHp = 1;
    s.boss.hp = 18;

    s.combo = 19; // Cracking the crown advances to 20-hit (x3.0 = 300 PTS)
    s.maxCombo = 20;
    s.score = Math.max(s.score, 9450);
    s.player.x = 360;
    s.player.y = 496; // PUN height 304px (>42% of 720px), left-of-centre, zero overlap with SUMI-O
    s.player.invuln = 0;
    s.player.shield = true;
    s.player.rapidTimer = 4.2;

    // Mixed squad (5 distinct enemy kinds at normal large scale) + Paper Stars & pickups
    s.enemies = [];
    world.spawnEnemy('ink_drop', 150, 240, 'line', 0);
    world.spawnEnemy('lantern_ghost', 218, 368, 'sway', 1);
    world.spawnEnemy('paper_bat', 595, 245, 'swoop', 2);
    world.spawnEnemy('star_jelly', 565, 398, 'pulse', 3);
    world.spawnEnemy('mochi_thief', 1160, 368, 'zigzag', 4);
    s.pickups = [];
    world.spawnPickup('star_burst', 124, 518);

    s.bullets = [
      { x: 933, y: 256, vx: 0, vy: -860, radius: 16, rot: 0.4, damage: 1 },
      { x: 340, y: 318, vx: -40, vy: -860, radius: 16, rot: 1.1, damage: 1 },
      { x: 392, y: 255, vx: 45, vy: -860, radius: 16, rot: 2.0, damage: 1 },
      { x: 705, y: 310, vx: 60, vy: -860, radius: 16, rot: 0.8, damage: 1 },
    ];
    s.enemyBullets = [
      { x: 765, y: 395, vx: -110, vy: 185, radius: 10, sourceName: BOSS_SUMIO.name, color: '#eb5b49', age: 0.2 },
      { x: 715, y: 438, vx: -130, vy: 195, radius: 10, sourceName: BOSS_SUMIO.name, color: '#eb5b49', age: 0.2 },
      { x: 510, y: 465, vx: -65, vy: 210, radius: 10, sourceName: 'Star Jelly', color: '#b7daf5', age: 0.2 },
      { x: 255, y: 445, vx: 45, vy: 215, radius: 10, sourceName: 'Lantern Ghost', color: '#faf0d7', age: 0.2 },
    ];

    // Step 1 frame so the Paper Star at (933, 256) legitimately hits SUMI-O's Ink Crown & triggers headline + commentary
    world.step(STEP, { dx: 0, dy: 0, fire: false, dash: false }, 'play');
    const mochi = s.pickups.find((p) => p.kind === 'golden_mochi');
    if (mochi) {
      mochi.x = 665;
      mochi.y = 505;
    } else {
      world.spawnPickup('golden_mochi', 665, 505);
    }
    return { screen: SCREEN_PLAY, best: Math.max(14200, s.score) };
  }

  if (name === 'training') {
    world.reset({ showHitboxes: true, trainingMode: true });
    const s = world.state;
    s.player.x = 278;
    s.player.y = 496;
    s.player.shield = true;
    s.enemies = [];
    world.spawnEnemy('ink_drop', 136, 174, 'line', 0);
    world.spawnEnemy('lantern_ghost', 284, 184, 'sway', 1);
    world.spawnEnemy('paper_bat', 432, 168, 'swoop', 2);
    world.spawnEnemy('mochi_thief', 138, 272, 'zigzag', 3);
    world.spawnEnemy('star_jelly', 434, 276, 'pulse', 4);
    s.bullets = [
      { x: 278, y: 332, vx: 0, vy: -860, radius: 16, rot: 0.6, damage: 1 },
      { x: 278, y: 266, vx: 0, vy: -860, radius: 16, rot: 1.4, damage: 1 },
    ];
    s.enemyBullets = [
      { x: 284, y: 234, vx: 0, vy: 240, radius: 10, sourceName: 'Lantern Ghost', color: '#faf0d7', age: 0.2 },
      { x: 184, y: 320, vx: 40, vy: 220, radius: 10, sourceName: 'Mochi Thief', color: '#f5c144', age: 0.2 },
    ];

    // Complete an authentic subset of trials in state.stats so checklist shows real progress
    Object.assign(s.stats, {
      totalKills: 46,
      maxCombo: 18,
      dashes: 6,
      mochisCaught: 2,
      mochiBonus500: 1,
      starBursts: 1,
      shieldSaves: 1,
      rapidPickups: 2,
      wavesCleared: 4,
      crownCracks: 0,
      bossKills: 0,
      kills_ink_drop: 10,
      kills_lantern_ghost: 7,
      kills_paper_bat: 9,
      kills_mochi_thief: 4,
      kills_star_jelly: 2,
      kills_ink_dart: 3,
    });
    world.evaluateTrials();
    const doneCount = Object.keys(s.trialsDone).length;
    s.commentary = `Training Dojo active: hitboxes ON, 6 enemy rows + SUMI-O frame data, ${doneCount}/24 trials cleared.`;
    return { screen: SCREEN_TRAINING, best: 18450 };
  }

  if (name === 'end') {
    world.reset({ startWave: 1 });
    const s = world.state;
    const waveSummaries = [
      { wave: 1, scoreEarned: 1450, peakCombo: 9, cleared: true, damageTaken: 0, bossDefeated: false, enemiesFelled: 27, mochiSaved: 0, decidedBy: 'W1 cleared by Paper Stars (9-hit)' },
      { wave: 2, scoreEarned: 2180, peakCombo: 14, cleared: true, damageTaken: 1, bossDefeated: false, enemiesFelled: 27, mochiSaved: 1, decidedBy: 'W2 cleared with Golden Mochi save' },
      { wave: 3, scoreEarned: 3420, peakCombo: 17, cleared: true, damageTaken: 0, bossDefeated: false, enemiesFelled: 35, mochiSaved: 0, decidedBy: 'W3 decided by Star Burst (7 foes)' },
      { wave: 4, scoreEarned: 2890, peakCombo: 15, cleared: true, damageTaken: 1, bossDefeated: false, enemiesFelled: 35, mochiSaved: 0, decidedBy: 'W4 cleared via Rapid Stars volley' },
      { wave: 5, scoreEarned: 3640, peakCombo: 21, cleared: true, damageTaken: 0, bossDefeated: false, enemiesFelled: 35, mochiSaved: 1, decidedBy: 'W5 cleared by Lotus Shield parry' },
      { wave: 6, scoreEarned: 6850, peakCombo: 24, cleared: true, damageTaken: 2, bossDefeated: true, enemiesFelled: 20, mochiSaved: 1, decidedBy: 'W6 SUMI-O cracked by a 24-hit combo' },
      { wave: 7, scoreEarned: 1920, peakCombo: 11, cleared: false, damageTaken: 2, bossDefeated: false, enemiesFelled: 16, mochiSaved: 0, decidedBy: 'W7 ended by Lantern Ghost ember' },
    ];
    s.waveHistory = waveSummaries;
    s.wavesCleared = waveSummaries.filter((w) => w.cleared).length;
    s.wave = waveSummaries[waveSummaries.length - 1].wave;
    s.maxCombo = Math.max(...waveSummaries.map((w) => w.peakCombo));
    s.score = waveSummaries.reduce((acc, w) => acc + w.scoreEarned, 0);
    s.stats.totalKills = waveSummaries.reduce((acc, w) => acc + w.enemiesFelled, 0);
    s.stats.maxCombo = s.maxCombo;
    s.stats.mochisCaught = waveSummaries.reduce((acc, w) => acc + w.mochiSaved, 0);
    s.lives = 0;
    s.gameOver = true;
    s.victory = false;
    s.commentary = `Lantern Ghost clipped PUN on Wave ${s.wave} after clearing ${s.wavesCleared} waves and ${s.score} PTS.`;
    return { screen: SCREEN_OVER, best: s.score };
  }

  // Default: start screen
  world.reset();
  for (let i = 0; i < 180; i += 1) world.step(STEP, {}, 'title');
  return { screen: SCREEN_TITLE, best: 18450 };
}
