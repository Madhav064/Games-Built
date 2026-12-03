// Modal cards shown over the game: pause, run results, and a generic confirm dialog.

import { audio } from '../../audio';
import { LEVELS } from '../../content/levels';
import type { RunResult } from '../../game/economy';
import type { AppApi } from '../app-api';
import { $, esc, formatTime, html, onTap } from '../dom';
import { icon } from '../icons';
import type { Screen } from '../router';

export function pauseMenu(app: AppApi): Screen {
  const lv = LEVELS[app.currentLevelIndex()];
  const el = html(`
    <div class="card">
      <h2>Paused</h2>
      <p class="sub">Stage ${app.currentLevelIndex() + 1} · ${esc(lv.name)}</p>
      <div class="actions">
        <button class="btn primary big" data-resume data-sfx="none" data-autofocus>${icon('play', 20)} Resume</button>
        <button class="btn" data-retry>${icon('restart', 20)} Restart</button>
      </div>
      <div class="actions-row">
        <button class="btn quiet" data-settings>${icon('gear', 20)} Settings</button>
        <button class="btn quiet" data-menu>${icon('home', 20)} Menu</button>
      </div>
    </div>`);
  onTap($(el, '[data-resume]'), () => app.resume());
  onTap($(el, '[data-retry]'), () => app.retry());
  onTap($(el, '[data-settings]'), () => app.goSettings());
  onTap($(el, '[data-menu]'), () => app.goMenu());
  return { el, back: () => { app.resume(); return true; }, primary: () => app.resume() };
}

export function resultsCard(app: AppApi, r: RunResult, reason: string): Screen {
  const i = app.currentLevelIndex();
  const hasNext = i + 1 < LEVELS.length;
  const stars = [0, 1, 2]
    .map((k) => `<span style="animation-delay:${0.15 + k * 0.14}s">${icon('star', 46, k < r.stars ? 'on' : 'off')}</span>`)
    .join('');
  const parts = [
    r.coins.finish && `Finish ${r.coins.finish}`,
    r.coins.stars && `Stars ${r.coins.stars}`,
    r.coins.bones && `Bones ${r.coins.bones}`,
  ].filter(Boolean).join(' · ');
  const el = html(`
    <div class="card center">
      <h2>${r.won ? 'Stage clear' : 'Wiped out'}</h2>
      <p class="sub">${r.won ? esc(LEVELS[i].name) : esc(reason)}</p>
      ${r.won ? `<div class="result-stars">${stars}</div>` : ''}
      <div class="stats">
        <div class="stat ${r.newBest ? 'new' : ''}"><b>${r.won ? formatTime(r.time) : '—'}</b><span>${r.newBest ? 'New best' : 'Time'}</span></div>
        <div class="stat"><b>${formatTime(r.best)}</b><span>Best</span></div>
        <div class="stat"><b>${r.bones}</b><span>Bones</span></div>
      </div>
      <div class="earn">
        <div class="earn-total">${icon('coin', 26)}<span>+<span data-count>0</span></span></div>
        <div class="earn-break">${parts || 'Finish or break bones to earn coins'}</div>
      </div>
      <div class="actions">
        ${r.won && hasNext
          ? `<button class="btn primary big" data-next data-autofocus>Next stage ${icon('next', 20)}</button>
             <button class="btn" data-retry>${icon('restart', 20)} Retry</button>`
          : `<button class="btn primary big" data-retry data-autofocus>${icon('restart', 20)} ${r.won ? 'Play again' : 'Try again'}</button>`}
      </div>
      <div class="actions-row">
        <button class="btn quiet" data-stages>${icon('stages', 20)} Stages</button>
        <button class="btn quiet" data-menu>${icon('home', 20)} Menu</button>
      </div>
    </div>`);

  // Star dings land as each star pops in.
  if (r.won) audio.stars(r.stars, [0, 1, 2].map((k) => 0.15 + k * 0.14 + 0.08));

  // Count the coins up, ticking as it goes.
  const counter = $(el, '[data-count]');
  const t0 = performance.now();
  let shown = 0;
  const tickCount = () => {
    const k = Math.min(1, (performance.now() - t0 - 300) / 600);
    const n = Math.round(Math.max(0, k) * r.coins.total);
    if (n !== shown) { shown = n; counter.textContent = String(n); audio.countTick(); }
    if (k < 1) requestAnimationFrame(tickCount);
    else if (r.coins.total > 0) audio.ui('coin');
  };
  requestAnimationFrame(tickCount);

  const next = el.querySelector<HTMLElement>('[data-next]');
  if (next) onTap(next, () => app.play(i + 1));
  onTap($(el, '[data-retry]'), () => app.retry());
  onTap($(el, '[data-stages]'), () => app.goStages());
  onTap($(el, '[data-menu]'), () => app.goMenu());
  const primary = () => (r.won && hasNext ? app.play(i + 1) : app.retry());
  return { el, primary, back: () => { app.goMenu(); return true; } };
}

export function confirmDialog(o: {
  title: string; body: string; confirm: string; danger?: boolean;
  onConfirm(): void; onCancel(): void;
}): Screen {
  const el = html(`
    <div class="card">
      <h2>${esc(o.title)}</h2>
      <p class="sub">${esc(o.body)}</p>
      <div class="actions-row" style="margin-top:22px">
        <button class="btn" data-cancel data-autofocus>Cancel</button>
        <button class="btn ${o.danger ? 'danger' : 'primary'}" data-ok>${esc(o.confirm)}</button>
      </div>
    </div>`);
  onTap($(el, '[data-cancel]'), o.onCancel);
  onTap($(el, '[data-ok]'), o.onConfirm);
  return { el, back: () => { o.onCancel(); return true; } };
}
