import { useEffect, useState } from 'react';
import { countFlags } from '../engine/board';
import { dateKey } from '../engine/daily';
import { formatClock, formatPrecise, plural } from '../format';
import { useGame } from '../game';
import { LEVELS, type LevelId } from '../levels';
import { dailyStreak, useProfile } from '../profile';
import { BoardView } from './BoardView';
import { CustomDialog, HelpDialog, SettingsDialog, StatsDialog } from './dialogs';
import { Bulb, Chart, Dig, Flag, Gear, Help, Lily, Restart } from './icons';

type DialogName = 'settings' | 'stats' | 'help' | 'custom';

export function App() {
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const theme = useProfile((s) => s.theme);
  const level = useGame((s) => s.level);
  const gameId = useGame((s) => s.id);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const colour = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colour);
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.key.toLowerCase() === 'h') useGame.getState().showHint();
      if (e.key.toLowerCase() === 'n') useGame.getState().newGame();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const choose = (id: LevelId) => {
    if (id === 'custom') setDialog('custom');
    else useGame.getState().newGame(id);
  };
  const close = () => setDialog(null);

  return (
    <div className="app">
      <header className="top">
        <h1>
          <Lily />
          Minesweeper
        </h1>
        <div className="top-actions">
          <IconButton label="Your records" onClick={() => setDialog('stats')} icon={<Chart />} />
          <IconButton label="Settings" onClick={() => setDialog('settings')} icon={<Gear />} />
          <IconButton label="How to play" onClick={() => setDialog('help')} icon={<Help />} />
        </div>
      </header>

      <nav className="levels" aria-label="Level">
        {LEVELS.map((l) => (
          <button
            type="button"
            key={l.id}
            aria-current={l.id === level ? 'true' : undefined}
            onClick={() => choose(l.id)}
          >
            {l.label}
          </button>
        ))}
      </nav>

      <main>
        <StatusBar />
        <BoardView key={gameId} />
        <Message />
        <Toolbar />
      </main>

      {dialog === 'settings' && <SettingsDialog onClose={close} />}
      {dialog === 'stats' && <StatsDialog onClose={close} />}
      {dialog === 'help' && <HelpDialog onClose={close} />}
      {dialog === 'custom' && <CustomDialog onClose={close} />}
    </div>
  );
}

function IconButton(props: { label: string; icon: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
    >
      {props.icon}
    </button>
  );
}

function StatusBar() {
  const left = useGame((s) => s.config.mines - countFlags(s.cells));
  return (
    <div className="status">
      <div className="readout" role="img" aria-label={`${plural(left, 'mine')} left to flag`}>
        <Flag />
        {left}
      </div>
      <button type="button" className="button" onClick={() => useGame.getState().newGame()}>
        <Restart />
        New game
      </button>
      <Clock />
    </div>
  );
}

function Clock() {
  const { status, startedAt, elapsed } = useGame();
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (status !== 'playing') return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [status]);
  const ms = status === 'playing' ? Math.max(0, now - startedAt) : elapsed;
  return (
    <div className="readout clock" role="timer" aria-label="Time">
      {formatClock(ms)}
    </div>
  );
}

function Message() {
  const { status, hint, verdict, notice, level, dailyKey, elapsed, assisted, newBest, beforeLoss } =
    useGame();
  const daily = useProfile((s) => s.daily);

  let title = '';
  let text = notice ?? '';
  if (status === 'won') {
    title = newBest
      ? `New best time: ${formatPrecise(elapsed)}`
      : `Cleared in ${formatPrecise(elapsed)}`;
    text = assisted ? 'You had some help, so this one stays off your records.' : '';
    if (level === 'daily') {
      const streak = dailyStreak(daily, dailyKey ?? dateKey());
      text = `${plural(streak, 'day')} in a row. A new board arrives at midnight.`;
    }
  } else if (status === 'lost') {
    title = 'You hit a mine';
    text = verdict?.text ?? '';
  } else if (hint) {
    text = hint.text;
  } else if (!text && status === 'ready') {
    text =
      level === 'daily'
        ? 'Today’s board, opened for you. The clock starts with your first move.'
        : 'Open any cell to begin. The first one is always safe.';
  }

  return (
    <div className={`message ${status}`} aria-live="polite">
      {title && <strong>{title}</strong>}
      {text && <p>{text}</p>}
      {status === 'lost' && beforeLoss && (
        <button type="button" className="button" onClick={() => useGame.getState().rewind()}>
          Rewind last move
        </button>
      )}
      {status === 'won' && dailyKey && <ShareButton dailyKey={dailyKey} />}
    </div>
  );
}

function ShareButton({ dailyKey }: { dailyKey: string }) {
  const record = useProfile((s) => s.daily[dailyKey]);
  const [label, setLabel] = useState('Share result');
  if (!record || record.wonMs === null) return null;
  const share = async () => {
    const lines = [
      `Minesweeper daily, ${dailyKey}`,
      `🪷 ${formatPrecise(record.wonMs!)}, ${plural(record.attempts, 'attempt')}${record.assisted ? ', with help' : ''}`,
      location.origin + location.pathname,
    ];
    const text = lines.join('\n');
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        setLabel('Copied');
      }
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error).name !== 'AbortError') setLabel('Could not copy');
    }
  };
  return (
    <button type="button" className="button primary" onClick={share}>
      {label}
    </button>
  );
}

function Toolbar() {
  const flagMode = useGame((s) => s.flagMode);
  const over = useGame((s) => s.status === 'won' || s.status === 'lost');
  const { setFlagMode, showHint } = useGame.getState();
  if (over) return null;
  return (
    <div className="toolbar">
      <fieldset className="mode">
        <legend className="visually-hidden">What a tap does</legend>
        <button type="button" aria-pressed={!flagMode} onClick={() => setFlagMode(false)}>
          <Dig />
          Open
        </button>
        <button type="button" aria-pressed={flagMode} onClick={() => setFlagMode(true)}>
          <Flag />
          Flag
        </button>
      </fieldset>
      <button type="button" className="button" onClick={showHint}>
        <Bulb />
        Hint
      </button>
    </div>
  );
}
