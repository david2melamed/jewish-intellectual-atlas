import { geoConicEqualArea, geoInterpolate, line, range, type GeoStreamWrapper } from 'd3';

export type Pt = [number, number];

/**
 * One fixed projection, fitted on the 1440×698 reference sheet: conic equal-area
 * tuned to Europe, the Mediterranean and the Middle East. Screens of any size
 * look at this sheet through a View.
 */
const CENTRAL = 19;
const CONE = (Math.sin((34 * Math.PI) / 180) + Math.sin((54 * Math.PI) / 180)) / 2;
const SHEET = { x: 44, y: 30, w: 1052, h: 646 };

export const projection = geoConicEqualArea()
  .parallels([34, 54])
  .rotate([-CENTRAL, 0])
  .fitExtent(
    [
      [SHEET.x, SHEET.y],
      [SHEET.x + SHEET.w, SHEET.y + SHEET.h],
    ],
    { type: 'Polygon', coordinates: [[[-10, 27], [-10, 57], [48, 57], [48, 27], [-10, 27]]] },
  )
  .precision(0.2);

const cache = new Map<string, Pt>();
export function project(lon: number, lat: number): Pt {
  const key = `${lon},${lat}`;
  let p = cache.get(key);
  if (!p) cache.set(key, (p = projection([lon, lat]) as Pt));
  return p;
}

/** Projection that drops vertices closer than `tol` px, to keep path strings light. */
export const simplified = (tol: number): GeoStreamWrapper => ({
  stream(out) {
    let kept: Pt | null = null;
    let skipped: Pt | null = null;
    return projection.stream({
      point(x, y) {
        if (kept && Math.abs(x - kept[0]) < tol && Math.abs(y - kept[1]) < tol) {
          skipped = [x, y];
          return;
        }
        kept = [x, y];
        skipped = null;
        out.point(x, y);
      },
      lineStart() {
        kept = skipped = null;
        out.lineStart();
      },
      lineEnd() {
        if (skipped) out.point(skipped[0], skipped[1]);
        kept = skipped = null;
        out.lineEnd();
      },
      polygonStart: () => out.polygonStart(),
      polygonEnd: () => out.polygonEnd(),
    });
  },
});

/** What the screen shows: sheet point `c` at the screen's center, at scale `k`. */
export interface View {
  c: Pt;
  k: number;
}
export interface Size {
  w: number;
  h: number;
}
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const smooth = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

/**
 * A conic projection fans out, so far from Europe north is no longer up (New York
 * would lean 64°). Turn the sheet back upright as the view travels away; within
 * Europe and the Middle East the angle is exactly 0.
 */
export function bearing(c: Pt): number {
  const lon = projection.invert?.(c)?.[0];
  if (lon === undefined || !Number.isFinite(lon)) return 0;
  const weight = lon < 0 ? smooth((-14 - lon) / 40) : smooth((lon - 52) / 40);
  return weight * CONE * (lon - CENTRAL);
}

export interface Camera {
  toScreen(p: Pt): Pt;
  toSheet(s: Pt): Pt;
  transform: string;
}

export function camera({ c, k }: View, { w, h }: Size): Camera {
  const deg = bearing(c);
  const a = (deg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return {
    toScreen: ([x, y]) => {
      const dx = (x - c[0]) * k;
      const dy = (y - c[1]) * k;
      return [w / 2 + dx * cos - dy * sin, h / 2 + dx * sin + dy * cos];
    },
    toSheet: ([x, y]) => {
      const dx = (x - w / 2) / k;
      const dy = (y - h / 2) / k;
      return [c[0] + dx * cos + dy * sin, c[1] - dx * sin + dy * cos];
    },
    transform: `translate(${w / 2},${h / 2}) rotate(${deg}) scale(${k}) translate(${-c[0]},${-c[1]})`,
  };
}

const LIMITS = { x: [-1500, 2400], y: [-500, 2300] };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const clampCenter = ([x, y]: Pt): Pt => [clamp(x, LIMITS.x[0], LIMITS.x[1]), clamp(y, LIMITS.y[0], LIMITS.y[1])];

/** The view that puts sheet point `p` in the middle of the area not covered by panels. */
export function viewAt(p: Pt, k: number, inset: Insets): View {
  const ox = (inset.left - inset.right) / 2;
  const oy = (inset.top - inset.bottom) / 2;
  let c = p;
  for (let i = 0; i < 4; i++) {
    const a = (bearing(c) * Math.PI) / 180;
    c = [p[0] - (ox * Math.cos(a) + oy * Math.sin(a)) / k, p[1] - (-ox * Math.sin(a) + oy * Math.cos(a)) / k];
  }
  return { c: clampCenter(c), k };
}

/** Frame the points in whichever of the open `areas` shows them largest. */
export function viewFitting(points: Pt[], focus: Pt, kRange: Pt, size: Size, areas: Insets[], pad?: Pt): View {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [px, py] = size.w < 768 || !pad ? [Math.min(70, size.w * 0.09), Math.min(70, size.w * 0.09)] : pad;
  let best = areas[0];
  let k = 0;
  for (const inset of areas) {
    const fw = Math.max(60, size.w - inset.left - inset.right - 2 * px);
    const fh = Math.max(60, size.h - inset.top - inset.bottom - 2 * py);
    const scale = Math.min(fw / Math.max(1, x1 - x0), fh / Math.max(1, y1 - y0));
    if (scale > k * 1.05) [best, k] = [inset, scale];
  }
  return k < kRange[0]
    ? viewAt(focus, kRange[0], best)
    : viewAt([(x0 + x1) / 2, (y0 + y1) / 2], Math.min(k, kRange[1]), best);
}

export function homeView(size: Size): View {
  if (size.w < 768) {
    return viewAt(project(15, 43), 0.62, { top: 0, right: 0, left: 0, bottom: size.h * 0.4 });
  }
  const inset = { top: 30, right: 368, bottom: 22, left: 44 };
  const k = Math.min((size.w - inset.left - inset.right) / SHEET.w, (size.h - inset.top - inset.bottom) / SHEET.h);
  return viewAt([SHEET.x + SHEET.w / 2, SHEET.y + SHEET.h / 2], k, inset);
}

const arcs = new Map<string, Pt[]>();
/** Great-circle route between two places, bowed slightly so opposite routes separate. */
export function arcPoints(a: Pt, b: Pt, bow = 0.09): Pt[] {
  const key = `${a}|${b}|${bow}`;
  let pts = arcs.get(key);
  if (!pts) {
    const at = geoInterpolate(a, b);
    const p0 = project(...a);
    const p1 = project(...b);
    const [nx, ny] = [(p1[1] - p0[1]) * bow, (p0[0] - p1[0]) * bow];
    pts = range(0, 41).map((i): Pt => {
      const t = i / 40;
      const [x, y] = projection(at(t)) as Pt;
      const lift = Math.sin(Math.PI * t);
      return [x + nx * lift, y + ny * lift];
    });
    arcs.set(key, pts);
  }
  return pts;
}

export const toPath = line();

/** Shorten a polyline by a pixel distance at each end; empty if nothing is left. */
export function trimLine(pts: Pt[], start: number, end: number): Pt[] {
  const cut = (input: Pt[], d: number): Pt[] => {
    let acc = 0;
    for (let i = 1; i < input.length; i++) {
      const seg = Math.hypot(input[i][0] - input[i - 1][0], input[i][1] - input[i - 1][1]);
      if (acc + seg > d) {
        const t = (d - acc) / seg;
        const p = input[i - 1];
        return [[p[0] + (input[i][0] - p[0]) * t, p[1] + (input[i][1] - p[1]) * t], ...input.slice(i)];
      }
      acc += seg;
    }
    return [];
  };
  const out = cut(cut(pts, start).reverse(), end).reverse();
  return out.length > 1 ? out : [];
}

/** Distance from a point to a polyline. */
export function distanceTo(pts: Pt[], [x, y]: Pt): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [dx, dy] = [pts[i][0] - ax, pts[i][1] - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return best;
}
