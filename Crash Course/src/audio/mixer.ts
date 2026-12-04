// The audio mixer: one AudioContext, created on the first tap/key (browsers require a gesture),
// with separate buses for effects, vehicle sounds and music, a shared reverb, and a gentle
// limiter on the master. Suspends when the tab is hidden or an ad is showing.

import { Dsp, rng } from './dsp';
import { SOUNDS, type SoundId } from './sounds';

export interface PlayOpts {
  /** 0..1+ loudness. */
  vol?: number;
  /** Playback-rate multiplier (pitch). */
  rate?: number;
  /** -1 (left) .. 1 (right). */
  pan?: number;
  /** 0..1 send to the reverb. */
  verb?: number;
  /** Seconds from now. */
  delay?: number;
}

export class Mixer {
  ctx: AudioContext | null = null;
  /** Everything ends here: master → limiter → speakers. */
  master!: GainNode;
  sfx!: GainNode;
  engine!: GainNode;
  music!: GainNode;
  /** Music passes through this filter so it can be muffled (pause, X-ray, results). */
  musicFilter!: BiquadFilterNode;
  musicDuck!: GainNode;
  musicIn!: GainNode;
  verbIn!: GainNode;
  verbMusic!: GainNode;

  private readonly buffers = new Map<SoundId, AudioBuffer[]>();
  private readonly lastPlayed = new Map<string, { t: number; vol: number }>();
  private sfxLevel = 0.8;
  private musicLevel = 0.6;
  private muted = false;
  private adPaused = false;
  private readonly forceMute = new URLSearchParams(location.search).has('mute');
  private readyListeners: (() => void)[] = [];

  /** Hooks the first user gesture; the context can only start inside one. */
  init(): void {
    const unlock = () => {
      this.unlock();
      if (this.ctx?.state === 'running') {
        for (const e of ['pointerdown', 'keydown', 'touchend']) window.removeEventListener(e, unlock, true);
      }
    };
    for (const e of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(e, unlock, true);
    document.addEventListener('visibilitychange', () => this.syncRunning());
  }

  /** Runs `fn` once the context exists (immediately if it already does). */
  whenReady(fn: () => void): void {
    if (this.ctx) fn();
    else this.readyListeners.push(fn);
  }

  setLevels(sfx: number, music: number, muted: boolean): void {
    this.sfxLevel = sfx;
    this.musicLevel = music;
    this.muted = muted;
    this.applyLevels();
  }

  /** For ad breaks: silence everything until resumed. */
  setAdPaused(p: boolean): void {
    this.adPaused = p;
    this.syncRunning();
  }

  get now(): number { return this.ctx?.currentTime ?? 0; }

  /** Plays a sound from the bank. Silently does nothing before audio is unlocked or while loading. */
  play(id: SoundId, o: PlayOpts = {}): AudioBufferSourceNode | null {
    const ctx = this.ctx;
    const list = this.buffers.get(id);
    if (!ctx || !list?.length || ctx.state !== 'running') return null;
    const src = ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = (o.rate ?? 1) * (0.97 + Math.random() * 0.06);
    const g = ctx.createGain();
    g.gain.value = o.vol ?? 1;
    let tail: AudioNode = g;
    src.connect(g);
    if (o.pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, o.pan));
      g.connect(p);
      tail = p;
    }
    tail.connect(this.sfx);
    if (o.verb) {
      const s = ctx.createGain();
      s.gain.value = o.verb;
      tail.connect(s);
      s.connect(this.verbIn);
      src.addEventListener('ended', () => s.disconnect());
    }
    src.addEventListener('ended', () => { g.disconnect(); tail.disconnect(); });
    src.start(ctx.currentTime + (o.delay ?? 0));
    return src;
  }

  /**
   * Plays a sound unless the same key fired within `gap` seconds — unless this one is
   * clearly louder. Keeps a pile-up of contacts from turning into a buzz.
   */
  playLimited(key: string, gap: number, id: SoundId, o: PlayOpts = {}): void {
    const t = this.now;
    const vol = o.vol ?? 1;
    const last = this.lastPlayed.get(key);
    if (last && t - last.t < gap && vol < last.vol * 1.8) return;
    this.lastPlayed.set(key, { t, vol });
    this.play(id, o);
  }

  buffer(id: SoundId): AudioBuffer | null {
    return this.buffers.get(id)?.[0] ?? null;
  }

  // ---------------- internals ----------------

  private unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      this.build(this.ctx);
      void this.renderBank(this.ctx);
      const fns = this.readyListeners;
      this.readyListeners = [];
      fns.forEach((f) => f());
    }
    this.syncRunning();
  }

  private syncRunning(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const shouldRun = !document.hidden && !this.adPaused;
    if (shouldRun && ctx.state === 'suspended') void ctx.resume();
    else if (!shouldRun && ctx.state === 'running') void ctx.suspend();
  }

  private build(ctx: AudioContext): void {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    limiter.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.connect(limiter);

    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);
    this.engine = ctx.createGain();
    this.engine.connect(this.sfx);

    this.music = ctx.createGain();
    this.music.connect(this.master);
    this.musicDuck = ctx.createGain();
    this.musicDuck.connect(this.music);
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 20000;
    this.musicFilter.Q.value = 0.9;
    this.musicFilter.connect(this.musicDuck);
    this.musicIn = ctx.createGain();
    this.musicIn.connect(this.musicFilter);

    // Shared room reverb (generated impulse response): sfx send and music send.
    const verb = ctx.createConvolver();
    verb.buffer = makeImpulse(ctx, 1.8, 2.6);
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.5;
    verb.connect(verbOut);
    this.verbIn = ctx.createGain();
    this.verbIn.connect(verb);
    verbOut.connect(this.sfx);
    const verbM = ctx.createConvolver();
    verbM.buffer = makeImpulse(ctx, 2.2, 3);
    this.verbMusic = ctx.createGain();
    this.verbMusic.connect(verbM);
    const verbMOut = ctx.createGain();
    verbMOut.gain.value = 0.45;
    verbM.connect(verbMOut);
    verbMOut.connect(this.musicFilter);

    this.applyLevels();
  }

}
