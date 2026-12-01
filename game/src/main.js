// Boot and main fixed-timestep loop for MOCHI METEOR MAYHEM.
import { BEST_KEY, STEP } from './config.js';
import {
  ACTION_CONFIRM,
  ACTION_DASH,
  ACTION_MENU_DOWN,
  ACTION_MENU_UP,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_RESTART,
  ACTION_TRAINING,
  createInput,
} from './input.js';
import { createRandom } from './random.js';
import {
  createRenderer,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_TRAINING,
  TITLE_BUTTONS,
  TRAINING_BACK_BTN,
} from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';
import { createWorld, EVENT_HIT, EVENT_OVER } from './world.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Ignore storage denial in private modes.
  }
}

function inRect(pt, rect) {
  return pt.x >= rect.x && pt.x <= rect.x + rect.w && pt.y >= rect.y && pt.y <= rect.y + rect.h;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { muted: sound.isMuted(), menuFocus: 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let menuFocus = 0;
  let accumulator = 0;
  let last = performance.now();

  function announce(msg) {
    statusEl.textContent = msg;
  }

  function startArcade() {
    world.reset({ showHitboxes: false, trainingMode: false });
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Wave 1 started. ${world.state.lives} lives.`);
  }

  function startTraining() {
    world.reset({ showHitboxes: true, trainingMode: true });
    world.spawnEnemy('ink_drop', 160, 170, 'line', 0);
    world.spawnEnemy('lantern_ghost', 290, 210, 'sway', 1);
    world.spawnEnemy('paper_bat', 420, 180, 'swoop', 2);
    accumulator = 0;
    screen = SCREEN_TRAINING;
    announce('Training dojo. Hitboxes on.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
  }

  function flushSounds() {
    const q = world.state.soundQueue;
    for (let i = 0; i < q.length; i += 1) sound.play(q[i]);
    q.length = 0;
  }

  function handleUiActions() {
    const actions = input.takeActions();
    const click = input.takeClick();

    if (actions & ACTION_MUTE) sound.toggleMute();

    if (screen === SCREEN_TITLE) {
      if (actions & (ACTION_MENU_UP | ACTION_MENU_DOWN)) menuFocus = 1 - menuFocus;
      if (actions & ACTION_TRAINING) {
        startTraining();
        return false;
      }
      if (click) {
        if (inRect(click, TITLE_BUTTONS.training)) {
          startTraining();
          return false;
        }
        if (inRect(click, TITLE_BUTTONS.play)) {
          startArcade();
          return false;
        }
      }
      if (actions & ACTION_CONFIRM) {
        if (menuFocus === 1) startTraining();
        else startArcade();
      }
      return Boolean(actions & ACTION_DASH);
    }

    if (screen === SCREEN_TRAINING) {
      if (actions & (ACTION_PAUSE | ACTION_TRAINING)) {
        screen = SCREEN_TITLE;
        world.reset();
        return false;
      }
      if (click && inRect(click, TRAINING_BACK_BTN)) {
        screen = SCREEN_TITLE;
        world.reset();
        return false;
      }
      return Boolean(actions & ACTION_DASH);
    }

    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & ACTION_TRAINING) {
        startTraining();
      }
      return Boolean(actions & ACTION_DASH);
    }

    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Resumed.');
      }
      return false;
    }

    if (screen === SCREEN_OVER) {
      if (actions & ACTION_RESTART) startArcade();
      return false;
    }

    return false;
  }

  function stepFrame(dashPressed) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, {}, 'title');
      return;
    }
    const stepInput = input.readStepInput(dashPressed);
    const mode = screen === SCREEN_TRAINING ? 'training' : 'play';
    const flags = world.step(STEP, stepInput, mode);
    flushSounds();
    if (screen === SCREEN_TRAINING && world.state.lives <= 1) {
      world.state.lives = 3;
      world.state.gameOver = false;
    }
    if (screen === SCREEN_PLAY && (flags & EVENT_OVER)) endGame();
    else if (flags & EVENT_HIT) announce(`Hit! ${world.state.lives} lives left.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    let dashPressed = handleUiActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_TRAINING) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_TRAINING)) {
        stepFrame(dashPressed);
        dashPressed = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { muted: sound.isMuted(), menuFocus });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('MOCHI METEOR MAYHEM. Press Space to start, or T for Training.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
