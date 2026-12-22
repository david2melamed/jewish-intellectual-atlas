import { useEffect, useImperativeHandle, useRef, type ReactNode, type Ref } from 'react';
import {
  easeCubicInOut,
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
import {
  camera,
  clampCenter,
  distanceTo,
  homeView,
  project,
  projection,
  simplified,
  toPath,
  trimLine,
  viewAt,
  viewFitting,
  type Insets,
  type Pt,
  type Size,
  type View,
} from '../lib/geo';
import { Occupancy, placeLabels, resetTextMetrics, type Box, type Memory, type PlacedLabel } from '../lib/labels';
import { buildScene, type Arc, type Focus, type Mark, type SceneInput, type Target, type TipRun } from '../lib/scene';

export interface MapHandle {
  flyTo(lon: number, lat: number, scale?: number): void;
  /** Frame a set of [lon, lat] points clear of every panel, falling back to `focus` if they are too far apart. */
  fit(points: Pt[], focus: Pt, scaleRange?: Pt, pad?: Pt): void;
  /** Frame the points, but only if one of them is out of sight. */
  ensure(points: Pt[], scaleRange: Pt): void;
  home(): void;
  zoomBy(factor: number): void;
  scale(): number;
}

interface Props extends SceneInput {
  ref: Ref<MapHandle>;
  /** What the card covers. The headline and legend are measured on the page. */
  insets: Insets;
  /** Null is empty map. */
  onPick(target: Target | null): void;
  /** The city pointed at in Commentaries mode. */
  onHover(focus: Focus | null): void;
  /** The legend, stacked above the controls. */
  children: ReactNode;
}

const K_MIN = 0.3;
const K_MAX = 40;
const DETAIL_ZOOM = 2;
/** Width of the invisible band around each line that answers to the pointer. */
const HIT = 14;
/** The thin rings drawn around what the map is about. */
const RINGS: Partial<Record<Mark['style'], number[]>> = { selected: [9.5, 13.5], book: [11, 16] };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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

/** As in a printed atlas. Each may slide to one of its other anchors when names or circles are in the way. */
const REGIONS: { name: string; at: Pt[]; from?: number; to?: number }[] = [
  { name: 'Poland', at: [[19.2, 52.3], [18.6, 53.4], [20.2, 51.3], [18, 51.6]], from: 0.55, to: 7 },
  { name: 'Lithuania', at: [[23.6, 55.6], [23.4, 56.4], [22.8, 55], [26, 56]], from: 0.55, to: 7 },
  { name: 'Germany', at: [[10.2, 51.3], [10.2, 52.4], [10.6, 50.6], [11, 53.4], [10.5, 48.4]], from: 0.55, to: 7 },
  { name: 'France', at: [[2.3, 46.6], [1.6, 47.4], [1.4, 45.4], [0.6, 46]], from: 0.55, to: 7 },
  { name: 'Spain', at: [[-4, 40.2], [-4.6, 41.2], [-3.8, 38.9], [-5, 42.2]], from: 0.55, to: 7 },
  { name: 'Italy', at: [[13.2, 42.6], [14.6, 41.4], [11.2, 44.2], [16, 40.4]], from: 0.75, to: 7 },
  { name: 'North Africa', at: [[4, 31.8], [8, 30.6], [0, 30.6], [14, 29.6]], to: 5 },
  { name: 'Middle East', at: [[41.5, 32], [42.5, 30.6], [40.5, 34], [44, 28.5], [39.6, 36]], to: 5 },
  { name: 'North America', at: [[-98, 41], [-98, 46], [-92, 36], [-84, 47], [-86, 33]], to: 6 },
];

/** How long a selected city's migration lines take to draw themselves. */
const DRAW_MS = 800;

type PlacedArc = Arc & { line: Pt[] };
type Hot = { kind: 'mark'; item: Mark } | { kind: 'arc'; item: PlacedArc };
const isolate = (he: string) => `\u2067${he}\u2069`;

type Layer = Selection<SVGGElement, unknown, null, undefined>;
interface LandPath {
  node: SVGPathElement;
  box: [Pt, Pt];
  shown: boolean;
}

/**
 * The basemap is static SVG moved by one transform. Everything on top of it
 * (arcs, dots, labels) is laid out in screen pixels on each frame, which keeps
 * lines hairline-thin and text one size at every zoom level.
 */
export default function AtlasMap({ ref, insets, onPick, onHover, children, ...input }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLDivElement>(null);
  const latest = useRef({ input, insets, onPick, onHover });
  latest.current = { input, insets, onPick, onHover };
  const engine = useRef<(MapHandle & { draw(): void; measure(): void }) | null>(null);

  useImperativeHandle(ref, () => ({
    flyTo: (...a) => engine.current?.flyTo(...a),
    fit: (...a) => engine.current?.fit(...a),
    ensure: (...a) => engine.current?.ensure(...a),
    home: () => engine.current?.home(),
    zoomBy: (f) => engine.current?.zoomBy(f),
    scale: () => engine.current?.scale() ?? 1,
  }));

  const { world } = input.atlas;
  useEffect(() => {
    const host = wrap.current!;
    const svgNode = svgRef.current!;
    const tip = tipRef.current!;
    const svg = select(svgNode);
    const size: Size = { w: host.clientWidth, h: host.clientHeight };
    let view: View = homeView(size);
    let moved = false;
    let marks: Mark[] = [];
    let arcs: PlacedArc[] = [];
    let hot: Hot | null = null;
    /** Where the tooltip was last asked to go. */
    let tipAt: [x: number, y: number, clear: number, line?: Pt[]] = [0, 0, 0];

    // ---- basemap -------------------------------------------------------
    svg.selectAll(':scope > g').remove();
    const base = svg.append('g');
    const graticule = base
      .append('path')
      .attr('class', 'graticule')
      .attr('d', geoPath(projection)(geoGraticule().step([10, 10]).extent([[-170, -50], [150, 80]])()));

    const addBase = (tolerance: number) => {
      const path = geoPath(simplified(tolerance)).digits(tolerance < 0.2 ? 2 : 1);
      const g = base.append('g');
      const paths: LandPath[] = [];
      for (const [cls, features] of [
        ['land', world.countries.features],
        ['lake', world.lakes.features],
        ['border', world.borders.features],
      ] as const) {
        const layer = g.append('g').attr('class', cls);
        for (const f of features) {
          const d = path(f);
          const box = path.bounds(f) as [Pt, Pt];
          if (!d || box[0][1] > 2600) continue; // skip Antarctica
          paths.push({ node: layer.append('path').attr('d', d).node()!, box, shown: true });
        }
      }
      return { g, paths };
    };
    const coarse = addBase(0.6);
    let fine: ReturnType<typeof addBase> | null = null;

    const drawBase = (transform: string) => {
      base.attr('transform', transform);
      const px = 1 / view.k;
      base.style('--px', String(px));
      graticule.attr('stroke-width', 0.5 * px);
      if (view.k > DETAIL_ZOOM) fine ??= addBase(0.04);
      const useFine = view.k > DETAIL_ZOOM && fine !== null;
      coarse.g.attr('display', useFine ? 'none' : null);
      fine?.g.attr('display', useFine ? null : 'none');
      const reach = Math.hypot(size.w, size.h) / 2 / view.k;
      const [cx, cy] = view.c;
      for (const p of (useFine ? fine! : coarse).paths) {
        const [[x0, y0], [x1, y1]] = p.box;
        const show = x1 > cx - reach && x0 < cx + reach && y1 > cy - reach && y0 < cy + reach;
        if (show !== p.shown) {
          p.node.style.display = show ? '' : 'none';
          p.shown = show;
        }
      }
    };

    // ---- overlay -------------------------------------------------------
    const seaLayer: Layer = svg.append('g');
    const regionLayer: Layer = svg.append('g');
    // Lines and circles thin out where they pass behind the headline.
    const veiled: Layer = svg.append('g').attr('mask', 'url(#veil)');
    const arcLayer: Layer = veiled.append('g').attr('fill', 'none');
    const hitLayer: Layer = veiled.append('g').attr('fill', 'none');
    const dotLayer: Layer = veiled.append('g');
    const countLayer: Layer = veiled.append('g');
    const leaderLayer: Layer = svg.append('g');
    const labelLayer: Layer = svg.append('g');
    /** Label positions are kept while the zoom level and the subject stay the same. */
    let memory: Memory = new Map();
    let memoryKey = '';
    let placed: PlacedLabel[] = [];
    /** A newly selected city's lines wait for the camera, draw once, and stay. */
    const reveal = { id: null as string | null, phase: 'done' as 'wait' | 'draw' | 'done', timer: 0 };

    let flight: Timer | null = null;
    const draw = () => {
      const { input: scenario, insets: inset } = latest.current;
      const cam = camera(view, size);
      drawBase(cam.transform);
      const scene = buildScene(scenario, cam, view.k, size);
      marks = scene.marks;
      arcs = scene.arcs.flatMap((a) => {
        const line = trimLine(a.pts, ...a.trim);
        return line.length ? [{ ...a, line }] : [];
      });
      if (hot) {
        // The scene may have changed under a resting pointer.
        const { kind, item } = hot;
        const now = kind === 'arc' ? arcs.find((a) => a.id === item.id) : marks.find((m) => m.target.id === item.target.id);
        if (!now) clearHot();
        else {
          if (JSON.stringify(now.tip) !== JSON.stringify(item.tip)) {
            fillTip(now.tip);
            placeTip(...tipAt);
          }
          hot = { kind, item: now } as Hot;
        }
      }
      const chosenCity = scenario.center?.id ?? null;
      if (chosenCity !== reveal.id) {
        clearTimeout(reveal.timer);
        reveal.id = chosenCity;
        reveal.phase = chosenCity && !calm() ? 'wait' : 'done';
      }
      if (reveal.phase === 'wait' && !flight) {
        reveal.phase = 'draw';
        reveal.timer = window.setTimeout(() => {
          reveal.phase = 'done';
          schedule();
        }, DRAW_MS + 60);
      }
      const drawing = (d: PlacedArc) => reveal.phase !== 'done' && d.weight === 'strong';
      const lit = hot?.kind === 'arc' ? hot.item.id : null;
      const weight = (d: PlacedArc) => (d.id === lit ? 'hot' : lit && ['normal', 'strong'].includes(d.weight) ? 'dim' : d.weight);
      const ink = (d: PlacedArc) => (weight(d) === 'hot' ? 'hot' : d.weight === 'on' ? 'brass' : d.color);
      arcLayer
        .selectAll<SVGPathElement, PlacedArc>('path')
        .data(arcs, (d) => d.id)
        .join('path')
        .attr('class', (d) => `arc ${d.color} ${weight(d)}${drawing(d) ? ` reveal ${reveal.phase}` : ''}`)
        .attr('d', (d) => toPath(d.line))
        .attr('pathLength', (d) => (drawing(d) ? 1 : null))
        .attr('marker-end', (d) => (drawing(d) ? null : `url(#arrow-${ink(d)})`))
        .order()
        .filter((d) => d.id === lit)
        .raise();
      hitLayer
        .selectAll<SVGPathElement, PlacedArc>('path')
        .data(arcs, (d) => d.id)
        .join('path')
        .order()
        .attr('class', 'hit')
        .attr('stroke', 'transparent')
        .attr('stroke-width', HIT)
        .attr('data-arc', (d) => d.id)
        .attr('d', (d) => toPath(d.line));

      dotLayer
        .selectAll<SVGGElement, Mark>('g')
        .data(marks, (d) => d.target.id)
        .join((enter) => {
          const g = enter.append('g');
          g.append('circle');
          return g;
        })
        .order()
        .attr('class', (d) => `dot ${d.style}`)
        .style('opacity', (d) => d.alpha)
        .attr('transform', (d) => `translate(${d.x.toFixed(2)},${d.y.toFixed(2)})`)
        .each(function (d) {
          const g = select(this);
          g.select('circle').attr('r', d.r);
          g.selectAll('.ring')
            .data(RINGS[d.style] ?? [])
            .join('circle')
            .attr('class', 'ring')
            .attr('r', (r) => r);
        });

      // Counts go inside the circles, largest first, wherever two would not run together.
      const printed = new Occupancy();
      const counts = marks
        .filter((m) => m.count !== undefined && !furniture.some(([x0, y0, x1, y1]) => m.x > x0 && m.x < x1 && m.y > y0 && m.y < y1))
        .sort((a, b) => Number(b.style === 'bubble-on') - Number(a.style === 'bubble-on') || b.count! - a.count!)
        .filter((m) => {
          const half = String(m.count).length * 3.8 + 2;
          const box: Box = [m.x - half, m.y - 7, m.x + half, m.y + 7];
          const clear = printed.free(box);
          if (clear) printed.add(box);
          return clear;
        });
      countLayer
        .selectAll<SVGTextElement, Mark>('text')
        .data(counts, (d) => d.target.id)
        .join('text')
        .attr('class', (d) => `count ${d.style}`)
        .attr('x', (d) => d.x)
        .attr('y', (d) => d.y + 4.3)
        .style('opacity', (d) => d.alpha)
        .text((d) => d.count!);

      const taken = new Occupancy();
      // Block a strip along each edge so that no name is cut off.
      taken.add([-400, 0, 3, size.h]);
      taken.add([size.w - 3, 0, size.w + 400, size.h]);
      taken.add([0, -100, size.w, 3]);
      taken.add([0, size.h - 3, size.w, size.h + 100]);
      if (inset.right && size.w >= 768) taken.add([size.w - inset.right + 8, 0, size.w + 400, size.h]);
      if (inset.bottom) taken.add([0, size.h - inset.bottom, size.w, size.h + 400]);
      for (const box of furniture) taken.add(box);
      // Minor dots are kept clear where possible, but a major name may cover them.
      const dots = new Occupancy();
      for (const m of marks) {
        if (m.alpha <= 0.1) continue;
        const r = Math.max(m.r, ...(RINGS[m.style] ?? []));
        (m.style === 'minor' ? dots : taken).add([m.x - r, m.y - r, m.x + r, m.y + r]);
      }
      const lines = new Occupancy();
      for (const a of arcs) {
        if (scenario.mode === 'centers' && a.weight === 'faint') continue;
        for (let i = 1; i < a.line.length; i++) {
          const [p, q] = [a.line[i - 1], a.line[i]];
          if (Math.max(p[0], q[0]) < 0 || Math.min(p[0], q[0]) > size.w || Math.max(p[1], q[1]) < 0 || Math.min(p[1], q[1]) > size.h) continue;
          lines.addLine(p, q);
        }
      }
      const key = [view.k, size.w, scenario.mode, scenario.lang, scenario.depth, scenario.scholar?.id, scenario.center?.id, scenario.work?.id].join();
      if (key !== memoryKey) memory = new Map();
      memoryKey = key;
      // Names wait until the camera has arrived.
      const labels = (placed = flight ? [] : placeLabels(scene.labels, taken, dots, lines, memory));
      leaderLayer
        .selectAll<SVGPathElement, PlacedLabel>('path')
        .data(labels.filter((d) => d.leader), (d) => d.id)
        .join('path')
        .attr('class', 'leader')
        .style('opacity', (d) => d.alpha ?? 1)
        .attr('d', (d) => toPath(d.leader!));
      labelLayer
        .selectAll<SVGTextElement, PlacedLabel>('text')
        .data(labels, (d) => d.id)
        .join((enter) => {
          const t = enter.append('text').attr('direction', 'ltr');
          for (const part of ['en', 'he', 'tail', 'under']) t.append('tspan').attr('class', part);
          t.select('.he').attr('lang', 'he');
          return t;
        })
        .attr('class', (d) => `lbl ${d.kind}`)
        .style('opacity', (d) => d.alpha ?? 1)
        .attr('text-anchor', (d) => d.anchor)
        .attr('x', (d) => d.tx)
        .attr('y', (d) => d.ty)
        .each(function (d) {
          const t = select(this);
          t.select('.en').text(d.he && !d.stacked ? `${d.en} · ` : d.en);
          t.select('.he').text(d.he && !d.stacked ? isolate(d.he) : '');
          t.select('.tail').text(d.tail ? ` · ${d.tail}` : '');
          t.select('.under')
            .classed('he', Boolean(d.stacked))
            .attr('x', d.tx)
            .attr('dy', d.sub || d.stacked ? 16 : 0)
            .text(d.stacked ? isolate(d.he!) : (d.sub ?? ''));
        });

      const regions = REGIONS.filter((g) => view.k >= (g.from ?? 0) && view.k <= (g.to ?? K_MAX)).flatMap((g) => {
        const half = g.name.length * 7.2;
        for (const at of g.at) {
          const [x, y] = cam.toScreen(project(...at));
          const box: Box = [x - half, y - 10, x + half, y + 6];
          if (taken.free(box)) {
            taken.add(box);
            return [{ name: g.name, x, y }];
          }
        }
        return [];
      });
      regionLayer
        .selectAll<SVGTextElement, (typeof regions)[number]>('text')
        .data(regions, (d) => d.name)
        .join('text')
        .attr('class', 'region')
        .attr('x', (d) => d.x)
        .attr('y', (d) => d.y)
        .text((d) => d.name);

      const seas = SEAS.filter((s) => view.k >= (s.from ?? 0) && view.k <= (s.to ?? K_MAX))
        .map((s) => ({ ...s, at: cam.toScreen(project(...s.ll)) }))
        .filter(({ at: [x, y], name, rot, big }) => {
          const half = name.length * (big ? 5.2 : 4.4);
          const [hw, hh] = Math.abs(rot ?? 0) > 45 ? [8, half] : [half, 8];
          return taken.free([x - hw, y - hh, x + hw, y + hh]);
        });
      seaLayer
        .selectAll('text')
        .data(seas)
        .join('text')
        .attr('class', (d) => (d.big ? 'sea' : 'sea small'))
        .attr('transform', (d) => `translate(${d.at}) rotate(${d.rot ?? 0})`)
        .text((d) => d.name);
    };

    let frame = 0;
    const schedule = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          draw();
        });
    };

    // ---- camera --------------------------------------------------------
    // d3-zoom handles the gestures; each step is applied to our own view, so
    // that dragging follows the pointer even where the sheet is rotated.
    let last = zoomIdentity;
    const land = () => {
      flight?.stop();
      flight = null;
    };
    const sync = () => {
      last = new ZoomTransform(view.k, 0, 0);
      (svgNode as SVGSVGElement & { __zoom: ZoomTransform }).__zoom = last;
    };
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([K_MIN, K_MAX])
      .extent(() => [[0, 0], [size.w, size.h]])
      .on('zoom', (e: D3ZoomEvent<SVGSVGElement, unknown>) => {
        land();
        clearHot();
        moved = true;
        const t = e.transform;
        const ratio = t.k / last.k;
        const dx = t.x - last.x * ratio;
        const dy = t.y - last.y * ratio;
        last = t;
        const c = camera(view, size).toSheet([(size.w / 2 - dx) / ratio, (size.h / 2 - dy) / ratio]);
        view = { c: clampCenter(c), k: t.k };
        schedule();
      });
    svg.call(behavior);
    sync();

    const go = (target: View) => {
      svg.interrupt();
      land();
      clearHot();
      const end: View = { c: target.c, k: Math.max(K_MIN, Math.min(K_MAX, target.k)) };
      const jump = calm();
      const path = interpolateZoom([...view.c, size.w / view.k], [...end.c, size.w / end.k]);
      const duration = jump ? 0 : Math.max(350, Math.min(1500, path.duration * 0.8));
      const step = (elapsed: number) => {
        const t = duration ? Math.min(1, elapsed / duration) : 1;
        const [x, y, w] = path(easeCubicInOut(t));
        view = t === 1 ? end : { c: [x, y], k: size.w / w };
        sync();
        if (t === 1) land();
        draw();
      };
      if (jump) step(0);
      else flight = timer(step);
    };

    /** Boxes covered by the legend and the zoom controls, which labels avoid. */
    let furniture: Box[] = [];
    const boxesOf = (els: Iterable<Element>, pad: number): Box[] => {
      const o = host.getBoundingClientRect();
      return [...els].map((el) => {
        const b = el.getBoundingClientRect();
        return [b.left - o.left - pad, b.top - o.top - pad, b.right - o.left + pad, b.bottom - o.top + pad];
      });
    };
    /** Headline, book selector and the like, at the top left. */
    const leads = () => host.parentElement!.querySelectorAll('.lead [data-solid]');
    const measure = () => {
      furniture = boxesOf([...corner.current!.children, ...leads()], 8);
      const [head] = boxesOf(host.parentElement!.querySelectorAll('.headline'), 4);
      svg
        .select('#veil .cloth')
        .attr('x', head ? head[0] : 0)
        .attr('y', head ? head[1] : 0)
        .attr('width', head ? head[2] - head[0] : 0)
        .attr('height', head ? head[3] - head[1] : 0);
    };
    measure();

    /** The open parts of the map: beside the headline, or beneath it. */
    const areas = (): Insets[] => {
      const { insets: base, input: scenario } = latest.current;
      const lead = boxesOf(leads(), 0);
      if (!lead.length) return [base];
      const bottom = Math.max(...lead.map((b) => b[3])) + 8;
      if (size.w < 768) {
        const legend = corner.current!.querySelector('.legend')?.getBoundingClientRect().height ?? 0;
        return [{ ...base, top: bottom, bottom: base.bottom + legend + 8 }];
      }
      const selector = scenario.mode === 'commentaries' ? lead.slice(1) : lead;
      const beside = { ...base, left: Math.max(...(selector.length ? selector : lead).map((b) => b[2])) + 12 };
      if (scenario.mode === 'commentaries') return [beside];
      return [beside, { ...base, top: bottom, left: Math.max(...boxesOf(corner.current!.children, 0).map((b) => b[2])) + 12 }];
    };

    engine.current = {
      draw: schedule,
      measure,
      scale: () => view.k,
      flyTo(lon, lat, scale = Math.max(view.k, 2.6)) {
        moved = true;
        go(viewAt(project(lon, lat), scale, areas()[0]));
      },
      fit(points, focus, scaleRange = [0.8, 5], pad) {
        moved = true;
        go(viewFitting(points.map((p) => project(...p)), project(...focus), scaleRange, size, areas(), pad));
      },
      ensure(points, scaleRange) {
        const [i] = areas();
        const m = 24;
        const cam = camera(view, size);
        const seen = points.every((p) => {
          const [x, y] = cam.toScreen(project(...p));
          return x > i.left + m && y > i.top + m && x < size.w - i.right - m && y < size.h - i.bottom - m;
        });
        if (!seen) this.fit(points, points[points.length - 1], scaleRange);
      },
      home() {
        moved = false;
        go(homeView(size));
      },
      zoomBy(factor) {
        land();
        sync();
        svg.transition().duration(260).call(behavior.scaleBy, factor);
      },
    };

    // ---- picking -------------------------------------------------------
    const nearest = (e: PointerEvent | MouseEvent, slack: number): Mark | null => {
      const box = svgNode.getBoundingClientRect();
      const [x, y] = [e.clientX - box.left, e.clientY - box.top];
      let best: Mark | null = null;
      let bestD = Infinity;
      for (const m of marks) {
        const dist = Math.hypot(m.x - x, m.y - y);
        // Faded scholars answer only when pointed at exactly.
        if (dist > m.r + (m.alpha <= 0.1 ? 1 : slack)) continue;
        // Inside several circles, the smallest wins; otherwise the closest.
        const d = dist <= m.r ? m.r - 1000 : dist - m.r;
        if (d < bestD) [best, bestD] = [m, d];
      }
      return best;
    };
    /** The marker or line under the pointer. A line wins only where it is clearly closer than any marker. */
    const under = (e: PointerEvent | MouseEvent, touch: boolean): Hot | null => {
      const mark = nearest(e, touch ? 18 : 7);
      const box = svgNode.getBoundingClientRect();
      const at: Pt = [e.clientX - box.left, e.clientY - box.top];
      let arc: PlacedArc | null = null;
      let far = touch ? 14 : HIT / 2 + 0.5;
      for (const a of arcs) {
        const d = distanceTo(a.line, at);
        if (d < far) [arc, far] = [a, d];
      }
      const gap = mark ? Math.hypot(mark.x - at[0], mark.y - at[1]) - mark.r : Infinity;
      if (mark && (!arc || gap <= Math.max(2, far))) return { kind: 'mark', item: mark };
      return arc && { kind: 'arc', item: arc };
    };
    /** Tell the commentary list which city is pointed at. */
    const announce = (h: Hot | null) => {
      const { input: scenario, onHover: say } = latest.current;
      if (scenario.mode === 'commentaries') say(h ? { city: h.item.target.id, workId: null } : null);
    };
    const clearHot = () => {
      if (!hot) return;
      const wasArc = hot.kind === 'arc';
      hot = null;
      tip.hidden = true;
      svgNode.style.cursor = '';
      announce(null);
      if (wasArc) schedule();
    };
    const run = (r: TipRun) =>
      typeof r === 'string' ? r : Object.assign(document.createElement('bdi'), { textContent: r.he, lang: 'he', dir: 'rtl', className: 'he' });
    const fillTip = ({ title, notes }: Mark['tip']) => {
      const b = document.createElement('b');
      b.append(...title.map(run));
      const lines = notes.map((n) => {
        const span = document.createElement('span');
        span.append(...n.map(run));
        return span;
      });
      tip.replaceChildren(b, ...lines);
    };
    /** The panels lying over the map, which the tooltip keeps clear of. */
    let panels: Box[] = [];
    const findPanels = () => {
      panels = boxesOf([...corner.current!.children, ...host.parentElement!.querySelectorAll('.card, .credit'), ...leads()], 0);
    };
    /** Beside the anchor, inside the map and off every panel, wherever it hides least of the lit line. */
    const placeTip = (ax: number, ay: number, clear: number, line: Pt[] = []) => {
      tipAt = [ax, ay, clear, line];
      const [w, h] = [tip.offsetWidth, tip.offsetHeight];
      const gap = 8;
      const end = line[line.length - 1];
      const [xs, ys] = [[ax + 12, ax - 12 - w], [ay - clear - h - 8, ay + clear + 12]];
      let best: Pt = [gap, gap];
      let least = Infinity;
      // The usual places come first, then those flush with the side of a panel.
      for (const y0 of [...ys, ...panels.flatMap(([, t, , b]) => [t - gap - h, b + gap])])
        for (const x0 of [...xs, ...panels.flatMap(([l, , r]) => [l - gap - w, r + gap])]) {
          const x = Math.max(gap, Math.min(x0, size.w - w - gap));
          const y = Math.max(gap, Math.min(y0, size.h - h - gap));
          const covers = ([px, py]: Pt, m = 4) => px > x - m && px < x + w + m && py > y - m && py < y + h + m;
          const blocked = panels.filter(([l, t, r, b]) => x < r && x + w > l && y < b && y + h > t).length;
          const stray = Math.min(...xs.map((v) => Math.abs(x - v))) + Math.min(...ys.map((v) => Math.abs(y - v)));
          // Better not to hide the names that matter most, either.
          const hides = placed.filter((l) => (l.kind === 'book' || l.kind === 'selected') && x < l.box[2] && x + w > l.box[0] && y < l.box[3] && y + h > l.box[1]).length;
          const cost = 250 * hides + stray + 10 * line.filter((p) => covers(p)).length + (end && covers(end, 16) ? 100 : 0) + (covers([ax, ay], 0) ? 500 : 0) + 1e5 * blocked;
          if (cost < least) [best, least] = [[x, y], cost];
        }
      tip.style.transform = `translate(${Math.round(best[0])}px,${Math.round(best[1])}px)`;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.buttons) return clearHot();
      const next = under(e, false);
      if (!next) return clearHot();
      const same = hot?.kind === next.kind && hot.item.target.id === next.item.target.id && (next.kind === 'mark' || (hot.item as PlacedArc).id === next.item.id);
      if (!same) {
        hot = next;
        svgNode.style.cursor = 'pointer';
        fillTip(next.item.tip);
        tip.hidden = false;
        findPanels();
        announce(next);
        schedule();
      }
      if (next.kind === 'mark') placeTip(next.item.x, next.item.y, next.item.r);
      else {
        const box = svgNode.getBoundingClientRect();
        placeTip(e.clientX - box.left, e.clientY - box.top, 4, next.item.line);
      }
    };
    let coarsePointer = false;
    const onDown = (e: PointerEvent) => (coarsePointer = e.pointerType !== 'mouse');
    const onClick = (e: MouseEvent) => {
      // With a mouse, what is lit is what gets picked. (Click coordinates are rounded, so asking again could differ.)
      const h = coarsePointer ? under(e, true) : (hot ?? under(e, false));
      if (h?.item.target.kind !== 'city') clearHot();
      latest.current.onPick(h && h.item.target);
    };
    svgNode.addEventListener('pointerdown', onDown);
    svgNode.addEventListener('pointermove', onMove);
    svgNode.addEventListener('pointerleave', clearHot);
    svgNode.addEventListener('click', onClick);

    const observer = new ResizeObserver(() => {
      if (size.w === host.clientWidth && size.h === host.clientHeight) return;
      size.w = host.clientWidth;
      size.h = host.clientHeight;
      measure();
      if (!moved) {
        view = homeView(size);
        sync();
      }
      schedule();
    });
    observer.observe(host);

    let alive = true;
    draw();
    document.fonts.ready.then(() => {
      if (!alive) return;
      resetTextMetrics();
      measure();
      schedule();
    });
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      clearTimeout(reveal.timer);
      land();
      observer.disconnect();
      svg.interrupt().on('.zoom', null);
      svgNode.removeEventListener('pointerdown', onDown);
      svgNode.removeEventListener('pointermove', onMove);
      svgNode.removeEventListener('pointerleave', clearHot);
      svgNode.removeEventListener('click', onClick);
      engine.current = null;
    };
  }, [world]);

  useEffect(() => {
    engine.current?.measure();
    engine.current?.draw();
  });

  return (
    <div className="map" ref={wrap}>
      <svg ref={svgRef} role="img" aria-label="Map of Jewish scholarship. Use the search box to find any scholar, work or city.">
        <defs>
          <filter id="soften" x="-20%" y="-40%" width="140%" height="180%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
          <mask id="veil" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            <rect width="100%" height="100%" fill="#fff" />
            <rect className="cloth" fill="#000" fillOpacity="0.88" filter="url(#soften)" />
          </mask>
          {['brass', 'steel', 'hot'].map((ink) => (
            <marker key={ink} id={`arrow-${ink}`} className={`arrowhead ${ink}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
              <path d="M0.5,0.8 L7.2,4 L0.5,7.2" />
            </marker>
          ))}
        </defs>
      </svg>
      <div className="tip" ref={tipRef} hidden />
      <div className="corner" ref={corner}>
        {children}
      <div className="map-controls">
        <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => engine.current?.zoomBy(1.7)}>
          +
        </button>
        <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => engine.current?.zoomBy(1 / 1.7)}>
          −
        </button>
        <button type="button" className="reset" title="Return to the starting view" onClick={() => engine.current?.home()}>
          Reset map
        </button>
      </div>
      </div>
    </div>
  );
}
