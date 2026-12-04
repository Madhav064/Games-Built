// Rider roster. To add a rider: create a file like rookie.ts and list it here.

import { GRANDPA } from './grandpa';
import { OFFICE_TEMP } from './office-temp';
import { ROOKIE } from './rookie';
import { WEEKEND_JOGGER } from './weekend-jogger';
import type { RiderDef } from './types';

export const RIDERS: RiderDef[] = [ROOKIE, OFFICE_TEMP, WEEKEND_JOGGER, GRANDPA];

/** Empty "coming soon" slots shown in the shop until more riders exist. */
export const RIDER_SLOTS_SOON = 1;

export function getRider(id: string): RiderDef {
  return RIDERS.find((r) => r.id === id) ?? ROOKIE;
}

export type { RiderDef, RiderLook } from './types';
