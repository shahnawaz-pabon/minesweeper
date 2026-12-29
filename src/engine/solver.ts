import { type Board, type Cells, neighboursOf, OPEN } from './board';

/**
 * The solver sees only what a player sees: open numbers, and the total mine count.
 * Player flags are ignored because they may be wrong.
 */
export interface Deduction {
  safe: number[];
  mines: number[];
  rule: 'single' | 'pair' | 'total';
  /** Open numbers the deduction rests on */
  because: number[];
}

/** What is known about each cell: UNKNOWN, SAFE (or open), or MINE. */
export type Knowledge = Uint8Array;
export const UNKNOWN = 0;
export const SAFE = 1;
export const MINE = 2;

interface Constraint {
  cell: number;
  unknown: number[];
  mines: number;
}

function constraintAt(board: Board, know: Knowledge, cell: number): Constraint | null {
  let mines = board.counts[cell]!;
  const unknown: number[] = [];
  for (const n of neighboursOf(board)[cell]!) {
    if (know[n] === MINE) mines--;
    else if (know[n] === UNKNOWN) unknown.push(n);
  }
  return unknown.length ? { cell, unknown, mines } : null;
}

function constraintsOf(board: Board, cells: Cells, know: Knowledge): Constraint[] {
  const list: Constraint[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== OPEN || board.counts[i] === 0) continue;
    const c = constraintAt(board, know, i);
    if (c) list.push(c);
  }
  return list;
}

/** Calls `found` for each deduction. Stops early when it returns true. */
function deduce(
  board: Board,
  cells: Cells,
  know: Knowledge,
  found: (d: Deduction) => boolean | undefined,
): void {
  const constraints = constraintsOf(board, cells, know);
  let any = false;

  for (const { cell, unknown, mines } of constraints) {
    if (mines === 0) {
      any = true;
      if (found({ safe: unknown, mines: [], rule: 'single', because: [cell] })) return;
    } else if (mines === unknown.length) {
      any = true;
      if (found({ safe: [], mines: unknown, rule: 'single', because: [cell] })) return;
    }
  }
  if (any) return;

  // If B needs k more mines than A and only k of its cells lie outside A, those are all
  // mines, and whatever A does not share with B is safe.
  for (const a of constraints) {
    const ax = a.cell % board.width;
    const ay = Math.floor(a.cell / board.width);
    for (const b of constraints) {
      if (a === b) continue;
      if (Math.abs(ax - (b.cell % board.width)) > 2) continue;
      if (Math.abs(ay - Math.floor(b.cell / board.width)) > 2) continue;
      const onlyB = b.unknown.filter((n) => !a.unknown.includes(n));
      if (b.mines - a.mines !== onlyB.length) continue;
      const onlyA = a.unknown.filter((n) => !b.unknown.includes(n));
      if (!onlyA.length && !onlyB.length) continue;
      any = true;
      if (found({ safe: onlyA, mines: onlyB, rule: 'pair', because: [a.cell, b.cell] })) return;
    }
  }
  if (any) return;

  const unknown: number[] = [];
  let left = board.mines;
  for (let i = 0; i < know.length; i++) {
    if (know[i] === UNKNOWN) unknown.push(i);
    else if (know[i] === MINE) left--;
  }
  if (!unknown.length) return;
  if (left === 0) found({ safe: unknown, mines: [], rule: 'total', because: [] });
  else if (left === unknown.length) found({ safe: [], mines: unknown, rule: 'total', because: [] });
}

function initialKnowledge(cells: Cells): Knowledge {
  const know = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i++) if (cells[i] === OPEN) know[i] = SAFE;
  return know;
}

/**
 * Plays the board from `cells` by pure logic.
 * Returns the final knowledge; the board is solved when nothing is UNKNOWN.
 */
export function solve(board: Board, start: Cells): { cells: Cells; know: Knowledge } {
  const cells = start.slice();
  const know = initialKnowledge(cells);
  const neighbours = neighboursOf(board);
  const open = (first: number) => {
    const stack = [first];
    while (stack.length) {
      const i = stack.pop()!;
      if (cells[i] === OPEN) continue;
      cells[i] = OPEN;
      know[i] = SAFE;
      if (board.counts[i] === 0) stack.push(...neighbours[i]!);
    }
  };
  let progress = true;
  while (progress) {
    progress = false;
    deduce(board, cells, know, (d) => {
      progress = true;
      for (const m of d.mines) know[m] = MINE;
      for (const s of d.safe) open(s);
      return undefined;
    });
  }
  return { cells, know };
}

export interface Analysis {
  /** Mine probability per cell; 0 for open cells */
  risk: Float64Array;
  /** False if the position was too complex to enumerate, so `risk` is an estimate */
  exact: boolean;
}

const NODE_BUDGET = 400_000;

/** Exact mine probabilities, by enumerating each independent group of frontier cells. */
export function analyse(board: Board, cells: Cells): Analysis {
  const know = initialKnowledge(cells);
  for (let progress = true; progress; ) {
    progress = false;
    deduce(board, cells, know, (d) => {
      for (const m of d.mines) if (know[m] === UNKNOWN) know[m] = MINE;
      for (const s of d.safe) if (know[s] === UNKNOWN) know[s] = SAFE;
      progress = true;
      return true;
    });
  }

  const risk = new Float64Array(cells.length);
  let left = board.mines;
  const unknown: number[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (know[i] === MINE) {
      risk[i] = 1;
      left--;
    } else if (know[i] === UNKNOWN) unknown.push(i);
  }
  if (!unknown.length) return { risk, exact: true };

  const constraints = constraintsOf(board, cells, know);
  const groups = groupConstraints(constraints);
  const frontier = new Set(constraints.flatMap((c) => c.unknown));
  const interior = unknown.filter((i) => !frontier.has(i));

  const budget = { nodes: NODE_BUDGET };
  const tables = groups.map((g) => enumerate(g, budget));
  if (budget.nodes <= 0) {
    for (const i of unknown) risk[i] = left / unknown.length;
    for (const c of constraints) {
      for (const n of c.unknown) risk[n] = Math.max(risk[n]!, c.mines / c.unknown.length);
    }
    return { risk, exact: false };
  }

  // Weight of putting `m` mines in the interior is C(interior, m), kept relative to avoid overflow.
  const logFact = [0];
  for (let i = 1; i <= interior.length; i++) logFact.push(logFact[i - 1]! + Math.log(i));
  const ways = (m: number) =>
    m < 0 || m > interior.length
      ? Number.NEGATIVE_INFINITY
      : logFact[interior.length]! - logFact[m]! - logFact[interior.length - m]!;

  const combine = (a: number[], b: number[]) => {
    const out = new Array<number>(a.length + b.length - 1).fill(0);
    a.forEach((x, i) => {
      if (!x) return;
      b.forEach((y, j) => {
        out[i + j]! += x * y;
      });
    });
    return out;
  };
  const all = tables.reduce((acc, t) => combine(acc, t.total), [1]);
  let peak = Number.NEGATIVE_INFINITY;
  all.forEach((x, m) => {
    if (x) peak = Math.max(peak, ways(left - m));
  });
  const weight = (m: number) => Math.exp(ways(left - m) - peak);
  const sum = (dist: number[]) => dist.reduce((s, x, m) => (x ? s + x * weight(m) : s), 0);
  const grand = sum(all);

  tables.forEach((t, k) => {
    const others = tables.reduce((acc, o, j) => (j === k ? acc : combine(acc, o.total)), [1]);
    t.vars.forEach((cell, v) => {
      risk[cell] = sum(combine(others, t.withMine[v]!)) / grand;
    });
  });
  if (interior.length) {
    const expected = all.reduce((s, x, m) => (x ? s + x * weight(m) * (left - m) : s), 0) / grand;
    for (const i of interior) risk[i] = expected / interior.length;
  }
  return { risk, exact: true };
}

function groupConstraints(constraints: Constraint[]): Constraint[][] {
  const byCell = new Map<number, Constraint[]>();
  for (const c of constraints) {
    for (const n of c.unknown) byCell.set(n, [...(byCell.get(n) ?? []), c]);
  }
  const seen = new Set<Constraint>();
  const groups: Constraint[][] = [];
  for (const first of constraints) {
    if (seen.has(first)) continue;
    seen.add(first);
    const group = [first];
    for (let k = 0; k < group.length; k++) {
      for (const n of group[k]!.unknown) {
        for (const c of byCell.get(n)!) {
          if (!seen.has(c)) {
            seen.add(c);
            group.push(c);
          }
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

interface GroupTable {
  vars: number[];
  /** total[m] = arrangements using m mines */
  total: number[];
  /** withMine[v][m] = those arrangements where variable v is a mine */
  withMine: number[][];
}

function enumerate(group: Constraint[], budget: { nodes: number }): GroupTable {
  // Breadth-first order keeps neighbouring cells together, so contradictions surface early.
  const vars = [...new Set(group.flatMap((c) => c.unknown))];
  const index = new Map(vars.map((cell, v) => [cell, v]));
  const need = group.map((c) => c.mines);
  const free = group.map((c) => c.unknown.length);
  const touching: number[][] = vars.map(() => []);
  group.forEach((c, k) => {
    for (const n of c.unknown) touching[index.get(n)!]!.push(k);
  });

  const total = new Array<number>(vars.length + 1).fill(0);
  const withMine = vars.map(() => new Array<number>(vars.length + 1).fill(0));
  const chosen: number[] = [];

  const visit = (v: number) => {
    if (--budget.nodes <= 0) return;
    if (v === vars.length) {
      total[chosen.length]!++;
      for (const c of chosen) withMine[c]![chosen.length]!++;
      return;
    }
    for (const value of [0, 1]) {
      let ok = true;
      for (const k of touching[v]!) {
        free[k]!--;
        need[k]! -= value;
        if (need[k]! < 0 || need[k]! > free[k]!) ok = false;
      }
      if (ok) {
        if (value) chosen.push(v);
        visit(v + 1);
        if (value) chosen.pop();
      }
      for (const k of touching[v]!) {
        free[k]!++;
        need[k]! += value;
      }
    }
  };
  visit(0);
  return { vars, total, withMine };
}

export interface Hint {
  /** Cells to point at */
  targets: number[];
  kind: 'safe' | 'mine' | 'guess';
  because: number[];
  text: string;
}

/** The next useful step for a player, with the reasoning behind it. */
export function findHint(board: Board, cells: Cells): Hint | null {
  const know = initialKnowledge(cells);
  let hint: Hint | null = null;
  for (let progress = true; progress && !hint; ) {
    progress = false;
    deduce(board, cells, know, (d) => {
      progress = true;
      if (d.safe.length) {
        hint = { targets: d.safe, kind: 'safe', because: d.because, text: explain(board, d) };
        return true;
      }
      for (const m of d.mines) know[m] = MINE;
      return true;
    });
  }
  if (hint) return hint;

  const { risk, exact } = analyse(board, cells);
  let best = -1;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== OPEN && (best < 0 || risk[i]! < risk[best]!)) best = i;
  }
  if (best < 0) return null;
  if (exact && risk[best]! < 1e-9) {
    const targets: number[] = [];
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== OPEN && risk[i]! < 1e-9) targets.push(i);
    }
    return {
      targets,
      kind: 'safe',
      because: [],
      text: 'Every possible arrangement of the remaining mines leaves this safe.',
    };
  }
  const percent = Math.max(1, Math.round(risk[best]! * 100));
  return {
    targets: [best],
    kind: 'guess',
    because: [],
    text: `Nothing is certain here. This is the best odds: ${percent}% chance of a mine.`,
  };
}

function explain(board: Board, d: Deduction): string {
  const cells = d.safe.length === 1 ? 'the marked cell is' : 'the marked cells are';
  if (d.rule === 'total') return `Every mine is accounted for, so ${cells} safe.`;
  if (d.rule === 'single') {
    return `This ${board.counts[d.because[0]!]} already touches all its mines, so ${cells} safe.`;
  }
  const [a, b] = d.because as [number, number];
  return `Compare this ${board.counts[a]} and ${board.counts[b]}: the cells they share must hold the mines, so ${cells} safe.`;
}
