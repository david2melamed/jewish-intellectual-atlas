import type { Pt } from '../map/geo';
import type { CameraTarget } from '../map/AtlasMap';
import { chainOf } from '../map/scene';
import { BEATS } from '../story/beats';
import type { Atlas, AtlasCore } from '../types';
import type { AppState, Entity, Selection } from './types';

let lastEntity: { atlas: Atlas; selection: Selection; entity: Entity | null } | null = null;
/** The selection's record, or null if there is none by that ID. */
export function selectEntity(atlas: Atlas, selection: Selection | null): Entity | null {
  if (!selection) return null;
  if (lastEntity && lastEntity.atlas === atlas && lastEntity.selection === selection) return lastEntity.entity;
  const { kind, id } = selection;
  let entity: Entity | null = null;
  if (kind === 'scholar') {
    const scholar = atlas.scholarById.get(id);
    entity = scholar ? { kind, scholar } : null;
  } else if (kind === 'center') {
    const center = atlas.centerById.get(id);
    entity = center ? { kind, center } : null;
  } else {
    const work = atlas.workById.get(id);
    entity = work ? { kind, work } : null;
  }
  lastEntity = { atlas, selection, entity };
  return entity;
}

const ll = (o: { lat: number; lon: number }): Pt => [o.lon, o.lat];

export function selectCameraTarget(core: AtlasCore, atlas: Atlas | null, state: AppState, entity: Entity | null): CameraTarget | null {
  const home = { points: [], focus: [17, 42] as Pt, scale: [0.5, 4] as Pt };
  if (state.act === 'story') {
    const { beat } = state.story;
    const points = BEATS[beat].frame.map((id) => ll(core.centers.find((c) => c.id === id)!));
    return { ...home, key: `beat:${beat}`, points, focus: points[0] ?? home.focus, scale: [0.12, 4], ms: 900 };
  }
  const { selection, generation } = state.atlas;
  if (!selection) return { ...home, key: 'home', ms: 450 };
  if (!atlas || !entity) return null;
  const key = `${selection.kind}:${selection.id}:${generation}`;
  if (entity.kind === 'scholar') {
    const { scholar } = entity;
    const kin = [...chainOf(atlas, scholar).kin].filter(([, k]) => k.gen <= generation).map(([s]) => ll(s));
    return { key, points: [ll(scholar), ...kin], focus: ll(scholar), scale: [0.45, kin.length ? 5 : 3], ms: 600 };
  }
  if (entity.kind === 'center') {
    const { center } = entity;
    const linked = core.migrations
      .filter((m) => m.fromCenterId === center.id || m.toCenterId === center.id)
      .map((m) => atlas.centerById.get(m.fromCenterId === center.id ? m.toCenterId : m.fromCenterId)!)
      // Keep both ends of a migration in view, but do not cross an ocean for it.
      .filter((o) => Math.abs(o.lon - center.lon) < 50);
    return { key, points: [center, ...linked].map(ll), focus: ll(center), scale: [0.6, 3], ms: 600 };
  }
  const { work } = entity;
  // Frame the Old World's reach; the Americas are a drag away.
  const written = (atlas.commentaries[work.id] ?? []).filter((c) => c.lon > -15 && c.lon < 55);
  return { key, points: [work, ...written].map(ll), focus: ll(work), scale: [0.4, 2.5], ms: 600 };
}

