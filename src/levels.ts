import type { BoardConfig } from './engine/board';
import { DAILY } from './engine/daily';

export type LevelId = 'beginner' | 'intermediate' | 'expert' | 'custom' | 'daily';
export type RankedLevel = Exclude<LevelId, 'custom' | 'daily'>;

export const PRESETS: Record<RankedLevel, BoardConfig> = {
  beginner: { width: 9, height: 9, mines: 10 },
  intermediate: { width: 16, height: 16, mines: 40 },
  expert: { width: 30, height: 16, mines: 99 },
};

export const LEVELS: { id: LevelId; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'expert', label: 'Expert' },
  { id: 'custom', label: 'Custom' },
];

export const RANKED = Object.keys(PRESETS) as RankedLevel[];

/** Wide boards are turned upright on narrow screens so they scroll down, not sideways. */
export function configFor(level: LevelId, custom: BoardConfig, narrow: boolean): BoardConfig {
  if (level === 'daily') return DAILY;
  const config = level === 'custom' ? custom : PRESETS[level];
  if (narrow && config.width > config.height) {
    return { ...config, width: config.height, height: config.width };
  }
  return config;
}
