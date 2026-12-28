/**
 * Lightweight Web Audio API sound effects & haptic feedback helper.
 * Zero external audio assets required — works offline and inside WebViews.
 */

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
  peakGain = 0.08,
  endFreq?: number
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
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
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

export type SfxKind = 'tap' | 'save' | 'break' | 'tick' | 'buzzer' | 'win' | 'undo';

export function playSfx(kind: SfxKind, enabled = true): void {
  if (!enabled) return;

  if (kind === 'tap') vibrate(8);
  if (kind === 'save') vibrate(18);
  if (kind === 'break') vibrate([45, 30, 60]);
  if (kind === 'buzzer') vibrate([80, 50, 80, 50, 120]);
  if (kind === 'win') vibrate([30, 40, 30, 40, 90]);
  if (kind === 'tick') vibrate(6);

  const ctx = getCtx();
  if (!ctx) return;

  try {
    switch (kind) {
      case 'tap':
        playTone(ctx, 520, 0, 0.055, 'sine', 0.03, 640);
        break;
      case 'save':
        playTone(ctx, 523.25, 0, 0.11, 'triangle', 0.065);
        playTone(ctx, 659.25, 0.07, 0.14, 'triangle', 0.065);
        break;
      case 'undo':
        playTone(ctx, 440, 0, 0.09, 'sine', 0.05, 310);
        break;
      case 'break':
        playTone(ctx, 220, 0, 0.16, 'sawtooth', 0.045, 110);
        playTone(ctx, 165, 0.11, 0.2, 'triangle', 0.06, 90);
        break;
      case 'tick':
        playTone(ctx, 880, 0, 0.045, 'square', 0.02);
        break;
      case 'buzzer':
        playTone(ctx, 320, 0, 0.18, 'sawtooth', 0.05, 210);
        playTone(ctx, 240, 0.21, 0.24, 'sawtooth', 0.05, 160);
        break;
      case 'win':
        playTone(ctx, 523.25, 0, 0.14, 'triangle', 0.07);
        playTone(ctx, 659.25, 0.1, 0.14, 'triangle', 0.07);
        playTone(ctx, 783.99, 0.2, 0.18, 'triangle', 0.075);
        playTone(ctx, 1046.5, 0.32, 0.36, 'triangle', 0.085);
        break;
    }
  } catch {
    // Ignore audio glitches gracefully
  }
}
