// One attempt at a stage: builds the physics world, steps it, and applies the rules
// (finish, wipeout, fractures, limb pops, jump pads). Knows nothing about menus or drawing.

import { World, type Body, type Contact, type ContactImpulse } from 'planck';
import type { RiderDef } from '../content/riders';
import { paddingBonus, vehicleStats } from '../content/upgrades';
import type { VehicleDef } from '../content/vehicles';
import type { Controls } from '../core/input';
import type { Tag } from '../core/types';
import { Rider } from '../entities/rider';
import { Vehicle } from '../entities/vehicle';
import type { Fx } from '../render/fx';
import { buildLevel, type BuiltLevel } from '../world/build-level';
import type { LevelDef } from '../world/level-types';
import { TUNE, WIPEOUT } from './tuning';

export type RunState = 'playing' | 'won' | 'wipeout';

export interface RunSetup {
  level: LevelDef;
  rider: RiderDef;
  vehicle: VehicleDef;
  upgrades: Record<string, number>;
}

/** What hit something, for sound: the rider's body, the vehicle, a wheel landing, or an obstacle. */
export type ImpactKind = 'body' | 'vehicle' | 'wheel' | 'wood' | 'ball';

export interface RunHooks {
  /** Bones cracked this step (part names). */
  onFracture?(parts: string[]): void;
  /** Something big happened (limb pop): shake the screen. */
  onBigHit?(strength: number): void;
  /** Strongest hit of each kind this step; strength is the speed change in m/s. */
  onImpact?(kind: ImpactKind, strength: number, x: number): void;
  onPop?(): void;
  onKnockout?(): void;
  /** The rider has come out of the seat. */
  onEject?(): void;
  onPad?(): void;
  onFinish?(): void;
}

export class Run {
  readonly world: World;
  readonly level: BuiltLevel;
  readonly vehicle: Vehicle;
  readonly rider: Rider;
  readonly setup: RunSetup;
  state: RunState = 'playing';
  time = 0;
  wipeReason = '';
  /** Stars earned on a win (1-3). */
  stars = 0;
  /** Biggest single-hit speed change per rider part (tuning aid). */
  dvPeak: Record<string, number> = {};

  /** Set once the run is lost: we wait for the ragdoll to come to rest before ending it. */
  private ending: { t: number; rest: number } | null = null;
  private stuckTime = 0;
  private readonly pendingPops = new Set<Body>();
  private readonly pendingFractures = new Set<Body>();
  private pendingKO = false;
  private padHit = false;
  private padCooldown = 0;
  private lastStarFx = 0;
  private readonly impacts = new Map<ImpactKind, { s: number; x: number }>();
  private koSent = false;
  private ejectSent = false;
  /** Extra hit bones take before cracking: padding upgrade + rider toughness (may be negative). */
  private readonly padding: number;

  constructor(setup: RunSetup, private readonly fx: Fx, private readonly hooks: RunHooks = {}) {
    this.setup = setup;
    this.padding = paddingBonus(setup.upgrades) + setup.rider.toughness;
    this.world = new World({ gravity: { x: 0, y: -10 } });
    this.level = buildLevel(this.world, setup.level);
    this.vehicle = new Vehicle(this.world, setup.vehicle, vehicleStats(setup.vehicle, setup.upgrades), setup.level.start);
    this.rider = new Rider(this.world, this.vehicle.chassis, setup.vehicle.pose, setup.rider.look, setup.rider.grip);
    this.world.on('post-solve', (c, i) => this.onPostSolve(c, i));
    this.world.on('begin-contact', (c) => this.onBeginContact(c));
  }

  get def(): LevelDef { return this.setup.level; }

  /** Seconds since the run was lost (0 while still riding). */
  get endingFor(): number { return this.ending?.t ?? 0; }

  /** 0..1 distance from start to the finish line. */
  get progress(): number {
    const start = this.def.start.x;
    return Math.max(0, Math.min(1, (this.rider.torso.getPosition().x - start) / (this.def.finishX - start)));
  }

  tick(dt: number, controls: Controls): void {
    const { rider, vehicle, fx } = this;
    const riderOn = rider.attached && !rider.knockedOut && this.state === 'playing';
    vehicle.drive(controls, riderOn);
    this.level.update(this.time, dt);
    this.world.step(dt, 10, 4);

    // World changes are only allowed outside the step.
    if (this.time > 0.3) {
      const cracked: string[] = [];
      for (const part of this.pendingFractures) {
        if (rider.fracture(part, this.time)) {
          cracked.push((part.getUserData() as Tag).part ?? '');
          const p = part.getPosition();
          fx.impact({ x: p.x, y: p.y });
        }
      }
      if (cracked.length) this.hooks.onFracture?.(cracked);
      for (const part of this.pendingPops) {
        const at = rider.popPart(part);
        if (at) { fx.poof(at); this.hooks.onBigHit?.(0.25); this.hooks.onPop?.(); }
      }
      if (this.pendingKO) rider.knockOut();
      for (const [kind, h] of this.impacts) this.hooks.onImpact?.(kind, h.s, h.x);
    }
    this.impacts.clear();
    this.pendingFractures.clear();
    this.pendingPops.clear();
    this.pendingKO = false;
    this.padCooldown -= dt;
    if (this.padHit && this.padCooldown <= 0) { this.launchFromPad(); this.padCooldown = 0.6; }
    this.padHit = false;

    const invDt = 1 / dt;
    for (const g of rider.grips) {
      if (g.broken) continue;
      const f = g.joint.getReactionForce(invDt).length();
      g.peak = Math.max(g.peak, f);
      if (f > g.breakForce * TUNE.gripScale) rider.breakGrip(g);
    }
    for (const j of rider.joints) {
      if (j.popped) continue;
      const f = j.joint.getReactionForce(invDt).length();
      j.peak = Math.max(j.peak, f);
      if (j.canPop && f > TUNE.popForce) {
        const at = rider.popPart(j.child);
        if (at) { fx.poof(at); this.hooks.onPop?.(); }
      }
    }
    if (rider.knockedOut && !this.koSent) { this.koSent = true; this.hooks.onKnockout?.(); }
    if (!rider.attached && !this.ejectSent) { this.ejectSent = true; this.hooks.onEject?.(); }

    if (this.state !== 'playing') return;
    this.time += dt;
    this.rules(dt);
  }

  private rules(dt: number): void {
    const { rider, vehicle } = this;
    const torso = rider.torso.getPosition();
    // Stuck = tipped well over and barely moving (e.g. resting on the push handle).
    const angle = vehicle.chassis.getAngle();
    const tipped = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) > 0.95;
    const slow = vehicle.chassis.getLinearVelocity().length() < 0.4;
    this.stuckTime = tipped && slow ? this.stuckTime + dt : 0;

    if (!this.ending && torso.x >= this.def.finishX && !rider.knockedOut) {
      this.state = 'won';
      const [three, two] = this.def.stars;
      this.stars = this.time <= three ? 3 : this.time <= two ? 2 : 1;
      this.hooks.onFinish?.();
      return;
    }
    if (!this.ending) {
      if (torso.y < this.level.killY) this.lose('Fell into the pit');
      else if (rider.knockedOut) this.lose('Knocked out cold');
      else if (!rider.attached) this.lose('Thrown off');
      else if (this.stuckTime > 1.0) {
        // Flipped and stuck: spill the rider out so the run ends in a tumble, not a freeze.
        const seat = rider.grips.find((g) => g.name === 'seat');
        if (seat) rider.breakGrip(seat);
        const up = vehicle.chassis.getWorldVector({ x: 0, y: 1 });
        rider.torso.applyLinearImpulse({ x: -up.x * 60, y: Math.abs(up.y) * 30 + 40 }, rider.torso.getWorldCenter(), true);
        this.lose('Flipped over');
      }
      return;
    }
    // Lost: let the crash play out so every break is seen, then end once the body is still.
    const e = this.ending;
    e.t += dt;
    e.rest = this.riderAtRest() ? e.rest + dt : 0;
    const falling = torso.y < this.level.killY; // bottomless pit: no point waiting
    if ((falling && e.t > 0.6) || (e.t > WIPEOUT.minWait && e.rest > WIPEOUT.restFor) || e.t > WIPEOUT.maxWait) {
      this.state = 'wipeout';
    }
  }

  private lose(reason: string): void {
    this.wipeReason = reason;
    this.ending = { t: 0, rest: 0 };
  }

  /** True when every body part has (nearly) stopped moving. */
  private riderAtRest(): boolean {
    for (const b of this.rider.parts.values()) {
      if (b.getLinearVelocity().length() > WIPEOUT.restSpeed || Math.abs(b.getAngularVelocity()) > WIPEOUT.restSpin) return false;
    }
    return true;
  }

  private onPostSolve(contact: Contact, impulse: ContactImpulse): void {
    const n = impulse.normalImpulses;
    const imp = Math.max(n[0] ?? 0, n[1] ?? 0);
    if (imp <= 0) return;
    this.noteImpact(contact, imp);
    for (const f of [contact.getFixtureA(), contact.getFixtureB()]) {
      const body = f.getBody();
      const tag = body.getUserData() as Tag | null;
      if (!tag || tag.kind !== 'rider') continue;
      const dv = imp / body.getMass();
      const part = tag.part ?? '?';
      this.dvPeak[part] = Math.max(this.dvPeak[part] ?? 0, dv);
      const crack = (part === 'head' ? TUNE.skullFractureDv : part === 'torso' ? TUNE.torsoFractureDv : TUNE.fractureDv) + this.padding;
      if (dv > crack) this.pendingFractures.add(body);
      if (part === 'head' && dv > TUNE.koDv + this.padding) this.pendingKO = true;
      else if (part !== 'torso' && part !== 'head' && dv > TUNE.popDv) this.pendingPops.add(body);
      if (dv > TUNE.starDv && this.time - this.lastStarFx > 0.25) {
        this.lastStarFx = this.time;
        const p = body.getPosition();
        this.fx.stars({ x: p.x, y: p.y }, 3);
      }
    }
  }

  /** Keeps the strongest hit of each kind this step (for sound). */
  private noteImpact(contact: Contact, imp: number): void {
    const a = contact.getFixtureA().getBody();
    const b = contact.getFixtureB().getBody();
    const chassisMass = this.vehicle.chassis.getMass();
    const add = (kind: ImpactKind, s: number, body: Body) => {
      const cur = this.impacts.get(kind);
      if (!cur || s > cur.s) this.impacts.set(kind, { s, x: body.getPosition().x });
    };
    for (const [body, other] of [[a, b], [b, a]] as const) {
      const t = body.getUserData() as Tag | null;
      if (!t) continue;
      const o = other.getUserData() as Tag | null;
      if (t.kind === 'rider') add('body', imp / body.getMass(), body);
      else if (t.kind === 'chassis') add('vehicle', imp / chassisMass, body);
      else if (t.kind === 'wheel') add('wheel', imp / chassisMass, body);
      else if ((t.kind === 'crate' || t.kind === 'plank') && body.isDynamic()) add('wood', imp / body.getMass(), body);
      else if (t.kind === 'ball' && o && (o.kind === 'rider' || o.kind === 'chassis' || o.kind === 'wheel')) add('ball', imp / other.getMass(), other);
    }
  }

  private onBeginContact(contact: Contact): void {
    const a = contact.getFixtureA().getBody().getUserData() as Tag | null;
    const b = contact.getFixtureB().getBody().getUserData() as Tag | null;
    if (!a || !b) return;
    const isPlayer = (t: Tag) => t.kind === 'rider' || t.kind === 'chassis' || t.kind === 'wheel';
    if ((a.kind === 'bouncer' && isPlayer(b)) || (b.kind === 'bouncer' && isPlayer(a))) this.padHit = true;
  }

  /** Jump pad: launch every player body together so the rider stays in the vehicle. */
  private launchFromPad(): void {
    for (let b = this.world.getBodyList(); b; b = b.getNext()) {
      const t = b.getUserData() as Tag | null;
      if (!t || !(t.kind === 'rider' || t.kind === 'chassis' || t.kind === 'wheel')) continue;
      const v = b.getLinearVelocity();
      b.setLinearVelocity({ x: Math.max(v.x, TUNE.padCarry), y: Math.max(v.y, TUNE.padLaunch) });
    }
    const p = this.vehicle.chassis.getPosition();
    this.fx.dust({ x: p.x, y: p.y - 0.5 });
    this.hooks.onPad?.();
  }
}
