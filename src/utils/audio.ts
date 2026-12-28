export type SoundType =
  | 'click'
  | 'move'
  | 'mitigate'
  | 'soc'
  | 'card'
  | 'event'
  | 'patch'
  | 'eradicate'
  | 'epidemic'
  | 'outbreak'
  | 'victory'
  | 'defeat';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(
    ctx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    freqEnd?: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const t0 = ctx.currentTime + startOffset;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  public play(sound: SoundType): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    switch (sound) {
      case 'click':
        this.tone(ctx, 560, 0, 0.055, 'triangle', 0.06, 420);
        break;
      case 'move':
        this.tone(ctx, 320, 0, 0.09, 'sine', 0.08, 460);
        break;
      case 'card':
        this.tone(ctx, 480, 0, 0.06, 'triangle', 0.06, 680);
        break;
      case 'mitigate':
        this.tone(ctx, 520, 0, 0.08, 'sine', 0.09, 760);
        this.tone(ctx, 760, 0.06, 0.12, 'triangle', 0.07, 980);
        break;
      case 'soc':
        this.tone(ctx, 260, 0, 0.12, 'triangle', 0.08, 390);
        this.tone(ctx, 520, 0.09, 0.18, 'sine', 0.09);
        break;
      case 'event':
        this.tone(ctx, 440, 0, 0.12, 'sine', 0.08);
        this.tone(ctx, 659, 0.08, 0.18, 'sine', 0.08);
        break;
      case 'patch':
        this.tone(ctx, 392, 0, 0.14, 'triangle', 0.1);
        this.tone(ctx, 494, 0.11, 0.14, 'triangle', 0.1);
        this.tone(ctx, 587, 0.22, 0.16, 'triangle', 0.1);
        this.tone(ctx, 784, 0.34, 0.35, 'sine', 0.11);
        break;
      case 'eradicate':
        this.tone(ctx, 523, 0, 0.12, 'triangle', 0.1);
        this.tone(ctx, 659, 0.09, 0.12, 'triangle', 0.1);
        this.tone(ctx, 784, 0.18, 0.12, 'triangle', 0.1);
        this.tone(ctx, 1046, 0.28, 0.45, 'sine', 0.12);
        break;
      case 'epidemic':
        this.tone(ctx, 640, 0, 0.24, 'sawtooth', 0.08, 310);
        this.tone(ctx, 640, 0.28, 0.24, 'sawtooth', 0.08, 310);
        this.tone(ctx, 220, 0.56, 0.42, 'square', 0.06, 110);
        break;
      case 'outbreak':
        this.tone(ctx, 180, 0, 0.22, 'sawtooth', 0.11, 88);
        this.tone(ctx, 240, 0.14, 0.28, 'square', 0.07, 72);
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.tone(ctx, f, idx * 0.13, 0.42, 'triangle', 0.11);
        });
        break;
      case 'defeat':
        [330, 293.66, 246.94, 174.61].forEach((f, idx) => {
          this.tone(ctx, f, idx * 0.16, 0.42, 'sawtooth', 0.08, f * 0.92);
        });
        break;
    }
  }
}

export const audio = new AudioEngine();
