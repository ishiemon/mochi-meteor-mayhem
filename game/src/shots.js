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
    if (!s.boss) world.spawnBoss(1);
    s.boss.x = 640;
    s.boss.y = 286;
    s.boss.baseY = 286;
    s.boss.moveName = 'Ink Dive';
    s.boss.moveFrame = s.frame - 12;
    s.boss.crownCracked = false;
    s.boss.crownHp = 1;
    s.boss.hp = 18;

    s.combo = 19; // Cracking the crown advances to 20-hit (x3.0 = 300 PTS)
    s.maxCombo = 20;
    s.score = Math.max(s.score, 9450);
    s.player.x = 456;
    s.player.y = 492; // PUN height 304px (>42% of 720px), clear view below boss
    s.player.invuln = 0;
    s.player.shield = true;
    s.player.rapidTimer = 4.2;

    // Place iconic origami minions, Golden Mochi & Paper Stars in motion
    s.enemies = [];
    world.spawnEnemy('lantern_ghost', 195, 290, 'flank', 0);
    world.spawnEnemy('paper_bat', 1055, 275, 'swoop', 1);
    world.spawnEnemy('mochi_thief', 960, 415, 'zigzag', 2);
    world.spawnEnemy('star_jelly', 235, 425, 'pulse', 3);
    s.pickups = [];
    world.spawnPickup('golden_mochi', 815, 375);
    world.spawnPickup('star_burst', 145, 395);

    s.bullets = [
      { x: 640, y: 214, vx: 0, vy: -860, radius: 16, rot: 0.4, damage: 1 },
      { x: 478, y: 332, vx: 35, vy: -860, radius: 16, rot: 1.1, damage: 1 },
      { x: 438, y: 258, vx: -35, vy: -860, radius: 16, rot: 2.0, damage: 1 },
    ];
    s.enemyBullets = [
      { x: 560, y: 318, vx: -60, vy: 210, radius: 10, sourceName: BOSS_SUMIO.name, color: '#eb5b49', age: 0.2 },
      { x: 735, y: 312, vx: 70, vy: 210, radius: 10, sourceName: BOSS_SUMIO.name, color: '#eb5b49', age: 0.2 },
    ];

    // Step 1 frame so the Paper Star at (640, 140) legitimately hits SUMI-O's Ink Crown & triggers headline + commentary
    world.step(STEP, { dx: 0, dy: 0, fire: false, dash: false }, 'play');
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
      { wave: 1, scoreEarned: 1450, peakCombo: 9, cleared: true, decidedBy: 'W1 cleared by Paper Stars (9-hit)' },
      { wave: 2, scoreEarned: 2180, peakCombo: 14, cleared: true, decidedBy: 'W2 cleared with Golden Mochi save' },
      { wave: 3, scoreEarned: 3420, peakCombo: 17, cleared: true, decidedBy: 'W3 decided by Star Burst (7 foes)' },
      { wave: 4, scoreEarned: 2890, peakCombo: 15, cleared: true, decidedBy: 'W4 cleared via Rapid Stars volley' },
      { wave: 5, scoreEarned: 3640, peakCombo: 21, cleared: true, decidedBy: 'W5 cleared by Lotus Shield parry' },
      { wave: 6, scoreEarned: 6850, peakCombo: 24, cleared: true, decidedBy: 'W6 SUMI-O cracked by a 24-hit combo' },
      { wave: 7, scoreEarned: 1920, peakCombo: 11, cleared: false, decidedBy: 'W7 ended by Lantern Ghost ember' },
    ];
    s.waveHistory = waveSummaries;
    s.wavesCleared = 6;
    s.wave = 7;
    s.maxCombo = 24;
    s.score = waveSummaries.reduce((acc, w) => acc + w.scoreEarned, 0);
    s.lives = 0;
    s.gameOver = true;
    s.commentary = `Lantern Ghost clipped PUN on Wave 7 after clearing 6 waves and ${s.score} PTS.`;
    return { screen: SCREEN_OVER, best: s.score };
  }

  // Default: start screen
  world.reset();
  for (let i = 0; i < 180; i += 1) world.step(STEP, {}, 'title');
  return { screen: SCREEN_TITLE, best: 18450 };
}
