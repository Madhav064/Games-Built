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

  endRide(): void {
    this.engine?.stop();
    this.engine = null;
    this.engineWanted = null;
  }

  /** Per-frame update while riding (also during the crash and results, for the tumbling vehicle). */
  ride(run: Run, c: Controls, dt: number, timeScale: number, paused: boolean): void {
    if (!mixer.ctx || mixer.ctx.state !== 'running') return;
    // Wait for the loops to finish rendering before building the engine.
    if (!this.engine && this.engineWanted && mixer.buffer('rumbleLoop') && mixer.buffer('rattleLoop') && mixer.buffer('whirLoop')) {
      this.engine = new EngineSound(mixer, this.engineWanted);
    }
    mixer.engine.gain.setTargetAtTime(paused ? 0 : 1, mixer.now, 0.05);
    const e = this.engine;
    const v = run.vehicle;
    const lv = v.chassis.getLinearVelocity();
    const bump = paused ? 0 : Math.abs(lv.y - this.lastVel.y);
    this.lastVel = { x: lv.x, y: lv.y };
    if (e) {
      let spin = 0;
      for (const w of v.wheels) spin = Math.max(spin, Math.abs(w.getAngularVelocity()));
      const riderOn = run.state === 'playing' && run.rider.attached && !run.rider.knockedOut;
      e.update({
        speed: paused ? 0 : lv.x,
        gas: !paused && c.gas,
        reversing: !paused && c.brake && lv.x < 0.3,
        grounded: paused ? 0 : groundedShare(v.wheels),
        wheelSpin: paused ? 0 : spin,
        bump,
        riderOn: riderOn && !paused,
        timeScale,
      }, dt);
    }
    if (!paused) this.swingWhooshes(run);
  }

  /** Wrecking balls whoosh as they sweep through the bottom of the swing near the rider. */
  private swingWhooshes(run: Run): void {
    const rider = run.rider.torso.getPosition();
    for (const { ball } of run.level.ropes) {
      const sp = ball.getLinearVelocity().length();
      const prev = this.ballSpeed.get(ball) ?? { sp: 0, rising: false };
      this.ballSpeed.set(ball, { sp, rising: sp > prev.sp });
      // Speed stops rising at the bottom of the swing.
      if (prev.rising && sp < prev.sp && prev.sp > 3) {
        const p = ball.getPosition();
        const d = Math.hypot(p.x - rider.x, p.y - rider.y);
        if (d < 14) mixer.playLimited(`whoosh${p.x.toFixed(0)}`, 0.8, 'whoosh', { vol: Math.min(1, prev.sp / 9) * (1 - d / 14) * 0.9, pan: (p.x - rider.x) / 14 });
      }
    }
  }

  impact(kind: ImpactKind, s: number): void {
    const vol = (min: number, max: number) => Math.min(1, Math.max(0, (s - min) / (max - min))) ** 0.8;
    const pan = (Math.random() - 0.5) * 0.3;
    switch (kind) {
      case 'body':
        if (s < 1.4) return;
        if (s > 6) mixer.playLimited('body', 0.06, 'thudHeavy', { vol: 0.5 + vol(6, 14) * 0.5, pan });
        else mixer.playLimited('body', 0.07, 'thud', { vol: 0.2 + vol(1.4, 6) * 0.6, pan });
        break;
      case 'vehicle':
        if (s < 1.2) return;
        mixer.playLimited('vehicle', 0.09, this.body, { vol: 0.2 + vol(1.2, 8) * 0.8, rate: this.body === 'metal' ? 1 : 1.1, pan });
        break;
      case 'wheel':
        if (s < 2.2) return;
        mixer.playLimited('wheel', 0.15, 'land', { vol: 0.25 + vol(2.2, 8) * 0.75, pan });
        if (s > 4) mixer.playLimited('wheelBody', 0.15, this.body, { vol: vol(4, 10) * 0.6, pan });
        break;
      case 'wood':
        if (s < 1.2) return;
        mixer.playLimited('wood', 0.06, 'wood', { vol: 0.2 + vol(1.2, 7) * 0.8, pan });
        break;
      case 'ball':
        if (s < 1) return;
        mixer.playLimited('ball', 0.25, 'metalHeavy', { vol: 0.5 + vol(1, 8) * 0.5, verb: 0.2 });
        break;
    }
  }

  /** Bones cracked this step: a crack for each (the skull gets the head-hit sound instead). */
  fracture(parts: string[]): void {
    const bones = parts.filter((p) => p !== 'head');
    for (let i = 0; i < Math.min(3, bones.length); i++) mixer.play('crack', { vol: 1, delay: i * 0.035, rate: 0.95 + Math.random() * 0.15 });
    if (bones.length < parts.length) this.headHit();
  }

  pop(): void { mixer.playLimited('pop', 0.08, 'pop', { vol: 0.8 }); }

  knockout(): void { this.headHit(); }

  /** The bong and circling birds: once per ride, the first time the head takes a knockout hit. */
  private headHit(): void {
    if (this.headHitPlayed) return;
    this.headHitPlayed = true;
    mixer.play('bonk', { vol: 0.8 });
    mixer.play('tweets', { vol: 0.55, delay: 0.25, verb: 0.2 });
  }

  eject(): void { mixer.play('whoosh', { vol: 0.45, rate: 1.3 }); }

  pad(): void { mixer.play('boing', { vol: 0.85 }); }

  finish(): void {
    mixer.play('win', { vol: 0.75, verb: 0.2 });
    mixer.play('applause', { vol: 0.6 });
  }

  lose(): void { mixer.play('lose', { vol: 0.7, verb: 0.15 }); }
}

export const audio = new AudioDirector();
