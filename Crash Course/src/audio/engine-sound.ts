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

  private updateCart(i: EngineInput, v: number, dt: number, t: number): void {
    // Basket rattle gets louder with speed and jolts.
    const rattle = i.grounded * Math.min(1, v * 1.2) * 0.35 + Math.min(0.6, i.bump * 0.12);
    smooth(this.loopGain!.gain, rattle, t, 0.04);
    this.loopSrc!.playbackRate.setTargetAtTime(0.85 + v * 0.4, t, 0.1);
    // That one wobbly wheel squeaks once per turn.
    if (i.grounded > 0 && Math.abs(i.wheelSpin) > 4) {
      this.squeakPhase += (Math.abs(i.wheelSpin) * dt * i.timeScale) / (2 * Math.PI);
      if (this.squeakPhase >= 1) {
        this.squeakPhase -= Math.floor(this.squeakPhase);
        if (Math.random() < 0.55) this.mix.play('squeak', { vol: 0.12 + v * 0.18, rate: 0.9 + Math.random() * 0.25 });
      }
    }
  }

  private updateChair(i: EngineInput, v: number, dt: number): void {
    // Casters: mostly rumble; the odd plastic creak on bumps.
    this.creakTimer -= dt;
    if (i.bump > 1.2 && this.creakTimer <= 0) {
      this.creakTimer = 0.35;
      this.mix.play('squeak', { vol: 0.12 + Math.min(0.2, i.bump * 0.04), rate: 0.38 + Math.random() * 0.1 });
    }
    void v;
  }

  private updateScooter(i: EngineInput, v: number, dt: number, t: number, slow: number): void {
    const load = i.riderOn && (i.gas || i.reversing) ? 1 : 0;
    this.rpm += ((load ? Math.max(v, 0.25) : v * 0.9) - this.rpm) * Math.min(1, dt * 6);
    const f = (70 + this.rpm * 170) * slow;
    smooth(this.oscA!.frequency, f, t, 0.05);
    smooth(this.oscB!.frequency, f * 6.02, t, 0.05);
    smooth(this.voiceFilter!.frequency, f * 3, t, 0.05);
    smooth(this.voiceGain!.gain, (0.04 + this.rpm * 0.1 + load * 0.05) * (i.riderOn ? 1 : 0.3), t, 0.08);
    // Reversing beeper.
    this.beepTimer -= dt;
    if (i.reversing && i.riderOn && this.beepTimer <= 0) {
      this.beepTimer = 0.55;
      this.mix.play('beep', { vol: 0.35 });
    }
  }

  private updateMower(i: EngineInput, v: number, dt: number, t: number, slow: number): void {
    const target = i.riderOn ? (i.gas || i.reversing ? 0.55 + v * 0.45 : 0.12 + v * 0.35) : Math.max(0, this.rpm - dt * 0.3);
    this.rpm += (target - this.rpm) * Math.min(1, dt * (target > this.rpm ? 3 : 1.5));
    const fire = (19 + this.rpm * 46) * slow; // firing rate, Hz
    smooth(this.oscA!.frequency, fire, t, 0.04);
    smooth(this.oscB!.frequency, fire * 0.503, t, 0.04);
    smooth(this.voiceFilter!.frequency, (380 + this.rpm * 1100) * slow, t, 0.06);
    // A little roughness: the gain wobbles like an engine that needs a service.
    const wobble = 1 + (Math.random() - 0.5) * 0.25;
    smooth(this.voiceGain!.gain, (0.1 + this.rpm * 0.16) * wobble, t, 0.03);
    smooth(this.loopGain!.gain, this.rpm * 0.18, t, 0.1);
    this.loopSrc!.playbackRate.setTargetAtTime((0.7 + this.rpm * 0.7) * slow, t, 0.1);
  }
}

/** Share of wheels touching anything, from planck's contact lists. */
export function groundedShare(wheels: Body[]): number {
  if (!wheels.length) return 0;
  let n = 0;
  for (const w of wheels) {
    for (let ce = w.getContactList(); ce; ce = ce.next ?? null) {
      if (ce.contact.isTouching()) { n++; break; }
    }
  }
  return n / wheels.length;
}
