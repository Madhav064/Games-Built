// The soundtrack, written as data: chords per bar, 16-step patterns per bar and melodies.
// All three tunes are original compositions for Crash Course.
//
// Pattern tokens (16 per bar):
//   drums / chord rhythm:  X accent · x normal · - ghost (drums) or hold (chords) · . rest
//   bass:                  R root · O octave · 5 fifth · 3 third · - hold · . rest
//   arp:                   0-3 chord tone (low to high) · . rest
//   melody:                note names (A4, C#5, Bb3) · - hold · . rest

export type Layer = 'kick' | 'snare' | 'clap' | 'hat' | 'open' | 'bass' | 'chords' | 'lead' | 'arp';

export interface SectionDef {
  chords: string[];
  layers: Layer[];
  lead?: string[];
  /** Drum fill in the section's last bar. */
  fill?: boolean;
  /** Cymbal crash on the section's first beat. */
  crash?: boolean;
}

export interface TrackDef {
  id: string;
  bpm: number;
  /** 0..0.33: how late the off-beat 16ths fall (shuffle). */
  swing: number;
  drums: { kick: string; snare: string; clap?: string; hat: string; open?: string };
  bass: string;
  bassStyle: 'round' | 'pluck' | 'growl';
  chordRhythm: string;
  chordStyle: 'ep' | 'stab' | 'power' | 'pad';
  leadStyle: 'mallet' | 'square' | 'saw';
  arp?: string;
  /** Side-chain pump depth on bass/chords when the kick hits (0..1). */
  pump: number;
  sections: Record<string, SectionDef>;
  form: string[];
  /** Index in `form` the song loops back to. */
  loopFrom: number;
  /** Overall level trim. */
  gain: number;
}
