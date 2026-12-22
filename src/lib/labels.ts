import type { Pt } from './geo';

export type Box = [x0: number, y0: number, x1: number, y1: number];

/** Screen-space spatial hash, for greedy label placement. */
export class Occupancy {
  private cells = new Map<number, Box[]>();
  private static SIZE = 48;

  private *keys([x0, y0, x1, y1]: Box) {
    const s = Occupancy.SIZE;
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++)
      for (let j = Math.floor(y0 / s); j <= Math.floor(y1 / s); j++) yield i * 4096 + j;
  }
  add(b: Box) {
    for (const key of this.keys(b)) {
      const cell = this.cells.get(key);
      if (cell) cell.push(b);
      else this.cells.set(key, [b]);
    }
  }
  free(b: Box): boolean {
    for (const key of this.keys(b))
      for (const o of this.cells.get(key) ?? []) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return false;
    return true;
  }
  /** Block a thin line, as a string of small boxes. */
  addLine([x0, y0]: Pt, [x1, y1]: Pt, pad = 1) {
    const steps = Math.min(400, Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5)));
    for (let n = 0; n <= steps; n++) {
      const [x, y] = [x0 + ((x1 - x0) * n) / steps, y0 + ((y1 - y0) * n) / steps];
      this.add([x - pad, y - pad, x + pad, y + pad]);
    }
  }
}

type Anchor = 'start' | 'middle' | 'end';
export type Spot = [x: number, y: number, anchor: Anchor];

export interface LabelRequest {
  id: string;
  x: number;
  y: number;
  /** Clearance from the marker's center. */
  r: number;
  en: string;
  he?: string;
  /** Follows the names on the same line. */
  tail?: string;
  /** Second line. */
  sub?: string;
  kind: keyof typeof FONT;
  /** Place it even if it collides. */
  force?: boolean;
  /** Leave it out rather than let a line run through it. */
  strict?: boolean;
  /** How far, in pixels, it may move into open space on a leader line. */
  reach?: number;
  /** Direction (radians) that displaced labels lean towards. */
  away?: number;
  /** Tried in order instead of the usual places around the marker. */
  spots?: Spot[];
  alpha?: number;
}

export interface PlacedLabel extends LabelRequest {
  tx: number;
  ty: number;
  anchor: Anchor;
  /** The Hebrew name sits on its own line under the English. */
  stacked?: boolean;
  leader?: [Pt, Pt];
  box: Box;
}

let ctx: CanvasRenderingContext2D | null = null;
let widths = new Map<string, number>();
export const resetTextMetrics = () => (widths = new Map());

function textWidth(text: string, font: string): number {
  const key = font + text;
  let w = widths.get(key);
  if (w === undefined) {
    ctx ??= document.createElement('canvas').getContext('2d')!;
    ctx.font = font;
    widths.set(key, (w = ctx.measureText(text).width));
  }
  return w;
}

const SANS = '"IBM Plex Sans","IBM Plex Sans Hebrew"';
const SERIF = '"Newsreader","Frank Ruhl Libre"';
/** Keep in step with `.lbl` in styles.css. */
const FONT = {
  selected: `600 14px ${SANS}`,
  major: `500 13.5px ${SANS}`,
  minor: `400 13px ${SANS}`,
  city: `italic 400 14px ${SERIF}`,
  book: `500 19px ${SERIF}`,
  move: `italic 400 14px ${SERIF}`,
  'group-steel': `600 11.5px ${SANS}`,
  'group-brass': `600 11.5px ${SANS}`,
};
const TRACKING: Partial<Record<keyof typeof FONT, number>> = { 'group-steel': 1.05, 'group-brass': 1.05, selected: 0.3 };
const HE_FONT = `400 13.5px ${SANS}`;
const SUB_FONT = `500 12px ${SANS}`;
const DROP = 16;
const ANGLES = 20;

/** Where labels went last time, so that they hold still while the map is dragged. */
export type Memory = Map<string, { dx: number; dy: number; anchor: Anchor; variant: number }>;

/**
 * Greedy placement, in order of importance: right beside the marker if there is
 * room, else out in open space on a leader line, else (unless `strict`) across a line.
 */
export function placeLabels(requests: LabelRequest[], taken: Occupancy, dots: Occupancy, lines: Occupancy, memory: Memory): PlacedLabel[] {
  const placed: PlacedLabel[] = [];

  const place = (q: LabelRequest, overDots: boolean, last: boolean): boolean => {
    const track = TRACKING[q.kind] ?? 0;
    const width = (text: string) => textWidth(text, FONT[q.kind]) + text.length * track;
    const tail = q.tail ? width(` · ${q.tail}`) : 0;
    const en = width(q.en) + tail;
    const he = q.he ? textWidth(` · ${q.he}`, HE_FONT) + (track ? q.he.length * 0.4 : 0) : 0;
    const sub = q.sub ? textWidth(q.sub, SUB_FONT) : 0;
    // Both names on one line, the Hebrew beneath, or the English alone.
    const variants = [
      { w: Math.max(en + he, sub), drop: q.sub ? DROP : 0, he: q.he, stacked: false },
      ...(q.he && !q.sub && !q.tail && q.kind !== 'city' && !q.spots ? [{ w: Math.max(en, he), drop: DROP, he: q.he, stacked: true }] : []),
      ...(q.he && !q.force ? [{ w: Math.max(en, sub), drop: q.sub ? DROP : 0, he: undefined, stacked: false }] : []),
    ];
    const rise = q.kind === 'book' ? 16 : 12;
    const boxAt = ([tx, ty, anchor]: Spot, v: (typeof variants)[number]): Box => {
      const x0 = anchor === 'start' ? tx : anchor === 'end' ? tx - v.w : tx - v.w / 2;
      return [x0 - 4, ty - rise, x0 + v.w + 4, ty + 5 + v.drop];
    };
    const fits = (box: Box, overLines: boolean) => taken.free(box) && (overDots || dots.free(box)) && (overLines || lines.free(box));
    const put = (spot: Spot, variant: number, leader?: [Pt, Pt]) => {
      const v = variants[variant];
      const box = boxAt(spot, v);
      taken.add(box);
      if (leader) lines.addLine(...leader);
      memory.set(q.id, { dx: spot[0] - q.x, dy: spot[1] - q.y, anchor: spot[2], variant });
      placed.push({ ...q, he: v.he, stacked: v.stacked, tx: spot[0], ty: spot[1], anchor: spot[2], leader, box });
      return true;
    };

    const near = (v: (typeof variants)[number], overLines: boolean): Spot | undefined => {
      const { drop } = v;
      const gap = q.r + 6;
      const spots: Spot[] = q.spots ?? [
        [q.x + gap, q.y + 4.5 - drop / 2, 'start'],
        [q.x - gap, q.y + 4.5 - drop / 2, 'end'],
        [q.x, q.y - gap - 2 - drop, 'middle'],
        [q.x, q.y + gap + 10, 'middle'],
        [q.x + gap - 2, q.y - 9 - drop, 'start'],
        [q.x + gap - 2, q.y + 18, 'start'],
        [q.x - gap + 2, q.y - 9 - drop, 'end'],
        [q.x - gap + 2, q.y + 18, 'end'],
      ];
      // A selected place reads best beneath its ring, where lines rarely run.
      if (!q.spots && (q.kind === 'selected' || q.kind === 'book')) spots.unshift(...spots.splice(3, 1));
      if (!q.spots && q.away !== undefined && q.kind === 'move') {
        const lean = ([x, y]: Spot) => Math.cos(Math.atan2(y - 4 - q.y, x - q.x) - q.away!);
        spots.sort((a, b) => lean(b) - lean(a));
      }
      return spots.find((s) => fits(boxAt(s, v), overLines));
    };

    /** The hairline from the marker's edge to the nearest point of the text. */
    const leaderTo = ([x0, y0, x1, y1]: Box): [Pt, Pt] => {
      const end: Pt = [Math.max(x0 + 2, Math.min(q.x, x1 - 2)), Math.max(y0 + 2, Math.min(q.y, y1 - 2))];
      const d = Math.hypot(end[0] - q.x, end[1] - q.y) || 1;
      return [[q.x + ((end[0] - q.x) * (q.r + 1.5)) / d, q.y + ((end[1] - q.y) * (q.r + 1.5)) / d], end];
    };
    /** Null if the leader would run through a name or a marker; else how many lines it crosses. */
    const crossings = ([[ax, ay], [bx, by]]: [Pt, Pt]): number | null => {
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
      let hits = 0;
      let out = false; // small circles may sit inside large ones: start counting once clear of them
      for (let i = 1; i < n; i++) {
        const [x, y] = [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n];
        const p: Box = [x - 1, y - 1, x + 1, y + 1];
        if (taken.free(p)) out = true;
        else if (out) return null;
        if (!lines.free(p)) hits++;
      }
      return out || n < 3 ? hits : null;
    };
    const displaced = (v: (typeof variants)[number]): { spot: Spot; leader: [Pt, Pt] } | null => {
      let best: { spot: Spot; leader: [Pt, Pt] } | null = null;
      let least = Infinity;
      for (let d = q.r + 18; d <= q.reach! && d < least; d += 12)
        for (let i = 0; i < ANGLES; i++) {
          const a = (2 * Math.PI * i) / ANGLES;
          const lean = q.away === undefined ? 0 : 16 * (1 - Math.cos(a - q.away));
          if (d + lean >= least) continue;
          const cos = Math.cos(a);
          const spot: Spot = [q.x + d * cos, q.y + d * Math.sin(a) + 4.5 - v.drop / 2, cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle'];
          const box = boxAt(spot, v);
          if (!fits(box, false)) continue;
          const leader = leaderTo(box);
          const hits = crossings(leader);
          if (hits === null || d + lean + hits * 12 >= least) continue;
          least = d + lean + hits * 12;
          best = { spot, leader };
        }
      return best;
    };

    const before = memory.get(q.id);
    if (before && variants[before.variant]) {
      const spot: Spot = [q.x + before.dx, q.y + before.dy, before.anchor];
      const box = boxAt(spot, variants[before.variant]);
      if (fits(box, false)) {
        const leader = leaderTo(box);
        const far = !q.spots && Math.hypot(leader[1][0] - q.x, leader[1][1] - q.y) > q.r + 11;
        if (!far || crossings(leader) !== null) return put(spot, before.variant, far ? leader : undefined);
      }
    }
    const full = variants.filter((v) => v.he === q.he);
    for (const group of [full, variants.filter((v) => !full.includes(v))]) {
      for (const v of group) {
        const spot = near(v, false);
        if (spot) return put(spot, variants.indexOf(v));
      }
      if (q.reach)
        for (const v of group) {
          const far = displaced(v);
          if (far) return put(far.spot, variants.indexOf(v), far.leader);
        }
    }
    if (q.strict || !last) return false;
    for (const v of variants) {
      const spot = near(v, true);
      if (spot) return put(spot, variants.indexOf(v));
    }
    return false;
  };

  const waiting: LabelRequest[] = [];
  for (const q of requests) {
    if (q.kind === 'minor') continue;
    if (place(q, q.kind !== 'major', q.kind !== 'major')) continue;
    if (!q.force) {
      waiting.push(q);
      continue;
    }
    const [tx, ty] = [q.x + q.r + 6, q.y + 4.5];
    const box: Box = [tx - 3, ty - 12, tx + textWidth(q.en, FONT[q.kind]) + 60, ty + (q.sub ? 20 : 5)];
    placed.push({ ...q, he: undefined, tx, ty, anchor: 'start', box });
    taken.add(box);
  }
  for (const q of waiting) place(q, true, true);
  for (const q of requests) if (q.kind === 'minor') place(q, false, true);
  return placed;
}
