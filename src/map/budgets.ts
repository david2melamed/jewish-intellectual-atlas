/** Clutter budgets. The tests import this file; raising a number is a design decision. */

/** Zoom level from which each tier applies: far, regional, city, street. */
export const TIER_AT = [0, 0.7, 3.2, 6] as const;
export type ZoomTier = 0 | 1 | 2 | 3;
export const tierOf = (k: number): ZoomTier => (k >= TIER_AT[3] ? 3 : k >= TIER_AT[2] ? 2 : k >= TIER_AT[1] ? 1 : 0);

export const LABELS: Record<'desktop' | 'mobile', readonly [number, number, number, number]> = {
  desktop: [12, 24, 40, 60],
  mobile: [6, 10, 16, 24],
};
export const labelBudget = (k: number, narrow: boolean): number => LABELS[narrow ? 'mobile' : 'desktop'][tierOf(k)];

export const MAX_MARKS = 400;
export const STORY_ARCS = 8;
export const STORY_ARCS_REDUCED = 19;
export const MAX_COMMENTARY_ARCS = 49;
export const NARROW = 768;
