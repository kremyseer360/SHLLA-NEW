/**
 * Velvet Apple-style Web Audio API sound effects & haptic feedback helper.
 * Zero external audio assets required — works offline and inside WebViews.
 */

let audioCtx: AudioContext | null = null;
let lastGlobalTapAt = 0;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.06,
  endFreq?: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  const now = ctx.currentTime + startOffset;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq && endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.025);
}

/**
 * Subtle velvet card-slide noise burst (simulates a playing card flip/deal).
 */
function playCardWhoosh(ctx: AudioContext, duration = 0.085, peakGain = 0.032): void {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    // Soft tapered white noise
    const env = Math.sin((i / sampleCount) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1400, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(3200, ctx.currentTime + duration);
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(peakGain, ctx.currentTime + duration * 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
  src.stop(ctx.currentTime + duration + 0.01);
}

export function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration
  }
}

export type SfxKind =
  | 'tap'
  | 'nav'
  | 'save'
  | 'complete'
  | 'card'
  | 'double'
  | 'break'
  | 'tick'
  | 'buzzer'
  | 'win'
  | 'undo';

/**
 * Mark last audio event timestamp so global delegated button-tap handler
 * never double-plays on buttons that emit a custom richer sound.
 */
export function markCustomSfxPlayed(): void {
  lastGlobalTapAt = Date.now();
}

/**
 * Lightweight Apple Taptic-style glassy button click for global delegated taps.
 */
export function playGlobalTap(enabled = true): void {
  if (!enabled) return;
  const now = Date.now();
  if (now - lastGlobalTapAt < 65) return;
  lastGlobalTapAt = now;
  playSfx('tap', true);
}

/**
 * Pitch-ascending glass tick for shared Dinari / Latoosh / Banat steppers.
 * Plays an Apple Pay crystal chime when reaching totalLimit (e.g. 13/13).
 */
export function playStepperTick(currentSum: number, totalLimit: number, enabled = true): void {
  if (!enabled) return;
  markCustomSfxPlayed();
  if (totalLimit > 0 && currentSum >= totalLimit) {
    playSfx('complete', true);
    return;
  }
  const ratio = totalLimit > 0 ? Math.max(0, Math.min(1, currentSum / totalLimit)) : 0;
  vibrate(5);
  const ctx = getCtx();
  if (!ctx) return;
  try {
    // Gently rises from E5 (~660 Hz) to C6 (~1046 Hz)
    const baseFreq = 650 + ratio * 390;
    playTone(ctx, baseFreq, 0, 0.055, 'sine', 0.032, baseFreq * 1.12);
    playTone(ctx, baseFreq * 2, 0, 0.038, 'sine', 0.01);
  } catch {
    // Ignore audio glitches gracefully
  }
}

export function playSfx(kind: SfxKind, enabled = true): void {
  if (!enabled) return;
  if (kind !== 'tap') markCustomSfxPlayed();

  if (kind === 'tap' || kind === 'nav') vibrate(6);
  if (kind === 'save' || kind === 'complete') vibrate([12, 18, 16]);
  if (kind === 'card') vibrate(9);
  if (kind === 'double') vibrate([20, 28, 36]);
  if (kind === 'break') vibrate([40, 28, 56]);
  if (kind === 'buzzer') vibrate([75, 45, 75, 45, 110]);
  if (kind === 'win') vibrate([25, 35, 25, 35, 85]);
  if (kind === 'tick') vibrate(4);

  const ctx = getCtx();
  if (!ctx) return;

  try {
    switch (kind) {
      case 'tap':
        // Soft glassy iOS key/button click
        playTone(ctx, 740, 0, 0.038, 'sine', 0.024, 520);
        playTone(ctx, 1480, 0, 0.022, 'sine', 0.009);
        break;
      case 'nav':
        // Warm silky tab transition pop
        playTone(ctx, 540, 0, 0.055, 'sine', 0.026, 780);
        break;
      case 'card':
        // Realistic soft playing card flick + tiny tick
        playCardWhoosh(ctx, 0.085, 0.036);
        playTone(ctx, 420, 0.015, 0.04, 'sine', 0.018, 620);
        break;
      case 'complete':
        // Authentic Apple Pay style crystal two-tone success chime (C6 -> G6)
        playTone(ctx, 1046.5, 0, 0.14, 'sine', 0.055);
        playTone(ctx, 2093, 0, 0.09, 'sine', 0.016);
        playTone(ctx, 1567.98, 0.075, 0.28, 'sine', 0.06);
        playTone(ctx, 3135.96, 0.075, 0.16, 'sine', 0.014);
        break;
      case 'save':
        // Velvet two-note save chime (E5 -> B5)
        playTone(ctx, 659.25, 0, 0.13, 'sine', 0.05);
        playTone(ctx, 1318.5, 0, 0.08, 'sine', 0.015);
        playTone(ctx, 987.77, 0.065, 0.22, 'sine', 0.052);
        break;
      case 'undo':
        // Soft descending silk swoosh
        playTone(ctx, 580, 0, 0.095, 'sine', 0.038, 320);
        break;
      case 'double':
        // Dramatic royal velvet double sting (warm minor-to-fifth chord)
        playTone(ctx, 293.66, 0, 0.16, 'triangle', 0.055);
        playTone(ctx, 440, 0.045, 0.2, 'sine', 0.05);
        playTone(ctx, 587.33, 0.09, 0.26, 'sine', 0.055);
        break;
      case 'break':
        // Soft muted wooden thud + low warning harmonic
        playTone(ctx, 195, 0, 0.16, 'triangle', 0.065, 92);
        playTone(ctx, 146.83, 0.09, 0.22, 'sine', 0.05, 82);
        break;
      case 'tick':
        // Subtle Apple watch crown click
        playTone(ctx, 1180, 0, 0.028, 'sine', 0.022, 860);
        break;
      case 'buzzer':
        // Refined double pulse alert
        playTone(ctx, 360, 0, 0.16, 'triangle', 0.052, 240);
        playTone(ctx, 280, 0.19, 0.22, 'triangle', 0.052, 185);
        break;
      case 'win':
        // Warm luminous celebration cascade (C5 -> E5 -> G5 -> B5 -> D6)
        playTone(ctx, 523.25, 0, 0.22, 'sine', 0.055);
        playTone(ctx, 659.25, 0.08, 0.24, 'sine', 0.055);
        playTone(ctx, 783.99, 0.16, 0.28, 'sine', 0.058);
        playTone(ctx, 987.77, 0.25, 0.34, 'sine', 0.052);
        playTone(ctx, 1174.66, 0.34, 0.46, 'sine', 0.06);
        playTone(ctx, 1567.98, 0.42, 0.55, 'sine', 0.036);
        break;
    }
  } catch {
    // Ignore audio glitches gracefully
  }
}
