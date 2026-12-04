// Grandpa: brittle bones crack easily, so every crash pays out more bone coins.

import type { RiderDef } from './types';

export const GRANDPA: RiderDef = {
  id: 'grandpa',
  name: 'Grandpa',
  blurb: 'Brittle bones. More cracks per crash, more coins per run.',
  price: 400,
  toughness: -0.6,
  grip: 0.9,
  look: {
    skin: '#f0c6a4',
    skinBack: '#d4a885',
    shirt: '#9a6b44',
    shirtBack: '#7a5434',
    pants: '#8b8f96',
    pantsBack: '#6d7178',
    hair: '#e4e1da',
    shoe: '#5a3a26',
    sole: '#2a1c14',
    hairStyle: 'bald',
    glasses: true,
    moustache: '#e4e1da',
  },
};
