// Folded-paper canvas renderer for MOCHI METEOR MAYHEM.
import {
  BOSS_SUMIO,
  comboMultiplier,
  computeScaleStats,
  ENEMY_KINDS,
  FIELD,
  FONT,
  formatScaleBanner,
  GOLDEN_MOCHI,
  PALETTE,
  PLAYER,
  POWERUP_BY_ID,
  STEP,
  TRIALS,
  WAVES,
} from './config.js';
import { deriveWaveVerdict } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_TRAINING = 'training';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const TITLE_BUTTONS = {
  play: { x: 640, y: 428, w: 280, h: 58 },
  training: { x: 640, y: 500, w: 280, h: 54 },
};

export const TRAINING_BACK_BTN = { x: 1126, y: 16, w: 132, h: 38 };

function buildPaperPattern(ctx) {
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  tctx.clearRect(0, 0, 96, 96);
  tctx.strokeStyle = 'rgba(250, 240, 215, 0.045)';
  tctx.lineWidth = 1;
  for (let i = 0; i < 18; i += 1) {
    const x = (i * 29) % 96;
    const y = (i * 53) % 96;
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + ((i % 3) - 1) * 14, y + 8);
    tctx.stroke();
  }
  return ctx.createPattern(tile, 'repeat');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const paperPattern = buildPaperPattern(ctx);
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function setFont(size, weight = 'bold') {
    const key = `${weight}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    ctx.font = fonts.get(key);
  }

  function drawText(str, x, y, size, color, align = 'left', weight = 'bold', baseline = 'alphabetic') {
    setFont(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(str, x, y);
  }

  function poly(pts, fill, stroke = PALETTE.inkBlack, lineW = 2.5, shadow = false) {
    ctx.save();
    if (shadow) {
      ctx.shadowColor = 'rgba(15, 18, 36, 0.45)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 4;
      ctx.shadowOffsetY = 6;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = lineW;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    ctx.restore();
  }

  function paperCard(x, y, w, h, fill = PALETTE.cream, border = PALETTE.inkBlack, foldCorner = 16) {
    const pts = [
      [x, y],
      [x + w - foldCorner, y],
      [x + w, y + foldCorner],
      [x + w, y + h],
      [x, y + h],
    ];
    poly(pts, fill, border, 3, true);
    if (foldCorner > 0) {
      poly(
        [
          [x + w - foldCorner, y],
          [x + w - foldCorner, y + foldCorner],
          [x + w, y + foldCorner],
        ],
        PALETTE.foldShadow,
        border,
        2,
      );
    }
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = 'rgba(40, 35, 58, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
    ctx.restore();
  }

  function drawOrigamiStar(x, y, r, rot, fill, innerFill = PALETTE.creamBright) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const pts = [];
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.42;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }
    poly(pts, fill, PALETTE.inkBlack, 2.2, true);
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, 0);
    ctx.lineTo(r * 0.7, 0);
    ctx.moveTo(0, -r * 0.7);
    ctx.lineTo(0, r * 0.7);
    ctx.strokeStyle = 'rgba(25,24,32,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = innerFill;
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    const s = size * 0.5;
    const pts = [
      [0, s * 0.95],
      [-s * 1.05, -s * 0.1],
      [-s * 0.6, -s * 0.85],
      [0, -s * 0.35],
      [s * 0.6, -s * 0.85],
      [s * 1.05, -s * 0.1],
    ];
    poly(pts, filled ? PALETTE.scarfRed : 'rgba(250, 240, 215, 0.16)', PALETTE.cream, 2, filled);
    if (filled) {
      poly(
        [
          [0, s * 0.95],
          [0, -s * 0.35],
          [s * 0.6, -s * 0.85],
          [s * 1.05, -s * 0.1],
        ],
        PALETTE.scarfDark,
        null,
      );
    }
    ctx.restore();
  }

  function drawLantern(x, y, sway, scale, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    ctx.scale(scale, scale);
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 0);
    ctx.stroke();
    poly(
      [
        [-14, 0],
        [14, 0],
        [20, 18],
        [14, 38],
        [-14, 38],
        [-20, 18],
      ],
      color,
      PALETTE.inkBlack,
      2.2,
      true,
    );
    ctx.strokeStyle = 'rgba(25,24,32,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-17, 12);
    ctx.lineTo(17, 12);
    ctx.moveTo(-17, 26);
    ctx.lineTo(17, 26);
    ctx.stroke();
    poly([[-10, -4], [10, -4], [12, 2], [-12, 2]], PALETTE.inkBlack, null);
    poly([[-10, 36], [10, 36], [8, 42], [-8, 42]], PALETTE.inkBlack, null);
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.lineTo(0, 56);
    ctx.strokeStyle = PALETTE.mochiGold;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawBackground(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.indigoDeep);
    grad.addColorStop(0.55, PALETTE.indigoMid);
    grad.addColorStop(1, '#303f70');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Cream paper moon
    ctx.save();
    ctx.shadowColor = 'rgba(250, 240, 215, 0.25)';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(1055, 145, 64, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.cream;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(1055, 145, 64, 0, Math.PI * 2);
    ctx.strokeStyle = PALETTE.foldShadow;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Origami paper stars in sky
    const starSeeds = [
      [120, 125, 10], [270, 96, 8], [430, 148, 11], [610, 108, 9],
      [790, 134, 12], [910, 92, 8], [1165, 220, 10], [210, 240, 7], [855, 230, 9],
    ];
    for (let i = 0; i < starSeeds.length; i += 1) {
      const [sx, sy, sr] = starSeeds[i];
      const pulse = 0.85 + 0.15 * Math.sin(time * 2.1 + i * 1.3);
      drawOrigamiStar(sx, sy, sr * pulse, time * 0.2 + i, PALETTE.cream, PALETTE.mochiGold);
    }

    // Stitched hills along lower horizon
    poly([[0, 565], [220, 495], [470, 545], [720, 480], [980, 535], [1280, 475], [1280, 720], [0, 720]], '#232d54', PALETTE.indigoLight, 3);
    poly([[0, 608], [190, 560], [420, 610], [680, 545], [960, 598], [1280, 558], [1280, 720], [0, 720]], '#2b3868', PALETTE.kraft, 2.5);

    // Stitched thread line on foreground hill
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(250, 240, 215, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 616);
    ctx.lineTo(190, 568);
    ctx.lineTo(420, 618);
    ctx.lineTo(680, 553);
    ctx.lineTo(960, 606);
    ctx.lineTo(1280, 566);
    ctx.stroke();
    ctx.restore();

    // Night-market paper stall awnings on far bottom edges
    for (let i = 0; i < 5; i += 1) {
      const ax = 20 + i * 52;
      poly([[ax, 622], [ax + 48, 622], [ax + 44, 658], [ax + 4, 658]], i % 2 === 0 ? PALETTE.scarfRed : PALETTE.cream, PALETTE.inkBlack, 2);
    }
    for (let i = 0; i < 5; i += 1) {
      const ax = FIELD.width - 280 + i * 52;
      poly([[ax, 622], [ax + 48, 622], [ax + 44, 658], [ax + 4, 658]], i % 2 === 0 ? PALETTE.cream : PALETTE.vermilion, PALETTE.inkBlack, 2);
    }

    // Swaying garland lanterns
    const garlands = [
      [78, 86, PALETTE.vermilion, 0.9],
      [168, 96, PALETTE.cream, 0.85],
      [258, 84, PALETTE.mochiGold, 0.8],
      [1022, 84, PALETTE.mochiGold, 0.8],
      [1112, 96, PALETTE.cream, 0.85],
      [1202, 86, PALETTE.vermilion, 0.9],
    ];
    ctx.save();
    ctx.strokeStyle = PALETTE.foldShadow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 72);
    ctx.quadraticCurveTo(168, 108, 330, 68);
    ctx.moveTo(950, 68);
    ctx.quadraticCurveTo(1112, 108, 1280, 72);
    ctx.stroke();
    ctx.restore();
    for (let i = 0; i < garlands.length; i += 1) {
      const [lx, ly, col, sc] = garlands[i];
      drawLantern(lx, ly, Math.sin(time * 2.0 + i) * 0.08, sc, col);
    }

    if (paperPattern) {
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function drawPun(x, y, scale, scarfPhase, options = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Tall folded paper ears (reach up to y = -152 -> total height 304px at scale 1)
    const earWiggle = Math.sin(scarfPhase * 0.7) * 4;
    // Left ear
    poly([[-44, -64], [-68, -148 + earWiggle], [-22, -138], [-12, -64]], PALETTE.cream, PALETTE.inkBlack, 3.5, true);
    poly([[-40, -72], [-56, -132 + earWiggle], [-26, -124], [-18, -72]], '#f2c2b6', PALETTE.foldShadow, 1.5);
    // Right ear
    poly([[12, -64], [22, -138], [68, -148 - earWiggle], [44, -64]], PALETTE.cream, PALETTE.inkBlack, 3.5, true);
    poly([[18, -72], [26, -124], [56, -132 - earWiggle], [40, -72]], '#f2c2b6', PALETTE.foldShadow, 1.5);

    // Fluttering twin origami red scarf tails behind torso
    const waveA = Math.sin(scarfPhase) * 16;
    const waveB = Math.cos(scarfPhase * 1.15) * 14;
    poly([[-34, 8], [-98, 42 + waveA], [-84, 84 + waveA], [-22, 34]], PALETTE.scarfDark, PALETTE.inkBlack, 3, true);
    poly([[34, 8], [104, 46 + waveB], [86, 92 + waveB], [24, 34]], PALETTE.scarfRed, PALETTE.inkBlack, 3, true);

    // Folded cream paper body/cloak (extends down to +152 -> 304px span)
    poly([[-52, 8], [52, 8], [76, 126], [34, 152], [-34, 152], [-76, 126]], PALETTE.cream, PALETTE.inkBlack, 3.8, true);
    // Center origami crease & shaded facet
    poly([[0, 8], [52, 8], [76, 126], [34, 152], [0, 152]], PALETTE.kraft, null);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, 152);
    ctx.strokeStyle = PALETTE.foldDark;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Paws & feet
    poly([[-56, 134], [-22, 134], [-18, 152], [-62, 152]], PALETTE.creamBright, PALETTE.inkBlack, 3);
    poly([[22, 134], [56, 134], [62, 152], [18, 152]], PALETTE.creamBright, PALETTE.inkBlack, 3);

    // Faceted head
    poly([[-56, -24], [-46, -68], [46, -68], [56, -24], [36, 12], [-36, 12]], PALETTE.creamBright, PALETTE.inkBlack, 3.8, true);
    poly([[0, -68], [46, -68], [56, -24], [36, 12], [0, 12]], PALETTE.cream, null);

    // Thick folded red paper scarf collar
    poly([[-52, -4], [52, -4], [60, 26], [0, 38], [-60, 26]], PALETTE.scarfRed, PALETTE.inkBlack, 3.2, true);
    poly([[0, -4], [52, -4], [60, 26], [0, 38]], PALETTE.scarfDark, null);

    // Determined paper-cut eyes + nose
    poly([[-34, -36], [-12, -30], [-16, -20], [-34, -22]], PALETTE.inkBlack, null);
    poly([[34, -36], [12, -30], [16, -20], [34, -22]], PALETTE.inkBlack, null);
    ctx.fillStyle = PALETTE.creamBright;
    ctx.fillRect(-26, -32, 5, 5);
    ctx.fillRect(20, -32, 5, 5);
    poly([[-6, -18], [6, -18], [0, -11]], PALETTE.scarfRed, PALETTE.inkBlack, 1.8);

    // Held spinning origami star at upper paw
    poly([[-58, 30], [-28, 18], [-22, 46], [-52, 54]], PALETTE.creamBright, PALETTE.inkBlack, 2.8);
    poly([[58, 28], [28, 16], [22, 44], [52, 52]], PALETTE.creamBright, PALETTE.inkBlack, 2.8);
    drawOrigamiStar(0, -82, 18, scarfPhase * 1.4, options.rapid ? PALETTE.vermilion : PALETTE.mochiGold, PALETTE.creamBright);

    if (options.shield) {
      ctx.save();
      ctx.strokeStyle = PALETTE.tealLight;
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 8]);
      ctx.beginPath();
      ctx.arc(0, 12, 92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const r = e.radius;
    switch (e.kind) {
      case 'ink_drop':
        poly([[0, -r * 1.25], [r * 0.95, 0], [r * 0.72, r * 0.95], [-r * 0.72, r * 0.95], [-r * 0.95, 0]], e.color, PALETTE.inkBlack, 2.8, true);
        poly([[0, -r * 1.25], [r * 0.95, 0], [0, r * 0.95]], e.accent, null);
        break;
      case 'lantern_ghost':
        poly([[-r * 0.85, -r * 0.9], [r * 0.85, -r * 0.9], [r * 1.05, 0], [r * 0.75, r * 0.95], [0, r * 0.65], [-r * 0.75, r * 0.95], [-r * 1.05, 0]], e.color, PALETTE.inkBlack, 2.8, true);
        poly([[-r * 0.45, -r * 0.35], [-r * 0.15, -r * 0.1], [-r * 0.45, r * 0.1]], e.accent, null);
        poly([[r * 0.45, -r * 0.35], [r * 0.15, -r * 0.1], [r * 0.45, r * 0.1]], e.accent, null);
        break;
      case 'paper_bat': {
        const flap = Math.sin(e.age * 14 + e.phase) * 10;
        poly([[0, -r * 0.5], [r * 1.35, -r * 0.9 + flap], [r * 0.95, r * 0.45], [0, r * 0.75], [-r * 0.95, r * 0.45], [-r * 1.35, -r * 0.9 + flap]], e.color, PALETTE.inkBlack, 2.6, true);
        poly([[0, -r * 0.5], [r * 0.35, 0], [0, r * 0.75], [-r * 0.35, 0]], e.accent, null);
        break;
      }
      case 'mochi_thief':
        poly([[-r * 0.95, -r * 0.6], [0, -r * 1.15], [r * 0.95, -r * 0.6], [r * 0.85, r * 0.9], [-r * 0.85, r * 0.9]], e.color, PALETTE.inkBlack, 2.8, true);
        poly([[-r * 0.55, -r * 0.3], [r * 0.55, -r * 0.3], [r * 0.45, r * 0.15], [-r * 0.45, r * 0.15]], PALETTE.cream, PALETTE.inkBlack, 2);
        poly([[0, r * 0.25], [r * 0.45, r * 0.55], [0, r * 0.9], [-r * 0.45, r * 0.55]], e.accent, PALETTE.inkBlack, 2);
        break;
      case 'star_jelly':
        poly([[0, -r * 1.1], [r * 0.95, -r * 0.35], [r * 0.75, r * 0.35], [r * 0.35, r * 1.05], [0, r * 0.5], [-r * 0.35, r * 1.05], [-r * 0.75, r * 0.35], [-r * 0.95, -r * 0.35]], e.color, PALETTE.inkBlack, 2.6, true);
        drawOrigamiStar(0, -r * 0.2, r * 0.35, e.age * 2, e.accent, PALETTE.creamBright);
        break;
      case 'ink_dart':
        poly([[0, r * 1.25], [r * 0.85, -r * 0.9], [0, -r * 0.45], [-r * 0.85, -r * 0.9]], e.color, PALETTE.cream, 2.4, true);
        poly([[0, r * 1.25], [r * 0.35, -r * 0.6], [0, -r * 0.45]], e.accent, null);
        break;
      default:
        break;
    }
    ctx.restore();
  }

  function drawBoss(boss) {
    ctx.save();
    ctx.translate(boss.x, boss.y);

    // Six folded origami tentacles
    for (let i = 0; i < 6; i += 1) {
      const side = i < 3 ? -1 : 1;
      const idx = i % 3;
      const baseX = side * (36 + idx * 34);
      const sway = Math.sin(boss.tentaclePhase + i * 0.9) * 22;
      poly(
        [
          [baseX - 14, 34],
          [baseX + 14, 34],
          [baseX + sway + side * 26, 108 + idx * 14],
          [baseX + sway + side * 6, 134 + idx * 14],
          [baseX + sway * 0.4 - 10, 82],
        ],
        i % 2 === 0 ? PALETTE.inkBlack : PALETTE.inkMid,
        PALETTE.inkRim,
        2.5,
        true,
      );
    }

    // Huge octagonal folded ink mantle
    poly(
      [
        [-84, -44],
        [-42, -92],
        [42, -92],
        [84, -44],
        [94, 24],
        [52, 68],
        [-52, 68],
        [-94, 24],
      ],
      PALETTE.inkBlack,
      PALETTE.inkRim,
      3.5,
      true,
    );
    poly([[0, -92], [42, -92], [84, -44], [94, 24], [52, 68], [0, 68]], PALETTE.inkMid, null);
    ctx.strokeStyle = 'rgba(250, 240, 215, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -90);
    ctx.lineTo(0, 66);
    ctx.moveTo(-82, -12);
    ctx.lineTo(82, -12);
    ctx.stroke();

    // Menacing origami eyes
    poly([[-54, -14], [-18, -2], [-28, 22], [-58, 12]], PALETTE.vermilion, PALETTE.cream, 2);
    poly([[54, -14], [18, -2], [28, 22], [58, 12]], PALETTE.vermilion, PALETTE.cream, 2);
    poly([[-40, -6], [-28, 0], [-36, 12]], PALETTE.mochiGold, null);
    poly([[40, -6], [28, 0], [36, 12]], PALETTE.mochiGold, null);

    // Ink Crown at y = boss.crownOffsetY (-84)
    const cy = boss.crownOffsetY;
    if (!boss.crownCracked) {
      poly(
        [
          [-48, cy + 20],
          [-56, cy - 20],
          [-24, cy],
          [0, cy - 36],
          [24, cy],
          [56, cy - 20],
          [48, cy + 20],
        ],
        PALETTE.mochiGold,
        PALETTE.inkBlack,
        3,
        true,
      );
      poly([[0, cy - 36], [24, cy], [48, cy + 20], [0, cy + 20]], PALETTE.mochiAmber, null);
      poly([[-10, cy + 2], [0, cy - 14], [10, cy + 2], [0, cy + 14]], PALETTE.crimson, PALETTE.inkBlack, 2);
    } else {
      // Split cracked crown halves
      poly([[-52, cy + 18], [-64, cy - 16], [-26, cy + 2], [-8, cy + 20]], PALETTE.mochiAmber, PALETTE.inkBlack, 2.5);
      poly([[52, cy + 18], [64, cy - 16], [26, cy + 2], [8, cy + 20]], PALETTE.mochiAmber, PALETTE.inkBlack, 2.5);
      drawText('CRACKED!', 0, cy - 12, 18, PALETTE.mochiGold, 'center');
    }

    ctx.restore();
  }

  function drawBossThreatCallout(boss) {
    const crownStages = boss.crownStages ?? 3;
    const crownStage = boss.crownCrackStage ?? (boss.crownCracked ? crownStages : 0);
    const nextMove = boss.nextMoveName || boss.moveName;
    const nextFrames = boss.nextMoveFrames ?? Math.max(1, Math.round((boss.attackTimer ?? 0) / STEP));
    const crownLine = `${boss.name} \u00B7 CROWN ${crownStage}/${crownStages} ${crownStage > 0 ? 'CRACKED' : 'INTACT'}`;
    const moveLine = `${nextMove.toUpperCase()} IN ${nextFrames} ${nextFrames === 1 ? 'FRAME' : 'FRAMES'}`;
    const w = 316;
    const h = 54;
    const cx = Math.max(FIELD.playLeft + w / 2 + 8, Math.min(FIELD.playRight - w / 2 - 8, boss.x));
    const cy = Math.min(FIELD.playBottom - h - 10, boss.y + 178);
    const tipX = Math.max(cx - w / 2 + 24, Math.min(cx + w / 2 - 24, boss.x));
    poly(
      [[tipX, cy - 10], [tipX - 9, cy + 2], [tipX + 9, cy + 2]],
      'rgba(20, 25, 48, 0.94)',
      PALETTE.vermilion,
      2,
    );
    paperCard(cx - w / 2, cy, w, h, 'rgba(20, 25, 48, 0.94)', PALETTE.vermilion, 10);
    drawText(crownLine, cx, cy + 22, 15, PALETTE.mochiGold, 'center');
    drawText(moveLine, cx, cy + 43, 14, PALETTE.creamBright, 'center');
  }

  function drawPickup(pk) {
    ctx.save();
    ctx.translate(pk.x, pk.y);
    if (pk.kind === GOLDEN_MOCHI.id) {
      poly([[-24, -12], [0, -24], [24, -12], [22, 16], [0, 24], [-22, 16]], PALETTE.mochiGold, PALETTE.inkBlack, 2.6, true);
      poly([[-14, -6], [14, -6], [10, 10], [-10, 10]], PALETTE.creamBright, null);
      drawText('MOCHI', 0, 5, 10, PALETTE.inkBlack, 'center');
    } else {
      const def = POWERUP_BY_ID[pk.kind];
      const col = def ? def.color : PALETTE.tealLight;
      poly([[0, -24], [24, 0], [0, 24], [-24, 0]], col, PALETTE.inkBlack, 2.6, true);
      const tag = pk.kind === 'star_burst' ? 'BURST' : pk.kind === 'shield' ? 'SHIELD' : 'RAPID';
      drawText(tag, 0, 4, 10, PALETTE.inkBlack, 'center');
    }
    ctx.restore();
  }

  function drawTag(str, cx, cy, color, bg = 'rgba(20, 25, 48, 0.88)', size = 11) {
    setFont(size, 'bold');
    const w = Math.ceil(ctx.measureText(str).width) + 12;
    const h = size + 7;
    ctx.fillStyle = bg;
    ctx.fillRect(cx - w / 2, cy - h + 4, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx - w / 2, cy - h + 4, w, h);
    drawText(str, cx, cy, size, color, 'center');
  }

  function drawHitboxes(state) {
    ctx.save();
    const p = state.player;
    // Player hurtbox
    ctx.strokeStyle = '#4ef2ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + PLAYER.coreOffsetY, p.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(78, 242, 255, 0.42)';
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(p.x - PLAYER.width / 2, p.y - PLAYER.height / 2, PLAYER.width, PLAYER.height);
    ctx.setLineDash([]);
    drawTag(`PUN CORE r=${p.radius}`, p.x, p.y + PLAYER.coreOffsetY + 42, '#4ef2ff', 'rgba(20, 25, 48, 0.9)', 12);

    // Player bullets
    ctx.strokeStyle = '#f5c144';
    for (let i = 0; i < state.bullets.length; i += 1) {
      const b = state.bullets[i];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Enemies
    ctx.strokeStyle = '#ff5e78';
    for (let i = 0; i < state.enemies.length; i += 1) {
      const e = state.enemies[i];
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.stroke();
      drawTag(`${e.name} r=${e.radius}`, e.x, e.y + e.radius + 17, '#ff9aa9');
    }

    // Enemy bullets
    ctx.strokeStyle = '#ffa347';
    for (let i = 0; i < state.enemyBullets.length; i += 1) {
      const eb = state.enemyBullets[i];
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (state.boss) {
      const boss = state.boss;
      ctx.strokeStyle = '#ff5e78';
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, boss.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f5c144';
      ctx.beginPath();
      ctx.arc(boss.x, boss.y + boss.crownOffsetY, boss.crownRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawArenaEntities(state) {
    // Player afterimages
    const p = state.player;
    for (let i = 0; i < p.afterimages.length; i += 1) {
      const img = p.afterimages[i];
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.45;
      drawPun(img.x, img.y, 1, p.scarfPhase, {});
      ctx.restore();
    }

    // Pickups
    for (let i = 0; i < state.pickups.length; i += 1) drawPickup(state.pickups[i]);

    // Player Paper Stars
    for (let i = 0; i < state.bullets.length; i += 1) {
      const b = state.bullets[i];
      drawOrigamiStar(b.x, b.y, b.radius, b.rot, PALETTE.mochiGold, PALETTE.creamBright);
    }

    // Boss & enemies
    if (state.boss) {
      drawBoss(state.boss);
      drawBossThreatCallout(state.boss);
    }
    for (let i = 0; i < state.enemies.length; i += 1) drawEnemy(state.enemies[i]);

    // Enemy darts/embers
    for (let i = 0; i < state.enemyBullets.length; i += 1) {
      const eb = state.enemyBullets[i];
      ctx.save();
      ctx.translate(eb.x, eb.y);
      poly([[0, -eb.radius], [eb.radius, 0], [0, eb.radius], [-eb.radius, 0]], eb.color, PALETTE.inkBlack, 2);
      ctx.restore();
    }

    // PUN (blink when invulnerable)
    if (p.invuln === 0 || Math.floor(p.invuln * 12) % 2 === 1) {
      drawPun(p.x, p.y, 1, p.scarfPhase, { shield: p.shield, rapid: p.rapidTimer > 0 });
    }

    // Paper scrap particles
    for (let i = 0; i < state.particles.length; i += 1) {
      const pt = state.particles[i];
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      poly([[-pt.size * 0.5, -pt.size * 0.4], [pt.size * 0.5, 0], [-pt.size * 0.3, pt.size * 0.5]], pt.color, PALETTE.inkBlack, 1.4);
      ctx.restore();
    }

    if (state.showHitboxes) drawHitboxes(state);
  }

  function drawHud(state, muted) {
    // Top ribbon bar
    ctx.fillStyle = 'rgba(20, 25, 48, 0.88)';
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.kraft;
    ctx.fillRect(0, 62, FIELD.width, 3);

    // Top-left: Lives as paper hearts + power-up / dash pills
    for (let i = 0; i < PLAYER.maxLives; i += 1) {
      if (i < state.lives || i < PLAYER.startLives) {
        drawHeart(32 + i * 32, 31, 22, i < state.lives);
      }
    }
    let pillX = 200;
    if (state.player.shield) {
      paperCard(pillX, 16, 86, 30, PALETTE.tealLight, PALETTE.inkBlack, 8);
      drawText('SHIELD', pillX + 43, 36, 13, PALETTE.inkBlack, 'center');
      pillX += 94;
    }
    if (state.player.rapidTimer > 0) {
      paperCard(pillX, 16, 98, 30, PALETTE.vermilion, PALETTE.inkBlack, 8);
      drawText(`RAPID ${state.player.rapidTimer.toFixed(1)}s`, pillX + 49, 36, 13, PALETTE.creamBright, 'center');
    }

    // Top-centre: Score + Combo multiplier
    drawText(String(state.score).padStart(6, '0'), FIELD.width / 2, 34, 34, PALETTE.creamBright, 'center');
    const mult = comboMultiplier(state.combo);
    const comboStr = state.combo > 0 ? `${state.combo}-HIT COMBO  x${mult.toFixed(1)}` : 'READY · SHIFT DASH';
    drawText(comboStr, FIELD.width / 2, 55, 14, state.combo >= 8 ? PALETTE.mochiGold : PALETTE.kraft, 'center');

    // Top-right: Wave number + mute indicator
    drawText(`WAVE ${state.wave} / ${WAVES.length}`, FIELD.width - 24, 33, 26, PALETTE.creamBright, 'right');
    drawText(muted ? '[M] MUTED' : '[M] SOUND  [T] TRAIN', FIELD.width - 24, 54, 13, PALETTE.muted, 'right');

    // Boss HP & Crown bar if SUMI-O active
    if (state.boss) {
      const b = state.boss;
      const bw = 420;
      const bx = (FIELD.width - bw) / 2;
      const crownStages = b.crownStages ?? 3;
      const crownStage = b.crownCrackStage ?? (b.crownCracked ? crownStages : 0);
      const crownLabel = b.crownCracked
        ? `CROWN ${crownStage}/${crownStages} CRACKED`
        : `CROWN ${crownStage}/${crownStages} (${b.crownHp}/${b.maxCrownHp})`;
      paperCard(bx - 12, 70, bw + 24, 36, 'rgba(24, 31, 58, 0.92)', PALETTE.mochiGold, 10);
      drawText(`SUMI-O · ${b.moveName}`, bx, 86, 13, PALETTE.creamBright, 'left');
      drawText(crownLabel, bx + bw, 86, 12, PALETTE.mochiGold, 'right');
      ctx.fillStyle = PALETTE.inkBlack;
      ctx.fillRect(bx, 91, bw, 9);
      ctx.fillStyle = PALETTE.scarfRed;
      ctx.fillRect(bx + 1, 92, Math.max(0, (bw - 2) * (b.hp / b.maxHp)), 7);
    }
  }

  function drawHeadlineAndCommentary(state) {
    // Layer 1: Big in-scene stamped headline at peaks
    if (state.headline && state.headline.timer > 0 && state.headline.text) {
      const hw = 500;
      const hx = (FIELD.width - hw) / 2;
      const hy = state.boss ? 112 : 84;
      paperCard(hx, hy, hw, 58, PALETTE.creamBright, PALETTE.inkBlack, 12);
      drawText(state.headline.text, FIELD.width / 2, hy + 31, 29, PALETTE.scarfRed, 'center');
      if (state.headline.sub) {
        drawText(state.headline.sub, FIELD.width / 2, hy + 50, 14, PALETTE.textDark, 'center');
      }
    }

    // Layer 2: Dedicated bottom commentary strip
    ctx.fillStyle = 'rgba(20, 25, 48, 0.94)';
    ctx.fillRect(0, FIELD.height - 54, FIELD.width, 54);
    ctx.fillStyle = PALETTE.mochiGold;
    ctx.fillRect(0, FIELD.height - 56, FIELD.width, 3);
    paperCard(18, FIELD.height - 44, 136, 32, PALETTE.scarfRed, PALETTE.inkBlack, 8);
    drawText('COMMENTARY', 86, FIELD.height - 23, 13, PALETTE.creamBright, 'center');
    drawText(state.commentary, 170, FIELD.height - 22, 18, PALETTE.creamBright, 'left');
  }

  function drawTitle(state, best, menuFocus) {
    // Giant PUN hero on the left side (>= 44% of frame height)
    drawPun(245, 430, 1.12, state.player.scarfPhase, { shield: false });
    drawOrigamiStar(420, 210, 26, state.time * 1.1, PALETTE.mochiGold, PALETTE.creamBright);
    drawOrigamiStar(112, 238, 18, -state.time * 1.4, PALETTE.vermilion, PALETTE.creamBright);

    // Title card on right-centre
    paperCard(446, 98, 774, 526, PALETTE.cream, PALETTE.inkBlack, 26);
    drawText('NIGHT MARKET PAPER-CRAFT ARCADE', 833, 144, 16, PALETTE.scarfRed, 'center');
    drawText('MOCHI METEOR', 833, 206, 56, PALETTE.inkBlack, 'center');
    drawText('MAYHEM', 833, 264, 56, PALETTE.scarfRed, 'center');

    // Live-computed Scale Banner from data
    const stats = computeScaleStats();
    paperCard(466, 286, 734, 54, PALETTE.indigoDeep, PALETTE.mochiGold, 12);
    const bannerText = formatScaleBanner(stats);
    let bannerSize = 16;
    setFont(bannerSize, 'bold');
    while (bannerSize > 12 && ctx.measureText(bannerText).width > 690) {
      bannerSize -= 1;
      setFont(bannerSize, 'bold');
    }
    drawText(bannerText, 833, 319, bannerSize, PALETTE.mochiGold, 'center');

    drawText('Defend the market with PUN! Shoot Paper Stars, rescue Golden Mochi,', 833, 368, 17, PALETTE.textDark, 'center', 'normal');
    drawText('build combos and crack SUMI-O on Waves 6 & 12.', 833, 392, 17, PALETTE.textDark, 'center', 'normal');

    // Menu buttons: PLAY & TRAINING
    const playFocused = menuFocus === 0;
    const pb = TITLE_BUTTONS.play;
    paperCard(pb.x, pb.y, pb.w, pb.h, playFocused ? PALETTE.scarfRed : PALETTE.kraft, PALETTE.inkBlack, 12);
    drawText('PLAY ARCADE  [SPACE]', pb.x + pb.w / 2, pb.y + 37, 21, playFocused ? PALETTE.creamBright : PALETTE.inkBlack, 'center');

    const tb = TITLE_BUTTONS.training;
    paperCard(tb.x, tb.y, tb.w, tb.h, !playFocused ? PALETTE.teal : PALETTE.kraft, PALETTE.inkBlack, 12);
    drawText('TRAINING & PROOF  [T]', tb.x + tb.w / 2, tb.y + 35, 19, !playFocused ? PALETTE.creamBright : PALETTE.inkBlack, 'center');

    drawText('WASD/Arrows/Mouse Move · Space/Click Fire · Shift Dash · M Mute', 833, 584, 15, PALETTE.foldDark, 'center');
    drawText(`BEST SCORE: ${best}`, 833, 608, 17, PALETTE.indigoMid, 'center');
  }

  function drawTraining(state) {
    // Top bar
    ctx.fillStyle = 'rgba(20, 25, 48, 0.94)';
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.tealLight;
    ctx.fillRect(0, 62, FIELD.width, 3);
    drawText('TRAINING DOJO · HITBOXES ON · FRAME & TRIAL PROOF', 24, 41, 24, PALETTE.creamBright, 'left');
    paperCard(TRAINING_BACK_BTN.x, TRAINING_BACK_BTN.y, TRAINING_BACK_BTN.w, TRAINING_BACK_BTN.h, PALETTE.scarfRed, PALETTE.inkBlack, 8);
    drawText('BACK [ESC]', TRAINING_BACK_BTN.x + TRAINING_BACK_BTN.w / 2, TRAINING_BACK_BTN.y + 25, 14, PALETTE.creamBright, 'center');

    // Left half: live arena framed cleanly + hitboxes
    ctx.save();
    ctx.beginPath();
    ctx.rect(18, 72, 548, 588);
    ctx.clip();
    drawArenaEntities(state);
    ctx.restore();
    ctx.strokeStyle = PALETTE.mochiGold;
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 72, 548, 588);
    paperCard(28, 82, 232, 32, PALETTE.indigoDeep, PALETTE.tealLight, 8);
    drawText('HITBOXES: ON (LIVE)', 144, 103, 14, PALETTE.tealLight, 'center');

    // Right top: Enemy & Boss Frame-Data Table
    paperCard(584, 72, 678, 272, PALETTE.cream, PALETTE.inkBlack, 16);
    drawText('ENEMY & BOSS FRAME DATA (FROM CONFIG.JS)', 606, 102, 17, PALETTE.scarfRed, 'left');
    const cols = [606, 756, 810, 882, 976, 1094, 1188];
    const headers = ['FOE', 'HP', 'SPD', 'FIRE(f)', 'MOVE', 'RAD', 'PTS'];
    for (let c = 0; c < headers.length; c += 1) {
      drawText(headers[c], cols[c], 128, 13, PALETTE.indigoMid, 'left');
    }
    ctx.fillStyle = PALETTE.foldShadow;
    ctx.fillRect(604, 134, 636, 2);

    const rows = [
      ...ENEMY_KINDS.map((k) => [k.name, String(k.hp), String(k.speed), k.fireFrames ? `${k.fireFrames}f` : '—', k.move, `r=${k.radius}`, String(k.score)]),
      ['SUMI-O (W6/12)', '42 / 68', '130/165', '87f/69f', '4 moves', `r=${BOSS_SUMIO.radius}`, '2500+'],
    ];
    for (let r = 0; r < rows.length; r += 1) {
      const ry = 158 + r * 26;
      if (r % 2 === 1) {
        ctx.fillStyle = 'rgba(199, 176, 134, 0.22)';
        ctx.fillRect(604, ry - 16, 636, 23);
      }
      for (let c = 0; c < rows[r].length; c += 1) {
        drawText(rows[r][c], cols[c], ry, 14, r === rows.length - 1 ? PALETTE.scarfRed : PALETTE.textDark, 'left');
      }
    }

    // Right bottom: 24-Trial Checklist
    const doneCount = TRIALS.reduce((acc, t) => acc + (state.trialsDone[t.id] ? 1 : 0), 0);
    paperCard(584, 356, 678, 304, PALETTE.cream, PALETTE.inkBlack, 16);
    drawText(`COMBO & COMBAT TRIALS CHECKLIST (${doneCount} / ${TRIALS.length} COMPLETE)`, 606, 384, 17, PALETTE.indigoMid, 'left');

    for (let i = 0; i < TRIALS.length; i += 1) {
      const t = TRIALS[i];
      const col = i < 12 ? 0 : 1;
      const row = i % 12;
      const tx = 606 + col * 328;
      const ty = 408 + row * 20;
      const ok = Boolean(state.trialsDone[t.id]);
      ctx.fillStyle = ok ? PALETTE.lime : PALETTE.kraft;
      ctx.fillRect(tx, ty - 11, 13, 13);
      ctx.strokeStyle = PALETTE.inkBlack;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, ty - 11, 13, 13);
      if (ok) drawText('✓', tx + 2, ty, 12, PALETTE.inkBlack, 'left');
      drawText(`${t.code} ${t.title}`, tx + 20, ty, 12, ok ? PALETTE.textDark : PALETTE.foldDark, 'left', ok ? 'bold' : 'normal');
    }

    drawHeadlineAndCommentary(state);
  }

  function drawGameOver(state, best) {
    paperCard(56, 72, 1168, 582, PALETTE.cream, PALETTE.inkBlack, 24);
    const title = state.victory ? 'NIGHT MARKET SAVED!' : 'GAME OVER';
    drawText(title, FIELD.width / 2, 112, 36, state.victory ? PALETTE.teal : PALETTE.scarfRed, 'center');
    const verdictHeadline = state.victory
      ? 'VERDICT: THE MARKET STANDS \u2014 PUN PREVAILS'
      : `VERDICT: NIGHT FALLS \u2014 PUN FALLS AT WAVE ${state.wave}`;
    drawText(verdictHeadline, FIELD.width / 2, 139, 18, state.victory ? PALETTE.teal : PALETTE.scarfRed, 'center');

    // Summary stat bar
    paperCard(96, 152, 1088, 56, PALETTE.indigoDeep, PALETTE.mochiGold, 12);
    drawText(`FINAL SCORE: ${state.score}`, 122, 188, 28, PALETTE.mochiGold, 'left');
    drawText(`WAVES CLEARED: ${state.wavesCleared} / ${WAVES.length}`, 468, 187, 20, PALETTE.creamBright, 'left');
    drawText(`PEAK COMBO: ${state.maxCombo}-HIT`, 768, 187, 20, PALETTE.tealLight, 'left');
    drawText(`BEST: ${best}`, 1160, 187, 20, PALETTE.kraft, 'right');

    // Left: Score-per-Wave Graph
    const gx = 96;
    const gy = 220;
    const gw = 532;
    const gh = 320;
    paperCard(gx, gy, gw, gh, PALETTE.creamBright, PALETTE.inkBlack, 14);
    drawText('SCORE PER WAVE GRAPH', gx + 20, gy + 28, 17, PALETTE.indigoMid, 'left');

    const history = state.waveHistory.length > 0 ? state.waveHistory : [{ wave: 1, scoreEarned: state.score, cleared: state.victory, decidedBy: 'W1 run' }];
    const maxScore = Math.max(100, ...history.map((h) => h.scoreEarned));
    const plotX = gx + 42;
    const plotY = gy + 50;
    const plotW = gw - 62;
    const plotH = gh - 104;

    ctx.strokeStyle = PALETTE.foldShadow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(plotX, plotY);
    ctx.lineTo(plotX, plotY + plotH);
    ctx.lineTo(plotX + plotW, plotY + plotH);
    ctx.stroke();

    const stepW = plotW / Math.max(1, history.length);
    const barW = Math.min(44, stepW * 0.56);
    const pts = [];
    const verdictStyle = {
      PERFECT: { bar: PALETTE.teal, badgeBg: PALETTE.teal, badgeFg: PALETTE.creamBright, text: PALETTE.teal },
      'BOSS DOWN': { bar: PALETTE.scarfRed, badgeBg: PALETTE.mochiGold, badgeFg: PALETTE.inkBlack, text: PALETTE.scarfRed },
      CLEARED: { bar: PALETTE.cerulean, badgeBg: PALETTE.cerulean, badgeFg: PALETTE.creamBright, text: PALETTE.cerulean },
      FELLED: { bar: PALETTE.inkMid, badgeBg: PALETTE.scarfRed, badgeFg: PALETTE.creamBright, text: PALETTE.crimson },
    };
    const verdicts = history.map((h) => deriveWaveVerdict(h));
    const stampSize = history.length > 8 ? 8 : 9.5;
    for (let i = 0; i < history.length; i += 1) {
      const h = history[i];
      const verdict = verdicts[i];
      const style = verdictStyle[verdict] || verdictStyle.CLEARED;
      const frac = h.scoreEarned / maxScore;
      const bh = Math.max(6, frac * (plotH - 28));
      const cx = plotX + stepW * (i + 0.5);
      const bx = cx - barW / 2;
      const by = plotY + plotH - bh;
      pts.push([cx, by]);
      poly([[bx, by], [bx + barW, by], [bx + barW, plotY + plotH], [bx, plotY + plotH]], style.bar, PALETTE.inkBlack, 2);
      drawText(`W${h.wave}`, cx, plotY + plotH + 17, 12, PALETTE.textDark, 'center');
      drawText(verdict, cx, plotY + plotH + 34, stampSize, style.text, 'center');
    }
    if (pts.length > 1) {
      ctx.strokeStyle = PALETTE.mochiAmber;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      for (let i = 0; i < pts.length; i += 1) {
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], 5, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.mochiGold;
        ctx.fill();
        ctx.strokeStyle = PALETTE.inkBlack;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    for (let i = 0; i < history.length; i += 1) {
      const [cx, by] = pts[i];
      drawText(String(history[i].scoreEarned), cx, by - 10, 12, PALETTE.indigoDeep, 'center');
    }

    // Right: Wave Verdicts & How Each Wave Was Decided
    const dx = 644;
    const dy = 220;
    const dw = 540;
    const dh = 320;
    paperCard(dx, dy, dw, dh, PALETTE.creamBright, PALETTE.inkBlack, 14);
    drawText('WAVE VERDICTS \u00B7 HOW EACH WAVE WAS DECIDED', dx + 18, dy + 28, 17, PALETTE.scarfRed, 'left');
    const shown = history.slice(0, 12);
    const rowStep = shown.length > 9 ? 21 : 25;
    for (let i = 0; i < shown.length; i += 1) {
      const rowY = dy + 58 + i * rowStep;
      const rec = shown[i];
      const verdict = deriveWaveVerdict(rec);
      const style = verdictStyle[verdict] || verdictStyle.CLEARED;
      ctx.fillStyle = style.badgeBg;
      ctx.fillRect(dx + 18, rowY - 14, 88, 19);
      ctx.strokeStyle = PALETTE.inkBlack;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(dx + 18, rowY - 14, 88, 19);
      drawText(verdict, dx + 62, rowY - 1, 11, style.badgeFg, 'center');
      drawText(rec.decidedBy, dx + 116, rowY, 13.5, PALETTE.textDark, 'left');
    }

    // Totals strip under the graph
    const enemiesFelled = state.stats?.totalKills ?? history.reduce((sum, h) => sum + (h.enemiesFelled || 0), 0);
    const mochiSaved = state.stats?.mochisCaught ?? history.reduce((sum, h) => sum + (h.mochiSaved || 0), 0);
    const totalsStr = `ENEMIES FELLED ${enemiesFelled} \u00B7 MAX COMBO ${state.maxCombo} \u00B7 MOCHI SAVED ${mochiSaved}`;
    paperCard(96, 550, 1088, 36, PALETTE.indigoDeep, PALETTE.mochiGold, 10);
    drawText(totalsStr, FIELD.width / 2, 574, 16, PALETTE.mochiGold, 'center');

    paperCard(440, 598, 400, 44, PALETTE.scarfRed, PALETTE.inkBlack, 12);
    drawText('PRESS ENTER TO RESTART', FIELD.width / 2, 627, 21, PALETTE.creamBright, 'center');
  }

  function draw(state, screen, best, options = {}) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawBackground(state.time);

    if (screen === SCREEN_TITLE) {
      drawTitle(state, best, options.menuFocus ?? 0);
      return;
    }

    if (screen === SCREEN_TRAINING) {
      drawTraining(state);
      return;
    }

    drawArenaEntities(state);
    drawHud(state, Boolean(options.muted));
    drawHeadlineAndCommentary(state);

    if (screen === SCREEN_PAUSED) {
      paperCard(420, 260, 440, 170, PALETTE.cream, PALETTE.inkBlack, 18);
      drawText('PAUSED', FIELD.width / 2, 330, 44, PALETTE.indigoDeep, 'center');
      drawText('Press P or Esc to resume', FIELD.width / 2, 378, 20, PALETTE.textDark, 'center');
    } else if (screen === SCREEN_OVER) {
      drawGameOver(state, best);
    }
  }

  resize();
  if (typeof window !== 'undefined') window.addEventListener('resize', resize);
  return { draw };
}
