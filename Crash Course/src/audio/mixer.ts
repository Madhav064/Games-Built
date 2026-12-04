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

}
