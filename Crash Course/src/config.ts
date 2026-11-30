// Game-wide settings in one place: name, save slot, economy.

export const GAME = {
  /** Game name, shown on the menu and the browser tab. */
  title: 'Crash Course',
  version: '0.2.0',
  saveKey: 'crash-course-save-v1',
};

/** Coins paid at the end of a run. */
export const ECONOMY = {
  finishBase: 20,
  perStar: 10,
  /** Per bone broken, finished or not... */
  perBone: 2,
  /** ...up to this many coins per run. */
  boneCap: 20,
};
