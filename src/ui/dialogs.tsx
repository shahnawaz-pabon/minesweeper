import { useState } from 'react';
import { dateKey } from '../engine/daily';
import { maxMines } from '../engine/generate';
import { formatPrecise, plural } from '../format';
import { useGame } from '../game';
import { LEVELS, RANKED } from '../levels';
import { dailyStreak, EMPTY_STATS, type Theme, useProfile } from '../profile';
import { Modal } from './Modal';

const THEMES: { id: Theme; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'delta', label: 'Delta' },
  { id: 'daylight', label: 'Daylight' },
  { id: 'monsoon', label: 'Monsoon' },
];

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { theme, sound, noGuess, set } = useProfile();
  return (
    <Modal title="Settings" onClose={onClose}>
      <fieldset className="themes">
        <legend>Theme</legend>
        {THEMES.map((t) => (
          <label key={t.id}>
            <input
              type="radio"
              name="theme"
              checked={theme === t.id}
              onChange={() => set({ theme: t.id })}
            />
            <span className="swatch" data-swatch={t.id} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {t.label}
          </label>
        ))}
      </fieldset>
      <label className="switch">
        <span>
          No-guess boards
          <small>Every board can be finished by logic. Applies from the next game.</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-checked={noGuess}
          checked={noGuess}
          onChange={(e) => set({ noGuess: e.target.checked })}
        />
      </label>
      <label className="switch">
        <span>Sound</span>
        <input
          type="checkbox"
          role="switch"
          aria-checked={sound}
          checked={sound}
          onChange={(e) => set({ sound: e.target.checked })}
        />
      </label>
    </Modal>
  );
}

export function StatsDialog({ onClose }: { onClose: () => void }) {
  const { stats, daily, resetStats } = useProfile();
  const [confirming, setConfirming] = useState(false);
  const dailyWins = Object.values(daily).filter((d) => d.wonMs !== null).length;
  return (
    <Modal title="Your records" onClose={onClose}>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Level</th>
              <th scope="col">Best time</th>
              <th scope="col">Won</th>
              <th scope="col">Streak</th>
              <th scope="col">Longest</th>
            </tr>
          </thead>
          <tbody>
            {RANKED.map((id) => {
              const s = stats[id] ?? EMPTY_STATS;
              return (
                <tr key={id}>
                  <th scope="row">{LEVELS.find((l) => l.id === id)!.label}</th>
                  <td className="best">{s.bestMs === null ? '–' : formatPrecise(s.bestMs)}</td>
                  <td>
                    {s.won} of {s.played}
                  </td>
                  <td>{s.streak}</td>
                  <td>{s.bestStreak}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>
        Daily board: {plural(dailyWins, 'win')}, current streak{' '}
        {plural(dailyStreak(daily, dateKey()), 'day')}.
      </p>
      <p className="muted">Wins that used a hint or a rewind are not counted here.</p>
      <button
        type="button"
        className="button quiet"
        onClick={() => {
          if (confirming) resetStats();
          setConfirming(!confirming);
        }}
      >
        {confirming ? 'Erase all records?' : 'Reset records'}
      </button>
    </Modal>
  );
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="How to play" onClose={onClose}>
      <p>
        Open every cell that has no mine. A number tells you how many of the cells around it are
        mined. The first cell you open is always safe.
      </p>
      <dl className="controls">
        <dt>Open</dt>
        <dd>
          Click or tap, or <kbd>Enter</kbd>
        </dd>
        <dt>Flag</dt>
        <dd>
          Right-click, press and hold, or <kbd>F</kbd>
        </dd>
        <dt>Open around</dt>
        <dd>Click a number once all its mines are flagged</dd>
        <dt>Move</dt>
        <dd>Arrow keys</dd>
        <dt>Hint</dt>
        <dd>
          <kbd>H</kbd> shows a safe cell and why it is safe
        </dd>
        <dt>New game</dt>
        <dd>
          <kbd>N</kbd>
        </dd>
      </dl>
      <p>
        The daily board is the same for everyone and changes at midnight. If you hit a mine, you can
        rewind the last move and carry on.
      </p>
    </Modal>
  );
}

export function CustomDialog({ onClose }: { onClose: () => void }) {
  const { custom, set } = useProfile();
  const [draft, setDraft] = useState(custom);
  const limit = maxMines(draft);
  const mines = Math.min(draft.mines, limit);
  const field = (key: 'width' | 'height' | 'mines', label: string, min: number, max: number) => (
    <label className="slider">
      <span>{label}</span>
      <b>{key === 'mines' ? mines : draft[key]}</b>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={key === 'mines' ? mines : draft[key]}
        onChange={(e) => setDraft({ ...draft, [key]: Number(e.target.value) })}
      />
    </label>
  );
  return (
    <Modal title="Custom board" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set({ custom: { ...draft, mines } });
          useGame.getState().newGame('custom');
          onClose();
        }}
      >
        {field('width', 'Columns', 5, 30)}
        {field('height', 'Rows', 5, 24)}
        {field('mines', 'Mines', 1, limit)}
        <p className="muted">
          {Math.round((mines / (draft.width * draft.height)) * 100)}% of the board is mined. Expert
          is 21%.
        </p>
        <button type="submit" className="button primary">
          Play this board
        </button>
      </form>
    </Modal>
  );
}
