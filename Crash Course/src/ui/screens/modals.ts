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

