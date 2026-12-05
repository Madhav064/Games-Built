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

const LOBBY: TrackDef = {
  id: 'lobby',
  bpm: 94,
  swing: 0.2,
  drums: {
    kick: 'X......x..x.....',
    snare: '....X.......X..-',
    hat: 'x-x-x-x-x-x-x-x-',
  },
  bass: 'R------R--5-O-..',
  bassStyle: 'round',
  chordRhythm: 'X-----x---..x---',
  chordStyle: 'ep',
  leadStyle: 'mallet',
  pump: 0.12,
  gain: 0.9,
  sections: {
    intro: { chords: ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7'], layers: ['chords', 'bass'] },
    a: {
      chords: ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7', 'Bbmaj7', 'Am7', 'Gm7', 'C7'],
      layers: ['kick', 'snare', 'hat', 'bass', 'chords'],
      fill: true,
    },
    b: {
      chords: ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7', 'Bbmaj7', 'Am7', 'Gm7', 'C7'],
      layers: ['kick', 'snare', 'hat', 'bass', 'chords', 'lead'],
      lead: [
        'C5 . A4 . C5 . E5 - - . D5 . C5 - . .',
        'B4 - - . G4 - - - - . . . . . . .',
        'A4 . F4 . A4 . C5 - - . B4 . A4 - . .',
        'G4 - - . E4 - - - - . . . G4 . A4 .',
        'Bb4 - - . D5 - - . F5 - - . E5 . D5 .',
        'C5 - - - - - - . E5 - - . C5 - . .',
        'D5 - - . Bb4 - - . G4 . A4 . Bb4 - . .',
        'C5 - - - - - - . E5 - - . G5 - - .',
      ],
      fill: true,
    },
  },
  form: ['intro', 'a', 'b', 'a', 'b'],
  loopFrom: 1,
};

const AISLE_RUSH: TrackDef = {
  id: 'aisle-rush',
  bpm: 128,
  swing: 0.04,
  drums: {
    kick: 'X...X...X...X...',
    snare: '....X.......X...',
    clap: '....X.......X...',
    hat: 'x-x-x-x-x-x-x-x-',
    open: '..x...x...x...x.',
  },
  bass: 'R.O.R.O.R.O.R.O.',
  bassStyle: 'pluck',
  chordRhythm: '..X...X...X..-X.',
  chordStyle: 'stab',
  leadStyle: 'square',
  arp: '0123210123210121',
  pump: 0.45,
  gain: 0.85,
  sections: {
    intro: { chords: ['Am', 'F', 'C', 'G'], layers: ['kick', 'hat', 'bass'], fill: true },
    a: {
      chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'],
      layers: ['kick', 'snare', 'clap', 'hat', 'open', 'bass', 'chords', 'lead'],
      lead: [
        'A4 . . C5 . . E5 . D5 . C5 . D5 . E5 .',
        'F5 . . E5 . . C5 . A4 - - - . . . .',
        'G4 . . C5 . . E5 . D5 . C5 . D5 . E5 .',
        'D5 . . B4 . . G4 - - - . . G4 . B4 .',
        'A4 . . C5 . . E5 . D5 . C5 . D5 . E5 .',
        'F5 . . A5 . . G5 . F5 . E5 - . . C5 .',
        'E5 . . D5 . . C5 . G4 . C5 . D5 . E5 .',
        'D5 - - - - . B4 - - - - - . . . .',
      ],
      crash: true,
      fill: true,
    },
    b: {
      chords: ['F', 'G', 'Am', 'Am', 'F', 'G', 'E', 'E'],
      layers: ['kick', 'snare', 'clap', 'hat', 'open', 'bass', 'chords', 'arp'],
      crash: true,
      fill: true,
    },
    break: { chords: ['Am', 'F', 'C', 'G'], layers: ['chords', 'arp', 'hat'], fill: true },
  },
  form: ['intro', 'a', 'b', 'a', 'break'],
  loopFrom: 1,
};

const SCRAP_HEAP: TrackDef = {
  id: 'scrap-heap',
  bpm: 112,
  swing: 0.08,
  drums: {
    kick: 'X..x..X...X..x..',
    snare: '....X.......X..-',
    hat: 'x.x.X.x.x.x.X.x.',
    open: '..............x.',
  },
  bass: 'R.RR.R.RR.R.O.5.',
  bassStyle: 'growl',
  chordRhythm: 'X--...X-..X--...',
  chordStyle: 'power',
  leadStyle: 'saw',
  arp: '0.1.2.1.0.1.2.3.',
  pump: 0.25,
  gain: 0.85,
  sections: {
    intro: { chords: ['Em', 'Em', 'C', 'D'], layers: ['kick', 'hat', 'bass'], fill: true },
    a: {
      chords: ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'C', 'D'],
      layers: ['kick', 'snare', 'hat', 'open', 'bass', 'chords', 'lead'],
      lead: [
        'E4 . . G4 . . A4 . B4 - - - . . . .',
        'D5 . . B4 . . A4 . G4 . A4 - . . . .',
        'G4 . . E4 . . G4 . C5 - - . B4 - . .',
        'A4 - - - - . F#4 - D4 - - - . . . .',
        'E4 . . G4 . . A4 . B4 - - . D5 - . .',
        'E5 . . D5 . . B4 . A4 . G4 - . . . .',
        'G4 . . A4 . . B4 . C5 . B4 . A4 - . .',
        'B4 - - . A4 - - . F#4 - - . D4 - . .',
      ],
      crash: true,
      fill: true,
    },
    b: {
      chords: ['Am', 'C', 'D', 'B7', 'Am', 'C', 'D', 'B7'],
      layers: ['kick', 'snare', 'hat', 'open', 'bass', 'chords', 'arp'],
      crash: true,
      fill: true,
    },
  },
  form: ['intro', 'a', 'b', 'a', 'b'],
  loopFrom: 1,
};

export const TRACKS: Record<string, TrackDef> = {
  [LOBBY.id]: LOBBY,
  [AISLE_RUSH.id]: AISLE_RUSH,
  [SCRAP_HEAP.id]: SCRAP_HEAP,
};

export type TrackId = 'lobby' | 'aisle-rush' | 'scrap-heap';
