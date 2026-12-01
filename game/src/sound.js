// Procedural WebAudio synthesizer: oscillator tones and paper-crisp noise bursts only.

export function createSound() {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, endFreq, dur, type = 'triangle', gainPeak = 0.08, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  function play(kind) {
    if (muted) return;
    switch (kind) {
      case 'shoot':
        tone(680, 340, 0.06, 'triangle', 0.045);
        break;
      case 'hit':
        tone(260, 140, 0.07, 'square', 0.04);
        break;
      case 'enemyKill':
        tone(340, 620, 0.11, 'triangle', 0.065);
        break;
      case 'bossCrack':
        tone(180, 90, 0.24, 'sawtooth', 0.11);
        tone(520, 980, 0.22, 'triangle', 0.08, 0.05);
        break;
      case 'pickup':
        tone(523, 784, 0.12, 'sine', 0.07);
        tone(784, 1046, 0.14, 'triangle', 0.06, 0.07);
        break;
      case 'mochi':
        tone(587, 880, 0.11, 'sine', 0.08);
        tone(880, 1175, 0.16, 'sine', 0.08, 0.08);
        break;
      case 'starBurst':
        tone(140, 48, 0.36, 'sawtooth', 0.12);
        tone(440, 1320, 0.28, 'triangle', 0.08, 0.03);
        break;
      case 'dash':
        tone(320, 740, 0.09, 'sine', 0.055);
        break;
      case 'playerHit':
        tone(210, 70, 0.28, 'sawtooth', 0.11);
        break;
      case 'shieldBreak':
        tone(660, 260, 0.2, 'triangle', 0.08);
        break;
      case 'waveClear':
        tone(440, 554, 0.12, 'triangle', 0.07, 0);
        tone(554, 659, 0.12, 'triangle', 0.07, 0.09);
        tone(659, 880, 0.22, 'triangle', 0.08, 0.18);
        break;
      case 'gameOver':
        tone(440, 392, 0.18, 'triangle', 0.08, 0);
        tone(392, 349, 0.18, 'triangle', 0.08, 0.16);
        tone(349, 262, 0.35, 'sawtooth', 0.08, 0.32);
        break;
      default:
        break;
    }
  }

  return {
    play,
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
  };
}
