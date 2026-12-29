import type { Board, BoardConfig } from './board';
import { generateNoGuess } from './generate';
import { createRng, hashString } from './rng';

export const DAILY: BoardConfig = { width: 10, height: 14, mines: 26 };

export function dateKey(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function previousDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return dateKey(new Date(y, m - 1, d - 1));
}

/** The same board and opening for everyone on a given date. */
export function dailyBoard(key: string): { board: Board; start: number } {
  const rng = createRng(hashString(`minesweeper-daily-${key}`));
  const x = 2 + Math.floor(rng() * (DAILY.width - 4));
  const y = 2 + Math.floor(rng() * (DAILY.height - 4));
  const start = y * DAILY.width + x;
  return { board: generateNoGuess(DAILY, start, rng).board, start };
}
