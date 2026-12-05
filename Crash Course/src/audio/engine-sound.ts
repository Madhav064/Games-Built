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
}
