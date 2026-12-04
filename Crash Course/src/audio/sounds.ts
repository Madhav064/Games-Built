// The sound-effect bank. Each entry renders one variant of a sound from code; the mixer renders a
// few seeded variants of each so repeated hits never sound machine-gunned.

import { ad, Dsp, noteHz, type Signal } from './dsp';

export type SoundId =
  | 'thud' | 'thudHeavy' | 'crack' | 'pop' | 'bonk' | 'tweets' | 'boing' | 'whoosh'
  | 'metal' | 'metalHeavy' | 'plastic' | 'wood' | 'land' | 'squeak' | 'beep' | 'whistle'
  | 'click' | 'back' | 'tick' | 'toggle' | 'pauseIn' | 'pauseOut' | 'coin' | 'buy' | 'equip'
  | 'denied' | 'star0' | 'star1' | 'star2' | 'count' | 'win' | 'lose' | 'applause'
  | 'rumbleLoop' | 'rattleLoop' | 'whirLoop';

type Gen = (d: Dsp, r: () => number) => Signal;

interface SoundDef { gen: Gen; variants?: number }

// ---------------- shared pieces ----------------

/** A pitched thump: sine sweeping down from f0 to f1. */
function thump(d: Dsp, f0: number, f1: number, len: number, decay: number): Signal {
  const s = d.osc(len, (t) => f1 + (f0 - f1) * Math.exp(-t / 0.03), 'sine');
  return d.env(s, ad(0.002, decay));
}

/** Inharmonic struck-metal partials. */
function metallic(d: Dsp, r: () => number, base: number, len: number, decay: number): Signal {
  const out = d.make(len);
  const ratios = [1, 2.32, 3.86, 5.41, 7.13];
  ratios.forEach((k, i) => {
    const f = base * k * (0.97 + r() * 0.06);
    d.add(out, d.env(d.osc(len, f, 'sine', r()), ad(0.001, decay / (1 + i * 0.6))), 1 / (1 + i * 0.8));
  });
  return out;
}

/** A bell tone for coins, stars and UI rewards. */
function bell(d: Dsp, f: number, len: number, decay: number): Signal {
  const out = d.make(len);
  d.add(out, d.env(d.osc(len, f, 'sine'), ad(0.002, decay)), 1);
  d.add(out, d.env(d.osc(len, f * 2, 'sine'), ad(0.002, decay * 0.5)), 0.45);
  d.add(out, d.env(d.osc(len, f * 3.01, 'sine'), ad(0.001, decay * 0.25)), 0.25);
  d.add(out, d.env(d.osc(len, f * 4.2, 'sine'), ad(0.001, decay * 0.12)), 0.15);
  return out;
}

/** A brassy synth note with a filter swell, for the jingles. */
function brass(d: Dsp, f: number, len: number, vib = 0): Signal {
  const fr = vib ? (t: number) => f * (1 + Math.sin(t * 2 * Math.PI * 5.5) * vib * Math.min(1, t * 3)) : f;
  const s = d.add(d.osc(len, fr, 'saw'), d.osc(len, typeof fr === 'number' ? fr * 1.004 : (t) => fr(t) * 1.004, 'saw'), 1);
  const out = d.filter(s, 'lp', (t) => 500 + 2600 * Math.min(1, t / 0.05) * Math.exp(-t / 0.5), 1.2);
  return d.env(out, (t) => Math.min(1, t / 0.012) * (t > len - 0.06 ? (len - t) / 0.06 : 1));
}

function noiseBurst(d: Dsp, r: () => number, len: number, type: 'lp' | 'hp' | 'bp', f: number, q: number, decay: number): Signal {
  return d.env(d.filter(d.noise(len, r), type, f, q), ad(0.001, decay));
}

// ---------------- the bank ----------------

export const SOUNDS: Record<SoundId, SoundDef> = {
  // Body hitting something: soft, fleshy, punchy.
  thud: {
    variants: 4,
    gen: (d, r) => {
      const out = thump(d, 160 + r() * 40, 55 + r() * 15, 0.22, 0.07);
      d.add(out, noiseBurst(d, r, 0.12, 'lp', 700 + r() * 300, 0.8, 0.025), 0.7);
      return d.normalize(d.drive(out, 1.6), 0.9);
    },
  },
  thudHeavy: {
    variants: 3,
    gen: (d, r) => {
      const out = thump(d, 130 + r() * 30, 38, 0.45, 0.14);
      d.add(out, noiseBurst(d, r, 0.25, 'lp', 900, 0.7, 0.05), 0.9);
      d.add(out, noiseBurst(d, r, 0.05, 'bp', 2400, 1.2, 0.008), 0.4);
      return d.normalize(d.drive(out, 2.4), 0.95);
    },
  },
  // Bone break: a sharp snap, a splintery crackle and a woody knock.
  crack: {
    variants: 4,
    gen: (d, r) => {
      const len = 0.3;
      const out = d.make(len);
      d.add(out, noiseBurst(d, r, 0.03, 'hp', 2500, 0.7, 0.004), 1.2);
      const grains = 7 + Math.floor(r() * 5);
      for (let i = 0; i < grains; i++) {
        const at = 0.004 + Math.pow(r(), 1.6) * 0.07;
        d.add(out, noiseBurst(d, r, 0.02, 'bp', 1400 + r() * 3200, 2.5, 0.0025 + r() * 0.003), 0.5 + r() * 0.6, at);
      }
      d.add(out, d.env(d.filter(d.noise(len, r), 'bp', 850 + r() * 300, 9), ad(0.001, 0.045)), 1.6);
      d.add(out, thump(d, 220, 90, 0.15, 0.04), 0.7);
      return d.normalize(d.drive(out, 1.8), 0.95);
    },
  },
};
