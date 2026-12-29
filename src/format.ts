/** 83_400 → "1:23" */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** 83_400 → "1:23.4", for best times */
export function formatPrecise(ms: number): string {
  return `${formatClock(ms)}.${Math.floor((ms % 1000) / 100)}`;
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}
