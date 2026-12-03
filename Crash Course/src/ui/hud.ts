// In-run HUD: pause button, stage progress + timer, and a mini skeleton that marks broken bones.

import type { Run } from '../game/run';
import { $, esc, html, onTap } from './dom';
import { icon } from './icons';
import { muteButton } from './parts';

// Mini skeleton: [part, x1, y1, x2, y2] in a 28x40 box.
const BONES: [string, number, number, number, number][] = [
  ['torso', 14, 11, 14, 23],
  ['upperArmB', 14, 13, 8, 19], ['lowerArmB', 8, 19, 6, 25],
  ['upperArmF', 14, 13, 20, 19], ['lowerArmF', 20, 19, 22, 25],
  ['thighB', 14, 24, 10, 31], ['shinB', 10, 31, 9, 38],
  ['thighF', 14, 24, 18, 31], ['shinF', 18, 31, 19, 38],
];

export class Hud {
  private root = document.getElementById('hud')!;
  private fill!: HTMLElement;
  private time!: HTMLElement;
  private count!: HTMLElement;
  private pill!: HTMLElement;
  private lastBroken = -1;

  constructor(private readonly onPause: () => void) {}

  show(stageNumber: number, stageName: string): void {
    this.root.innerHTML = '';
    const el = html(`
      <div>
        <div class="hud-left"><button class="icon-btn" data-pause data-sfx="none" aria-label="Pause">${icon('pause', 20)}</button>${muteButton()}</div>
        <div class="hud-mid">
          <div class="hud-stage">${stageNumber} · ${esc(stageName)}</div>
          <div class="hud-track"><div class="hud-fill"></div><span class="hud-flag">${icon('flag', 16)}</span></div>
          <div class="hud-time">0.0s</div>
        </div>
        <div class="hud-right">
          <div class="pill bones-pill" aria-label="Bones broken">
            <svg class="skel" width="22" height="32" viewBox="0 0 28 40" fill="none" stroke-width="2.6" stroke-linecap="round">
              <circle data-bone="head" cx="14" cy="6" r="4" fill="none"/>
              ${BONES.map(([p, x1, y1, x2, y2]) => `<line data-bone="${p}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join('')}
            </svg>
            <span data-count>0</span>
          </div>
        </div>
      </div>`);
    this.root.appendChild(el);
    this.fill = $(el, '.hud-fill');
    this.time = $(el, '.hud-time');
    this.count = $(el, '[data-count]');
    this.pill = $(el, '.bones-pill');
    onTap($(el, '[data-pause]'), this.onPause);
    this.lastBroken = -1;
    this.root.classList.add('show');
  }

  hide(): void { this.root.classList.remove('show'); }

  update(run: Run): void {
    this.fill.style.width = `${(run.progress * 100).toFixed(1)}%`;
    this.time.textContent = `${run.time.toFixed(1)}s`;
    const n = run.rider.brokenCount;
    if (n !== this.lastBroken) {
      if (this.lastBroken >= 0 && n > this.lastBroken) {
        this.pill.classList.remove('bump');
        void this.pill.offsetWidth; // restart the animation
        this.pill.classList.add('bump');
      }
      this.lastBroken = n;
      this.count.textContent = String(n);
      this.root.querySelectorAll<SVGElement>('[data-bone]').forEach((b) => {
        b.classList.toggle('broken', run.rider.isBroken(b.dataset.bone!));
      });
    }
  }
}
