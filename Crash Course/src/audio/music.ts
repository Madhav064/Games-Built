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

export class Song {
  readonly out: GainNode;
  private readonly bars: Bar[];
  private readonly loopBar: number;
  private readonly stepDur: number;
  private readonly drums: Record<DrumId, AudioBuffer>;
  private readonly bus: Record<'drum' | 'bass' | 'chords' | 'lead' | 'arp', GainNode>;
  private readonly pump: GainNode;
  private readonly verbSend: GainNode;
  private readonly pat: {
    kick: string[]; snare: string[]; clap: string[] | null; hat: string[]; open: string[] | null;
    bass: string[]; chords: string[]; arp: string[] | null;
  };
  private step = 0;
  nextTime: number;
  stopped = false;

  constructor(private readonly ctx: BaseAudioContext, readonly def: TrackDef, dest: AudioNode, verb: AudioNode, startAt: number) {
    ({ bars: this.bars, loopBar: this.loopBar } = arrange(def));
    this.stepDur = 60 / def.bpm / 4;
    this.drums = renderDrums(ctx);
    this.nextTime = startAt;
    const p = def.drums;
    this.pat = {
      kick: split16(p.kick, 'kick'), snare: split16(p.snare, 'snare'), clap: p.clap ? split16(p.clap, 'clap') : null,
      hat: split16(p.hat, 'hat'), open: p.open ? split16(p.open, 'open') : null,
      bass: split16(def.bass, 'bass'), chords: split16(def.chordRhythm, 'chords'), arp: def.arp ? split16(def.arp, 'arp') : null,
    };

    this.out = ctx.createGain();
    this.out.gain.value = def.gain;
    this.out.connect(dest);
    this.verbSend = ctx.createGain();
    this.verbSend.gain.value = 1;
    this.verbSend.connect(verb);

    const g = (v: number, to: AudioNode) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.pump = g(1, this.out);
    this.bus = {
      drum: g(0.9, this.out),
      bass: g(0.55, this.pump),
      chords: g(0.5, this.pump),
      lead: g(0.42, this.out),
      arp: g(0.24, this.pump),
    };
    // Reverb sends.
    for (const [k, v] of [['drum', 0.06], ['chords', 0.25], ['lead', 0.3], ['arp', 0.3]] as const) {
      const s = g(v, this.verbSend);
      this.bus[k].connect(s);
    }
    // Dotted-eighth echo on the lead and arp.
    const delay = ctx.createDelay(2);
    delay.delayTime.value = this.stepDur * 3;
    const fb = g(0.3, delay);
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2600;
    delay.connect(tone);
    tone.connect(fb);
    const wet = g(0.22, this.out);
    tone.connect(wet);
    this.bus.lead.connect(delay);
    this.bus.arp.connect(delay);
  }

  /** Fades out and stops scheduling. */
  fadeOut(at: number, seconds: number): void {
    this.stopped = true;
    this.out.gain.cancelScheduledValues(at);
    this.out.gain.setValueAtTime(this.out.gain.value, at);
    this.out.gain.linearRampToValueAtTime(0, at + seconds);
    setTimeout(() => this.out.disconnect(), (seconds + 1) * 1000);
  }
}
