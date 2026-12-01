// Stage list, in play order. To add a stage: create a file like aisle-one.ts and list it here.

import { aisleOne } from './aisle-one';
import { hillStreet } from './hill-street';
import { wreckingYard } from './wrecking-yard';
import type { LevelDef } from '../../world/level-types';

export const LEVELS: LevelDef[] = [aisleOne(), hillStreet(), wreckingYard()];

export type { LevelDef } from '../../world/level-types';
