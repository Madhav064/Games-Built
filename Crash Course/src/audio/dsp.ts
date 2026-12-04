// Tiny sample-level synth toolkit: every sound effect in the game is rendered from these
// building blocks into an AudioBuffer once, at startup. No audio files are shipped.

export type Signal = Float32Array;
/** A value that may change over the sound's life: a constant, or a function of time (s). */
export type Param = number | ((t: number) => number);

const val = (p: Param, t: number) => (typeof p === 'number' ? p : p(t));

/** Seeded random numbers so every variant of a sound is repeatable. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Dsp {
  constructor(readonly sr: number) {}

  len(seconds: number): number { return Math.max(1, Math.round(seconds * this.sr)); }
  make(seconds: number): Signal { return new Float32Array(this.len(seconds)); }

  noise(seconds: number, r: () => number): Signal {
    const out = this.make(seconds);
    for (let i = 0; i < out.length; i++) out[i] = r() * 2 - 1;
    return out;
  }

  /** Band-limited-ish oscillator (polyBLEP for saw/square) with a time-varying frequency. */
  osc(seconds: number, freq: Param, shape: 'sine' | 'tri' | 'saw' | 'square' = 'sine', phase0 = 0): Signal {
    const out = this.make(seconds);
    let ph = phase0;
    const sr = this.sr;
    const blep = (t: number, dt: number) => {
      if (t < dt) { t /= dt; return t + t - t * t - 1; }
      if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
      return 0;
    };
    for (let i = 0; i < out.length; i++) {
      const f = val(freq, i / sr);
      const dt = Math.min(0.5, Math.abs(f) / sr);
      let s: number;
      switch (shape) {
        case 'sine': s = Math.sin(ph * 2 * Math.PI); break;
        case 'tri': s = 1 - 4 * Math.abs(ph - 0.5); break;
        case 'saw': s = 2 * ph - 1 - blep(ph, dt); break;
        default: s = (ph < 0.5 ? 1 : -1) + blep(ph, dt) - blep((ph + 0.5) % 1, dt);
      }
      out[i] = s;
      ph += f / sr;
      ph -= Math.floor(ph);
    }
    return out;
  }
}
