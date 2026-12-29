import { create } from 'zustand';
import {
  type Board,
  type BoardConfig,
  type Cells,
  FLAGGED,
  HIDDEN,
  isCleared,
  neighboursOf,
  OPEN,
  openFrom,
} from './engine/board';
import { dailyBoard, dateKey } from './engine/daily';
import { generateNoGuess, generateRandom } from './engine/generate';
import { createRng, randomSeed } from './engine/rng';
import { analyse, findHint, type Hint } from './engine/solver';
import { configFor, type LevelId } from './levels';
import { useProfile } from './profile';
import { play } from './sound';

export type Status = 'ready' | 'playing' | 'won' | 'lost';

export interface Verdict {
  text: string;
  /** Safe cells the player could have opened instead */
  missed: number[];
}

interface GameState {
  id: number;
  level: LevelId;
  dailyKey: string | null;
  config: BoardConfig;
  /** Null until the first cell is opened, so that the first click is always safe */
  board: Board | null;
  cells: Cells;
  status: Status;
  startedAt: number;
  elapsed: number;
  flagMode: boolean;
  /** Hints or a rewind were used, so the result does not count towards records */
  assisted: boolean;
  recorded: boolean;
  hint: Hint | null;
  /** Where the last move happened; animations spread from here */
  origin: number;
  exploded: number | null;
  verdict: Verdict | null;
  newBest: boolean;
  notice: string | null;
  beforeLoss: Cells | null;

  newGame: (level?: LevelId) => void;
  open: (i: number) => void;
  toggleFlag: (i: number) => void;
  setFlagMode: (on: boolean) => void;
  showHint: () => void;
  rewind: () => void;
}

export const isNarrow = () => window.matchMedia('(max-width: 700px)').matches;

function freshState(level: LevelId) {
  const config = configFor(level, useProfile.getState().custom, isNarrow());
  const base = {
    level,
    config,
    dailyKey: null as string | null,
    board: null as Board | null,
    cells: new Uint8Array(config.width * config.height) as Cells,
    status: 'ready' as Status,
    startedAt: 0,
    elapsed: 0,
    assisted: false,
    recorded: false,
    hint: null,
    origin: 0,
    exploded: null,
    verdict: null,
    newBest: false,
    notice: null,
    beforeLoss: null,
  };
  if (level === 'daily') {
    base.dailyKey = dateKey();
    const { board, start } = dailyBoard(base.dailyKey);
    base.board = board;
    base.origin = start;
    openFrom(board, base.cells, start);
  }
  return base;
}

export const useGame = create<GameState>()((set, get) => {
  const startClock = () =>
    get().status === 'ready' ? { status: 'playing' as Status, startedAt: Date.now() } : {};

  const finish = (won: boolean) => {
    const { level, dailyKey, assisted, recorded, startedAt } = get();
    const elapsed = Date.now() - startedAt;
    const profile = useProfile.getState();
    let newBest = false;
    if (level === 'daily') {
      profile.recordDaily(dailyKey!, won, elapsed, assisted);
    } else if (level !== 'custom' && !recorded && !(won && assisted)) {
      newBest = profile.recordGame(level, won, elapsed).newBest;
    }
    set({ status: won ? 'won' : 'lost', elapsed, newBest, recorded: true, hint: null });
    play(won ? 'win' : 'lose');
    if (!won) navigator.vibrate?.([60, 40, 120]);
  };

  const explode = (before: Cells, at: number, verdict: Verdict) => {
    set({ exploded: at, origin: at, beforeLoss: before, verdict });
    finish(false);
  };

  const settle = (board: Board, cells: Cells, origin: number, opened: number) => {
    set({ cells, origin, hint: null });
    if (isCleared(board, cells)) finish(true);
    else play(opened > 1 ? 'sweep' : 'open');
  };

  return {
    id: 0,
    flagMode: false,
    ...freshState(useProfile.getState().level),

    newGame: (level = get().level) => {
      useProfile.getState().set({ level });
      set({ ...freshState(level), id: get().id + 1, flagMode: false });
    },

    open: (i) => {
      const { status, config } = get();
      if (status === 'won' || status === 'lost') return;
      const cells = get().cells.slice();
      if (cells[i] === FLAGGED) return;

      let board = get().board;
      if (!board) {
        const rng = createRng(randomSeed());
        let notice: string | null = null;
        if (useProfile.getState().noGuess) {
          const made = generateNoGuess(config, i, rng);
          board = made.board;
          if (!made.solvable) notice = 'This many mines leaves no room for a no-guess board.';
        } else {
          board = generateRandom(config, i, rng);
        }
        set({ board, notice });
      }
      set(startClock());

      if (cells[i] === HIDDEN) {
        if (board.mineMap[i]) explode(cells, i, judge(board, cells, i));
        else {
          const opened = openFrom(board, cells, i);
          settle(board, cells, i, opened.length);
        }
        return;
      }

      // Opening a number whose mines are all flagged opens the rest of its neighbours.
      const around = neighboursOf(board)[i]!;
      const flags = around.filter((n) => cells[n] === FLAGGED).length;
      const targets = around.filter((n) => cells[n] === HIDDEN);
      if (board.counts[i] === 0 || flags !== board.counts[i] || !targets.length) return;
      const mine = targets.find((n) => board.mineMap[n]);
      if (mine !== undefined) {
        const wrong = around.filter((n) => cells[n] === FLAGGED && !board.mineMap[n]).length;
        explode(cells, mine, {
          text: `${wrong === 1 ? 'A flag' : `${wrong} flags`} next to that ${board.counts[i]} ${wrong === 1 ? 'was' : 'were'} in the wrong place.`,
          missed: [],
        });
        return;
      }
      let opened = 0;
      for (const n of targets) opened += openFrom(board, cells, n).length;
      settle(board, cells, i, opened);
    },

    toggleFlag: (i) => {
      const { status } = get();
      const cells = get().cells.slice();
      if (status === 'won' || status === 'lost' || cells[i] === OPEN) return;
      cells[i] = cells[i] === FLAGGED ? HIDDEN : FLAGGED;
      set({ cells, hint: null, ...(get().board ? startClock() : {}) });
      play(cells[i] === FLAGGED ? 'flag' : 'unflag');
      navigator.vibrate?.(15);
    },

    setFlagMode: (flagMode) => set({ flagMode }),

    showHint: () => {
      const { board, cells, status } = get();
      if (status === 'won' || status === 'lost') return;
      if (!board) {
        set({ notice: 'Open any cell to begin. The first one is always safe.' });
        return;
      }
      set({ ...startClock(), hint: findHint(board, cells), assisted: true, notice: null });
    },

    rewind: () => {
      const { status, beforeLoss, elapsed } = get();
      if (status !== 'lost' || !beforeLoss) return;
      set({
        cells: beforeLoss,
        status: 'playing',
        startedAt: Date.now() - elapsed,
        assisted: true,
        beforeLoss: null,
        exploded: null,
        verdict: null,
      });
    },
  };
});

/** Tells the player whether the fatal click was avoidable. */
function judge(board: Board, cells: Cells, clicked: number): Verdict {
  const { risk, exact } = analyse(board, cells);
  const missed: number[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== OPEN && risk[i]! < 1e-9) missed.push(i);
  }
  const outlined =
    missed.length === 1 ? 'The outlined cell was safe.' : 'The outlined cells were safe.';
  if (risk[clicked]! > 1 - 1e-9) {
    return {
      text: `The numbers proved that was a mine.${missed.length ? ` ${outlined}` : ''}`,
      missed,
    };
  }
  const odds = `${exact ? '' : 'about '}${Math.round(risk[clicked]! * 100)}%`;
  if (missed.length) return { text: `That click had a ${odds} risk. ${outlined}`, missed };
  return { text: `Bad luck. Nothing was certain, and that click had a ${odds} risk.`, missed };
}
