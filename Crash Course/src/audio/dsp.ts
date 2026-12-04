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

  /** RBJ biquad filter; the cutoff may sweep over time. */
  filter(x: Signal, type: 'lp' | 'hp' | 'bp' | 'peak', freq: Param, q = 0.707, gainDb = 0): Signal {
    const out = new Float32Array(x.length);
    let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const sr = this.sr;
    const coeffs = (f: number) => {
      const w = (2 * Math.PI * Math.min(Math.max(f, 10), sr * 0.45)) / sr;
      const cs = Math.cos(w), sn = Math.sin(w), alpha = sn / (2 * q);
      let a0: number;
      if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha; }
      else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha; }
      else if (type === 'bp') { b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha; }
      else {
        const A = Math.pow(10, gainDb / 40);
        b0 = 1 + alpha * A; b1 = -2 * cs; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cs; a2 = 1 - alpha / A;
      }
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    };
    const moving = typeof freq !== 'number';
    coeffs(val(freq, 0));
    for (let i = 0; i < x.length; i++) {
      if (moving && (i & 31) === 0) coeffs(val(freq, i / sr));
      const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
      out[i] = y;
    }
    return out;
  }

  /** Multiplies by an envelope given as a function of time. */
  env(x: Signal, f: (t: number) => number): Signal {
    for (let i = 0; i < x.length; i++) x[i] *= f(i / this.sr);
    return x;
  }

  /** Mixes b into a (in place) starting at `at` seconds, scaled by gain. Grows nothing. */
  add(a: Signal, b: Signal, gain = 1, at = 0): Signal {
    const o = Math.round(at * this.sr);
    const n = Math.min(b.length, a.length - o);
    for (let i = 0; i < n; i++) a[o + i] += b[i] * gain;
    return a;
  }

  /** Soft saturation for warmth and punch. */
  drive(x: Signal, amount: number): Signal {
    const k = Math.tanh(amount);
    for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * amount) / k;
    return x;
  }

  /** Scales so the loudest sample hits `peak`. */
  normalize(x: Signal, peak = 0.9): Signal {
    let m = 0;
    for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
    if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m;
    return x;
  }

  /** Short fades at both ends so nothing clicks. */
  fadeEdges(x: Signal, inSec = 0.002, outSec = 0.01): Signal {
    const a = this.len(inSec), b = this.len(outSec);
    for (let i = 0; i < a && i < x.length; i++) x[i] *= i / a;
    for (let i = 0; i < b && i < x.length; i++) x[x.length - 1 - i] *= i / b;
    return x;
  }

  /** Crossfades the tail into the head so the buffer loops without a seam. */
  loopable(x: Signal, fadeSec = 0.05): Signal {
    const n = this.len(fadeSec);
    const out = x.slice(0, x.length - n);
    for (let i = 0; i < n; i++) {
      const k = i / n;
      out[i] = out[i] * k + x[x.length - n + i] * (1 - k);
    }
    return out;
  }
}

/** Attack/decay envelope: linear rise over `a` seconds then exponential fall with time constant `d`. */
export const ad = (a: number, d: number) => (t: number) => (t < a ? t / a : Math.exp(-(t - a) / d));

/** Equal-tempered note frequency from a name like "A4", "C#5" or "Bb3". */
export function noteHz(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note ${name}`);
  const base = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1] as 'C'];
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return 440 * Math.pow(2, (base + acc + (Number(m[3]) - 4) * 12) / 12);
}

export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
