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

export function settingsScreen(app: AppApi, onClose: () => void): Screen {
  const el = html(`
    <div class="screen sheet">
      <div class="content">
        <div class="topbar">
          <button class="icon-btn" data-back aria-label="Back">${icon('back')}</button>
          <h2>Settings</h2>
          ${coinPill()}
        </div>

        <div class="section-title">Audio</div>
        <div class="list">
          ${volumeRow('musicVolume', 'Music', 'The soundtrack.')}
          ${volumeRow('sfxVolume', 'Sound effects', 'Crunches, crashes, engines and coins.')}
          ${toggleRow('muted', 'Mute all', 'Silences everything. Shortcut: M.')}
        </div>

        <div class="section-title">Gameplay</div>
        <div class="list">
          ${toggleRow('shake', 'Screen shake', 'Camera jolts on big crashes.')}
          ${toggleRow('reduceFlashes', 'Reduce flashes', 'Softer X-ray effect with no white flash or blinking.')}
        </div>

        <div class="section-title">Controls &amp; display</div>
        <div class="list">
          ${segRow('Touch buttons', 'On-screen controls for phones and tablets.', 'touch', [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']])}
          ${segRow('Graphics', 'Low is smoother on older devices.', 'quality', [['high', 'High'], ['low', 'Low']])}
        </div>

        <div class="section-title">Profile</div>
        <div class="list">
          <div class="row">
            <div class="row-main"><div class="row-title">Player name</div><div class="row-sub">Shown on leaderboards.</div></div>
            <input class="text-input" data-name maxlength="16" value="${esc(profile.settings.playerName)}" aria-label="Player name">
          </div>
          <div class="row">
            <div class="row-main"><div class="row-title">Reset progress</div><div class="row-sub">Clears coins, stars, upgrades and unlocks.</div></div>
            <button class="btn danger" data-reset>Reset</button>
          </div>
        </div>
        <div class="settings-foot">${esc(GAME.title)} · v${GAME.version}</div>
      </div>
    </div>`);

  const commit = () => { save(); app.applySettings(); };

  $$(el, '[data-toggle]').forEach((b) => onTap(b, () => {
    const key = b.dataset.toggle as BoolKey;
    profile.settings[key] = !profile.settings[key];
    b.setAttribute('aria-checked', String(profile.settings[key]));
    commit();
  }));
  $$<HTMLInputElement>(el, '[data-vol]').forEach((input) => {
    const key = input.dataset.vol as 'sfxVolume' | 'musicVolume';
    const label = input.nextElementSibling as HTMLElement;
    input.addEventListener('input', () => {
      profile.settings[key] = Number(input.value) / 100;
      input.style.setProperty('--v', `${input.value}%`);
      label.textContent = input.value;
      app.applySettings();
    });
    input.addEventListener('change', () => {
      save();
      if (key === 'sfxVolume') audio.ui('coin');
    });
  });
  $$(el, '[data-seg]').forEach((seg) => {
    const key = seg.dataset.seg as 'touch' | 'quality';
    $$(seg, 'button').forEach((b) => onTap(b, () => {
      (profile.settings as unknown as Record<string, string>)[key] = b.dataset.v!;
      $$(seg, 'button').forEach((o) => o.classList.toggle('on', o === b));
      commit();
    }));
  });
  const name = $(el, '[data-name]') as HTMLInputElement;
  name.addEventListener('change', () => {
    profile.settings.playerName = name.value.trim().slice(0, 16) || 'You';
    name.value = profile.settings.playerName;
    commit();
  });
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
  onTap($(el, '[data-reset]'), () => {
    router.modal(confirmDialog({
      title: 'Reset progress?',
      body: 'Coins, stars, upgrades and unlocks will be cleared. Settings stay. This can’t be undone.',
      confirm: 'Reset',
      danger: true,
      onConfirm: () => { resetProgress(); router.modal(null); app.goMenu(); },
      onCancel: () => router.modal(null),
    }));
  });
  onTap($(el, '[data-back]'), onClose);

  return { el, back: () => { onClose(); return true; } };
}
