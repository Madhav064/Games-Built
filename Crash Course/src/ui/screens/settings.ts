// Settings: audio volumes, gameplay comfort, controls, graphics, profile name, reset.

import { GAME } from '../../config';
import { audio } from '../../audio';
import { profile, resetProgress, save, type Settings } from '../../core/save';
import type { AppApi } from '../app-api';
import { $, $$, esc, html, onTap } from '../dom';
import { coinPill } from '../parts';
import { confirmDialog } from './modals';
import { router } from '../router';
import type { Screen } from '../router';
import { icon } from '../icons';

type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

function toggleRow(key: BoolKey, title: string, sub: string, disabled = false, badge = ''): string {
  const on = profile.settings[key];
  return `
    <div class="row">
      <div class="row-main">
        <div class="row-title">${title} ${badge ? `<span class="tag">${badge}</span>` : ''}</div>
        <div class="row-sub">${sub}</div>
      </div>
      <button class="switch" role="switch" aria-checked="${on && !disabled}" aria-label="${title}" data-toggle="${key}" ${disabled ? 'disabled' : ''}></button>
    </div>`;
}

function volumeRow(key: 'sfxVolume' | 'musicVolume', title: string, sub: string): string {
  const v = Math.round(profile.settings[key] * 100);
  return `
    <div class="row">
      <div class="row-main"><div class="row-title">${title}</div><div class="row-sub">${sub}</div></div>
      <div class="vol">
        <input type="range" min="0" max="100" step="5" value="${v}" data-vol="${key}" aria-label="${title} volume" style="--v:${v}%">
        <span class="vol-val">${v}</span>
      </div>
    </div>`;
}

function segRow(title: string, sub: string, key: 'touch' | 'quality', options: [string, string][]): string {
  return `
    <div class="row">
      <div class="row-main"><div class="row-title">${title}</div><div class="row-sub">${sub}</div></div>
      <div class="seg" data-seg="${key}">
        ${options.map(([v, l]) => `<button data-v="${v}" class="${profile.settings[key] === v ? 'on' : ''}">${l}</button>`).join('')}
      </div>
    </div>`;
}

