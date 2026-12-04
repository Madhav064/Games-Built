// Vehicle roster. To add a vehicle: create a file like shopping-cart.ts and list it here.

import { MOBILITY_SCOOTER } from './mobility-scooter';
import { OFFICE_CHAIR } from './office-chair';
import { RIDE_ON_MOWER } from './ride-on-mower';
import { SHOPPING_CART } from './shopping-cart';
import type { VehicleDef } from './types';

export const VEHICLES: VehicleDef[] = [SHOPPING_CART, OFFICE_CHAIR, MOBILITY_SCOOTER, RIDE_ON_MOWER];

/** Empty "coming soon" slots shown in the shop until more vehicles exist. */
export const VEHICLE_SLOTS_SOON = 1;

export function getVehicle(id: string): VehicleDef {
  return VEHICLES.find((v) => v.id === id) ?? SHOPPING_CART;
}

export type { VehicleDef, WheelStyle } from './types';
