import { describe, expect, it } from 'vitest';
import { type Board, boardFromMines, FLAGGED, HIDDEN, isCleared, OPEN, openFrom } from './board';
import { DAILY, dailyBoard, dateKey, previousDay } from './daily';
import { generateNoGuess, generateRandom, maxMines } from './generate';
import { createRng } from './rng';
import { analyse, findHint, solve, UNKNOWN } from './solver';

/** '*' is a mine; every other character is a safe cell. */
function parse(...rows: string[]): Board {
  const mines = Uint8Array.from(rows.join(''), (c) => (c === '*' ? 1 : 0));
  return boardFromMines({ width: rows[0]!.length, height: rows.length }, mines);
}

describe('board', () => {
  it('counts neighbouring mines', () => {
    expect([...parse('*..', '.*.', '...').counts]).toEqual([1, 2, 1, 2, 1, 1, 1, 1, 1]);
  });

  it('floods empty cells but leaves flags alone', () => {
    const board = parse('....*', '.....');
    const cells = new Uint8Array(10);
    cells[5] = FLAGGED;
    openFrom(board, cells, 0);
    expect(cells[5]).toBe(FLAGGED);
    expect(cells[3]).toBe(OPEN);
    expect(cells[4]).toBe(HIDDEN);
    expect(isCleared(board, cells)).toBe(false);
  });
});

describe('solver', () => {
  it('finds exact probabilities, matching brute force', () => {
    const rng = createRng(11);
    for (let round = 0; round < 25; round++) {
      const board = generateRandom({ width: 5, height: 4, mines: 5 }, 0, rng);
      const cells = new Uint8Array(20);
      openFrom(board, cells, 0);
      const hidden = [...cells.keys()].filter((i) => cells[i] === HIDDEN);
      const tally = new Map(hidden.map((i) => [i, 0]));
      let layouts = 0;
      for (let bits = 0; bits < 1 << hidden.length; bits++) {
        const mines = new Uint8Array(20);
        hidden.forEach((i, k) => {
          mines[i] = (bits >> k) & 1;
        });
        const other = boardFromMines(board, mines);
        if (other.mines !== board.mines) continue;
        if (!cells.every((c, i) => c !== OPEN || other.counts[i] === board.counts[i])) continue;
        layouts++;
        for (const i of hidden) if (mines[i]) tally.set(i, tally.get(i)! + 1);
      }
      const { risk, exact } = analyse(board, cells);
      expect(exact).toBe(true);
      for (const i of hidden) expect(risk[i]).toBeCloseTo(tally.get(i)! / layouts, 9);
    }
  });

  it('never calls a mine safe while hinting through whole games', () => {
    const rng = createRng(5);
    for (let round = 0; round < 30; round++) {
      const { board, solvable } = generateNoGuess({ width: 9, height: 9, mines: 10 }, 40, rng);
      expect(solvable).toBe(true);
      const cells = new Uint8Array(81);
      openFrom(board, cells, 40);
      while (!isCleared(board, cells)) {
        const hint = findHint(board, cells)!;
        expect(hint.kind).toBe('safe');
        for (const t of hint.targets) {
          expect(board.mineMap[t]).toBe(0);
          openFrom(board, cells, t);
        }
      }
    }
  });

  it('reports the odds when a guess is unavoidable', () => {
    const board = parse('.*', '..');
    const cells = Uint8Array.from([OPEN, HIDDEN, OPEN, HIDDEN]);
    expect(findHint(board, cells)).toMatchObject({ kind: 'guess' });
    expect(analyse(board, cells).risk[1]).toBeCloseTo(0.5);
  });
});

describe('generation', () => {
  const levels = [
    { width: 9, height: 9, mines: 10 },
    { width: 16, height: 16, mines: 40 },
    { width: 30, height: 16, mines: 99 },
  ];

  it.each(levels)('builds solvable $width x $height boards from any start', (config) => {
    const rng = createRng(7);
    const size = config.width * config.height;
    for (const start of [0, size - 1, Math.floor(size / 2)]) {
      const { board, solvable } = generateNoGuess(config, start, rng);
      expect(solvable).toBe(true);
      expect(board.mines).toBe(config.mines);
      expect(board.counts[start]).toBe(0);
      const cells = new Uint8Array(size);
      openFrom(board, cells, start);
      expect(solve(board, cells).know.includes(UNKNOWN)).toBe(false);
    }
  });

  it('keeps the first click clear at the maximum density', () => {
    const size = { width: 5, height: 5 };
    const board = generateRandom({ ...size, mines: maxMines(size) }, 12, createRng(1));
    expect(board.counts[12]).toBe(0);
  });
});

describe('daily', () => {
  it('is the same board for everyone, and different each day', () => {
    const one = dailyBoard('2026-12-29');
    expect(dailyBoard('2026-12-29')).toEqual(one);
    expect(dailyBoard('2026-12-30').board.mineMap).not.toEqual(one.board.mineMap);
  });

  it('is solvable for the next two months', () => {
    for (let d = 0; d < 60; d++) {
      const { board, start } = dailyBoard(dateKey(new Date(2027, 0, 1 + d)));
      const cells = new Uint8Array(DAILY.width * DAILY.height);
      openFrom(board, cells, start);
      expect(solve(board, cells).know.includes(UNKNOWN)).toBe(false);
    }
  });

  it('steps back over month boundaries', () => {
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
  });
});
