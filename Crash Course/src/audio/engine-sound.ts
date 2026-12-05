// Live vehicle sounds: each vehicle has its own voice (cart rattle and squeaks, office-chair
// casters, scooter motor whine and reverse beeper, mower two-stroke), plus tyre rumble.
// Pitch and loudness follow speed, throttle and whether the wheels are on the ground.

import type { Body } from 'planck';
import type { Mixer } from './mixer';

export type EngineKind = 'cart' | 'chair' | 'scooter' | 'mower';

export interface EngineInput {
  speed: number; // m/s along the ground
  gas: boolean;
  reversing: boolean;
  grounded: number; // 0..1 share of wheels touching something
  wheelSpin: number; // rad/s of the fastest wheel
  bump: number; // sudden vertical speed change this frame (m/s)
  riderOn: boolean;
  timeScale: number; // < 1 during slow motion
}

const smooth = (p: AudioParam, v: number, t: number, tc = 0.06) => p.setTargetAtTime(v, t, tc);

export class EngineSound {
  private readonly nodes: AudioNode[] = [];
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly out: GainNode;
  private rumbleGain!: GainNode;
  private rumbleFilter!: BiquadFilterNode;
  private rumbleSrc!: AudioBufferSourceNode;
  // Per-kind parts.
  private voiceGain: GainNode | null = null;
  private oscA: OscillatorNode | null = null;
  private oscB: OscillatorNode | null = null;
  private voiceFilter: BiquadFilterNode | null = null;
  private loopSrc: AudioBufferSourceNode | null = null;
  private loopGain: GainNode | null = null;
  private rpm = 0;
  private squeakPhase = 0;
  private beepTimer = 0;
  private creakTimer = 1;

  constructor(private readonly mix: Mixer, readonly kind: EngineKind) {
    const ctx = mix.ctx!;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.gain.setTargetAtTime(1, ctx.currentTime, 0.15);
    this.out.connect(mix.engine);
    this.buildRumble(ctx);
    if (kind === 'scooter') this.buildScooter(ctx);
    else if (kind === 'mower') this.buildMower(ctx);
    else if (kind === 'cart') this.buildLoop(ctx, 'rattleLoop');
  }

  update(i: EngineInput, dt: number): void {
    const ctx = this.mix.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const v = Math.min(1, Math.abs(i.speed) / 11);
    const slow = 0.55 + 0.45 * i.timeScale; // everything drops in pitch in slow motion

    // Tyres on the ground.
    smooth(this.rumbleGain.gain, i.grounded * Math.min(1, v * 1.6) * 0.5, t);
    smooth(this.rumbleFilter.frequency, (140 + v * 520) * slow, t);
    this.rumbleSrc.playbackRate.setTargetAtTime((0.7 + v * 0.6) * slow, t, 0.08);

    if (this.kind === 'cart') this.updateCart(i, v, dt, t);
    else if (this.kind === 'chair') this.updateChair(i, v, dt);
    else if (this.kind === 'scooter') this.updateScooter(i, v, dt, t, slow);
    else this.updateMower(i, v, dt, t, slow);
  }

  /** Fades out and frees everything. */
  stop(): void {
    const ctx = this.mix.ctx;
    if (!ctx) return;
    this.out.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    const end = ctx.currentTime + 0.6;
    for (const s of this.sources) { try { s.stop(end); } catch { /* already stopped */ } }
    setTimeout(() => { this.out.disconnect(); for (const n of this.nodes) n.disconnect(); }, 800);
  }

  // ---------------- builders ----------------

  private keep<T extends AudioNode>(n: T): T {
    this.nodes.push(n);
    if (n instanceof AudioScheduledSourceNode) this.sources.push(n);
    return n;
  }

  private loopSource(ctx: AudioContext, id: 'rumbleLoop' | 'rattleLoop' | 'whirLoop'): AudioBufferSourceNode {
    const src = this.keep(ctx.createBufferSource());
    src.buffer = this.mix.buffer(id);
    src.loop = true;
    src.start(ctx.currentTime, Math.random() * 0.5);
    return src;
  }

  private buildRumble(ctx: AudioContext): void {
    this.rumbleSrc = this.loopSource(ctx, 'rumbleLoop');
    this.rumbleFilter = this.keep(ctx.createBiquadFilter());
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.Q.value = 0.8;
    this.rumbleGain = this.keep(ctx.createGain());
    this.rumbleGain.gain.value = 0;
    this.rumbleSrc.connect(this.rumbleFilter);
    this.rumbleFilter.connect(this.rumbleGain);
    this.rumbleGain.connect(this.out);
  }

  private buildLoop(ctx: AudioContext, id: 'rattleLoop' | 'whirLoop'): void {
    this.loopSrc = this.loopSource(ctx, id);
    this.loopGain = this.keep(ctx.createGain());
    this.loopGain.gain.value = 0;
    this.loopSrc.connect(this.loopGain);
    this.loopGain.connect(this.out);
  }

  private buildScooter(ctx: AudioContext): void {
    // Electric motor: a buzzy fundamental and a thin whine above it.
    this.oscA = this.keep(ctx.createOscillator());
    this.oscA.type = 'sawtooth';
    this.oscB = this.keep(ctx.createOscillator());
    this.oscB.type = 'sine';
    this.voiceFilter = this.keep(ctx.createBiquadFilter());
    this.voiceFilter.type = 'bandpass';
    this.voiceFilter.Q.value = 2.5;
    const bg = this.keep(ctx.createGain());
    bg.gain.value = 0.25;
    this.voiceGain = this.keep(ctx.createGain());
    this.voiceGain.gain.value = 0;
    this.oscA.connect(this.voiceFilter);
    this.oscB.connect(bg);
    bg.connect(this.voiceGain);
    this.voiceFilter.connect(this.voiceGain);
    this.voiceGain.connect(this.out);
    this.oscA.start();
    this.oscB.start();
  }

  private buildMower(ctx: AudioContext): void {
    // Two-stroke putter: a pulse wave at the firing rate, clipped and muffled.
    const real = new Float32Array(24);
    const imag = new Float32Array(24);
    for (let k = 1; k < 24; k++) imag[k] = (k % 2 ? 1 : 0.6) / Math.pow(k, 0.8);
    const wave = ctx.createPeriodicWave(real, imag);
    this.oscA = this.keep(ctx.createOscillator());
    this.oscA.setPeriodicWave(wave);
    this.oscB = this.keep(ctx.createOscillator());
    this.oscB.type = 'triangle';
    const shaper = this.keep(ctx.createWaveShaper());
    const c = new Float32Array(512);
    for (let i = 0; i < 512; i++) { const x = (i / 511) * 2 - 1; c[i] = Math.tanh(x * 4); }
    shaper.curve = c;
    this.voiceFilter = this.keep(ctx.createBiquadFilter());
    this.voiceFilter.type = 'lowpass';
    this.voiceFilter.Q.value = 3;
    const bg = this.keep(ctx.createGain());
    bg.gain.value = 0.4;
    this.voiceGain = this.keep(ctx.createGain());
    this.voiceGain.gain.value = 0;
    this.oscA.connect(shaper);
    this.oscB.connect(bg);
    bg.connect(shaper);
    shaper.connect(this.voiceFilter);
    this.voiceFilter.connect(this.voiceGain);
    this.voiceGain.connect(this.out);
    this.oscA.start();
    this.oscB.start();
    this.buildLoop(ctx, 'whirLoop');
  }

  // ---------------- per-vehicle behaviour ----------------
}
