import { useProfile } from './profile';

type Sound = 'open' | 'sweep' | 'flag' | 'unflag' | 'win' | 'lose';

/** [frequency, start in seconds, length in seconds] */
const NOTES: Record<Sound, [number, number, number][]> = {
  open: [[420, 0, 0.05]],
  sweep: [
    [392, 0, 0.07],
    [523, 0.05, 0.07],
    [659, 0.1, 0.1],
  ],
  flag: [[784, 0, 0.07]],
  unflag: [[523, 0, 0.07]],
  win: [
    [523, 0, 0.16],
    [659, 0.12, 0.16],
    [784, 0.24, 0.16],
    [1047, 0.36, 0.45],
  ],
  lose: [
    [196, 0, 0.22],
    [147, 0.14, 0.3],
    [98, 0.3, 0.5],
  ],
};

let context: AudioContext | null = null;

/** Synthesised, so there are no audio files to download. */
export function play(sound: Sound): void {
  if (!useProfile.getState().sound || typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  void context.resume();
  for (const [frequency, start, length] of NOTES[sound]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const at = context.currentTime + start;
    oscillator.type = sound === 'lose' ? 'triangle' : 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.12, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + length);
  }
}
