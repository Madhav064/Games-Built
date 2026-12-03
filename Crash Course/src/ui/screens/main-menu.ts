// Main menu: title, Play (jumps to the next stage), and quiet links to the other screens.
// The game keeps running a demo ride behind it.

import { GAME } from '../../config';
import { LEVELS } from '../../content/levels';
import type { AppApi } from '../app-api';
import { $, esc, html, onTap } from '../dom';
import { icon } from '../icons';
import { coinPill, muteButton } from '../parts';
import type { Screen } from '../router';

export function mainMenu(app: AppApi): Screen {
  const next = app.nextLevelIndex();
  const [first, ...rest] = GAME.title.split(' ');
  const el = html(`
    <div class="screen menu">
      <div class="menu-top">${muteButton()}${coinPill()}</div>
      <div class="menu-col">
        <div class="menu-kicker">A ragdoll obstacle ride</div>
        <h1 class="menu-title">${esc(first)}<span>${esc(rest.join(' '))}</span></h1>
        <button class="btn primary big block menu-play" data-play data-autofocus>
          ${icon('play', 20)} Play <small>Stage ${next + 1} · ${esc(LEVELS[next].name)}</small>
        </button>
        <nav class="menu-links">
          <button class="menu-link" data-go="stages">${icon('stages')} Stages ${icon('next', 18, 'chev')}</button>
          <button class="menu-link" data-go="shop">${icon('shop')} Shop ${icon('next', 18, 'chev')}</button>
          <button class="menu-link" data-go="leaderboard">${icon('trophy')} Leaderboard ${icon('next', 18, 'chev')}</button>
          <button class="menu-link" data-go="settings">${icon('gear')} Settings ${icon('next', 18, 'chev')}</button>
        </nav>
      </div>
      <div class="menu-hint"><kbd>↑</kbd> gas · <kbd>↓</kbd> brake · <kbd>←</kbd><kbd>→</kbd> lean · <kbd>R</kbd> retry · <kbd>Esc</kbd> pause</div>
    </div>`);

  onTap($(el, '[data-play]'), () => app.play(next));
  el.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => onTap(b, () => {
    const go = b.dataset.go;
    if (go === 'stages') app.goStages();
    else if (go === 'shop') app.goShop();
    else if (go === 'leaderboard') app.goLeaderboard();
    else app.goSettings();
  }));

  return { el, primary: () => app.play(next) };
}
