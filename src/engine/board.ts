export interface Size {
  width: number;
  height: number;
}

export interface BoardConfig extends Size {
  mines: number;
}

export interface Board extends BoardConfig {
  /** 1 where there is a mine */
  mineMap: Uint8Array;
  /** Number of mines around each cell */
  counts: Uint8Array;
}

export const HIDDEN = 0;
export const OPEN = 1;
export const FLAGGED = 2;
/** One of HIDDEN, OPEN or FLAGGED per cell. */
export type Cells = Uint8Array;

const neighbourCache = new Map<string, number[][]>();

/** Neighbour indices of every cell, cached per board size. */
export function neighboursOf({ width, height }: Size): number[][] {
  const key = `${width}x${height}`;
  const cached = neighbourCache.get(key);
  if (cached) return cached;
  const all: number[][] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const list: number[] = [];
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          if (nx !== x || ny !== y) list.push(ny * width + nx);
        }
      }
      all.push(list);
    }
  }
  neighbourCache.set(key, all);
  return all;
}

export function boardFromMines(size: Size, mineMap: Uint8Array): Board {
  const neighbours = neighboursOf(size);
  const counts = new Uint8Array(mineMap.length);
  let mines = 0;
  for (let i = 0; i < mineMap.length; i++) {
    if (!mineMap[i]) continue;
    mines++;
    for (const n of neighbours[i]!) counts[n]!++;
  }
  return { width: size.width, height: size.height, mines, mineMap, counts };
}

/** Opens a safe cell, flooding outwards from empty ones. Flags are left alone. Mutates `cells`. */
export function openFrom(board: Board, cells: Cells, start: number): number[] {
  if (cells[start] !== HIDDEN) return [];
  const neighbours = neighboursOf(board);
  const opened = [start];
  cells[start] = OPEN;
  for (let k = 0; k < opened.length; k++) {
    const i = opened[k]!;
    if (board.counts[i] !== 0) continue;
    for (const n of neighbours[i]!) {
      if (cells[n] === HIDDEN) {
        cells[n] = OPEN;
        opened.push(n);
      }
    }
  }
  return opened;
}

export function countFlags(cells: Cells): number {
  let flags = 0;
  for (const c of cells) if (c === FLAGGED) flags++;
  return flags;
}

export function isCleared(board: Board, cells: Cells): boolean {
  let open = 0;
  for (const c of cells) if (c === OPEN) open++;
  return open === cells.length - board.mines;
}
