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

  /** X-ray slow motion: music sinks underwater, engines drop in pitch. */
  setSlowmo(on: boolean): void {
    if (this.slowmo === on) return;
    this.slowmo = on;
    this.applyMood();
  }

  private startSong(): void {
    const ctx = mixer.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.05;
    if (this.song) {
      this.song.fadeOut(t, 1.2);
      this.song = null;
    }
    if (!this.wanted) return;
    this.song = new Song(ctx, TRACKS[this.wanted], mixer.musicIn, mixer.verbMusic, t + 0.1);
    this.song.fadeIn(t, 0.8);
  }

  private schedule(): void {
    const ctx = mixer.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.song?.scheduleUntil(ctx.currentTime + LOOKAHEAD);
  }

  private applyMood(instant = false): void {
    const ctx = mixer.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const [cut, vol, tc] = this.slowmo
      ? [420, 0.75, 0.05]
      : this.mood === 'pause' ? [700, 0.5, 0.15]
      : this.mood === 'results' ? [1300, 0.45, 0.25]
      : [20000, 1, 0.3];
    const k = instant ? 0.001 : tc;
    mixer.musicFilter.frequency.setTargetAtTime(cut, t, k);
    mixer.musicDuck.gain.setTargetAtTime(vol, t, k);
  }

  // ---------------- one-shots ----------------

  ui(id: UiSound): void { mixer.play(id, { vol: 0.9 }); }

  /** The earned stars on the results card (timed to their pop-in animation). */
  stars(n: number, delays: number[]): void {
    for (let k = 0; k < n; k++) mixer.play(`star${k}` as SoundId, { vol: 0.8, delay: delays[k], verb: 0.25 });
  }

  /** Coin counter ticking up. */
  countTick(): void { mixer.playLimited('count', 0.05, 'count', { vol: 0.6 }); }

  // ---------------- ride ----------------

  /** A run is starting on this vehicle: start its engine sound and blow the whistle. */
  startRide(kind: EngineKind, body: 'metal' | 'plastic'): void {
    this.endRide();
    this.engineWanted = kind;
    this.body = body;
    this.lastVel = { x: 0, y: 0 };
    this.ballSpeed.clear();
    this.headHitPlayed = false;
    mixer.play('whistle', { vol: 0.45, delay: 0.15 });
  }

}
