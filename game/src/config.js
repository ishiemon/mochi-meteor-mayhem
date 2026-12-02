// MOCHI METEOR MAYHEM configuration, data tables, waves, trials, and live scale helpers.

export const FIELD = {
  width: 1280,
  height: 720,
  playTop: 72,
  playBottom: 656,
  playLeft: 36,
  playRight: 1244,
};

export const STEP = 1 / 60;
export const BEST_KEY = 'mochi-meteor-mayhem.best';

export const PALETTE = {
  backdrop: '#151b33',
  indigoDeep: '#181f3a',
  indigoMid: '#243058',
  indigoLight: '#36467d',
  cream: '#faf0d7',
  creamBright: '#fff8e8',
  kraft: '#ead8b2',
  foldShadow: '#c7b086',
  foldDark: '#8c7757',
  inkBlack: '#191820',
  inkMid: '#2d2b3b',
  inkRim: '#4a4761',
  scarfRed: '#d9382e',
  scarfDark: '#9e211b',
  vermilion: '#e86336',
  mochiGold: '#f5c144',
  mochiAmber: '#d99526',
  teal: '#4aa39a',
  tealLight: '#6ad1c5',
  plum: '#7e5399',
  cerulean: '#528ec9',
  crimson: '#c93346',
  lime: '#69c96b',
  textDark: '#1c2033',
  textLight: '#fdf6e4',
  muted: '#b9b4a8',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const PLAYER = {
  width: 184,
  height: 304, // 42.2% of 720px frame height
  coreRadius: 24,
  coreOffsetY: 12,
  speed: 460,
  fireInterval: 0.15,
  rapidFireInterval: 0.075,
  starSpeed: 860,
  starRadius: 16,
  dashSpeed: 980,
  dashDuration: 0.18,
  dashCooldown: 1.1,
  invulnerable: 1.6,
  hitClearRadius: 360,
  startLives: 3,
  maxLives: 5,
};

export const GOLDEN_MOCHI = {
  id: 'golden_mochi',
  name: 'Golden Mochi',
  radius: 24,
  speed: 125,
  fullLifePoints: 500,
  healPoints: 0,
};

export const POWERUPS = [
  { id: 'star_burst', name: 'Star Burst', color: '#f5c144', radius: 24, desc: 'Clears small enemies & bullets' },
  { id: 'shield', name: 'Shield', color: '#5cc8b8', radius: 24, desc: 'Paper lotus absorbs 1 hit' },
  { id: 'rapid_stars', name: 'Rapid Stars', color: '#eb5b49', radius: 24, desc: 'Twin high-speed paper stars (7s)', duration: 7 },
];

export const POWERUP_BY_ID = Object.fromEntries(POWERUPS.map((p) => [p.id, p]));

export const ENEMY_KINDS = [
  { id: 'ink_drop', name: 'Ink Drop', hp: 1, speed: 210, score: 100, radius: 26, fireFrames: 0, move: 'drop', color: '#2b2938', accent: '#6b6787', desc: 'Heavy folded ink droplet' },
  { id: 'lantern_ghost', name: 'Lantern Ghost', hp: 2, speed: 135, score: 180, radius: 32, fireFrames: 90, move: 'sway', color: '#e86336', accent: '#faf0d7', desc: 'Pleated lantern spirit firing embers' },
  { id: 'paper_bat', name: 'Paper Bat', hp: 1, speed: 255, score: 150, radius: 26, fireFrames: 0, move: 'swoop', color: '#7e5399', accent: '#c9a6e0', desc: 'Swift origami wing swooper' },
  { id: 'mochi_thief', name: 'Mochi Thief', hp: 3, speed: 165, score: 250, radius: 34, fireFrames: 78, move: 'zigzag', color: '#c93346', accent: '#f5c144', dropsGoldenMochi: true, desc: 'Carries stolen Golden Mochi' },
  { id: 'star_jelly', name: 'Star Jelly', hp: 2, speed: 115, score: 220, radius: 30, fireFrames: 105, move: 'pulse', color: '#528ec9', accent: '#b7daf5', desc: 'Pulsing indigo-paper medusa' },
  { id: 'ink_dart', name: 'Ink Dart', hp: 1, speed: 320, score: 200, radius: 22, fireFrames: 48, move: 'dart', color: '#1b2036', accent: '#eb5b49', desc: 'Razor folded paper crane dart' },
];

export const ENEMY_BY_ID = Object.fromEntries(ENEMY_KINDS.map((k) => [k.id, k]));

export const BOSS_SUMIO = {
  id: 'sumi_o',
  name: 'SUMI-O',
  title: 'SUMI-O, THE INK KING',
  crownName: "SUMI-O's Ink Crown",
  width: 290,
  height: 290,
  radius: 92,
  crownOffsetY: -84,
  crownRadius: 42,
  crownCrackBasePoints: 100,
  phases: {
    1: { hp: 42, crownHp: 14, score: 2500, speed: 130, moves: ['Ink Dive', 'Crown Volley', 'Tentacle Sweep', 'Sumi Ring'] },
    2: { hp: 68, crownHp: 22, score: 5000, speed: 165, moves: ['Abyssal Ink Dive', 'Imperial Crown Volley', 'Eightfold Sweep', 'Eclipse Sumi Ring'] },
  },
};

export function comboMultiplier(combo) {
  return Math.min(5, 1 + Math.floor(Math.max(0, combo) / 4) * 0.5);
}

const WAVE_TEMPLATES = [
  { name: 'Night Market Opening', isBoss: false, bossPhase: 0, kinds: ['ink_drop', 'paper_bat', 'ink_drop', 'lantern_ghost', 'ink_drop', 'paper_bat', 'mochi_thief', 'ink_drop'], baseCount: 3 },
  { name: 'Lantern Alley Drift', isBoss: false, bossPhase: 0, kinds: ['lantern_ghost', 'ink_drop', 'paper_bat', 'star_jelly', 'lantern_ghost', 'mochi_thief', 'paper_bat', 'ink_drop'], baseCount: 3 },
  { name: 'Origami Wing Flurry', isBoss: false, bossPhase: 0, kinds: ['paper_bat', 'ink_dart', 'lantern_ghost', 'paper_bat', 'mochi_thief', 'star_jelly', 'ink_dart', 'paper_bat'], baseCount: 4 },
  { name: 'Mochi Stall Siege', isBoss: false, bossPhase: 0, kinds: ['mochi_thief', 'ink_drop', 'star_jelly', 'lantern_ghost', 'ink_dart', 'paper_bat', 'mochi_thief', 'star_jelly'], baseCount: 4 },
  { name: 'Crimson Garlands', isBoss: false, bossPhase: 0, kinds: ['ink_dart', 'lantern_ghost', 'paper_bat', 'mochi_thief', 'star_jelly', 'ink_dart', 'lantern_ghost', 'mochi_thief'], baseCount: 4 },
  { name: 'SUMI-O Arrives', isBoss: true, bossPhase: 1, kinds: ['ink_drop', 'paper_bat', 'lantern_ghost', 'mochi_thief', 'star_jelly', 'ink_dart', 'ink_drop', 'mochi_thief'], baseCount: 2 },
  { name: 'Midnight Fold Storm', isBoss: false, bossPhase: 0, kinds: ['star_jelly', 'ink_dart', 'lantern_ghost', 'paper_bat', 'mochi_thief', 'ink_dart', 'star_jelly', 'lantern_ghost'], baseCount: 5 },
  { name: 'Thieves of the Roofs', isBoss: false, bossPhase: 0, kinds: ['mochi_thief', 'ink_dart', 'paper_bat', 'star_jelly', 'lantern_ghost', 'mochi_thief', 'ink_dart', 'ink_drop'], baseCount: 5 },
  { name: 'Starlight Medusa Tide', isBoss: false, bossPhase: 0, kinds: ['star_jelly', 'lantern_ghost', 'ink_dart', 'mochi_thief', 'star_jelly', 'paper_bat', 'ink_dart', 'mochi_thief'], baseCount: 5 },
  { name: 'Ink Dart Monsoon', isBoss: false, bossPhase: 0, kinds: ['ink_dart', 'paper_bat', 'ink_dart', 'lantern_ghost', 'star_jelly', 'mochi_thief', 'ink_dart', 'star_jelly'], baseCount: 6 },
  { name: 'Festival Gauntlet', isBoss: false, bossPhase: 0, kinds: ['lantern_ghost', 'mochi_thief', 'ink_dart', 'star_jelly', 'paper_bat', 'mochi_thief', 'ink_dart', 'star_jelly'], baseCount: 6 },
  { name: 'Eclipse of SUMI-O', isBoss: true, bossPhase: 2, kinds: ['ink_dart', 'lantern_ghost', 'star_jelly', 'mochi_thief', 'paper_bat', 'ink_dart', 'star_jelly', 'mochi_thief'], baseCount: 3 },
];

const FORMATIONS = ['line', 'vee', 'arch', 'flank', 'swarm', 'cascade', 'pincer', 'crest'];

export const WAVES = WAVE_TEMPLATES.map((tpl, wIdx) => {
  const waveId = wIdx + 1;
  const patterns = tpl.kinds.map((kind, pIdx) => ({
    id: `w${waveId}p${pIdx + 1}`,
    label: `${FORMATIONS[pIdx]} ${ENEMY_BY_ID[kind].name}`,
    kind,
    count: tpl.baseCount + (pIdx % 3 === 0 ? 1 : 0) + (wIdx >= 6 && !tpl.isBoss ? 1 : 0),
    formation: FORMATIONS[pIdx],
    delay: 0.45 + pIdx * 1.45,
    interval: Math.max(0.18, 0.38 - wIdx * 0.012),
  }));
  return {
    id: waveId,
    name: tpl.name,
    isBoss: tpl.isBoss,
    bossPhase: tpl.bossPhase,
    patterns,
  };
});

export const TRIALS = [
  { id: 't01', code: 'TR-01', title: 'First Paper Fold', desc: 'Defeat 1 enemy', metric: 'totalKills', target: 1 },
  { id: 't02', code: 'TR-02', title: 'Night Watch', desc: 'Defeat 12 enemies', metric: 'totalKills', target: 12 },
  { id: 't03', code: 'TR-03', title: 'Paper Shredder', desc: 'Defeat 40 enemies', metric: 'totalKills', target: 40 },
  { id: 't04', code: 'TR-04', title: 'Festival Guardian', desc: 'Defeat 100 enemies', metric: 'totalKills', target: 100 },
  { id: 't05', code: 'TR-05', title: 'Spark Combo', desc: 'Reach a 5-hit combo', metric: 'maxCombo', target: 5 },
  { id: 't06', code: 'TR-06', title: 'Chain Origami', desc: 'Reach a 10-hit combo', metric: 'maxCombo', target: 10 },
  { id: 't07', code: 'TR-07', title: 'Meteor Rhythm', desc: 'Reach a 16-hit combo', metric: 'maxCombo', target: 16 },
  { id: 't08', code: 'TR-08', title: '24-Hit Crownfold', desc: 'Reach a 24-hit combo', metric: 'maxCombo', target: 24 },
  { id: 't09', code: 'TR-09', title: 'Silk Scarf Dash', desc: 'Dash 3 times with Shift', metric: 'dashes', target: 3 },
  { id: 't10', code: 'TR-10', title: 'Wind Slip Master', desc: 'Dash 15 times', metric: 'dashes', target: 15 },
  { id: 't11', code: 'TR-11', title: 'Mochi Rescuer', desc: 'Catch 1 Golden Mochi', metric: 'mochisCaught', target: 1 },
  { id: 't12', code: 'TR-12', title: 'Sweet Overflow', desc: 'Catch Mochi at full lives (+500)', metric: 'mochiBonus500', target: 1 },
  { id: 't13', code: 'TR-13', title: 'Star Burst Clear', desc: 'Trigger 1 Star Burst', metric: 'starBursts', target: 1 },
  { id: 't14', code: 'TR-14', title: 'Lotus Ward', desc: 'Block a hit with Shield', metric: 'shieldSaves', target: 1 },
  { id: 't15', code: 'TR-15', title: 'Twin Star Flurry', desc: 'Activate Rapid Stars', metric: 'rapidPickups', target: 1 },
  { id: 't16', code: 'TR-16', title: 'Ink Blocker', desc: 'Fold 8 Ink Drops', metric: 'kills_ink_drop', target: 8 },
  { id: 't17', code: 'TR-17', title: 'Lantern Snuffer', desc: 'Fold 6 Lantern Ghosts', metric: 'kills_lantern_ghost', target: 6 },
  { id: 't18', code: 'TR-18', title: 'Bat Clipper', desc: 'Fold 8 Paper Bats', metric: 'kills_paper_bat', target: 8 },
  { id: 't19', code: 'TR-19', title: 'Thief Catcher', desc: 'Fold 4 Mochi Thieves', metric: 'kills_mochi_thief', target: 4 },
  { id: 't20', code: 'TR-20', title: 'Jelly Popper', desc: 'Fold 4 Star Jellies', metric: 'kills_star_jelly', target: 4 },
  { id: 't21', code: 'TR-21', title: 'Dart Intercept', desc: 'Fold 6 Ink Darts', metric: 'kills_ink_dart', target: 6 },
  { id: 't22', code: 'TR-22', title: 'Market Sweeper', desc: 'Clear Wave 3', metric: 'wavesCleared', target: 3 },
  { id: 't23', code: 'TR-23', title: 'Crown Breaker', desc: "Crack SUMI-O's Ink Crown", metric: 'crownCracks', target: 1 },
  { id: 't24', code: 'TR-24', title: 'Ink King Banished', desc: 'Defeat SUMI-O on Wave 6', metric: 'bossKills', target: 1 },
];

export function computeScaleStats() {
  const waves = WAVES.length;
  const totalEnemies = WAVES.reduce(
    (sum, w) => sum + w.patterns.reduce((pSum, p) => pSum + p.count, 0),
    0,
  );
  const enemyKinds = ENEMY_KINDS.length;
  const patterns = WAVES.reduce((sum, w) => sum + w.patterns.length, 0);
  const trials = TRIALS.length;
  const powerups = POWERUPS.length;
  return { waves, totalEnemies, enemyKinds, patterns, trials, powerups };
}

export function formatScaleBanner(stats = computeScaleStats()) {
  return `${stats.waves} WAVES \u00B7 ${stats.totalEnemies} ENEMIES \u00B7 ${stats.enemyKinds} ENEMY KINDS \u00B7 ${stats.patterns} PATTERNS \u00B7 ${stats.trials} TRIALS \u00B7 ${stats.powerups} POWER-UPS`;
}
