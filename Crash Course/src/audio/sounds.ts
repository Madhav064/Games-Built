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
  // Cartoon cork pop for a limb flying off.
  pop: {
    variants: 3,
    gen: (d, r) => {
      const len = 0.18;
      const out = d.env(d.osc(len, (t) => 380 + 1600 * Math.min(1, t / 0.03), 'sine'), ad(0.001, 0.035));
      d.add(out, noiseBurst(d, r, 0.06, 'bp', 1800 + r() * 600, 1.4, 0.012), 0.8);
      d.add(out, noiseBurst(d, r, 0.01, 'hp', 3000, 0.7, 0.0015), 0.8);
      return d.normalize(out, 0.85);
    },
  },
  // Hollow knock when the head takes the KO hit.
  bonk: {
    gen: (d) => {
      const len = 0.35;
      const out = d.env(d.osc(len, (t) => 520 + 260 * Math.exp(-t / 0.02), 'sine'), ad(0.001, 0.09));
      d.add(out, d.env(d.osc(len, 1340, 'sine'), ad(0.001, 0.04)), 0.4);
      d.add(out, d.env(d.osc(len, 260, 'tri'), ad(0.001, 0.07)), 0.35);
      return d.normalize(out, 0.85);
    },
  },
  // Little birds circling a knocked-out head.
  tweets: {
    gen: (d, r) => {
      const len = 1.5;
      const out = d.make(len);
      for (let i = 0; i < 5; i++) {
        const at = 0.12 + i * 0.24 + r() * 0.05;
        const base = 2700 + r() * 600;
        const chirp = d.env(
          d.osc(0.16, (t) => base * (1 + 0.35 * Math.min(1, t / 0.06)) * (1 + 0.04 * Math.sin(t * 2 * Math.PI * 60)), 'sine'),
          (t) => Math.sin(Math.PI * Math.min(1, t / 0.16)) ** 2,
        );
        d.add(out, chirp, i % 2 ? 0.55 : 0.75, at);
      }
      return d.normalize(out, 0.6);
    },
  },
  // Jump pad spring.
  boing: {
    gen: (d) => {
      const len = 0.75;
      const f = (t: number) => (150 + 170 * Math.min(1, t / 0.25)) * (1 + 0.28 * Math.sin(t * 2 * Math.PI * 16) * Math.exp(-t / 0.3));
      const out = d.env(d.add(d.osc(len, f, 'sine'), d.osc(len, (t) => f(t) * 2.01, 'tri'), 0.25), ad(0.003, 0.25));
      return d.normalize(d.drive(out, 1.4), 0.85);
    },
  },
  whoosh: {
    variants: 2,
    gen: (d, r) => {
      const len = 0.7;
      const s = d.filter(d.noise(len, r), 'bp', (t) => 350 + 1500 * Math.sin(Math.PI * Math.min(1, t / len)), 1.8);
      return d.normalize(d.env(s, (t) => Math.sin(Math.PI * Math.min(1, t / len)) ** 2), 0.7);
    },
  },
  // Vehicle body and obstacle materials.
  metal: {
    variants: 4,
    gen: (d, r) => {
      const out = metallic(d, r, 420 + r() * 260, 0.45, 0.16);
      d.add(out, noiseBurst(d, r, 0.03, 'hp', 1800, 0.7, 0.004), 0.7);
      d.add(out, thump(d, 140, 60, 0.12, 0.03), 0.6);
      return d.normalize(out, 0.85);
    },
  },
  metalHeavy: {
    variants: 2,
    gen: (d, r) => {
      const out = metallic(d, r, 180 + r() * 50, 1.2, 0.45);
      d.add(out, thump(d, 110, 40, 0.4, 0.12), 1.2);
      d.add(out, noiseBurst(d, r, 0.06, 'bp', 1500, 0.8, 0.012), 0.6);
      return d.normalize(d.drive(out, 1.6), 0.95);
    },
  },
  plastic: {
    variants: 3,
    gen: (d, r) => {
      const out = noiseBurst(d, r, 0.1, 'bp', 1100 + r() * 500, 2.2, 0.018);
      d.add(out, d.env(d.osc(0.1, 310 + r() * 80, 'tri'), ad(0.001, 0.025)), 0.8);
      d.add(out, thump(d, 160, 80, 0.1, 0.03), 0.5);
      return d.normalize(out, 0.8);
    },
  },
  wood: {
    variants: 4,
    gen: (d, r) => {
      const len = 0.3;
      const out = noiseBurst(d, r, len, 'bp', 650 + r() * 300, 3, 0.03);
      d.add(out, d.env(d.osc(len, 210 + r() * 60, 'sine'), ad(0.001, 0.06)), 0.9);
      d.add(out, d.env(d.osc(len, 470 + r() * 80, 'sine'), ad(0.001, 0.035)), 0.4);
      d.add(out, d.env(d.osc(len, 1150 + r() * 200, 'sine'), ad(0.001, 0.018)), 0.25);
      return d.normalize(d.drive(out, 1.5), 0.85);
    },
  },
  // Suspension bottoming out on a landing.
  land: {
    variants: 3,
    gen: (d, r) => {
      const out = thump(d, 110, 42, 0.35, 0.1);
      d.add(out, noiseBurst(d, r, 0.2, 'lp', 500, 0.7, 0.04), 0.8);
      return d.normalize(d.drive(out, 2), 0.9);
    },
  },
  // Shopping-cart wheel squeak.
  squeak: {
    variants: 3,
    gen: (d, r) => {
      const len = 0.12 + r() * 0.06;
      const f0 = 1900 + r() * 700;
      const s = d.osc(len, (t) => f0 * (1 + 0.06 * Math.sin(t * 2 * Math.PI * 38) + 0.1 * t / len), 'saw');
      const out = d.filter(s, 'bp', f0 * 1.5, 4);
      return d.normalize(d.env(out, (t) => Math.sin(Math.PI * t / len) ** 1.5), 0.5);
    },
  },
  // Mobility scooter reversing beeper.
  beep: {
    gen: (d) => {
      const out = d.filter(d.osc(0.2, 1250, 'square'), 'lp', 3000);
      return d.normalize(d.fadeEdges(d.env(out, (t) => (t < 0.16 ? 1 : 0)), 0.004, 0.04), 0.4);
    },
  },
  // Start whistle.
  whistle: {
    gen: (d, r) => {
      const len = 0.42;
      const out = d.osc(len, (t) => 2900 + 40 * Math.sin(t * 2 * Math.PI * 7), 'sine');
      d.env(out, (t) => (0.75 + 0.25 * Math.sin(t * 2 * Math.PI * 32)) * Math.min(1, t / 0.02) * Math.min(1, (len - t) / 0.06));
      d.add(out, d.env(d.filter(d.noise(len, r), 'bp', 3000, 3), (t) => Math.min(1, (len - t) / 0.06)), 0.12);
      return d.normalize(out, 0.55);
    },
  },

  // ---------------- interface ----------------
  click: {
    gen: (d, r) => {
      const out = d.env(d.osc(0.06, (t) => 1150 - 4000 * t, 'sine'), ad(0.001, 0.012));
      d.add(out, noiseBurst(d, r, 0.01, 'hp', 3000, 0.7, 0.0015), 0.3);
      return d.normalize(out, 0.5);
    },
  },
  back: {
    gen: (d) => d.normalize(d.env(d.osc(0.08, (t) => 700 - 2500 * t, 'sine'), ad(0.001, 0.016)), 0.45),
  },
  tick: {
    gen: (d) => d.normalize(d.env(d.osc(0.03, 1900, 'tri'), ad(0.0005, 0.006)), 0.35),
  },
  toggle: {
    gen: (d) => {
      const out = d.env(d.osc(0.1, 900, 'tri'), ad(0.0005, 0.008));
      d.add(out, d.env(d.osc(0.06, 1350, 'tri'), ad(0.0005, 0.008)), 1, 0.045);
      return d.normalize(out, 0.4);
    },
  },
  pauseIn: {
    gen: (d) => {
      const out = d.env(d.osc(0.25, (t) => 900 * Math.exp(-t * 5), 'tri'), ad(0.005, 0.07));
      return d.normalize(d.filter(out, 'lp', 2500), 0.4);
    },
  },
  pauseOut: {
    gen: (d) => {
      const out = d.env(d.osc(0.25, (t) => 420 * Math.exp(t * 4), 'tri'), ad(0.005, 0.07));
      return d.normalize(d.filter(out, 'lp', 2500), 0.4);
    },
  },
  coin: {
    gen: (d) => {
      const out = bell(d, noteHz('B5'), 0.6, 0.12);
      d.add(out, bell(d, noteHz('E6'), 0.5, 0.25), 1, 0.07);
      return d.normalize(out, 0.55);
    },
  },
  // Cash register: drawer rattle, then a double coin.
  buy: {
    gen: (d, r) => {
      const out = d.make(0.8);
      for (let i = 0; i < 6; i++) d.add(out, noiseBurst(d, r, 0.02, 'bp', 2200 + r() * 1800, 3, 0.004), 0.4, i * 0.018);
      d.add(out, bell(d, noteHz('E6'), 0.6, 0.12), 0.9, 0.09);
      d.add(out, bell(d, noteHz('A6'), 0.6, 0.3), 0.9, 0.16);
      return d.normalize(out, 0.6);
    },
  },
  equip: {
    gen: (d, r) => {
      const len = 0.28;
      const out = d.env(d.filter(d.noise(len, r), 'bp', (t) => 500 + 5000 * (t / len), 2), (t) => Math.sin(Math.PI * Math.min(1, t / len)));
      d.add(out, d.env(d.osc(0.12, noteHz('G5'), 'tri'), ad(0.001, 0.04)), 0.5, 0.17);
      d.add(out, d.env(d.osc(0.12, noteHz('D6'), 'tri'), ad(0.001, 0.05)), 0.5, 0.21);
      return d.normalize(out, 0.5);
    },
  },
  denied: {
    gen: (d) => {
      const out = d.filter(d.add(d.osc(0.12, 155, 'square'), d.osc(0.18, 116, 'square'), 1, 0.1), 'lp', 900);
      return d.normalize(d.fadeEdges(out, 0.003, 0.03), 0.4);
    },
  },
  star0: { gen: (d) => d.normalize(bell(d, noteHz('C6'), 0.9, 0.3), 0.55) },
  star1: { gen: (d) => d.normalize(bell(d, noteHz('E6'), 0.9, 0.3), 0.55) },
  star2: {
    gen: (d) => {
      const out = bell(d, noteHz('G6'), 1.2, 0.4);
      d.add(out, bell(d, noteHz('C7'), 1.0, 0.35), 0.5, 0.06);
      return d.normalize(out, 0.6);
    },
  },
  count: { gen: (d) => d.normalize(bell(d, noteHz('A6'), 0.08, 0.02), 0.25) },

  // ---------------- jingles ----------------
  win: {
    gen: (d) => {
      const out = d.make(2.4);
      const notes: [string, number, number][] = [['C5', 0, 0.12], ['E5', 0.11, 0.12], ['G5', 0.22, 0.12], ['C6', 0.33, 0.22], ['A5', 0.56, 0.12], ['C6', 0.67, 1.2]];
      for (const [n, at, len] of notes) d.add(out, brass(d, noteHz(n), len + 0.05, len > 0.5 ? 0.012 : 0), 0.5, at);
      for (const n of ['F4', 'A4', 'C5']) d.add(out, brass(d, noteHz(n), 1.25), 0.22, 0.67);
      d.add(out, bell(d, noteHz('C7'), 1.2, 0.4), 0.25, 0.67);
      return d.normalize(d.fadeEdges(out, 0.002, 0.3), 0.8);
    },
  },
  lose: {
    gen: (d) => {
      const out = d.make(2.0);
      const notes: [string, number, number, number][] = [['G4', 0, 0.3, 0], ['F#4', 0.32, 0.3, 0], ['F4', 0.64, 0.3, 0], ['E4', 0.96, 0.95, 0.025]];
      for (const [n, at, len, vib] of notes) {
        const s = brass(d, noteHz(n) / 2, len, vib);
        // "Wah" mute: open and close a resonant filter on each note.
        d.add(out, d.filter(s, 'bp', (t) => 500 + 900 * Math.sin(Math.PI * Math.min(1, t / Math.min(len, 0.35))), 2), 1.2, at);
      }
      return d.normalize(d.fadeEdges(out, 0.002, 0.2), 0.75);
    },
  },
  // A crowd clapping: hundreds of tiny filtered noise bursts.
  applause: {
    gen: (d, r) => {
      const len = 2.6;
      const out = d.make(len);
      const claps = 900;
      for (let i = 0; i < claps; i++) {
        const at = Math.pow(r(), 0.9) * (len - 0.05);
        const level = Math.min(1, at / 0.25) * Math.exp(-Math.max(0, at - 0.6) / 0.8);
        d.add(out, noiseBurst(d, r, 0.03, 'bp', 900 + r() * 2200, 1.6, 0.004 + r() * 0.004), level * (0.3 + r() * 0.7), at);
      }
      return d.normalize(d.fadeEdges(out, 0.01, 0.3), 0.45);
    },
  },

  // ---------------- loops for the vehicle sounds ----------------
  rumbleLoop: {
    gen: (d, r) => {
      const s = d.filter(d.filter(d.noise(2.05, r), 'lp', 260, 0.9), 'hp', 35);
      return d.normalize(d.loopable(s, 0.05), 0.8);
    },
  },
  // Wire-basket rattle: random little metal ticks.
  rattleLoop: {
    gen: (d, r) => {
      const out = d.make(1.55);
      for (let i = 0; i < 70; i++) d.add(out, metallic(d, r, 1800 + r() * 2200, 0.05, 0.008), 0.3 + r() * 0.7, r() * 1.5);
      return d.normalize(d.loopable(d.filter(out, 'hp', 900), 0.05), 0.7);
    },
  },
  // Mower blades.
  whirLoop: {
    gen: (d, r) => {
      const s = d.filter(d.noise(1.05, r), 'bp', 420, 2.5);
      return d.normalize(d.loopable(s, 0.05), 0.7);
    },
  },
};
