// What screens are allowed to ask the app to do. Screens depend on this interface, not on app.ts,
// so each screen file stays independent and easy to read.

export type ShopTab = 'upgrades' | 'riders' | 'vehicles';

export interface AppApi {
  play(levelIndex: number): void;
  retry(): void;
  resume(): void;
  /** Index of the stage the player should play next (first unbeaten, unlocked one). */
  nextLevelIndex(): number;
  isUnlocked(levelIndex: number): boolean;
  currentLevelIndex(): number;

  goMenu(): void;
  goStages(): void;
  goShop(tab?: ShopTab): void;
  goLeaderboard(levelIndex?: number): void;
  /** onClose: where to return (defaults to the menu). */
  goSettings(onClose?: () => void): void;
  /** Re-reads settings (graphics, touch buttons, shake, flashes) after a change. */
  applySettings(): void;
}
