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
