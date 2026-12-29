import {
  type Board,
  type BoardConfig,
  boardFromMines,
  neighboursOf,
  openFrom,
  type Size,
} from './board';
import type { Rng } from './rng';
import { solve, UNKNOWN } from './solver';

export interface Generated {
  board: Board;
  /** True if the board can be finished from the starting cell without guessing */
  solvable: boolean;
}

/** Leaves room for an empty 3x3 opening around the first click. */
export function maxMines({ width, height }: Size): number {
  return Math.min(Math.floor(width * height * 0.35), width * height - 9);
}

function scatter(config: BoardConfig, start: number, rng: Rng): Uint8Array {
  const map = new Uint8Array(config.width * config.height);
  const clear = new Set([start, ...neighboursOf(config)[start]!]);
  const free: number[] = [];
  for (let i = 0; i < map.length; i++) if (!clear.has(i)) free.push(i);
  for (let k = 0; k < config.mines; k++) {
    const pick = k + Math.floor(rng() * (free.length - k));
    [free[k], free[pick]] = [free[pick]!, free[k]!];
    map[free[k]!] = 1;
  }
  return map;
}

export function generateRandom(config: BoardConfig, start: number, rng: Rng): Board {
  return boardFromMines(config, scatter(config, start, rng));
}

/**
 * Generates a board solvable by logic from `start`. When the solver gets stuck, one of the
 * mines it could not place is moved elsewhere and the board is tried again.
 */
export function generateNoGuess(
  config: BoardConfig,
  start: number,
  rng: Rng,
  maxSolves = 1500,
): Generated {
  const neighbours = neighboursOf(config);
  const clear = new Set([start, ...neighbours[start]!]);
  const repairs = 60;
  let map = scatter(config, start, rng);
  let board = boardFromMines(config, map);

  for (let n = 1; n <= maxSolves; n++) {
    const cells = new Uint8Array(map.length);
    openFrom(board, cells, start);
    const { know } = solve(board, cells);

    const stuck: number[] = [];
    for (let i = 0; i < know.length; i++) if (know[i] === UNKNOWN) stuck.push(i);
    if (!stuck.length) return { board, solvable: true };

    if (n % repairs === 0) {
      map = scatter(config, start, rng);
    } else {
      const edge = stuck.filter((i) => neighbours[i]!.some((c) => know[c] !== UNKNOWN));
      const mines = (edge.length ? edge : stuck).filter((i) => map[i]);
      const source = mines.length ? mines : stuck.filter((i) => map[i]);
      const free: number[] = [];
      for (let i = 0; i < map.length; i++) if (!map[i] && !clear.has(i)) free.push(i);
      if (source.length && free.length) {
        map[source[Math.floor(rng() * source.length)]!] = 0;
        map[free[Math.floor(rng() * free.length)]!] = 1;
      }
    }
    board = boardFromMines(config, map);
  }
  return { board, solvable: false };
}
