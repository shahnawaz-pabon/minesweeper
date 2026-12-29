import { type CSSProperties, memo } from 'react';
import { FLAGGED, OPEN } from '../engine/board';
import { Flag, Lily, Mine } from './icons';

export type Mark = 'none' | 'safe' | 'because' | 'guess' | 'missed';

interface Props {
  index: number;
  row: number;
  column: number;
  state: number;
  count: number;
  /** Undefined while the game is running, so that the DOM never gives a mine away */
  mine: boolean | undefined;
  exploded: boolean;
  won: boolean;
  mark: Mark;
  focusable: boolean;
  /** Distance from the last move, in cells */
  distance: number;
}

function describe(p: Props): string {
  const where = `Row ${p.row + 1}, column ${p.column + 1}`;
  let what: string;
  if (p.exploded) what = 'exploded mine';
  else if (p.state === OPEN) what = p.count ? String(p.count) : 'empty';
  else if (p.state === FLAGGED) what = p.mine === false ? 'wrong flag' : 'flagged';
  else what = p.mine ? 'mine' : 'hidden';
  const hint = {
    none: '',
    safe: ', safe',
    because: '',
    guess: ', best guess',
    missed: ', was safe',
  };
  return `${where}, ${what}${hint[p.mark]}`;
}

export const Cell = memo(function Cell(p: Props) {
  const isOpen = p.state === OPEN;
  let content = null;
  if (p.won && p.mine) content = <Lily />;
  else if (p.state === FLAGGED) content = <Flag />;
  else if (p.mine) content = <Mine />;
  else if (isOpen && p.count) content = p.count;

  const classes = ['cell', isOpen ? 'open' : 'closed'];
  if (isOpen && p.count) classes.push(`n${p.count}`);
  if (p.exploded) classes.push('exploded');
  if (p.state === FLAGGED && p.mine === false) classes.push('wrong');
  if (p.won && p.mine) classes.push('bloom');
  if (p.mark !== 'none') classes.push(`mark-${p.mark}`);

  return (
    // biome-ignore lint/a11y/useSemanticElements: a grid of buttons is the ARIA pattern for this
    <button
      type="button"
      role="gridcell"
      className={classes.join(' ')}
      data-i={p.index}
      tabIndex={p.focusable ? 0 : -1}
      aria-label={describe(p)}
      style={{ '--d': p.distance } as CSSProperties}
    >
      {content}
    </button>
  );
});
