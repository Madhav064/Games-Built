// Shop: upgrades (engine, tires, padding), riders and vehicles. Coins come from finishing runs.

import { riderRatings, vehicleRatings, type Rating } from '../../content/ratings';
import { RIDERS, RIDER_SLOTS_SOON } from '../../content/riders';
import { UPGRADES, upgradeLevel, type UpgradeDef } from '../../content/upgrades';
import { VEHICLES, VEHICLE_SLOTS_SOON } from '../../content/vehicles';
import { profile, save } from '../../core/save';
import { drawRiderThumb, drawVehicleThumb } from '../../render/thumbs';
import type { AppApi, ShopTab } from '../app-api';
import { audio } from '../../audio';
import { $, $$, esc, html, onTap } from '../dom';
import { icon, type IconName } from '../icons';
import { refreshCoins, topbar } from '../parts';
import type { Screen } from '../router';

const UPGRADE_ICON: Record<string, IconName> = { engine: 'engine', tires: 'tire', padding: 'padding' };

export function shop(app: AppApi, initial: ShopTab = 'upgrades'): Screen {
  let tab: ShopTab = initial;
  const el = html(`
    <div class="screen sheet">
      <div class="content">
        ${topbar('Shop')}
        <div class="seg shop-tabs" role="tablist">
          <button data-tab="upgrades">Upgrades</button>
          <button data-tab="riders">Riders</button>
          <button data-tab="vehicles">Vehicles</button>
        </div>
        <div data-body></div>
        <div class="note">${icon('coin', 18)} Earn coins by finishing stages, collecting stars and breaking bones.</div>
      </div>
    </div>`);
  const body = $(el, '[data-body]');

  const render = () => {
    $$(el, '[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    body.innerHTML = '';
    if (tab === 'upgrades') body.appendChild(upgradesList(rerender));
    else body.appendChild(itemsGrid(tab, rerender));
  };
  const rerender = () => { refreshCoins(el); render(); };

  onTap($(el, '[data-back]'), () => app.goMenu());
  $$(el, '[data-tab]').forEach((b) => onTap(b, () => { tab = b.dataset.tab as ShopTab; render(); }));
  render();

  return { el, back: () => { app.goMenu(); return true; } };
}

function upgradesList(changed: () => void): HTMLElement {
  const list = html(`<div class="list"></div>`);
  for (const u of UPGRADES) list.appendChild(upgradeRow(u, changed));
  return list;
}

function upgradeRow(u: UpgradeDef, changed: () => void): HTMLElement {
  const lvl = upgradeLevel(profile.upgrades, u.id);
  const max = u.prices.length;
  const price = u.prices[lvl];
  const maxed = lvl >= max;
  const afford = !maxed && profile.coins >= price;
  const row = html(`
    <div class="row">
      <div class="row-icon">${icon(UPGRADE_ICON[u.id] ?? 'gear', 24)}</div>
      <div class="row-main">
        <div class="row-title">${esc(u.name)}</div>
        <div class="row-sub">${esc(u.desc)}</div>
        <div class="pips" aria-label="Level ${lvl} of ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>
      </div>
      <button class="btn price ${afford ? 'primary' : ''}" data-sfx="none" ${maxed ? 'disabled' : afford ? '' : 'aria-disabled="true"'}>
        ${maxed ? 'Max' : `${icon('coin', 18)}${price}`}
      </button>
    </div>`);
  onTap($(row, 'button'), (e) => {
    if (maxed) return;
    if (profile.coins < price) { denied(e.currentTarget as HTMLElement); return; }
    audio.ui('buy');
    profile.coins -= price;
    profile.upgrades[u.id] = lvl + 1;
    save();
    changed();
  });
  return row;
}

function itemsGrid(tab: 'riders' | 'vehicles', changed: () => void): HTMLElement {
  const grid = html(`<div class="items"></div>`);
  const isRider = tab === 'riders';
  const defs = isRider ? RIDERS : VEHICLES;
  for (const d of defs) {
    const owned = (isRider ? profile.ownedRiders : profile.ownedVehicles).includes(d.id);
    const equipped = (isRider ? profile.rider : profile.vehicle) === d.id;
    const afford = profile.coins >= d.price;
    const label = equipped ? `${icon('check', 18)} Equipped` : owned ? 'Equip' : `${icon('coin', 18)}${d.price}`;
    const card = html(`
      <div class="item">
        <canvas></canvas>
        <div class="item-body">
          <div class="row-title">${esc(d.name)}</div>
          <div class="row-sub">${esc(d.blurb)}</div>
          ${statsHtml(isRider ? riderRatings(d as (typeof RIDERS)[number]) : vehicleRatings(d as (typeof VEHICLES)[number]))}
          <button class="btn block ${!owned && afford ? 'primary' : ''}" data-sfx="none" ${equipped ? 'disabled' : !owned && !afford ? 'aria-disabled="true"' : ''}>${label}</button>
        </div>
      </div>`);
    onTap($(card, 'button'), (e) => {
      if (equipped) return;
      if (!owned) {
        if (profile.coins < d.price) { denied(e.currentTarget as HTMLElement); return; }
        audio.ui('buy');
        profile.coins -= d.price;
        (isRider ? profile.ownedRiders : profile.ownedVehicles).push(d.id);
      }
      else audio.ui('equip');
      if (isRider) profile.rider = d.id; else profile.vehicle = d.id;
      save();
      changed();
    });
    grid.appendChild(card);
    const canvas = $(card, 'canvas') as HTMLCanvasElement;
    requestAnimationFrame(() => {
      if (isRider) drawRiderThumb(canvas, (d as (typeof RIDERS)[number]).look);
      else drawVehicleThumb(canvas, d as (typeof VEHICLES)[number]);
    });
  }
  const soon = isRider ? RIDER_SLOTS_SOON : VEHICLE_SLOTS_SOON;
  for (let i = 0; i < soon; i++) {
    grid.appendChild(html(`<div class="item soon">${icon('lock', 22)}<span>Coming soon</span></div>`));
  }
  return grid;
}

function statsHtml(ratings: Rating[]): string {
  return `<div class="item-stats">${ratings.map((r) => `
    <span>${esc(r.label)}</span>
    <div class="pips" aria-label="${esc(r.label)} ${r.value} of 5">${Array.from({ length: 5 }, (_, i) => `<i class="${i < r.value ? 'on' : ''}"></i>`).join('')}</div>`).join('')}
  </div>`;
}

/** Not enough coins: buzz and shake the button. */
function denied(btn: HTMLElement): void {
  audio.ui('denied');
  btn.classList.remove('shake');
  void btn.offsetWidth;
  btn.classList.add('shake');
}
