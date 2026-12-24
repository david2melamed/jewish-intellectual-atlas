import { labelBudget, MAX_MARKS, NARROW } from './budgets';
import { trimLine, type Camera, type Insets, type Pt, type Size } from './geo';
import { Occupancy, placeLabels, type Box, type Memory, type PlacedLabel, type Request } from './labels';
import type { Arc, Mark, Scene } from './scene';

export type PlacedMark = Mark & { x: number; y: number };
export type PlacedArc = Arc & { line: Pt[] };
export interface Layout {
  marks: PlacedMark[];
  arcs: PlacedArc[];
  labels: PlacedLabel[];
  /** For the sea and region names, which come last. */
  taken: Occupancy;
}

interface Frame {
  cam: Camera;
  k: number;
  size: Size;
  insets: Insets;
  /** Controls lying over the map. */
  furniture: Box[];
  memory: Memory;
  /** Names wait until the camera has arrived. */
  moving: boolean;
}

/** Projects a scene onto the screen: culling, line ends and label placement. */
export function layoutScene(scene: Scene, { cam, k, size, insets, furniture, memory, moving }: Frame): Layout {
  const place = (at: Pt, off: Pt): Pt => {
    const [x, y] = cam.toScreen(at);
    return [x + off[0], y + off[1]];
  };
  const inView = (x: number, y: number, m: number) => x > -m && y > -m && x < size.w + m && y < size.h + m;

  const marks: PlacedMark[] = [];
  for (const m of scene.marks) {
    if (k < m.from) continue;
    const [x, y] = place(m.at, m.off);
    if (inView(x, y, 20)) marks.push({ ...m, x, y });
    if (marks.length >= MAX_MARKS) break;
  }

  const arcs = scene.arcs.map((arc): PlacedArc => {
    const last = arc.pts.length - 1;
    const pts = arc.pts.map((p, i): Pt => {
      const t = i / last;
      const [x, y] = cam.toScreen(p);
      return [x + arc.a.off[0] * (1 - t) + arc.b.off[0] * t, y + arc.a.off[1] * (1 - t) + arc.b.off[1] * t];
    });
    // Neighboring towns can be closer than the clearance around their dots.
    const span = Math.hypot(pts[last][0] - pts[0][0], pts[last][1] - pts[0][1]);
    const fit = Math.min(1, (span * 0.6) / (arc.a.r + arc.b.r));
    const line = trimLine(pts, arc.a.r * fit, arc.b.r * fit);
    return { ...arc, line: line.length ? line : [pts[0], pts[last]] };
  });

  const taken = new Occupancy();
  // A strip along each edge, so that no name is cut off.
  taken.add([-400, -100, 6 + insets.left, size.h + 100]);
  taken.add([size.w - 6 - insets.right, -100, size.w + 400, size.h + 100]);
  taken.add([0, -100, size.w, 6]);
  taken.add([0, size.h - 6 - insets.bottom, size.w, size.h + 100]);
  for (const box of furniture) taken.add(box);
  if (moving) return { marks, arcs, labels: [], taken };

  const dots = new Occupancy();
  for (const m of marks) {
    const r = m.r + (m.style === 'selected' || m.style === 'book' ? 5 : 0);
    if (m.alpha > 0.4) dots.add([m.x - r, m.y - r, m.x + r, m.y + r]);
  }
  const lines = new Occupancy();
  for (const a of arcs)
    for (let i = 1; i < a.line.length; i++) {
      const [p, q] = [a.line[i - 1], a.line[i]];
      if (Math.max(p[0], q[0]) < 0 || Math.min(p[0], q[0]) > size.w || Math.max(p[1], q[1]) < 0 || Math.min(p[1], q[1]) > size.h) continue;
      lines.addLine(p, q);
    }

  const drawn = new Set(marks.map((m) => m.id));
  const requests: Request[] = [];
  for (const label of scene.labels) {
    if (k < label.from || (label.needsMark && !drawn.has(label.id))) continue;
    const [x, y] = place(label.at, label.off);
    if (label.along) {
      const seen = label.along.map(cam.toScreen).filter(([px, py]) => inView(px, py, -30));
      const spots = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].map((t) => seen[Math.round(t * (seen.length - 1))]);
      if (seen.length > 3) requests.push({ label, x, y, along: spots });
    } else if (inView(x, y, 0)) requests.push({ label, x, y });
  }
  const labels = placeLabels(requests, labelBudget(k, size.w < NARROW), taken, dots, lines, memory);
  for (const m of marks) if (m.alpha > 0.4) taken.add([m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r]);
  return { marks, arcs, labels, taken };
}

