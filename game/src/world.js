// Game state simulation: waves, enemies, SUMI-O boss, Paper Stars, Golden Mochi, power-ups, combo, trials, and event log.
import {
  BOSS_SUMIO,
  comboMultiplier,
  ENEMY_BY_ID,
  FIELD,
  GOLDEN_MOCHI,
  PLAYER,
  POWERUP_BY_ID,
  POWERUPS,
  STEP,
  TRIALS,
  WAVES,
} from './config.js';

export const EVENT_OVER = 1;
export const EVENT_HIT = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_VICTORY = 8;

const MAX_PARTICLES = 180;
const MAX_ENEMIES = 48;
const MAX_ENEMY_BULLETS = 96;
const MAX_PLAYER_BULLETS = 48;

function clamp(v, lo, hi) {
  if (!Number.isFinite(v)) return (lo + hi) * 0.5;
  return v < lo ? lo : v > hi ? hi : v;
}

export function formatCommentary(ev) {
  switch (ev.type) {
    case 'crown_crack':
      return `PUN's Paper Star cracked SUMI-O's Ink Crown for ${ev.points} PTS, ${ev.framesAfter} frames after its ${ev.moveName}.`;
    case 'boss_defeat':
      return `PUN folded SUMI-O (Phase ${ev.phase}) in Wave ${ev.wave} for ${ev.points} PTS with a ${ev.combo}-hit combo!`;
    case 'mochi_save':
      return ev.healed
        ? `PUN caught a Golden Mochi in Wave ${ev.wave}, restoring 1 life (${ev.lives}/${PLAYER.maxLives}).`
        : `PUN caught a Golden Mochi at full health for ${ev.points} PTS in Wave ${ev.wave}.`;
    case 'powerup':
      return `PUN claimed ${ev.name} in Wave ${ev.wave}${ev.cleared ? `, sweeping ${ev.cleared} foes for ${ev.points} PTS` : ` (${ev.combo}-hit streak)`}.`;
    case 'enemy_kill':
      return `PUN folded ${ev.enemyName} for ${ev.points} PTS (${ev.combo}-hit combo, x${ev.mult.toFixed(1)}).`;
    case 'player_hit':
      return `${ev.sourceName} clipped PUN on Wave ${ev.wave}, dropping ${ev.droppedCombo} combo and clearing ${ev.clearedBullets} darts.`;
    case 'shield_save':
      return `PUN's Lotus Shield blocked ${ev.sourceName} on Wave ${ev.wave}, preserving a ${ev.combo}-hit combo!`;
    case 'wave_clear':
      return `Wave ${ev.wave} (${ev.waveName}) cleared with ${ev.waveScore} PTS and a ${ev.peakCombo}-hit peak!`;
    case 'boss_arrive':
      return `SUMI-O, the Ink King (Phase ${ev.phase}) descended on Wave ${ev.wave} with ${ev.hp} HP!`;
    default:
      return `PUN guards the Night Market on Wave ${ev.wave || 1} with ${ev.score || 0} PTS.`;
  }
}

export function deriveWaveVerdict(rec) {
  if (!rec.cleared) return 'FELLED';
  const waveDef = WAVES[rec.wave - 1];
  if (rec.bossDefeated || (waveDef && waveDef.isBoss)) return 'BOSS DOWN';
  if ((rec.damageTaken ?? 0) === 0) return 'PERFECT';
  return 'CLEARED';
}

export function evaluateTrials(state) {
  for (let i = 0; i < TRIALS.length; i += 1) {
    const t = TRIALS[i];
    if (state.trialsDone[t.id]) continue;
    const val = state.stats[t.metric] ?? 0;
    if (val >= t.target) state.trialsDone[t.id] = true;
  }
}

export function createWorld(random) {
  const state = {
    frame: 0,
    time: 0,
    score: 0,
    lives: PLAYER.startLives,
    wave: 1,
    wavesCleared: 0,
    combo: 0,
    maxCombo: 0,
    gameOver: false,
    victory: false,
    showHitboxes: false,
    trainingMode: false,
    player: {
      x: FIELD.width * 0.5,
      y: FIELD.playBottom - 148,
      vx: 0,
      vy: 0,
      radius: PLAYER.coreRadius,
      invuln: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirY: -1,
      fireTimer: 0,
      shield: false,
      rapidTimer: 0,
      scarfPhase: 0,
      afterimages: [],
    },
    bullets: [],
    enemyBullets: [],
    enemies: [],
    pickups: [],
    particles: [],
    boss: null,
    waveTimer: 0,
    waveSpawnIndex: 0,
    pendingPatternSpawns: [],
    wavePauseTimer: 0,
    headline: { text: '', sub: '', timer: 0, maxTimer: 2.2, color: '#f5c144' },
    events: [],
    soundQueue: [],
    spawnLog: [],
    commentary: 'PUN stands watch at the Night Market under Wave 1 paper lanterns.',
    waveHistory: [],
    stats: {},
    trialsDone: {},
  };

  function resetStats() {
    state.stats = {
      totalKills: 0,
      maxCombo: 0,
      dashes: 0,
      mochisCaught: 0,
      mochiBonus500: 0,
      starBursts: 0,
      shieldSaves: 0,
      rapidPickups: 0,
      wavesCleared: 0,
      crownCracks: 0,
      bossKills: 0,
      kills_ink_drop: 0,
      kills_lantern_ghost: 0,
      kills_paper_bat: 0,
      kills_mochi_thief: 0,
      kills_star_jelly: 0,
      kills_ink_dart: 0,
    };
    state.trialsDone = {};
  }

  function ensureWaveRecord(waveNum) {
    let rec = state.waveHistory.find((r) => r.wave === waveNum);
    if (!rec) {
      rec = {
        wave: waveNum,
        scoreEarned: 0,
        peakCombo: 0,
        cleared: false,
        decidedBy: `W${waveNum} active`,
        starBurstKills: 0,
        lastSource: 'Paper Stars',
        damageTaken: 0,
        bossDefeated: false,
        enemiesFelled: 0,
        mochiSaved: 0,
      };
      state.waveHistory.push(rec);
    }
    return rec;
  }

  function addWaveScore(pts, reason) {
    const rec = ensureWaveRecord(state.wave);
    rec.scoreEarned += pts;
    if (state.combo > rec.peakCombo) rec.peakCombo = state.combo;
    if (reason) rec.lastSource = reason;
  }

  function setHeadline(text, sub = '', color = '#f5c144', duration = 2.2) {
    state.headline = { text, sub, timer: duration, maxTimer: duration, color };
  }

  function pushSound(kind) {
    state.soundQueue.push(kind);
  }

  function recordEvent(ev) {
    const full = { frame: state.frame, wave: state.wave, score: state.score, ...ev };
    state.events.push(full);
    if (state.events.length > 64) state.events.shift();
    state.commentary = formatCommentary(full);
  }

  function emitParticles(x, y, color, count = 8, speed = 170) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= MAX_PARTICLES) state.particles.shift();
      const ang = random() * Math.PI * 2;
      const spd = speed * (0.35 + random() * 0.75);
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 6 + random() * 8,
        rot: random() * Math.PI * 2,
        vrot: (random() - 0.5) * 9,
        life: 0.35 + random() * 0.35,
        maxLife: 0.7,
        color,
      });
    }
  }

  function syncBossThreat(boss) {
    const cfg = BOSS_SUMIO.phases[boss.phase] || BOSS_SUMIO.phases[1];
    const total = 3;
    const dmgFrac = (boss.maxCrownHp - Math.max(0, boss.crownHp)) / Math.max(1, boss.maxCrownHp);
    boss.crownStages = total;
    boss.crownCrackStage = boss.crownCracked ? total : Math.min(total - 1, Math.floor(dmgFrac * total));
    boss.nextMoveName = cfg.moves[(boss.moveIndex + 1) % cfg.moves.length];
    boss.nextMoveFrames = Math.max(1, Math.round(boss.attackTimer / STEP));
  }

  function spawnBoss(phase = 1) {
    const cfg = BOSS_SUMIO.phases[phase] || BOSS_SUMIO.phases[1];
    state.boss = {
      id: BOSS_SUMIO.id,
      name: BOSS_SUMIO.name,
      phase,
      x: FIELD.width * 0.5,
      y: FIELD.playTop + 146,
      targetX: FIELD.width * 0.5,
      vx: cfg.speed,
      hp: cfg.hp,
      maxHp: cfg.hp,
      crownHp: cfg.crownHp,
      maxCrownHp: cfg.crownHp,
      crownCracked: false,
      radius: BOSS_SUMIO.radius,
      crownOffsetY: BOSS_SUMIO.crownOffsetY,
      crownRadius: BOSS_SUMIO.crownRadius,
      moveIndex: 0,
      moveName: cfg.moves[0],
      moveFrame: state.frame,
      attackTimer: 1.1,
      diveTimer: 0,
      baseY: FIELD.playTop + 146,
      tentaclePhase: 0,
    };
    syncBossThreat(state.boss);
    state.spawnLog.push(`boss:p${phase}@f${state.frame}`);
    setHeadline('SUMI-O DESCENDS!', `Wave ${state.wave} · Ink King Phase ${phase}`, '#eb5b49', 2.4);
    recordEvent({ type: 'boss_arrive', phase, hp: cfg.hp });
  }

  function startWave(waveNum) {
    state.wave = clamp(waveNum, 1, WAVES.length) | 0;
    const waveDef = WAVES[state.wave - 1];
    state.waveTimer = 0;
    state.waveSpawnIndex = 0;
    state.pendingPatternSpawns = [];
    state.wavePauseTimer = 0;
    ensureWaveRecord(state.wave);
    if (waveDef.isBoss && !state.boss) {
      spawnBoss(waveDef.bossPhase);
    }
  }

  function reset(options = {}) {
    state.frame = 0;
    state.time = 0;
    state.score = 0;
    state.lives = PLAYER.startLives;
    state.wave = 1;
    state.wavesCleared = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.gameOver = false;
    state.victory = false;
    state.showHitboxes = Boolean(options.showHitboxes);
    state.trainingMode = Boolean(options.trainingMode);
    state.player.x = FIELD.width * 0.5;
    state.player.y = FIELD.playBottom - 148;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.invuln = 0;
    state.player.dashTimer = 0;
    state.player.dashCooldown = 0;
    state.player.fireTimer = 0;
    state.player.shield = false;
    state.player.rapidTimer = 0;
    state.player.scarfPhase = 0;
    state.player.afterimages = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.enemies = [];
    state.pickups = [];
    state.particles = [];
    state.boss = null;
    state.events = [];
    state.soundQueue = [];
    state.spawnLog = [];
    state.waveHistory = [];
    resetStats();
    state.headline = { text: '', sub: '', timer: 0, maxTimer: 2.2, color: '#f5c144' };
    state.commentary = 'PUN stands watch at the Night Market under Wave 1 paper lanterns.';
    startWave(options.startWave || 1);
  }

  function spawnEnemy(kindId, x, y, formation = 'line', idx = 0) {
    if (state.enemies.length >= MAX_ENEMIES) return null;
    const def = ENEMY_BY_ID[kindId];
    if (!def) return null;
    const clampedX = clamp(x, FIELD.playLeft + def.radius, FIELD.playRight - def.radius);
    const enemy = {
      kind: def.id,
      name: def.name,
      x: clampedX,
      y,
      baseX: clampedX,
      vx: 0,
      vy: def.speed,
      hp: def.hp,
      maxHp: def.hp,
      radius: def.radius,
      score: def.score,
      move: def.move,
      formation,
      age: 0,
      phase: idx * 0.8 + random() * 0.6,
      fireTimer: def.fireFrames > 0 ? (def.fireFrames * (0.55 + random() * 0.45)) / 60 : 999,
      fireInterval: def.fireFrames > 0 ? def.fireFrames / 60 : 999,
      color: def.color,
      accent: def.accent,
      dropsGoldenMochi: Boolean(def.dropsGoldenMochi),
    };
    state.enemies.push(enemy);
    state.spawnLog.push(`${def.id}:${Math.round(clampedX)}:${Math.round(y)}@f${state.frame}`);
    return enemy;
  }

  function spawnPickup(kind, x, y) {
    const px = clamp(x, FIELD.playLeft + 32, FIELD.playRight - 32);
    const py = clamp(y, FIELD.playTop + 20, FIELD.playBottom - 160);
    const item = {
      kind,
      x: px,
      y: py,
      vy: GOLDEN_MOCHI.speed,
      radius: 24,
      age: 0,
    };
    state.pickups.push(item);
    return item;
  }

  function spawnPatternMember(pattern, idx) {
    const margin = 90;
    const span = FIELD.playRight - FIELD.playLeft - margin * 2;
    const frac = pattern.count > 1 ? idx / (pattern.count - 1) : 0.5;
    let x = FIELD.playLeft + margin + frac * span;
    let y = FIELD.playTop - 32 - idx * 14;
    if (pattern.formation === 'vee') {
      y -= Math.abs(frac - 0.5) * 60;
    } else if (pattern.formation === 'arch') {
      y -= (1 - Math.abs(frac - 0.5) * 2) * 52;
    } else if (pattern.formation === 'flank') {
      x = idx % 2 === 0 ? FIELD.playLeft + 90 + idx * 24 : FIELD.playRight - 90 - idx * 24;
    } else if (pattern.formation === 'pincer') {
      x = idx < pattern.count / 2 ? FIELD.playLeft + 110 + idx * 55 : FIELD.playRight - 110 - (idx - Math.floor(pattern.count / 2)) * 55;
    } else {
      x += (random() - 0.5) * 44;
    }
    spawnEnemy(pattern.kind, x, y, pattern.formation, idx);
  }

  function firePlayerStars() {
    const p = state.player;
    const rapid = p.rapidTimer > 0;
    const starY = p.y - 98;
    if (rapid) {
      if (state.bullets.length < MAX_PLAYER_BULLETS) {
        state.bullets.push({ x: p.x - 20, y: starY, vx: -55, vy: -PLAYER.starSpeed, radius: PLAYER.starRadius, rot: 0, damage: 1 });
      }
      if (state.bullets.length < MAX_PLAYER_BULLETS) {
        state.bullets.push({ x: p.x + 20, y: starY, vx: 55, vy: -PLAYER.starSpeed, radius: PLAYER.starRadius, rot: 0.4, damage: 1 });
      }
    } else if (state.bullets.length < MAX_PLAYER_BULLETS) {
      state.bullets.push({ x: p.x, y: starY, vx: 0, vy: -PLAYER.starSpeed, radius: PLAYER.starRadius, rot: 0, damage: 1 });
    }
    pushSound('shoot');
  }

  function spawnEnemyBullet(x, y, vx, vy, sourceName, color = '#eb5b49') {
    if (state.enemyBullets.length >= MAX_ENEMY_BULLETS) return;
    if (!Number.isFinite(vx) || !Number.isFinite(vy)) return;
    state.enemyBullets.push({ x, y, vx, vy, radius: 10, sourceName, color, age: 0 });
  }

  function applyEnemyHit(enemy, damage = 1, sourceLabel = 'Paper Stars') {
    enemy.hp -= damage;
    if (enemy.hp > 0) {
      pushSound('hit');
      emitParticles(enemy.x, enemy.y, enemy.accent, 4, 120);
      return false;
    }
    state.combo += 1;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    state.stats.totalKills += 1;
    state.stats[`kills_${enemy.kind}`] = (state.stats[`kills_${enemy.kind}`] || 0) + 1;
    state.stats.maxCombo = Math.max(state.stats.maxCombo, state.combo);
    const mult = comboMultiplier(state.combo);
    const pts = Math.round(enemy.score * mult);
    state.score += pts;
    addWaveScore(pts, sourceLabel);
    ensureWaveRecord(state.wave).enemiesFelled += 1;
    pushSound('enemyKill');
    emitParticles(enemy.x, enemy.y, enemy.color, 10, 190);
    recordEvent({ type: 'enemy_kill', enemyName: enemy.name, points: pts, combo: state.combo, mult });

    if (enemy.dropsGoldenMochi || random() < 0.09) {
      spawnPickup(GOLDEN_MOCHI.id, enemy.x, enemy.y);
    } else if (random() < 0.14) {
      const p = random.pick(POWERUPS);
      spawnPickup(p.id, enemy.x, enemy.y);
    }
    evaluateTrials(state);
    return true;
  }

  function applyBossHit(damage = 1, hitCrown = false) {
    const boss = state.boss;
    if (!boss) return false;
    if (hitCrown && !boss.crownCracked) {
      boss.crownHp -= damage;
      if (boss.crownHp <= 0) {
        boss.crownCracked = true;
        state.combo += 1;
        state.maxCombo = Math.max(state.maxCombo, state.combo);
        state.stats.maxCombo = Math.max(state.stats.maxCombo, state.combo);
        state.stats.crownCracks += 1;
        const mult = comboMultiplier(state.combo);
        const pts = Math.round(BOSS_SUMIO.crownCrackBasePoints * mult);
        state.score += pts;
        const rec = ensureWaveRecord(state.wave);
        rec.scoreEarned += pts;
        rec.peakCombo = Math.max(rec.peakCombo, state.combo);
        rec.decidedBy = `W${state.wave} SUMI-O cracked by a ${state.combo}-hit combo`;
        const framesAfter = Math.max(1, state.frame - boss.moveFrame);
        setHeadline('INK KING CRACKED!', `${pts} PTS · ${state.combo}-HIT COMBO`, '#f5c144', 2.6);
        pushSound('bossCrack');
        emitParticles(boss.x, boss.y + boss.crownOffsetY, '#f5c144', 22, 260);
        recordEvent({ type: 'crown_crack', points: pts, framesAfter, moveName: boss.moveName });
        spawnPickup(GOLDEN_MOCHI.id, boss.x - 40, boss.y);
        evaluateTrials(state);
      }
    }

    boss.hp -= damage;
    if (boss.hp > 0) {
      syncBossThreat(boss);
      pushSound('hit');
      emitParticles(boss.x, boss.y, '#6b6787', 3, 130);
      return false;
    }

    const cfg = BOSS_SUMIO.phases[boss.phase] || BOSS_SUMIO.phases[1];
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.stats.maxCombo = Math.max(state.stats.maxCombo, state.combo);
    state.stats.bossKills += 1;
    const mult = comboMultiplier(state.combo);
    const pts = Math.round(cfg.score * mult);
    state.score += pts;
    const rec = ensureWaveRecord(state.wave);
    rec.scoreEarned += pts;
    rec.peakCombo = Math.max(rec.peakCombo, state.combo);
    rec.enemiesFelled += 1;
    rec.bossDefeated = true;
    if (!boss.crownCracked) {
      rec.decidedBy = `W${state.wave} SUMI-O folded (${state.combo}-hit combo)`;
    }
    setHeadline('INK KING DEFEATED!', `SUMI-O Phase ${boss.phase} · +${pts} PTS`, '#6ad1c5', 2.8);
    pushSound('starBurst');
    emitParticles(boss.x, boss.y, '#191820', 28, 280);
    emitParticles(boss.x, boss.y, '#f5c144', 18, 240);
    recordEvent({ type: 'boss_defeat', phase: boss.phase, points: pts, combo: state.combo });
    state.boss = null;
    state.enemyBullets = [];
    evaluateTrials(state);
    return true;
  }

  function collectGoldenMochi() {
    state.stats.mochisCaught += 1;
    ensureWaveRecord(state.wave).mochiSaved += 1;
    let healed = false;
    let pts = 0;
    if (state.lives < PLAYER.maxLives) {
      state.lives += 1;
      healed = true;
      setHeadline('GOLDEN MOCHI SAVED!', `Life restored (${state.lives}/${PLAYER.maxLives})`, '#f5c144', 2.1);
    } else {
      pts = GOLDEN_MOCHI.fullLifePoints;
      state.score += pts;
      state.stats.mochiBonus500 += 1;
      addWaveScore(pts, 'Golden Mochi');
      setHeadline('GOLDEN MOCHI SAVED!', `+${pts} BONUS PTS`, '#f5c144', 2.1);
    }
    pushSound('mochi');
    emitParticles(state.player.x, state.player.y - 20, '#f5c144', 14, 200);
    recordEvent({ type: 'mochi_save', healed, lives: state.lives, points: pts });
    evaluateTrials(state);
  }

  function collectPowerup(kindId) {
    const def = POWERUP_BY_ID[kindId];
    if (!def) return;
    let cleared = 0;
    let pts = 0;
    if (kindId === 'star_burst') {
      state.stats.starBursts += 1;
      cleared = state.enemies.length;
      for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
        const e = state.enemies[i];
        state.combo += 1;
        state.stats.totalKills += 1;
        state.stats[`kills_${e.kind}`] = (state.stats[`kills_${e.kind}`] || 0) + 1;
        const p = Math.round(e.score * comboMultiplier(state.combo));
        pts += p;
        emitParticles(e.x, e.y, '#f5c144', 8, 220);
      }
      state.enemies = [];
      state.enemyBullets = [];
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;
      state.stats.maxCombo = Math.max(state.stats.maxCombo, state.combo);
      state.score += pts;
      const rec = ensureWaveRecord(state.wave);
      rec.scoreEarned += pts;
      rec.starBurstKills += cleared;
      rec.enemiesFelled += cleared;
      rec.decidedBy = `W${state.wave} decided by Star Burst (${cleared} foes)`;
      setHeadline('STAR BURST!', `${cleared} foes swept · +${pts} PTS`, '#f5c144', 2.2);
      pushSound('starBurst');
    } else if (kindId === 'shield') {
      state.player.shield = true;
      setHeadline('LOTUS SHIELD!', 'Next paper hit absorbed', '#6ad1c5', 2.0);
      pushSound('pickup');
    } else if (kindId === 'rapid_stars') {
      state.player.rapidTimer = def.duration;
      state.stats.rapidPickups += 1;
      setHeadline('RAPID STARS!', 'Twin origami volley (7s)', '#eb5b49', 2.0);
      pushSound('pickup');
    }
    recordEvent({ type: 'powerup', name: def.name, cleared, points: pts, combo: state.combo });
    evaluateTrials(state);
  }

  function damagePlayer(sourceName = 'Ink Barrage') {
    const p = state.player;
    if (p.invuln > 0 || p.dashTimer > 0 || state.gameOver) return 0;

    if (p.shield) {
      p.shield = false;
      p.invuln = 1.0;
      state.stats.shieldSaves += 1;
      pushSound('shieldBreak');
      emitParticles(p.x, p.y, '#6ad1c5', 14, 210);
      recordEvent({ type: 'shield_save', sourceName, combo: state.combo });
      evaluateTrials(state);
      return 0;
    }

    const droppedCombo = state.combo;
    state.combo = 0;
    state.lives = Math.max(0, state.lives - 1);
    p.invuln = PLAYER.invulnerable;
    ensureWaveRecord(state.wave).damageTaken += 1;

    let clearedBullets = 0;
    const r2 = PLAYER.hitClearRadius * PLAYER.hitClearRadius;
    const kept = [];
    for (let i = 0; i < state.enemyBullets.length; i += 1) {
      const b = state.enemyBullets[i];
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      if (dx * dx + dy * dy <= r2) clearedBullets += 1;
      else kept.push(b);
    }
    state.enemyBullets = kept;

    pushSound('playerHit');
    emitParticles(p.x, p.y, '#d9382e', 18, 230);
    recordEvent({ type: 'player_hit', sourceName, droppedCombo, clearedBullets });

    if (state.lives <= 0) {
      state.gameOver = true;
      const rec = ensureWaveRecord(state.wave);
      rec.decidedBy = `W${state.wave} ended by ${sourceName}`;
      setHeadline('NIGHT FALLS...', `Final Score ${state.score}`, '#eb5b49', 4.0);
      pushSound('gameOver');
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function stepIdle(dt) {
    state.frame += 1;
    state.time += dt;
    state.player.scarfPhase += dt * 4.5;
    state.player.x = FIELD.width * 0.5 + Math.sin(state.time * 0.9) * 32;
    state.player.y = FIELD.playBottom - 150 + Math.cos(state.time * 1.4) * 10;
  }

  function step(dt, input = {}, mode = 'play') {
    state.soundQueue.length = 0;
    if (mode === 'title') {
      stepIdle(dt);
      return 0;
    }
    if (state.gameOver) return EVENT_OVER;

    state.frame += 1;
    state.time += dt;
    let flags = 0;
    const p = state.player;
    p.scarfPhase += dt * (p.dashTimer > 0 ? 18 : 6.5);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.rapidTimer > 0) p.rapidTimer = Math.max(0, p.rapidTimer - dt);
    if (state.headline.timer > 0) state.headline.timer = Math.max(0, state.headline.timer - dt);

    // Movement
    let dx = Number(input.dx) || 0;
    let dy = Number(input.dy) || 0;
    if (dx === 0 && dy === 0 && input.pointerX != null && input.pointerY != null) {
      const tx = input.pointerX - p.x;
      const ty = input.pointerY - p.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 6) {
        dx = tx / dist;
        dy = ty / dist;
      }
    } else if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      if (len > 1e-6) {
        dx /= len;
        dy /= len;
      }
    }

    if (input.dash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashTimer = PLAYER.dashDuration;
      p.dashCooldown = PLAYER.dashCooldown;
      p.dashDirX = dx !== 0 || dy !== 0 ? dx : 0;
      p.dashDirY = dx !== 0 || dy !== 0 ? dy : -1;
      state.stats.dashes += 1;
      pushSound('dash');
      evaluateTrials(state);
    }

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.vx = p.dashDirX * PLAYER.dashSpeed;
      p.vy = p.dashDirY * PLAYER.dashSpeed;
      if (state.frame % 2 === 0) {
        p.afterimages.push({ x: p.x, y: p.y, alpha: 0.55 });
        if (p.afterimages.length > 6) p.afterimages.shift();
      }
    } else {
      p.vx = dx * PLAYER.speed;
      p.vy = dy * PLAYER.speed;
    }

    p.x = clamp(p.x + p.vx * dt, FIELD.playLeft + 44, FIELD.playRight - 44);
    p.y = clamp(p.y + p.vy * dt, FIELD.playTop + 90, FIELD.playBottom - 110);

    for (let i = p.afterimages.length - 1; i >= 0; i -= 1) {
      p.afterimages[i].alpha -= dt * 3.5;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    // Firing
    if (p.fireTimer > 0) p.fireTimer = Math.max(0, p.fireTimer - dt);
    if (input.fire && p.fireTimer <= 0) {
      firePlayerStars();
      p.fireTimer = p.rapidTimer > 0 ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
    }

    // Wave spawning (disabled in training if desired via mode === 'training_static', otherwise active)
    const waveDef = WAVES[state.wave - 1];
    if (mode !== 'training_static' && waveDef) {
      state.waveTimer += dt;
      while (state.waveSpawnIndex < waveDef.patterns.length && state.waveTimer >= waveDef.patterns[state.waveSpawnIndex].delay) {
        const pat = waveDef.patterns[state.waveSpawnIndex];
        for (let k = 0; k < pat.count; k += 1) {
          state.pendingPatternSpawns.push({ pattern: pat, idx: k, at: pat.delay + k * pat.interval });
        }
        state.waveSpawnIndex += 1;
      }
      for (let i = state.pendingPatternSpawns.length - 1; i >= 0; i -= 1) {
        const item = state.pendingPatternSpawns[i];
        if (state.waveTimer >= item.at) {
          spawnPatternMember(item.pattern, item.idx);
          state.pendingPatternSpawns.splice(i, 1);
        }
      }
    }

    // Update player bullets
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += dt * 12;
      if (b.y < FIELD.playTop - 40 || b.x < 0 || b.x > FIELD.width) {
        state.bullets.splice(i, 1);
        continue;
      }
      let consumed = false;
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        const hitR = b.radius + e.radius;
        const ddx = b.x - e.x;
        const ddy = b.y - e.y;
        if (ddx * ddx + ddy * ddy <= hitR * hitR) {
          if (applyEnemyHit(e, b.damage, 'Paper Stars')) state.enemies.splice(j, 1);
          consumed = true;
          break;
        }
      }
      if (!consumed && state.boss) {
        const boss = state.boss;
        const cx = boss.x;
        const cy = boss.y + boss.crownOffsetY;
        const cr = b.radius + boss.crownRadius;
        const dcX = b.x - cx;
        const dcY = b.y - cy;
        if (!boss.crownCracked && dcX * dcX + dcY * dcY <= cr * cr) {
          applyBossHit(b.damage, true);
          consumed = true;
        } else {
          const br = b.radius + boss.radius;
          const dbX = b.x - boss.x;
          const dbY = b.y - boss.y;
          if (dbX * dbX + dbY * dbY <= br * br) {
            applyBossHit(b.damage, false);
            consumed = true;
          }
        }
      }
      if (consumed) state.bullets.splice(i, 1);
    }

    // Update enemies
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      e.age += dt;
      if (e.move === 'sway') {
        e.x = clamp(e.baseX + Math.sin(e.age * 2.6 + e.phase) * 76, FIELD.playLeft + e.radius, FIELD.playRight - e.radius);
        e.y += e.vy * dt;
      } else if (e.move === 'swoop') {
        e.x = clamp(e.x + Math.cos(e.age * 3.8 + e.phase) * 185 * dt, FIELD.playLeft + e.radius, FIELD.playRight - e.radius);
        e.y += e.vy * dt;
      } else if (e.move === 'zigzag') {
        const dir = Math.floor(e.age * 1.4 + e.phase) % 2 === 0 ? 1 : -1;
        e.x = clamp(e.x + dir * 130 * dt, FIELD.playLeft + e.radius, FIELD.playRight - e.radius);
        e.y += e.vy * dt;
      } else if (e.move === 'pulse') {
        const surge = 0.55 + 0.9 * Math.max(0, Math.sin(e.age * 3.2 + e.phase));
        e.y += e.vy * surge * dt;
        e.x = clamp(e.baseX + Math.sin(e.age * 1.7 + e.phase) * 42, FIELD.playLeft + e.radius, FIELD.playRight - e.radius);
      } else if (e.move === 'dart') {
        const aim = Math.sign(p.x - e.x);
        e.x = clamp(e.x + aim * 95 * dt, FIELD.playLeft + e.radius, FIELD.playRight - e.radius);
        e.y += e.vy * dt;
      } else {
        e.y += e.vy * dt;
      }

      if (e.fireInterval < 900) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > FIELD.playTop + 10 && e.y < FIELD.playBottom - 160) {
          e.fireTimer = e.fireInterval;
          const dxp = p.x - e.x;
          const dyp = p.y - e.y;
          const dist = Math.hypot(dxp, dyp) || 1;
          const spd = 250;
          spawnEnemyBullet(e.x, e.y + e.radius * 0.5, (dxp / dist) * spd, (dyp / dist) * spd, e.name, e.accent);
        }
      }

      const pr = p.radius + e.radius;
      const peX = e.x - p.x;
      const peY = e.y - (p.y + PLAYER.coreOffsetY);
      if (peX * peX + peY * peY <= pr * pr) {
        flags |= damagePlayer(e.name);
        state.enemies.splice(i, 1);
        continue;
      }

      if (e.y > FIELD.playBottom + 60) {
        state.enemies.splice(i, 1);
      }
    }

    // Update SUMI-O boss
    if (state.boss) {
      const boss = state.boss;
      const cfg = BOSS_SUMIO.phases[boss.phase] || BOSS_SUMIO.phases[1];
      boss.tentaclePhase += dt * 4.2;
      boss.x += boss.vx * dt;
      if (boss.x < FIELD.playLeft + 180) {
        boss.x = FIELD.playLeft + 180;
        boss.vx = Math.abs(boss.vx);
      } else if (boss.x > FIELD.playRight - 180) {
        boss.x = FIELD.playRight - 180;
        boss.vx = -Math.abs(boss.vx);
      }
      if (boss.diveTimer > 0) {
        boss.diveTimer = Math.max(0, boss.diveTimer - dt);
        boss.y = boss.baseY + Math.sin((boss.diveTimer / 0.8) * Math.PI) * 58;
      } else {
        boss.y = boss.baseY + Math.sin(state.time * 2.2) * 12;
      }
      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        boss.moveIndex = (boss.moveIndex + 1) % cfg.moves.length;
        boss.moveName = cfg.moves[boss.moveIndex];
        boss.moveFrame = state.frame;
        boss.attackTimer = boss.phase === 2 ? 1.15 : 1.45;
        if (boss.moveIndex === 0) boss.diveTimer = 0.8;
        const shots = boss.phase === 2 ? 7 : 5;
        for (let s = 0; s < shots; s += 1) {
          const ang = Math.PI * 0.25 + (s / (shots - 1)) * Math.PI * 0.5;
          spawnEnemyBullet(boss.x, boss.y + 42, Math.cos(ang) * 235, Math.sin(ang) * 235, BOSS_SUMIO.name, '#eb5b49');
        }
      }
      syncBossThreat(boss);
    }

    // Update enemy bullets
    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = state.enemyBullets[i];
      if (!b) continue;
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -30 || b.x > FIELD.width + 30 || b.y < -30 || b.y > FIELD.height + 30) {
        state.enemyBullets.splice(i, 1);
        continue;
      }
      const hr = p.radius + b.radius;
      const dxp = b.x - p.x;
      const dyp = b.y - (p.y + PLAYER.coreOffsetY);
      if (dxp * dxp + dyp * dyp <= hr * hr) {
        state.enemyBullets.splice(i, 1);
        flags |= damagePlayer(b.sourceName);
        i = Math.min(i, state.enemyBullets.length);
      }
    }

    // Update pickups
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const pk = state.pickups[i];
      pk.age += dt;
      pk.y += pk.vy * dt;
      const hr = p.radius + pk.radius + 26;
      const dxp = pk.x - p.x;
      const dyp = pk.y - (p.y + PLAYER.coreOffsetY);
      if (dxp * dxp + dyp * dyp <= hr * hr) {
        if (pk.kind === GOLDEN_MOCHI.id) collectGoldenMochi();
        else collectPowerup(pk.kind);
        state.pickups.splice(i, 1);
        continue;
      }
      if (pk.y > FIELD.playBottom + 40) state.pickups.splice(i, 1);
    }

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vrot * dt;
    }

    // Wave completion check
    if (
      mode === 'play' &&
      !state.gameOver &&
      waveDef &&
      state.waveSpawnIndex >= waveDef.patterns.length &&
      state.pendingPatternSpawns.length === 0 &&
      state.enemies.length === 0 &&
      !state.boss
    ) {
      state.wavePauseTimer += dt;
      if (state.wavePauseTimer >= 0.8) {
        const rec = ensureWaveRecord(state.wave);
        rec.cleared = true;
        if (rec.decidedBy === `W${state.wave} active`) {
          rec.decidedBy = `W${state.wave} cleared (${rec.peakCombo}-hit peak)`;
        }
        state.wavesCleared = Math.max(state.wavesCleared, state.wave);
        state.stats.wavesCleared = state.wavesCleared;
        setHeadline(`WAVE ${state.wave} CLEAR!`, waveDef.name, '#6ad1c5', 2.0);
        pushSound('waveClear');
        recordEvent({
          type: 'wave_clear',
          waveName: waveDef.name,
          waveScore: rec.scoreEarned,
          peakCombo: rec.peakCombo,
        });
        evaluateTrials(state);
        flags |= EVENT_WAVE_CLEAR;
        if (state.wave >= WAVES.length) {
          state.victory = true;
          state.gameOver = true;
          setHeadline('NIGHT MARKET SAVED!', `All 12 Waves Cleared · ${state.score} PTS`, '#f5c144', 4.0);
          flags |= EVENT_VICTORY | EVENT_OVER;
        } else {
          startWave(state.wave + 1);
        }
      }
    }

    return flags;
  }

  reset();

  return {
    state,
    reset,
    startWave,
    step,
    spawnEnemy,
    spawnBoss,
    spawnPickup,
    spawnEnemyBullet,
    applyEnemyHit,
    applyBossHit,
    collectGoldenMochi,
    collectPowerup,
    damagePlayer,
    recordEvent,
    setHeadline,
    ensureWaveRecord,
    evaluateTrials: () => evaluateTrials(state),
  };
}
