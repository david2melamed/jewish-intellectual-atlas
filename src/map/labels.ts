import type { Pt } from './geo';
import type { Label } from './scene';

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
type Spot = [x: number, y: number, anchor: Anchor];

/** A label with its marker's position on the screen. */
export interface Request {
  label: Label;
  x: number;
  y: number;
  /** Where along its line a caption may sit. */
  along?: Pt[];
}
export interface PlacedLabel {
  id: string;
  label: Label;
  tx: number;
  ty: number;
  anchor: Anchor;
  /** A hairline back to the marker, for a name set apart from it. */
  leader?: [Pt, Pt];
}

const SANS = '"IBM Plex Sans","IBM Plex Sans Hebrew",Arial,sans-serif';
const SERIF = '"Newsreader","Frank Ruhl Libre",Georgia,serif';
/** Keep in step with `.lbl` in atlas.css. */
const FONT: Record<Label['kind'], { size: number; css: string }> = {
  selected: { size: 18, css: `600 18px ${SERIF}` },
  book: { size: 18, css: `italic 600 18px ${SERIF}` },
  person: { size: 15, css: `500 15px ${SERIF}` },
  place: { size: 12.5, css: `500 12.5px ${SANS}` },
  minor: { size: 12, css: `400 12px ${SANS}` },
  move: { size: 14, css: `italic 500 14px ${SERIF}` },
};
const HEBREW: Record<Label['kind'], { size: number; css: string }> = Object.fromEntries(
  Object.entries(FONT).map(([kind, f]) => {
    const size = Math.round(f.size * 1.06 * 10) / 10;
    const weight = /\b\d00\b/.exec(f.css)![0];
    return [kind, { size, css: `${weight} ${size}px "Frank Ruhl Libre",serif` }];
  }),
) as Record<Label['kind'], { size: number; css: string }>;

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
export const labelText = ({ name, tail }: Label) => (tail ? `${name.text} ${tail}` : name.text);

/** Kinds that may stand apart from their marker on a leader line. */
const REACH = new Set<Label['kind']>(['selected', 'book', 'person']);

/** Where labels went last time, so that they hold still while the map is dragged. */
export type Memory = Map<string, number>;

/**
 * Greedy placement in order of importance, up to `budget` names. A name goes in the
 * first free spot around its marker, clear of lines if possible, or is left out.
 */
export function placeLabels(requests: Request[], budget: number, taken: Occupancy, dots: Occupancy, lines: Occupancy, memory: Memory): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const next: Memory = new Map();
  for (const { label, x, y, along } of requests) {
    if (placed.length >= budget) break;
    const font = (label.name.he ? HEBREW : FONT)[label.kind];
    const w = textWidth(labelText(label), font.css) * 1.01;
    const gap = label.r + 5;
    const mid = y + font.size * 0.34;
    const down = y + gap + font.size * 0.85;
    const spots: Spot[] = along
      ? [10, 18, 30].flatMap((d) =>
          along.flatMap(([px, py]): Spot[] => [
            [px + d, py + 5, 'start'],
            [px - d, py + 5, 'end'],
            [px, py - d - 1, 'middle'],
            [px, py + d + 10, 'middle'],
          ]),
        )
      : [
          [x + gap, mid, 'start'],
          [x - gap, mid, 'end'],
          [x, down, 'middle'],
          [x, y - gap - 2, 'middle'],
          [x + gap - 2, mid + 11, 'start'],
          [x + gap - 2, mid - 11, 'start'],
          [x - gap + 2, mid + 11, 'end'],
          [x - gap + 2, mid - 11, 'end'],
        ];
    const boxAt = ([tx, ty, anchor]: Spot): Box => {
      const x0 = anchor === 'start' ? tx : anchor === 'end' ? tx - w : tx - w / 2;
      return [x0 - 4, ty - font.size * 1.04 - 2, x0 + w + 4, ty + font.size * 0.36 + 2];
    };
    const clear = (i: number) => {
      const box = boxAt(spots[i]);
      return taken.free(box) && dots.free(box) && lines.free(box) && (i < near || reaches(leaderTo(box)));
    };
    // Farther out, where a crowded marker leaves no room beside it.
    const near = spots.length;
    if (label.far || REACH.has(label.kind))
      for (const d of [22, 34, 48, 64, 82])
        for (let i = 0; i < 12; i++) {
          const a = (Math.PI * i) / 6;
          const [cos, sin] = [Math.cos(a), Math.sin(a)];
          spots.push([x + (label.r + d) * cos, mid + (label.r + d) * sin, cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle']);
        }
    const leaderTo = ([x0, y0, x1, y1]: Box): [Pt, Pt] => {
      const end: Pt = [Math.max(x0 + 2, Math.min(x, x1 - 2)), Math.max(y0 + 3, Math.min(y, y1 - 3))];
      const d = Math.hypot(end[0] - x, end[1] - y) || 1;
      const start = Math.min(d, label.r + 1);
      return [[x + ((end[0] - x) * start) / d, y + ((end[1] - y) * start) / d], end];
    };
    /** A leader may cross lines, but not names or markers. */
    const reaches = ([[ax, ay], [bx, by]]: [Pt, Pt]) => {
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
      for (let i = 1; i < n; i++) {
        const [px, py] = [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n];
        const spot: Box = [px - 1, py - 1, px + 1, py + 1];
        // Its own dot lies at the near end.
        if (!taken.free(spot) || (i > 1 && !dots.free(spot))) return false;
      }
      return true;
    };
    const before = memory.get(label.id);
    let pick = before !== undefined && before < spots.length && clear(before) ? before : spots.findIndex((_, i) => clear(i));
    // Captions never cross a line; names may, since they carry a halo.
    if (pick < 0 && !along) pick = spots.findIndex((s, i) => i < near && taken.free(boxAt(s)) && dots.free(boxAt(s)));
    if (pick < 0 && (label.kind === 'selected' || label.kind === 'book')) pick = spots.findIndex((s) => taken.free(boxAt(s)));
    if (pick < 0) continue;
    const [tx, ty, anchor] = spots[pick];
    taken.add(boxAt(spots[pick]));
    next.set(label.id, pick);
    if (pick >= near) lines.addLine(...leaderTo(boxAt(spots[pick])));
    placed.push({ id: label.id, label, tx, ty, anchor, leader: pick >= near ? leaderTo(boxAt(spots[pick])) : undefined });
  }
  memory.clear();
  for (const [id, i] of next) memory.set(id, i);
  return placed;
}
