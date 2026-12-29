import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BoardConfig } from './engine/board';
import { previousDay } from './engine/daily';
import type { LevelId, RankedLevel } from './levels';

export type Theme = 'auto' | 'delta' | 'daylight' | 'monsoon';

export interface LevelStats {
  played: number;
  won: number;
  streak: number;
  bestStreak: number;
  bestMs: number | null;
}

export interface DailyRecord {
  attempts: number;
  /** Set by the first win of the day */
  wonMs: number | null;
  assisted: boolean;
}

interface Profile {
  theme: Theme;
  sound: boolean;
  noGuess: boolean;
  level: LevelId;
  custom: BoardConfig;
  stats: Partial<Record<RankedLevel, LevelStats>>;
  daily: Record<string, DailyRecord>;
  set: (patch: Partial<Pick<Profile, 'theme' | 'sound' | 'noGuess' | 'level' | 'custom'>>) => void;
  recordGame: (level: RankedLevel, won: boolean, ms: number) => { newBest: boolean };
  recordDaily: (key: string, won: boolean, ms: number, assisted: boolean) => void;
  resetStats: () => void;
}

export const EMPTY_STATS: LevelStats = {
  played: 0,
  won: 0,
  streak: 0,
  bestStreak: 0,
  bestMs: null,
};

/** Player preferences and records, kept in localStorage. */
export const useProfile = create<Profile>()(
  persist(
    (set, get) => ({
      theme: 'auto',
      sound: true,
      noGuess: true,
      level: 'beginner',
      custom: { width: 14, height: 14, mines: 30 },
      stats: {},
      daily: {},
      set: (patch) => set(patch),
      recordGame: (level, won, ms) => {
        const old = get().stats[level] ?? EMPTY_STATS;
        const newBest = won && (old.bestMs === null || ms < old.bestMs);
        const streak = won ? old.streak + 1 : 0;
        const next: LevelStats = {
          played: old.played + 1,
          won: old.won + (won ? 1 : 0),
          streak,
          bestStreak: Math.max(old.bestStreak, streak),
          bestMs: newBest ? ms : old.bestMs,
        };
        set({ stats: { ...get().stats, [level]: next } });
        return { newBest };
      },
      recordDaily: (key, won, ms, assisted) => {
        const old = get().daily[key] ?? { attempts: 0, wonMs: null, assisted: false };
        if (old.wonMs !== null) return;
        const next = {
          attempts: old.attempts + 1,
          wonMs: won ? ms : null,
          assisted: won && assisted,
        };
        set({ daily: { ...get().daily, [key]: next } });
      },
      resetStats: () => set({ stats: {}, daily: {} }),
    }),
    { name: 'minesweeper', version: 1 },
  ),
);

/** Consecutive days won, counting back from today, or from yesterday if today is still open. */
export function dailyStreak(daily: Record<string, DailyRecord>, today: string): number {
  const won = (key: string) => daily[key]?.wonMs != null;
  let key = won(today) ? today : previousDay(today);
  let streak = 0;
  while (won(key)) {
    streak++;
    key = previousDay(key);
  }
  return streak;
}
