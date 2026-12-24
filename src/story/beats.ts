import type { BeatIndex } from '../state/types';

export interface Beat {
  /** Migrations told in this beat, as a range of the 55 in year order. */
  from: number;
  to: number;
  /** Centers the camera frames. Empty is the home view. */
  frame: string[];
}

/** Split by year, not by era tag: the Kalonymides' move of 950 precedes two Geonic moves of 960. */
export const BEATS: readonly Beat[] = [
  { from: 0, to: 0, frame: [] },
  { from: 0, to: 10, frame: ['yavneh', 'tiberias', 'baghdad', 'sura', 'fustat'] },
  { from: 10, to: 26, frame: ['fez', 'algiers', 'mainz', 'troyes', 'krakow', 'rome', 'kairouan'] },
  { from: 26, to: 45, frame: ['toledo', 'amsterdam', 'vilna', 'lubavitch', 'safed', 'istanbul'] },
  { from: 45, to: 55, frame: ['new-york', 'boston', 'vilna', 'jerusalem', 'baghdad'] },
];

/** How many migrations have been told at a point (0 to 1) within a beat. */
export function revealedAt(beat: BeatIndex, progress: number): number {
  const { from, to } = BEATS[beat];
  return from + Math.ceil((to - from) * Math.max(0, Math.min(1, (progress - 0.15) / 0.7)));
}

/** The range of migrations drawn: the newest few of this beat, never all 55. */
export function visibleRange(beat: BeatIndex, revealed: number, limit: number): [number, number] {
  return [Math.max(BEATS[beat].from, revealed - limit), revealed];
}
