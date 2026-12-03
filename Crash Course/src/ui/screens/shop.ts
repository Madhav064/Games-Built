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

