// Music engine: plays the TrackDefs live with a look-ahead step sequencer and small synth
// instruments built from Web Audio nodes (drums are pre-rendered samples). Works on any
// BaseAudioContext, so a whole song can also be rendered offline for previews.

import { ad, Dsp, midiHz, rng, type Signal } from './dsp';
import type { Layer, TrackDef } from './tracks';

// ---------------- theory ----------------

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteMidi(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note "${name}"`);
  return NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

interface Chord { root: number; tones: number[] }

const QUALITIES: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus4: [0, 5, 7],
};

/** Parses "Am", "F#m7", "Bbmaj7"... Root is a pitch class 0-11; tones are intervals. */
function parseChord(name: string): Chord {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name);
  if (!m || !(m[3] in QUALITIES)) throw new Error(`Bad chord "${name}"`);
  const root = (NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  return { root, tones: QUALITIES[m[3]] };
}

/** Close voicing around middle C. */
function voice(c: Chord): number[] {
  let base = 48 + c.root; // C3..B3
  if (base < 53) base += 12; // keep it out of the mud: F3..E4
  return c.tones.map((t) => base + t);
}

// ---------------- the arrangement ----------------

interface Bar {
  chord: Chord;
  layers: Set<Layer>;
  lead: (number | '-' | '.')[] | null;
  fill: boolean;
  crash: boolean;
}

function split16(s: string, what: string): string[] {
  const t = s.includes(' ') ? s.trim().split(/\s+/) : [...s];
  if (t.length !== 16) throw new Error(`${what}: expected 16 steps, got ${t.length} in "${s}"`);
  return t;
}

function arrange(def: TrackDef): { bars: Bar[]; loopBar: number } {
  const bars: Bar[] = [];
  let loopBar = 0;
  def.form.forEach((name, fi) => {
    if (fi === def.loopFrom) loopBar = bars.length;
    const sec = def.sections[name];
    sec.chords.forEach((c, i) => {
      const lead = sec.lead?.[i] ? split16(sec.lead[i], `${def.id}/${name} lead`).map((t) => (t === '-' || t === '.' ? t : noteMidi(t))) : null;
      bars.push({
        chord: parseChord(c),
        layers: new Set(sec.layers),
        lead,
        fill: !!sec.fill && i === sec.chords.length - 1,
        crash: !!sec.crash && i === 0,
      });
    });
  });
  return { bars, loopBar };
}

// ---------------- drum samples ----------------

type DrumId = 'kick' | 'snare' | 'clap' | 'hat' | 'open' | 'crash' | 'tom';

const drumCache = new WeakMap<BaseAudioContext, Record<DrumId, AudioBuffer>>();

function renderDrums(ctx: BaseAudioContext): Record<DrumId, AudioBuffer> {
  const hit = drumCache.get(ctx);
  if (hit) return hit;
  const d = new Dsp(ctx.sampleRate);
  const r = rng(4242);
  const nb = (len: number, type: 'lp' | 'hp' | 'bp', f: number, q: number, dec: number) => d.env(d.filter(d.noise(len, r), type, f, q), ad(0.0008, dec));
  const gens: Record<DrumId, () => Signal> = {
    kick: () => {
      const s = d.env(d.osc(0.5, (t) => 46 + 120 * Math.exp(-t / 0.035), 'sine'), ad(0.001, 0.2));
      d.add(s, nb(0.02, 'hp', 3000, 0.7, 0.003), 0.35);
      return d.normalize(d.drive(s, 1.8), 0.95);
    },
    snare: () => {
      const s = d.env(d.osc(0.3, (t) => 180 + 60 * Math.exp(-t / 0.02), 'tri'), ad(0.001, 0.06));
      d.add(s, d.filter(nb(0.3, 'hp', 1200, 0.7, 0.11), 'peak', 4500, 1, 4), 0.9);
      return d.normalize(d.drive(s, 1.5), 0.9);
    },
    clap: () => {
      const s = d.make(0.35);
      for (let i = 0; i < 3; i++) d.add(s, nb(0.02, 'bp', 1300, 1.4, 0.005), 0.8, i * 0.011);
      d.add(s, nb(0.3, 'bp', 1200, 1.2, 0.08), 0.7, 0.033);
      return d.normalize(s, 0.85);
    },
    hat: () => d.normalize(d.filter(nb(0.08, 'hp', 7500, 0.8, 0.022), 'peak', 10000, 1, 3), 0.7),
    open: () => d.normalize(d.filter(nb(0.45, 'hp', 6500, 0.8, 0.16), 'peak', 9000, 1, 3), 0.65),
    crash: () => {
      const s = nb(2.2, 'hp', 3500, 0.6, 0.7);
      [1, 1.47, 2.13, 2.88].forEach((k) => d.add(s, d.env(d.osc(2.2, 420 * k * 4.1, 'square', r()), ad(0.001, 0.4)), 0.04));
      return d.normalize(d.filter(s, 'hp', 2500, 0.7), 0.7);
    },
    tom: () => d.normalize(d.env(d.osc(0.4, (t) => 95 + 70 * Math.exp(-t / 0.05), 'sine'), ad(0.001, 0.14)), 0.85),
  };
  const out = {} as Record<DrumId, AudioBuffer>;
  for (const id of Object.keys(gens) as DrumId[]) {
    const data = gens[id]();
    const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
    out[id] = b;
  }
  drumCache.set(ctx, out);
  return out;
}

let driveCurve: Float32Array<ArrayBuffer> | null = null;
function curve(): Float32Array<ArrayBuffer> {
  if (!driveCurve) {
    driveCurve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      driveCurve[i] = Math.tanh(x * 3.5) / Math.tanh(3.5);
    }
  }
  return driveCurve;
}

const VEL: Record<string, number> = { X: 1, x: 0.7, '-': 0.35 };

// ---------------- a playing song ----------------
