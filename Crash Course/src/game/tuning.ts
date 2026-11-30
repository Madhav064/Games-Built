// Gameplay tuning numbers. Mutable so the dev console (__game.TUNE) can tweak them live.

export const TUNE = {
  koDv: 7.5, // head speed change (m/s) in one hit that knocks the rider out
  fractureDv: 5.2, // limb speed change in one hit that cracks its bone
  torsoFractureDv: 6.2, // ...ribs
  skullFractureDv: 6.6, // ...skull (also knocks out)
  popDv: 11, // limb speed change that pops it off entirely
  popForce: 20000, // joint force (N) that yanks a limb off
  gripScale: 1, // multiplies every grip's break force
  starDv: 4.5, // hit hard enough to show cartoon stars
  padLaunch: 9, // upward speed (m/s) a jump pad gives the vehicle and rider
  padCarry: 6.5, // ...and the least forward speed it leaves you with, so slow vehicles clear the jump too
};

export const PHYSICS_STEP = 1 / 60; // fixed step: identical behaviour at 60/144/165 Hz

export const XRAY = {
  duration: 1.1, // seconds (real time) the X-ray flash lasts
  slowmo: 0.12, // game speed during the flash
};

/** After a crash the run ends once the ragdoll is still, so the player sees every break. */
export const WIPEOUT = {
  minWait: 1.0, // seconds (game time) before the end card can appear
  restFor: 0.5, // ...and the body must have been still this long
  maxWait: 7, // cap, for bodies that keep rolling or rocking
  restSpeed: 0.35, // m/s: slower than this counts as still
  restSpin: 1.5, // rad/s
};
