import { type CSSProperties, type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';
import { useGame } from '../game';
import { Cell, type Mark } from './Cell';

const LONG_PRESS_MS = 350;
const MOVE_TOLERANCE = 10;

const cellAt = (target: EventTarget): number | null => {
  const el = (target as Element).closest<HTMLElement>('[data-i]');
  return el ? Number(el.dataset.i) : null;
};

export function BoardView() {
  const { config, board, cells, status, hint, origin, exploded, verdict } = useGame();
  const { open, toggleFlag } = useGame.getState();
  const [cursor, setCursor] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const press = useRef({ timer: 0, x: 0, y: 0, touch: false, handled: false });

  const { width, height } = config;
  const over = status === 'won' || status === 'lost';
  const focusIndex = Math.min(cursor, cells.length - 1);

  const onPointerDown = (e: PointerEvent) => {
    const i = cellAt(e.target);
    window.clearTimeout(press.current.timer);
    press.current = {
      timer: 0,
      x: e.clientX,
      y: e.clientY,
      touch: e.pointerType !== 'mouse',
      handled: false,
    };
    if (i === null || e.pointerType === 'mouse') return;
    press.current.timer = window.setTimeout(() => {
      press.current.handled = true;
      toggleFlag(i);
    }, LONG_PRESS_MS);
  };
  const cancelPress = () => window.clearTimeout(press.current.timer);
  const onPointerMove = (e: PointerEvent) => {
    const { x, y } = press.current;
    if (Math.hypot(e.clientX - x, e.clientY - y) > MOVE_TOLERANCE) cancelPress();
  };

  const act = (i: number) => {
    if (useGame.getState().flagMode && useGame.getState().cells[i] !== 1) toggleFlag(i);
    else open(i);
  };

  const moveTo = (i: number) => {
    setCursor(i);
    grid.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const i = cellAt(e.target);
    if (i === null || e.ctrlKey || e.metaKey || e.altKey) return;
    const x = i % width;
    const y = Math.floor(i / width);
    const go: Record<string, number> = {
      ArrowLeft: x > 0 ? i - 1 : i,
      ArrowRight: x < width - 1 ? i + 1 : i,
      ArrowUp: y > 0 ? i - width : i,
      ArrowDown: y < height - 1 ? i + width : i,
      Home: y * width,
      End: y * width + width - 1,
    };
    const next = go[e.key];
    if (next !== undefined) {
      e.preventDefault();
      moveTo(next);
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFlag(i);
    }
  };

  const markOf = (i: number): Mark => {
    if (hint?.targets.includes(i)) return hint.kind === 'guess' ? 'guess' : 'safe';
    if (hint?.because.includes(i)) return 'because';
    if (status === 'lost' && verdict?.missed.includes(i)) return 'missed';
    return 'none';
  };

  const ox = origin % width;
  const oy = Math.floor(origin / width);

  return (
    <div className="board-scroll">
      {/* biome-ignore lint/a11y/useSemanticElements: a table cannot hold this interaction */}
      <div
        ref={grid}
        role="grid"
        tabIndex={-1}
        aria-label={`Minefield, ${width} by ${height}`}
        className={`board ${status}`}
        style={{ '--cols': width, '--rows': height } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onContextMenu={(e) => {
          e.preventDefault();
          const i = cellAt(e.target);
          // Android also fires this on long press, which the timer already handles.
          if (i !== null && !press.current.touch) toggleFlag(i);
        }}
        onClick={(e) => {
          const i = cellAt(e.target);
          if (press.current.handled) {
            press.current.handled = false;
            return;
          }
          if (i === null) return;
          setCursor(i);
          act(i);
        }}
        onKeyDown={onKeyDown}
      >
        {Array.from({ length: height }, (_, y) => (
          // biome-ignore lint/a11y/useSemanticElements: see above
          <div role="row" className="row" key={y} tabIndex={-1}>
            {Array.from({ length: width }, (_, x) => {
              const i = y * width + x;
              return (
                <Cell
                  key={i}
                  index={i}
                  row={y}
                  column={x}
                  state={cells[i]!}
                  count={cells[i] === 1 ? board!.counts[i]! : 0}
                  mine={over ? board!.mineMap[i] === 1 : undefined}
                  exploded={exploded === i}
                  won={status === 'won'}
                  mark={markOf(i)}
                  focusable={i === focusIndex}
                  distance={Math.min(24, Math.max(Math.abs(x - ox), Math.abs(y - oy)))}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
