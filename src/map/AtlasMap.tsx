import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react';
import {
  easeCubicOut,
  geoGraticule,
  geoPath,
  interpolateZoom,
  select,
  timer,
  zoom,
  zoomIdentity,
  ZoomTransform,
  type D3ZoomEvent,
  type Selection,
  type Timer,
} from 'd3';
import type { World } from '../types';
import { labelBudget, NARROW, tierOf } from './budgets';
import { camera, clampCenter, distanceTo, homeView, LINE_PAD, project, projection, simplified, toPath, viewFitting, type Insets, type Pt, type Size, type View } from './geo';
import { resetTextMetrics, type Box, type Memory, type PlacedLabel } from './labels';
import { layoutScene, type PlacedArc, type PlacedMark } from './layout';
import { selectScene, type SceneInput, type Target } from './scene';

export interface CameraTarget {
  /** The camera moves whenever this changes. */
  key: string;
  /** [lon, lat] points to frame; empty is the home view. */
  points: Pt[];
  /** Lines, in sheet coordinates, to keep on screen from end to end, however far they reach. */
  lines?: Pt[][];
  focus: Pt;
  scale: Pt;
  ms: number;
}
/** Null keeps the camera where it is. */
export type CameraRequest = CameraTarget | null;

export interface MapHandle {
  home(): void;
  zoomBy(factor: number): void;
}

interface Props {
  ref: Ref<MapHandle>;
  world: World;
  input: SceneInput;
  target: CameraRequest;
  /** What the drawer, sheet or story text covers, in pixels. */
  cover: Insets;
  /** Off during the story, when the page scrolls instead. */
  interactive: boolean;
  onPick(target: Target): void;
}

interface Engine extends MapHandle {
  update(): void;
  fly(target: CameraTarget): void;
}

const K_MIN = 0.3;
const K_MAX = 40;
const DETAIL_ZOOM = 2;
/** A new line draws itself in this many milliseconds. */
const DRAW_MS = 620;
/** Leftover scrolling from the story must not zoom the atlas. */
const SETTLE_MS = 900;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let instances = 0;

const SEAS: { name: string; ll: Pt; rot?: number; big?: boolean; from?: number; to?: number }[] = [
  { name: 'Mediterranean Sea', ll: [17.5, 34.3], rot: -4, big: true, to: 6 },
  { name: 'Atlantic Ocean', ll: [-10.2, 44.5], rot: -90, from: 0.6, to: 5 },
  { name: 'Black Sea', ll: [34.3, 43.4], from: 0.6, to: 10 },
  { name: 'North Sea', ll: [3.2, 55.6], from: 0.6, to: 6 },
  { name: 'Atlantic Ocean', ll: [-42, 38], big: true, to: 3 },
  { name: 'Adriatic Sea', ll: [15.6, 42.9], rot: 38, from: 2.2, to: 12 },
  { name: 'Aegean Sea', ll: [25.1, 38.6], from: 2.6, to: 12 },
  { name: 'Tyrrhenian Sea', ll: [12, 39.8], from: 2.2, to: 12 },
  { name: 'Baltic Sea', ll: [19.3, 56.4], from: 1.6, to: 10 },
  { name: 'Red Sea', ll: [37.6, 21.8], rot: 62, from: 0.9, to: 8 },
];
/** As in a printed atlas. Each may slide to another anchor when names are in the way. */
const REGIONS: { name: string; at: Pt[]; from?: number; to?: number }[] = [
  { name: 'Poland', at: [[19.2, 52.3], [18.6, 53.4], [20.2, 51.3], [18, 51.6]], from: 0.9, to: 7 },
  { name: 'Lithuania', at: [[23.6, 55.6], [23.4, 56.4], [22.8, 55], [26, 56]], from: 1.2, to: 7 },
  { name: 'Germany', at: [[10.2, 51.3], [10.2, 52.4], [10.6, 50.6], [11, 53.4]], from: 0.9, to: 7 },
  { name: 'France', at: [[2.3, 46.6], [1.6, 47.4], [1.4, 45.4], [0.6, 46]], from: 0.55, to: 7 },
  { name: 'Spain', at: [[-4, 40.2], [-4.6, 41.2], [-3.8, 38.9], [-5, 42.2]], from: 0.55, to: 7 },
  { name: 'Italy', at: [[13.2, 42.6], [14.6, 41.4], [11.2, 44.2], [16, 40.4]], from: 0.9, to: 7 },
  { name: 'North Africa', at: [[4, 31.8], [8, 30.6], [0, 30.6], [14, 29.6]], to: 5 },
  { name: 'Babylonia', at: [[45.6, 32.6], [43, 32.2], [46, 31]], from: 2, to: 9 },
  { name: 'North America', at: [[-98, 41], [-98, 46], [-92, 36], [-84, 47]], to: 6 },
];

type Layer = Selection<SVGGElement, unknown, null, undefined>;
type Hot = { kind: 'mark'; item: PlacedMark } | { kind: 'arc'; item: PlacedArc };

/**
 * One map serves the story and the atlas and is never remounted between them.
 * The basemap is static SVG moved by one transform; everything on top is laid out
 * in screen pixels, which keeps lines thin and text one size at every zoom level.
 * Pointer movement stays inside this engine: no React render, no scene build.
 */
export default function AtlasMap({ ref, world, input, target, cover, interactive, onPick }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const latest = useRef({ input, cover, interactive, onPick });
  latest.current = { input, cover, interactive, onPick };

  useImperativeHandle(ref, () => ({
    home: () => engine.current?.home(),
    zoomBy: (f) => engine.current?.zoomBy(f),
  }));

  useLayoutEffect(() => {
    const host = wrap.current!;
    const svgNode = svgRef.current!;
    const tip = tipRef.current!;
    const svg = select(svgNode);
    host.dataset.instance = String(++instances);

    const size: Size = { w: host.clientWidth, h: host.clientHeight };
    /** The part of the screen left open, with some air around it. */
    const open = (): Insets => {
      const { cover: c, input: scenario } = latest.current;
      if (size.w < NARROW) return scenario.story ? c : { ...c, top: 108, bottom: c.bottom || 90 };
      return scenario.story ? { top: 24, right: 24, bottom: 24, left: c.left } : { top: 84, right: c.right + 24, bottom: 72, left: 24 };
    };
    let view: View = homeView(size, open());
    let current: CameraTarget | null = null;
    /** The reader has moved the map since the last flight. */
    let moved = false;
    let marks: PlacedMark[] = [];
    let arcs: PlacedArc[] = [];
    let hot: Hot | null = null;
    let builds = 0;
    let unlocked = performance.now();

    /* ---- basemap ---- */
    svg.selectAll(':scope > g').remove();
    const base = svg.append('g');
    base
      .append('path')
      .attr('class', 'graticule')
      .attr('d', geoPath(projection)(geoGraticule().step([10, 10]).extent([[-170, -50], [150, 80]])()));
    interface Outline {
      g: Selection<SVGGElement, unknown, null, undefined>;
      shapes: { node: SVGPathElement; box: [Pt, Pt]; shown: boolean }[];
      /** Adds shapes until the time is up; true once complete. */
      build(ms: number): boolean;
    }
    const addBase = (tolerance: number): Outline => {
      const path = geoPath(simplified(tolerance)).digits(tolerance < 0.2 ? 2 : 1);
      const g = base.append('g').attr('display', 'none');
      const shapes: Outline['shapes'] = [];
      // The coast is stroked beneath the land, so that it shows only where land meets water.
      const [coast, land, lake, border] = ['coast', 'land', 'lake', 'border'].map((cls) => g.append('g').attr('class', cls));
      const queue = [
        ...world.countries.features.map((f) => ({ f, layers: [coast, land] })),
        ...world.lakes.features.map((f) => ({ f, layers: [lake] })),
        ...world.borders.features.map((f) => ({ f, layers: [border] })),
      ];
      let done = 0;
      return {
        g,
        shapes,
        build(ms) {
          const until = performance.now() + ms;
          while (done < queue.length && performance.now() < until) {
            const { f, layers } = queue[done++];
            const box = path.bounds(f) as [Pt, Pt];
            const d = box[0][1] > 2600 ? null : path(f); // skip Antarctica
            if (d) for (const layer of layers) shapes.push({ node: layer.append('path').attr('d', d).node()!, box, shown: true });
          }
          return done === queue.length;
        },
      };
    };
    const coarse = addBase(0.6);
    coarse.build(Infinity);
    /** The detailed outline is made the first time the map comes close, a few milliseconds at a time. */
    let detail: Outline | null = null;
    let fine: Outline | null = null;
    let slice = 0;
    const refine = () => {
      if (slice || fine) return;
      detail ??= addBase(0.04);
      slice = window.setTimeout(() => {
        slice = 0;
        if (!detail!.build(8)) return refine();
        fine = detail;
        // Only the basemap changes, so the scene is left alone.
        drawBase(camera(view, size).transform);
      }, 4);
    };
    const drawBase = (transform: string) => {
      base.attr('transform', transform);
      base.style('--px', String(1 / view.k));
      if (view.k > DETAIL_ZOOM) refine();
      const useFine = view.k > DETAIL_ZOOM && fine !== null;
      coarse.g.attr('display', useFine ? 'none' : null);
      fine?.g.attr('display', useFine ? null : 'none');
      const reach = Math.hypot(size.w, size.h) / 2 / view.k;
      const [cx, cy] = view.c;
      for (const s of (useFine ? fine! : coarse).shapes) {
        const [[x0, y0], [x1, y1]] = s.box;
        const show = x1 > cx - reach && x0 < cx + reach && y1 > cy - reach && y0 < cy + reach;
        if (show !== s.shown) {
          s.node.style.display = show ? '' : 'none';
          s.shown = show;
        }
      }
    };

    /* ---- overlay ---- */
    const seaLayer: Layer = svg.append('g');
    const regionLayer: Layer = svg.append('g');
    const arcLayer: Layer = svg.append('g').attr('class', 'arcs').attr('fill', 'none');
    const dotLayer: Layer = svg.append('g');
    const leaderLayer: Layer = svg.append('g');
    const labelLayer: Layer = svg.append('g');
    const memory: Memory = new Map();
    let subject: unknown = null;
    let flight: Timer | null = null;
    let furniture: Box[] = [];
    const measure = () => {
      const o = host.getBoundingClientRect();
      furniture = [...document.querySelectorAll('[data-solid]')].map((el) => {
        const b = el.getBoundingClientRect();
        return [b.left - o.left - 6, b.top - o.top - 6, b.right - o.left + 6, b.bottom - o.top + 6];
      });
    };

    const draw = () => {
      const { input: scenario, cover: insets } = latest.current;
      const cam = camera(view, size);
      drawBase(cam.transform);
      host.dataset.sceneBuilds = String(++builds);
      const scene = selectScene(scenario, tierOf(view.k));
      if (scene !== subject) memory.clear();
      subject = scene;
      const layout = layoutScene(scene, { cam, k: view.k, size, insets, furniture, memory, moving: flight !== null });
      ({ marks, arcs } = layout);

      arcLayer
        .selectAll<SVGPathElement, PlacedArc>('path:not(.gone)')
        .data(arcs, (d) => d.id)
        .join(
          (enter) => {
            const p = enter.append('path').attr('data-testid', 'map-arc').attr('data-arc-id', (d) => d.id);
            if (!calm()) {
              p.classed('drawing', true).attr('pathLength', 1);
              window.setTimeout(() => p.classed('drawing', false).attr('pathLength', null), DRAW_MS);
            }
            return p;
          },
          (update) => update,
          (exit) => {
            if (calm()) return exit.remove();
            exit.classed('gone', true).attr('data-testid', null).style('opacity', 0);
            window.setTimeout(() => exit.remove(), 360);
            return exit;
          },
        )
        .order()
        .each(function (d) {
          this.classList.add('arc', d.kind);
          this.dataset.active = String(d.active);
          this.dataset.gen = String(d.gen);
          this.setAttribute('d', toPath(d.line)!);
          this.style.setProperty('--w', String(d.width));
        });

      dotLayer
        .selectAll<SVGGElement, PlacedMark>('g')
        .data(marks, (d) => d.id)
        .join((enter) => {
          const g = enter.append('g').attr('data-testid', 'map-mark').attr('data-entity', (d) => d.id);
          g.append('circle');
          return g;
        })
        .order()
        .attr('class', (d) => `dot ${d.style}${d.era ? ` era-${d.era}` : ''}`)
        .style('opacity', (d) => d.alpha)
        .attr('transform', (d) => `translate(${d.x.toFixed(2)},${d.y.toFixed(2)})`)
        .each(function (d) {
          const g = select(this);
          g.select('circle').attr('r', d.r);
          g.selectAll('.ring').data(d.style === 'selected' || d.style === 'book' ? [d.r + 4] : []).join('circle').attr('class', 'ring').attr('r', (r) => r);
        });

      leaderLayer
        .selectAll<SVGPathElement, PlacedLabel>('path')
        .data(layout.labels.filter((d) => d.leader), (d) => d.id)
        .join('path')
        .attr('class', 'leader')
        .attr('d', (d) => toPath(d.leader!));
      labelLayer
        .selectAll<SVGTextElement, PlacedLabel>('text')
        .data(layout.labels, (d) => d.id)
        .join((enter) => enter.append('text').attr('data-testid', 'map-label').attr('data-entity', (d) => d.id))
        .attr('class', (d) => `lbl ${d.label.kind}${d.label.name.he ? ' he' : ''}`)
        .attr('lang', (d) => (d.label.name.he ? 'he' : null))
        .attr('data-lang-fallback', (d) => (d.label.name.fallback && d.label.kind !== 'move' ? 'true' : null))
        .attr('text-anchor', (d) => d.anchor)
        .attr('x', (d) => d.tx.toFixed(1))
        .attr('y', (d) => d.ty.toFixed(1))
        .text((d) => d.label.name.text);

      // Regions and seas come last and give way to everything else.
      const { taken } = layout;
      const regions = REGIONS.filter((g) => view.k >= (g.from ?? 0) && view.k <= (g.to ?? K_MAX)).flatMap((g) => {
        const half = g.name.length * 5.4;
        for (const spot of g.at) {
          const [x, y] = cam.toScreen(project(...spot));
          const box: Box = [x - half, y - 10, x + half, y + 6];
          if (taken.free(box)) {
            taken.add(box);
            return [{ name: g.name, x, y }];
          }
        }
        return [];
      });
      regionLayer.selectAll<SVGTextElement, (typeof regions)[number]>('text').data(regions, (d) => d.name).join('text').attr('class', 'region').attr('x', (d) => d.x).attr('y', (d) => d.y).text((d) => d.name);
      const seas = SEAS.filter((s) => view.k >= (s.from ?? 0) && view.k <= (s.to ?? K_MAX))
        .map((s) => ({ ...s, at: cam.toScreen(project(...s.ll)) }))
        .filter(({ at: [x, y], name, rot, big }) => {
          const half = name.length * (big ? 5 : 4.2);
          const [hw, hh] = Math.abs(rot ?? 0) > 45 ? [8, half] : [half, 9];
          return taken.free([x - hw, y - hh, x + hw, y + hh]);
        });
      seaLayer.selectAll('text').data(seas).join('text').attr('class', (d) => (d.big ? 'sea' : 'sea small')).attr('transform', (d) => `translate(${d.at}) rotate(${d.rot ?? 0})`).text((d) => d.name);

      const { dataset } = host;
      dataset.revealed = String(scenario.story?.revealed ?? '');
      dataset.visibleArcs = String(arcs.length);
      dataset.visibleLabels = String(layout.labels.length);
      dataset.labelBudget = String(labelBudget(view.k, size.w < NARROW));
      dataset.zoomTier = String(tierOf(view.k));
      dataset.camera = flight ? 'moving' : 'idle';
      if (hot) relight();
    };

    let frame = 0;
    const schedule = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
    };

    /* ---- camera ---- */
    // d3-zoom reads the gestures; each step is applied to our own view, so that
    // dragging follows the pointer even where the sheet is rotated.
    let last = zoomIdentity;
    const land = () => {
      flight?.stop();
      flight = null;
    };
    const sync = () => {
      // A flight may end farther out than the wheel goes; the first touch must not jump back in.
      behavior.scaleExtent([Math.min(K_MIN, view.k), K_MAX]);
      last = new ZoomTransform(view.k, 0, 0);
      (svgNode as SVGSVGElement & { __zoom: ZoomTransform }).__zoom = last;
    };
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([K_MIN, K_MAX])
      .extent(() => [[0, 0], [size.w, size.h]])
      .filter((e: Event & { button?: number; ctrlKey?: boolean }) => latest.current.interactive && (e.type !== 'wheel' || performance.now() > unlocked) && !e.button)
      .on('zoom', (e: D3ZoomEvent<SVGSVGElement, unknown>) => {
        land();
        cool();
        moved = true;
        const t = e.transform;
        const ratio = t.k / last.k;
        const dx = t.x - last.x * ratio;
        const dy = t.y - last.y * ratio;
        last = t;
        view = { c: clampCenter(camera(view, size).toSheet([(size.w / 2 - dx) / ratio, (size.h / 2 - dy) / ratio])), k: t.k };
        schedule();
      });
    svg.call(behavior);
    sync();

    /** Follows a change in the host's size, keeping its top left corner still. */
    const resize = (): boolean => {
      const [w, h] = [host.clientWidth, host.clientHeight];
      if (size.w === w && size.h === h) return false;
      view = { ...view, c: clampCenter(camera(view, size).toSheet([w / 2, h / 2])) };
      size.w = w;
      size.h = h;
      return true;
    };
    const viewOf = (t: CameraTarget): View =>
      t.lines?.length
        ? viewFitting([...t.points.map((p) => project(...p)), ...t.lines.flat()], project(...t.focus), t.scale, size, open(), [LINE_PAD, LINE_PAD])
        : t.points.length ? viewFitting(t.points.map((p) => project(...p)), project(...t.focus), t.scale, size, open()) : homeView(size, open());
    const go = (end: View, ms: number) => {
      svg.interrupt();
      land();
      cool();
      moved = false;
      const path = interpolateZoom([...view.c, size.w / view.k], [...end.c, size.w / end.k]);
      const finish = () => {
        view = end;
        sync();
        land();
        draw();
      };
      if (calm() || ms === 0) return finish();
      host.dataset.camera = 'moving';
      flight = timer((elapsed) => {
        const t = Math.min(1, elapsed / ms);
        if (t === 1) return finish();
        const [x, y, w] = path(easeCubicOut(t));
        view = { c: [x, y], k: size.w / w };
        sync();
        draw();
      });
    };

    engine.current = {
      update() {
        resize();
        measure();
        schedule();
      },
      fly(t) {
        // Compare the acts, not the time: the first flight into the atlas follows a scroll.
        if (current && !t.key.startsWith('beat') && current.key.startsWith('beat')) unlocked = performance.now() + SETTLE_MS;
        const first = current === null;
        current = t;
        resize();
        measure();
        go(viewOf(t), first ? 0 : t.ms);
      },
      home: () => go(homeView(size, open()), 600),
      zoomBy(factor) {
        land();
        sync();
        if (calm()) behavior.scaleBy(svg, factor);
        else svg.transition().duration(350).call(behavior.scaleBy, factor);
      },
    };

    /* ---- pointing ---- */
    const nearest = ([x, y]: Pt, slack: number): PlacedMark | null => {
      let best: PlacedMark | null = null;
      let least = Infinity;
      for (const m of marks) {
        const d = Math.hypot(m.x - x, m.y - y) - m.r;
        // Faint background dots answer only when pointed at exactly.
        const reach = m.alpha < 0.4 ? 3 : slack;
        const cost = d + (m.alpha < 0.4 ? 6 : 0);
        if (d <= reach && cost < least) [best, least] = [m, cost];
      }
      return best;
    };
    const under = (e: PointerEvent | MouseEvent, touch: boolean): Hot | null => {
      const box = svgNode.getBoundingClientRect();
      const p: Pt = [e.clientX - box.left, e.clientY - box.top];
      const mark = nearest(p, touch ? 20 : 8);
      let arc: PlacedArc | null = null;
      let far = touch ? 14 : 7;
      for (const a of arcs) {
        const d = distanceTo(a.line, p);
        if (d < far) [arc, far] = [a, d];
      }
      const gap = mark ? Math.hypot(mark.x - p[0], mark.y - p[1]) - mark.r : Infinity;
      if (mark && (!arc || gap <= Math.max(3, far))) return { kind: 'mark', item: mark };
      return arc && { kind: 'arc', item: arc };
    };
    const light = (on: boolean) => {
      if (!hot) return;
      const attr = hot.kind === 'arc' ? 'data-arc-id' : 'data-entity';
      const layer = hot.kind === 'arc' ? arcLayer : dotLayer;
      layer.select(`[${attr}="${CSS.escape(hot.item.id)}"]`).classed('hot', on);
      arcLayer.classed('pointing', on && hot.kind === 'arc');
    };
    const cool = () => {
      if (!hot) return;
      light(false);
      hot = null;
      tip.hidden = true;
      svgNode.style.cursor = '';
    };
    /** After a redraw, the thing pointed at may have gone. */
    const relight = () => {
      const { kind, item } = hot!;
      const now = kind === 'arc' ? arcs.find((a) => a.id === item.id) : marks.find((m) => m.id === item.id);
      if (now) light(true);
      else cool();
    };
    const placeTip = (x: number, y: number, clear: number) => {
      const [w, h] = [tip.offsetWidth, tip.offsetHeight];
      const left = Math.max(8, Math.min(size.w - w - 8, x - w / 2));
      const top = y - clear - h - 8 > 8 ? y - clear - h - 8 : y + clear + 10;
      tip.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.buttons || flight) return cool();
      const next = under(e, false);
      if (!next) return cool();
      if (hot?.kind !== next.kind || hot.item.id !== next.item.id) {
        cool();
        hot = next;
        light(true);
        svgNode.style.cursor = 'pointer';
        tip.textContent = next.item.tip;
        tip.hidden = false;
      }
      if (next.kind === 'mark') placeTip(next.item.x, next.item.y, next.item.r);
      else {
        const box = svgNode.getBoundingClientRect();
        placeTip(e.clientX - box.left, e.clientY - box.top, 6);
      }
    };
    let touch = false;
    const onDown = (e: PointerEvent) => (touch = e.pointerType !== 'mouse');
    const onClick = (e: MouseEvent) => {
      const h = under(e, touch);
      cool();
      if (h) latest.current.onPick(h.item.target);
    };
    svgNode.addEventListener('pointerdown', onDown);
    svgNode.addEventListener('pointermove', onMove);
    svgNode.addEventListener('pointerleave', cool);
    svgNode.addEventListener('click', onClick);

    const observer = new ResizeObserver(() => {
      if (!resize()) return;
      measure();
      // Unless the reader has moved the map, keep the same places in frame.
      if (!moved && current) go(viewOf(current), 0);
      else schedule();
    });
    observer.observe(host);

    let alive = true;
    draw();
    void document.fonts.ready.then(() => {
      if (!alive) return;
      resetTextMetrics();
      measure();
      draw();
      host.dataset.fonts = 'ready';
    });
    return () => {
      alive = false;
      clearTimeout(slice);
      cancelAnimationFrame(frame);
      land();
      observer.disconnect();
      svg.interrupt().on('.zoom', null);
      svgNode.removeEventListener('pointerdown', onDown);
      svgNode.removeEventListener('pointermove', onMove);
      svgNode.removeEventListener('pointerleave', cool);
      svgNode.removeEventListener('click', onClick);
      engine.current = null;
    };
  }, [world]);

  useEffect(() => engine.current?.update(), [input, cover]);
  const key = target?.key;
  useEffect(() => {
    if (target) engine.current?.fly(target);
    // The key stands for the whole target.
    // eslint-disable-next-line
  }, [key]);

  return (
    <div className="map" ref={wrap} data-testid="atlas-interactive" data-interactive={interactive}>
      <svg ref={svgRef} data-testid="atlas-svg" role="img" aria-label="Map of Jewish scholarship. Use the search box to find any scholar, place or book.">
        <defs>
          {['lineage', 'migration', 'commentary'].map((kind) => (
            <marker key={kind} id={`arrow-${kind}`} className={`arrowhead ${kind}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
              <path d="M1,1.2 L7,4 L1,6.8" />
            </marker>
          ))}
        </defs>
      </svg>
      <div className="tip" ref={tipRef} hidden />
    </div>
  );
}
