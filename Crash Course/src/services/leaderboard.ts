// Leaderboard service. The UI only talks to the LeaderboardService interface, so swapping the
// preview below for a real online backend later means writing one new class, nothing else.

import { levelRecord, profile } from '../core/save';

export type Board = 'time' | 'bones';

export interface ScoreEntry {
  rank: number;
  name: string;
  /** Seconds for 'time', bones broken for 'bones'. */
  value: number;
  isPlayer: boolean;
}

export interface LeaderboardService {
  /** True once scores come from real players online. */
  readonly live: boolean;
  top(levelId: string, board: Board, limit?: number): Promise<ScoreEntry[]>;
  submit(levelId: string, board: Board, value: number): Promise<void>;
}

/**
 * PREVIEW ONLY: made-up sample scores so the screen can be designed and tested before
 * online play exists. The player's own records are merged in from their save.
 */
class PreviewLeaderboard implements LeaderboardService {
  readonly live = false;
  private static readonly NAMES = [
    'SlowPoke', 'Bonebreaker', 'CartWheel', 'Mo', 'Juniper', 'Wobbles', 'Ravi', 'Kiki',
    'Dropbear', 'Lenny', 'Pip', 'Tumbleweed', 'Aiko', 'Gravity', 'Nina', 'Crashley',
  ];

  async top(levelId: string, board: Board, limit = 10): Promise<ScoreEntry[]> {
    const seed = [...levelId].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    const rows: { name: string; value: number; isPlayer: boolean }[] = [];
    for (let i = 0; i < 12; i++) {
      const r = noise(seed + i * 97);
      const name = PreviewLeaderboard.NAMES[(seed + i * 5) % PreviewLeaderboard.NAMES.length];
      const value = board === 'time' ? 14 + i * 1.3 + r * 1.2 : Math.max(1, 10 - Math.floor(i * 0.8 + r * 1.5));
      rows.push({ name, value, isPlayer: false });
    }
    const rec = levelRecord(levelId);
    const mine = board === 'time' ? rec.best : rec.mostBones || null;
    if (mine !== null) rows.push({ name: profile.settings.playerName || 'You', value: mine, isPlayer: true });
    rows.sort((a, b) => (board === 'time' ? a.value - b.value : b.value - a.value));
    return rows.slice(0, limit).map((r, i) => ({ ...r, rank: i + 1 }));
  }

  async submit(): Promise<void> {
    // Nothing to send yet: the player's records already live in their save.
  }
}

function noise(i: number): number {
  let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export const leaderboard: LeaderboardService = new PreviewLeaderboard();
