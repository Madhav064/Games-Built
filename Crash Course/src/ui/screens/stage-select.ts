// Stage select: one card per stage with stars and best time. Stages unlock in order.

import { LEVELS } from '../../content/levels';
import { levelRecord } from '../../core/save';
import type { AppApi } from '../app-api';
import { audio } from '../../audio';
import { $, esc, formatTime, html, onTap } from '../dom';
import { icon } from '../icons';
import { stageArt, starsHtml, topbar } from '../parts';
import type { Screen } from '../router';

export function stageSelect(app: AppApi): Screen {
  const cards = LEVELS.map((lv, i) => {
    const rec = levelRecord(lv.id);
    const open = app.isUnlocked(i);
    return `
      <button class="stage ${open ? '' : 'locked'}" data-i="${i}" ${open ? '' : 'data-sfx="none"'} ${open ? '' : 'aria-disabled="true"'}>
        <div class="stage-art">${stageArt(lv.theme, i)}${open ? '' : `<div class="lock-badge"><span>${icon('lock', 20)}</span></div>`}</div>
        <div class="stage-body">
          <div class="stage-num">STAGE ${String(i + 1).padStart(2, '0')}</div>
          <div class="stage-name">${esc(lv.name)}</div>
          <div class="stage-meta">
            ${open ? starsHtml(rec.stars) : `<span>Clear stage ${i} first</span>`}
            ${open ? `<span class="best">${icon('clock', 16)}${formatTime(rec.best)}</span>` : ''}
          </div>
        </div>
      </button>`;
  }).join('');

  const el = html(`
    <div class="screen sheet">
      <div class="content">
        ${topbar('Stages')}
        <div class="stages">${cards}</div>
      </div>
    </div>`);

  onTap($(el, '[data-back]'), () => app.goMenu());
  el.querySelectorAll<HTMLButtonElement>('.stage').forEach((b) => onTap(b, () => {
    const i = Number(b.dataset.i);
    if (app.isUnlocked(i)) app.play(i);
    else { audio.ui('denied'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  }));
  const first = el.querySelector<HTMLElement>(`.stage[data-i="${app.nextLevelIndex()}"]`);
  first?.setAttribute('data-autofocus', '');

  return { el, back: () => { app.goMenu(); return true; } };
}
