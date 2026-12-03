// On-screen touch buttons: lean back / lean forward on the left, brake / gas on the right.

import { touch, type Controls } from '../core/input';
import { icon, type IconName } from './icons';

const BUTTONS: { key: keyof Controls; icon: IconName; side: 'left' | 'right'; offset: number; label: string }[] = [
  { key: 'leanBack', icon: 'leanBack', side: 'left', offset: 18, label: 'Lean back' },
  { key: 'leanFwd', icon: 'leanFwd', side: 'left', offset: 102, label: 'Lean forward' },
  { key: 'brake', icon: 'brake', side: 'right', offset: 102, label: 'Brake' },
  { key: 'gas', icon: 'gas', side: 'right', offset: 18, label: 'Gas' },
];

export class TouchControls {
  private root = document.getElementById('touch')!;
  private wanted = false;
  private mode: 'auto' | 'on' | 'off' = 'auto';

  constructor() {
    for (const d of BUTTONS) {
      const b = document.createElement('div');
      b.className = 'tbtn';
      b.setAttribute('aria-label', d.label);
      b.innerHTML = icon(d.icon, 30);
      b.style[d.side] = `calc(${d.offset}px + var(--safe-${d.side === 'left' ? 'l' : 'r'}))`;
      const set = (on: boolean) => { touch[d.key] = on; b.classList.toggle('on', on); };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        set(true);
        try { b.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
      });
      b.addEventListener('pointerup', () => set(false));
      b.addEventListener('pointercancel', () => set(false));
      b.addEventListener('lostpointercapture', () => set(false));
      this.root.appendChild(b);
    }
  }

  setMode(mode: 'auto' | 'on' | 'off'): void { this.mode = mode; this.sync(); }

  /** Shown only during a run. */
  setVisible(v: boolean): void { this.wanted = v; this.sync(); }

  private sync(): void {
    const isTouch = matchMedia('(pointer: coarse)').matches;
    const allowed = this.mode === 'on' || (this.mode === 'auto' && isTouch);
    this.root.classList.toggle('show', this.wanted && allowed);
  }
}
