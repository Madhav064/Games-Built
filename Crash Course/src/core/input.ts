// Keyboard + touch state merged into one Controls object the game reads each step.
// The on-screen touch buttons live in ui/touch.ts and write into `touch`.

export interface Controls {
  gas: boolean;
  brake: boolean;
  leanBack: boolean;
  leanFwd: boolean;
}

const keys = new Set<string>();
/** Written by the on-screen touch buttons. */
export const touch: Controls = { gas: false, brake: false, leanBack: false, leanFwd: false };

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyP', 'Escape', 'Enter',
]);

/** handler gets every fresh key press (not repeats), e.g. for pause/restart/menu navigation. */
export function initInput(handler: (code: string) => void): void {
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return; // typing a name
    // Let focused buttons activate natively with Enter/Space.
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault(); // stop arrows/space scrolling the page
    if (!e.repeat) handler(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', clearInput);
}

export function clearInput(): void {
  keys.clear();
  touch.gas = touch.brake = touch.leanBack = touch.leanFwd = false;
}

let override: Controls | null = null;
/** Dev/test only: force controls (used by the play-test bot). */
export function setControlOverride(c: Controls | null): void { override = c; }

export function readControls(): Controls {
  if (override) return { ...override };
  return {
    gas: touch.gas || keys.has('ArrowUp') || keys.has('KeyW'),
    brake: touch.brake || keys.has('ArrowDown') || keys.has('KeyS'),
    leanBack: touch.leanBack || keys.has('ArrowLeft') || keys.has('KeyA'),
    leanFwd: touch.leanFwd || keys.has('ArrowRight') || keys.has('KeyD'),
  };
}
