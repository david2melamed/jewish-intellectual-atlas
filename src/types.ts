export type Era = 'Tannaim' | 'Amoraim' | 'Geonim' | 'Rishonim' | 'Acharonim' | 'Modern';
export type Mode = 'centers' | 'scholars' | 'commentaries';
export type Tier = 1 | 2 | 3 | 4;

export interface Scholar {
  id: string;
  en: string;
  he: string;
  aliases: string[];
  era: Era;
  born: number | null;
  died: number | null;
  flourished: number;
  lat: number;
  lon: number;
  cityEn: string;
  cityHe: string;
  placeBasis: 'taught' | 'worked' | 'lived' | 'born' | 'died' | 'region';
  centerId: string | null;
  tier: Tier;
  bio: string;
  works: string[];
  sefariaUrl: string | null;
  wikiUrl: string | null;
  heWikiUrl: string | null;
}

export interface Center {
  id: string;
  en: string;
  he: string;
  lat: number;
  lon: number;
  region: string;
  peakEra: Era;
  eraCounts: Partial<Record<Era, number>>;
  totalScholars: number;
  summary: string;
  topScholarIds: string[];
  majorWorks: string[];
}

export interface Migration {
  fromCenterId: string;
  toCenterId: string;
  era: Era;
  year: number;
  label: string;
}

export interface Work {
  id: string;
  title: string;
  heTitle: string;
  category: string;
  authorId: string | null;
  authorEn: string;
  authorHe: string;
  year: number;
  cityEn: string;
  cityHe: string;
  lat: number;
  lon: number;
  sefariaUrl: string | null;
  featured: boolean;
  commentaryCount: number;
}

export interface Commentary {
  workId: string;
  title: string;
  heTitle: string;
  authorId: string | null;
  authorEn: string;
  authorHe: string;
  year: number;
  era: Era;
  cityEn: string;
  cityHe: string;
  lat: number;
  lon: number;
  sefariaUrl: string | null;
  linkCount: number;
  relationship: string;
}

export interface Edge {
  from: string;
  to: string;
  type: string;
}

export interface World {
  countries: GeoJSON.FeatureCollection;
  borders: GeoJSON.FeatureCollection;
  lakes: GeoJSON.FeatureCollection;
}

/** Names in English, in Hebrew, or both. */
export type Lang = 'en' | 'he' | 'both';

/** At most one of `era` and `year` is set; both null means "all eras". */
export interface TimeFilter {
  era: Era | null;
  year: number | null;
  /** Everything up to that time, rather than only what belongs to it. */
  upto: boolean;
}

/** All scholars who share one set of coordinates, most prominent first. */
export interface Place {
  key: string;
  lat: number;
  lon: number;
  en: string;
  he: string;
  scholars: Scholar[];
}

export interface Atlas {
  world: World;
  scholars: Scholar[];
  scholarById: Map<string, Scholar>;
  teachers: Map<string, Scholar[]>;
  students: Map<string, Scholar[]>;
  places: Place[];
  /** The 79 curated centers. */
  centers: Center[];
  /** Curated centers plus every other city, as synthesized entries. */
  centerById: Map<string, Center>;
  membersByCenter: Map<string, Scholar[]>;
  migrations: Migration[];
  works: Work[];
  workById: Map<string, Work>;
  worksByAuthor: Map<string, Work[]>;
  commentaries: Record<string, Commentary[]>;
}
