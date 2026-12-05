# Crash Course

Original 2D ragdoll physics obstacle game for Poki.
TypeScript + Vite + planck.js (Box2D port), Canvas 2D for the game, plain DOM for menus.

## Run

```
npm install
npm run dev      # or the "ragdoll-dev" preview config (port 5197)
npm run build    # production bundle in dist/
```

URL flags: `?level=N` jumps straight into stage N, `?zoom=3` magnifies the camera for art checks, `?mute` for silent play-tests.

## Controls

- Keyboard: Up/W gas, Down/S brake (reverse when stopped), Left/A lean back, Right/D lean forward, R retry, Esc/P pause, M mute
- Touch: lean back, lean forward, brake, gas (shown on touch screens; Settings can force on/off)

## Where things live

```
src/
  main.ts              entry: fonts, styles, start the app
  config.ts            game title, version, save slot, coin rewards
  app.ts               frame loop + mode switching (menu demo / playing / paused / results)

  audio/               all sound, generated in code (no audio files shipped)
    index.ts           audio director: music per screen, moods, game events -> sounds, ride sounds
    mixer.ts           AudioContext (starts on first tap/key), buses, reverb, limiter, volumes, tab-hide/ad pause
    dsp.ts, sounds.ts  sample-level synth + the sound-effect bank (rendered once at startup, several variants each)
    engine-sound.ts    live vehicle sounds (cart rattle/squeak, chair casters, scooter whine + reverse beeper, mower)
    music.ts, tracks.ts step sequencer + synth instruments; the three original tracks written as data

  content/             everything you'd edit to add stuff
    levels/            one file per stage + index.ts (play order)
    riders/            one file per rider (name, price, toughness, grip, look) + index.ts
    vehicles/          one file per vehicle (physics shape, handling, seat targets, artwork) + index.ts
      pose.ts          turns seat targets into a full rider pose with standard limb lengths
    upgrades.ts        shop upgrades and what they do
    ratings.ts         1-5 shop ratings, computed from the physics numbers

  core/                save profile (coins, records, unlocks, settings), input, shared types
  entities/            rider ragdoll (bones, fractures, grips) and vehicle physics
  world/               level data format, terrain "turtle", level builder
  game/                one run's rules (run.ts), tuning numbers, X-ray director, camera, autopilot, rewards
  render/              renderer + art modules (background, terrain, obstacles, rider, X-ray, shop thumbnails)
  services/            leaderboard service (preview data now, online backend later)
  ui/                  router, HUD, touch buttons, icons, styles
    screens/           main menu, stages, shop, leaderboard, settings, pause/results/confirm cards
```

### Adding things

- **Stage**: copy `content/levels/aisle-one.ts`, give it a new `id` (never change ids after release: saves and leaderboards use them), list it in `content/levels/index.ts`.
- **Rider**: copy `content/riders/rookie.ts`, set id/name/price/look. `toughness` (m/s, + or -) shifts how hard a hit
  bones take; `grip` multiplies how hard they hold on. Look extras: `hairStyle` (short/neat/ponytail/bald), `glasses`,
  `tie`, `headband`, `moustache`. List it in `content/riders/index.ts` and lower `RIDER_SLOTS_SOON`.
- **Vehicle**: copy `content/vehicles/shopping-cart.ts`: boxes, wheels, `seatedPose({ hip, lean, foot, hand })`, handling,
  `wheelStyle` (disc / caster / spoke / tread) and `draw(ctx, hubs)`; `hubs` are the live wheel centres so forks and
  fenders follow the suspension. Use the helpers in `render/draw.ts` (`tube`, `panel`, `shape`, `glint`, `mix`). Handling is in real units: `topSpeed` in m/s, `force` in newtons per driven wheel, so wheel size doesn't matter.
  Keep the lowest chassis box at least ~0.36 m above the wheel bottoms or it beaches on bumps. Test it on every stage
  with `__game.equip('<id>')` + `__game.bot(i)`. List it in `content/vehicles/index.ts`.
- **Vehicle sound**: set `sound: { engine, body }` on the vehicle (engine voices in `audio/engine-sound.ts`).
- **Music**: add a `TrackDef` to `audio/tracks.ts` and point a stage's `music` at it.
- **Upgrade**: add to `UPGRADES` in `content/upgrades.ts` and apply it in `vehicleStats`/`paddingBonus` or `game/run.ts`.
- **Online leaderboard**: implement `LeaderboardService` in `services/leaderboard.ts` and export it as `leaderboard`.

## How the game works

- The rider is a 10-part ragdoll held to the vehicle by breakable grips. Each part is one bone: a hard hit cracks it
  (slow-mo X-ray flash showing the cracked bone in red, then the limb goes limp and lets go; no blood). Much harder hits
  pop limbs off with a cartoon poof; a cracked skull knocks the rider out. Flipped and stuck = the rider spills out.
- After a wipeout the end card waits until the ragdoll comes to rest (so every break plays out), capped at 7 s;
  falling into a pit ends it almost at once. Numbers in `WIPEOUT` (`game/tuning.ts`).
- Coins are paid at the end of a run: finishing, stars, and a capped bonus per bone broken (`config.ts`).
- Stages unlock in order; stars come from finish time.
- Sound: every bone that cracks plays a crack; the first head hit that knocks the rider out plays one bong with
  tweeting birds (once per run). Hits are rate-limited per material. The menu's demo ride is silent. Music sounds
  muffled while paused, during the X-ray and on the results card. `?mute` silences everything without touching the saved volumes.

## Dev tools (dev server only)

`window.__game` in the browser console:

- `__game.bot(stageIndex, smart = true)` plays a stage instantly with the autopilot and returns a log (finished runs pay out).
- `__game.crack('thighF')` cracks a bone now to preview the X-ray; `__game.freezeXray(0.5)` / `unfreeze()` hold it for screenshots.
- `__game.addCoins(500)` for testing the shop. `__game.TUNE` holds crash thresholds.
- `__game.equip('ride-on-mower', 'grandpa')` rides anything without buying it (not saved).
- `__game.pose('ride-on-mower', 'grandpa', 30, 'head')` freezes the rider at the start for art review (pair with `?zoom=6`).
- `await __game.audioPreview()` renders all three music tracks and every sound effect to `audio-preview/*.wav`
  (git-ignored) and returns peak/RMS levels. `__game.audio` / `__game.mixer` expose the live audio objects.
