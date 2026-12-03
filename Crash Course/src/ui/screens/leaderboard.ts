// Leaderboard: top scores per stage, fastest time or most bones broken.
// Data comes from services/leaderboard.ts (preview data until online play exists).

import { LEVELS } from '../../content/levels';
import { leaderboard, type Board } from '../../services/leaderboard';
import type { AppApi } from '../app-api';
import { $, $$, esc, html, onTap } from '../dom';
import { icon } from '../icons';
import { topbar } from '../parts';
import type { Screen } from '../router';

export function leaderboardScreen(app: AppApi, startLevel = 0): Screen {
  let li = startLevel;
  let board: Board = 'time';
  const el = html(`
    <div class="screen sheet">
      <div class="content">
        ${topbar('Leaderboard')}
        <div class="lb-controls">
          <div class="stepper">
            <button class="icon-btn" data-prev aria-label="Previous stage">${icon('back', 20)}</button>
            <div class="stepper-label"><small data-num></small><span data-name></span></div>
            <button class="icon-btn" data-next aria-label="Next stage">${icon('next', 20)}</button>
          </div>
          <div class="seg">
            <button data-board="time">Fastest</button>
            <button data-board="bones">Most bones</button>
          </div>
        </div>
        <div class="list" data-list></div>
        <div class="note" data-note></div>
      </div>
    </div>`);
  const list = $(el, '[data-list]');

  let request = 0;
  const render = async () => {
    const lv = LEVELS[li];
    $(el, '[data-num]').textContent = `STAGE ${String(li + 1).padStart(2, '0')}`;
    $(el, '[data-name]').textContent = lv.name;
    $$(el, '[data-board]').forEach((b) => b.classList.toggle('on', b.dataset.board === board));
    const id = ++request;
    const rows = await leaderboard.top(lv.id, board, 10);
    if (id !== request) return; // a newer request superseded this one
    list.innerHTML = rows.length
      ? rows.map((r) => `
          <div class="lb-row ${r.isPlayer ? 'me' : ''}">
            <span class="lb-rank ${r.rank <= 3 ? 'r' + r.rank : ''}">${r.rank}</span>
            <span class="lb-name">${esc(r.name)}</span>
            <span class="lb-val">${board === 'time' ? r.value.toFixed(1) + 's' : r.value + ' bones'}</span>
          </div>`).join('')
      : `<div class="empty">No scores yet. Be the first.</div>`;
    $(el, '[data-note]').innerHTML = leaderboard.live
      ? ''
      : `<span class="tag">Preview</span> Sample scores. Online leaderboards arrive in a later update.`;
  };

  onTap($(el, '[data-back]'), () => app.goMenu());
  onTap($(el, '[data-prev]'), () => { li = (li + LEVELS.length - 1) % LEVELS.length; void render(); });
  onTap($(el, '[data-next]'), () => { li = (li + 1) % LEVELS.length; void render(); });
  $$(el, '[data-board]').forEach((b) => onTap(b, () => { board = b.dataset.board as Board; void render(); }));
  void render();

  return { el, back: () => { app.goMenu(); return true; } };
}
