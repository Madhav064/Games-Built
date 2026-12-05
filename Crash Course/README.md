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

