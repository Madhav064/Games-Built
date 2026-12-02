// Small UI building blocks reused across screens.

import { profile } from '../core/save';
import { esc } from './dom';
import { icon } from './icons';

export function topbar(title: string): string {
  return `
    <div class="topbar">
      <button class="icon-btn" data-back aria-label="Back">${icon('back')}</button>
      <h2>${esc(title)}</h2>
      ${coinPill()}
    </div>`;
}

export function coinPill(): string {
  return `<div class="pill" aria-label="Coins">${icon('coin', 22)}<span data-coins>${profile.coins}</span></div>`;
}

/** Speaker button that toggles mute (handled globally by the app via [data-mute]). */
export function muteButton(size = 20): string {
  const m = profile.settings.muted;
  return `<button class="icon-btn" data-mute data-sfx="none" aria-pressed="${m}" aria-label="${m ? 'Unmute' : 'Mute'}">${icon(m ? 'mute' : 'sound', size)}</button>`;
}

export function starsHtml(n: number, size = 18): string {
  return `<span class="stars" aria-label="${n} of 3 stars">${[0, 1, 2]
    .map((i) => icon('star', size, i < n ? 'on' : 'off'))
    .join('')}</span>`;
}

/** Updates every visible coin counter. */
export function refreshCoins(root: ParentNode = document): void {
  root.querySelectorAll('[data-coins]').forEach((el) => { el.textContent = String(profile.coins); });
}

/** A tiny landscape picture for a stage card, coloured by its theme. */
export function stageArt(theme: 'day' | 'sunset' | 'overcast', seed: number): string {
  const pal = {
    day: ['#8fd0f3', '#dff3fb', '#9fd18f', '#5cb54a', '#fff3b0'],
    sunset: ['#e99a7f', '#ffdca4', '#b59383', '#7fa060', '#ffe2a0'],
    overcast: ['#a9bac7', '#dfe6ea', '#9db0a1', '#6f9a66', ''],
  }[theme];
  const hill = (o: number, h: number) => {
    let d = `M0 104 L0 ${70 - h}`;
    for (let x = 0; x <= 240; x += 20) d += ` L${x} ${70 - h - Math.sin((x + o) / 38) * 10 - Math.sin((x + o * 2) / 17) * 4}`;
    return d + ' L240 104 Z';
  };
  return `
    <svg viewBox="0 0 240 104" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="g${seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient></defs>
      <rect width="240" height="104" fill="url(#g${seed})"/>
      ${pal[4] ? `<circle cx="${180 - seed * 20}" cy="${theme === 'sunset' ? 58 : 28}" r="${theme === 'sunset' ? 20 : 13}" fill="${pal[4]}"/>` : ''}
      <path d="${hill(seed * 60, 12)}" fill="${pal[2]}"/>
      <path d="${hill(seed * 90 + 30, -8)}" fill="${pal[3]}" stroke="#26201c" stroke-width="1.5"/>
    </svg>`;
}
