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

