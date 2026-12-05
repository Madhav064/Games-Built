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

  fadeIn(at: number, seconds: number): void {
    this.out.gain.setValueAtTime(0, at);
    this.out.gain.linearRampToValueAtTime(this.def.gain, at + seconds);
  }

  /** Schedules every step that starts before `until` (seconds, context time). */
  scheduleUntil(until: number): void {
    if (this.stopped) return;
    // If the page stalled, skip ahead instead of firing a burst of late notes.
    if (this.nextTime < this.ctx.currentTime - 0.1) {
      const missed = Math.ceil((this.ctx.currentTime - this.nextTime) / this.stepDur);
      this.step += missed;
      this.nextTime += missed * this.stepDur;
    }
    while (this.nextTime < until) {
      const s = this.step % 16;
      const swing = s % 2 === 1 ? this.def.swing * this.stepDur : 0;
      this.playStep(this.nextTime + swing, this.barAt(Math.floor(this.step / 16)), s);
      this.step++;
      this.nextTime += this.stepDur;
    }
  }

  private barAt(i: number): Bar {
    const n = this.bars.length;
    if (i < n) return this.bars[i];
    const loopLen = n - this.loopBar;
    return this.bars[this.loopBar + ((i - n) % loopLen)];
  }

  // ---------------- one step ----------------

  private playStep(t: number, bar: Bar, s: number): void {
    const L = bar.layers;
    const P = this.pat;
    const fillZone = bar.fill && s >= 8;

    if (bar.crash && s === 0) this.drum('crash', t, 0.5);
    if (L.has('kick') && P.kick[s] !== '.') {
      const v = VEL[P.kick[s]];
      this.drum('kick', t, v);
      if (this.def.pump > 0 && v > 0.6) this.duck(t);
    }
    if (fillZone && (L.has('snare') || L.has('kick'))) {
      // Build-up into the next section: snare roll with toms.
      const k = (s - 8) / 7;
      if (s % 2 === 0 || s >= 12) this.drum(s >= 12 && s % 2 ? 'tom' : 'snare', t, 0.35 + k * 0.6);
    } else {
      if (L.has('snare') && P.snare[s] !== '.') this.drum('snare', t, VEL[P.snare[s]] * 0.8);
      if (L.has('clap') && P.clap && P.clap[s] !== '.') this.drum('clap', t, VEL[P.clap[s]] * 0.55);
    }
    if (L.has('hat') && P.hat[s] !== '.' && !(fillZone && s >= 14)) this.drum('hat', t, VEL[P.hat[s]] * 0.32);
    if (L.has('open') && P.open && P.open[s] !== '.' && !fillZone) this.drum('open', t, VEL[P.open[s]] * 0.26);

    if (L.has('bass')) {
      const tok = P.bass[s];
      if (tok !== '.' && tok !== '-') {
        let root = 36 + bar.chord.root;
        if (root > 45) root -= 12;
        const third = bar.chord.tones[1];
        const m = tok === 'O' ? root + 12 : tok === '5' ? root + 7 : tok === '3' ? root + third : root;
        this.bass(t, m, this.held(P.bass, s) * this.stepDur);
      }
    }
    if (L.has('chords')) {
      const tok = P.chords[s];
      if (tok !== '.' && tok !== '-') this.chord(t, voice(bar.chord), this.held(P.chords, s) * this.stepDur, VEL[tok]);
    }
    if (L.has('arp') && P.arp) {
      const tok = P.arp[s];
      if (tok !== '.') {
        const v = voice(bar.chord).map((n) => n + 12);
        const tones = [v[0], v[1], v[2], v[0] + 12];
        this.arp(t, tones[Number(tok)] ?? v[0]);
      }
    }
    if (L.has('lead') && bar.lead) {
      const tok = bar.lead[s];
      if (typeof tok === 'number') this.lead(t, tok, this.held(bar.lead, s) * this.stepDur);
    }
  }

  /** How many steps a note at step s lasts (itself plus following holds). */
  private held(p: readonly (string | number)[], s: number): number {
    let n = 1;
    while (s + n < 16 && p[s + n] === '-') n++;
    return n;
  }

  private duck(t: number): void {
    const g = this.pump.gain;
    g.setValueAtTime(1 - this.def.pump, t);
    g.linearRampToValueAtTime(1, t + this.stepDur * 3);
  }

  // ---------------- instruments ----------------

  private drum(id: DrumId, t: number, vol: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.drums[id];
    src.playbackRate.value = 0.99 + Math.random() * 0.02;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.bus.drum);
    src.onended = () => g.disconnect();
    src.start(t);
  }

  /** Gain envelope: attack, then hold/decay towards `sustain`, release at `end`. */
  private envGain(t: number, a: number, peak: number, decay: number, sustain: number, end: number, release: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sustain, t + a, decay);
    g.gain.setTargetAtTime(0, end, release);
    return g;
  }

  private osc(type: OscillatorType, f: number, t: number, stop: number, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    o.start(t);
    o.stop(stop);
    return o;
  }

  private bass(t: number, midi: number, dur: number): void {
    const ctx = this.ctx;
    const f = midiHz(midi);
    const style = this.def.bassStyle;
    const end = t + Math.max(0.06, dur * 0.92);
    const stop = end + 0.2;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = style === 'growl' ? 7 : 4;
    const hi = style === 'round' ? 900 : style === 'pluck' ? 2400 : 3200;
    const lo = style === 'round' ? 380 : style === 'pluck' ? 420 : 600;
    lp.frequency.setValueAtTime(hi, t);
    lp.frequency.exponentialRampToValueAtTime(lo, t + (style === 'round' ? 0.25 : 0.12));
    const g = this.envGain(t, 0.004, 0.55, 0.15, 0.75, end, 0.02);
    const a = this.osc(style === 'round' ? 'triangle' : 'sawtooth', f, t, stop);
    const sub = this.osc(style === 'round' ? 'sine' : 'square', f / 2, t, stop);
    const subG = ctx.createGain();
    subG.gain.value = style === 'round' ? 0.9 : 0.45;
    a.connect(lp);
    sub.connect(subG);
    subG.connect(lp);
    let tail: AudioNode = lp;
    if (style === 'growl') {
      const ws = ctx.createWaveShaper();
      ws.curve = curve();
      lp.connect(ws);
      tail = ws;
    }
    tail.connect(g);
    g.connect(this.bus.bass);
    a.onended = () => { g.disconnect(); tail.disconnect(); lp.disconnect(); subG.disconnect(); };
  }

  private chord(t: number, notes: number[], dur: number, vel: number): void {
    const ctx = this.ctx;
    const style = this.def.chordStyle;
    const end = t + dur * 0.95;
    const per = (vel * 0.5) / Math.sqrt(notes.length);
    if (style === 'ep') {
      // Electric piano: two-operator FM per note (a soft "tine" bell).
      for (const n of notes) {
        const f = midiHz(n);
        const stop = end + 0.5;
        const car = this.osc('sine', f, t, stop);
        const mod = this.osc('sine', f, t, stop);
        const idx = ctx.createGain();
        idx.gain.setValueAtTime(f * 1.6, t);
        idx.gain.setTargetAtTime(f * 0.25, t, 0.25);
        mod.connect(idx);
        idx.connect(car.frequency);
        const g = this.envGain(t, 0.003, per, 0.7, 0.35, end, 0.12);
        car.connect(g);
        g.connect(this.bus.chords);
        car.onended = () => { g.disconnect(); idx.disconnect(); };
      }
      return;
    }
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const g = style === 'pad'
      ? this.envGain(t, 0.3, per, 0.5, 0.9, end, 0.4)
      : this.envGain(t, 0.003, per * 1.2, style === 'power' ? 0.25 : 0.12, style === 'power' ? 0.55 : 0.2, end, 0.05);
    if (style === 'stab') {
      lp.Q.value = 2;
      lp.frequency.setValueAtTime(4200, t);
      lp.frequency.exponentialRampToValueAtTime(700, t + 0.16);
    } else if (style === 'power') {
      lp.Q.value = 1;
      lp.frequency.value = 2400;
    } else {
      lp.frequency.value = 1400;
    }
    const stop = end + 0.6;
    const voices = style === 'power' ? [notes[0] - 12, notes[0] - 5, notes[0]] : notes;
    let last: OscillatorNode | null = null;
    for (const n of voices) {
      for (const det of [-7, 7]) {
        const o = this.osc('sawtooth', midiHz(n), t, stop, det);
        o.connect(lp);
        last = o;
      }
    }
    let tail: AudioNode = lp;
    if (style === 'power') {
      const ws = ctx.createWaveShaper();
      ws.curve = curve();
      const post = ctx.createBiquadFilter();
      post.type = 'lowpass';
      post.frequency.value = 3200;
      lp.connect(ws);
      ws.connect(post);
      tail = post;
    }
    tail.connect(g);
    g.connect(this.bus.chords);
    if (last) last.onended = () => { g.disconnect(); tail.disconnect(); lp.disconnect(); };
  }

  private lead(t: number, midi: number, dur: number): void {
    const ctx = this.ctx;
    const f = midiHz(midi);
    const style = this.def.leadStyle;
    const end = t + Math.max(0.08, dur * 0.9);
    const stop = end + 0.4;
    if (style === 'mallet') {
      const g = this.envGain(t, 0.002, 0.5, 0.35, 0.0, end + 0.3, 0.2);
      const a = this.osc('sine', f, t, stop);
      const b = this.osc('sine', f * 4, t, stop);
      const bg = this.envGain(t, 0.001, 0.25, 0.04, 0, end, 0.05);
      a.connect(g);
      b.connect(bg);
      bg.connect(g);
      g.connect(this.bus.lead);
      a.onended = () => { g.disconnect(); bg.disconnect(); };
      return;
    }
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.5;
    lp.frequency.setValueAtTime(style === 'saw' ? 1800 : 3200, t);
    lp.frequency.setTargetAtTime(style === 'saw' ? 1200 : 2200, t, 0.2);
    const g = this.envGain(t, 0.008, 0.38, 0.2, 0.8, end, 0.05);
    const a = this.osc(style === 'saw' ? 'sawtooth' : 'square', f, t, stop);
    const b = this.osc('sawtooth', f * 2, t, stop, 6);
    const bg = ctx.createGain();
    bg.gain.value = style === 'saw' ? 0.12 : 0.18;
    // Delayed vibrato.
    const lfo = this.osc('sine', 5.6, t, stop);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(0, t + 0.18);
    depth.gain.linearRampToValueAtTime(f * 0.012, t + 0.45);
    lfo.connect(depth);
    depth.connect(a.frequency);
    a.connect(lp);
    b.connect(bg);
    bg.connect(lp);
    lp.connect(g);
    g.connect(this.bus.lead);
    a.onended = () => { g.disconnect(); lp.disconnect(); bg.disconnect(); depth.disconnect(); };
  }

  private arp(t: number, midi: number): void {
    const ctx = this.ctx;
    const end = t + this.stepDur * 0.9;
    const stop = end + 0.2;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 3;
    lp.frequency.setValueAtTime(3500, t);
    lp.frequency.exponentialRampToValueAtTime(500, t + 0.09);
    const g = this.envGain(t, 0.002, 0.35, 0.06, 0.1, end, 0.03);
    const o = this.osc('sawtooth', midiHz(midi), t, stop);
    o.connect(lp);
    lp.connect(g);
    g.connect(this.bus.arp);
    o.onended = () => { g.disconnect(); lp.disconnect(); };
  }
}
