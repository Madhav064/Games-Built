// Audio director: the one place the game talks to for sound. Picks music per screen, mixes
// the moods (paused, results, X-ray slow motion), turns physics events into hit sounds,
// and runs the live vehicle sound during a ride.

import type { Controls } from '../core/input';
import type { ImpactKind, Run } from '../game/run';
import { EngineSound, groundedShare, type EngineKind } from './engine-sound';
import { mixer } from './mixer';
import { Song } from './music';
import type { SoundId } from './sounds';
import { TRACKS, type TrackId } from './tracks';

export type Mood = 'normal' | 'pause' | 'results';
export type UiSound = 'click' | 'back' | 'tick' | 'toggle' | 'coin' | 'buy' | 'equip' | 'denied' | 'pauseIn' | 'pauseOut';

const LOOKAHEAD = 0.15;

class AudioDirector {
  private song: Song | null = null;
  private wanted: TrackId | null = null;
  private mood: Mood = 'normal';
  private slowmo = false;
  private engine: EngineSound | null = null;
  private engineWanted: EngineKind | null = null;
  private lastVel = { x: 0, y: 0 };
  private headHitPlayed = false;
  private readonly ballSpeed = new Map<object, { sp: number; rising: boolean }>();
  private body: 'metal' | 'plastic' = 'metal';

  init(): void {
    mixer.init();
    mixer.whenReady(() => {
      setInterval(() => this.schedule(), 25);
      this.startSong();
      this.applyMood(true);
    });
  }

  setLevels(sfx: number, music: number, muted: boolean): void { mixer.setLevels(sfx, music, muted); }
  setAdPaused(p: boolean): void { mixer.setAdPaused(p); }

  // ---------------- music ----------------

  /** Switches the soundtrack (crossfades; does nothing if it's already playing). */
  music(id: TrackId | null): void {
    if (this.wanted === id) return;
    this.wanted = id;
    this.startSong();
  }

  setMood(m: Mood): void {
    if (this.mood === m) return;
    this.mood = m;
    this.applyMood();
  }

}
