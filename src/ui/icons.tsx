import type { ReactNode } from 'react';

const Line = ({ children }: { children: ReactNode }) => (
  <svg
    className="icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

/** Green field, red disc: the original game marked mines with the flag of Bangladesh. */
export const Flag = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 3v18.5" stroke="var(--flag-pole)" strokeWidth="2" strokeLinecap="round" />
    <path d="M7 3.5h13.5v10.5H7z" fill="var(--flag-field)" />
    <circle cx="13" cy="8.75" r="3.4" fill="var(--flag-disc)" />
  </svg>
);

export const Mine = () => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3 5.3 18.7"
      stroke="var(--mine)"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <circle cx="12" cy="12" r="6.5" fill="var(--mine)" />
    <circle cx="9.8" cy="9.8" r="1.7" fill="var(--mine-shine)" />
  </svg>
);

const petals = (count: number, offset: number) =>
  Array.from({ length: count }, (_, k) => (360 / count) * k + offset);

/** Shapla, the water lily. Every mine turns into one when the board is won. */
export const Lily = () => (
  <svg className="glyph lily" viewBox="0 0 24 24" aria-hidden="true">
    {petals(8, 0).map((a) => (
      <path
        key={a}
        d="M12 12C8.8 8.5 10 3.5 12 1.2c2 2.3 3.2 7.3 0 10.8Z"
        fill="var(--petal-outer)"
        transform={`rotate(${a} 12 12)`}
      />
    ))}
    {petals(8, 22.5).map((a) => (
      <path
        key={a}
        d="M12 12c-2.2-2.4-1.4-5.6 0-7.4 1.4 1.8 2.2 5 0 7.4Z"
        fill="var(--petal-inner)"
        transform={`rotate(${a} 12 12)`}
      />
    ))}
    <circle cx="12" cy="12" r="2.4" fill="var(--pollen)" />
  </svg>
);

export const Bulb = () => (
  <Line>
    <path d="M9 18h6M10 21.5h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2v1.5h-5v-1.5c0-.8-.4-1.5-1-2Z" />
  </Line>
);
export const Restart = () => (
  <Line>
    <path d="M4 12a8 8 0 1 0 2.6-5.9M4 3.5V8h4.5" />
  </Line>
);
export const Dig = () => (
  <Line>
    <path d="m13.5 10.5-9 9M15 4c3 .5 4.5 2 5 5l-4 4.5-5.5-5.5L15 4Z" />
  </Line>
);
export const Chart = () => (
  <Line>
    <path d="M5 20v-7M12 20V4M19 20v-11" />
  </Line>
);
export const Gear = () => (
  <Line>
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="2.5" />
    <circle cx="8" cy="17" r="2.5" />
  </Line>
);
export const Help = () => (
  <Line>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.8v.1" />
  </Line>
);
export const Close = () => (
  <Line>
    <path d="m6 6 12 12M18 6 6 18" />
  </Line>
);
