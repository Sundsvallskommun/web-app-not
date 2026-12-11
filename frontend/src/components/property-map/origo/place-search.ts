import { extractPolygons, isRecord } from './geojson';
import type { MapCoordinate, PolygonCoordinates } from './origo.types';
import { MUNICIPALITY_NAME, PLACE_SEARCH, PROJECTION } from './origo-config';

type SearchHitKind = 'property' | 'address' | 'place';

/** A search hit, in the map projection. */
export interface SearchHit {
  kind: SearchHitKind;
  /** Unique among the hits of one search. */
  key: string;
  label: string;
  coordinate: MapCoordinate;
  /** Lantmäteriet's id of the property: the property itself, or the one an address lies on. */
  propertyId?: string;
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const asCoordinate = (value: unknown): MapCoordinate | null => {
  if (!Array.isArray(value)) return null;
  const [x, y] = value as unknown[];
  return isFiniteNumber(x) && isFiniteNumber(y) ? [x, y] : null;
};

/** `registerenheter`: GeoJSON features with a one-point MultiPoint-like `[[x, y]]` geometry. */
export const parseProperties = (data: unknown): SearchHit[] => {
  if (!Array.isArray(data)) return [];
  return data.flatMap((feature: unknown): SearchHit[] => {
    if (!isRecord(feature) || !isRecord(feature.properties) || !isRecord(feature.geometry)) return [];
    const { name, objid } = feature.properties;
    const coordinates = feature.geometry.coordinates;
    const coordinate = asCoordinate(Array.isArray(coordinates) ? coordinates[0] : undefined);
    if (typeof name !== 'string' || typeof objid !== 'string' || !coordinate) return [];
    return [{ kind: 'property', key: `property-${objid}`, label: name, coordinate, propertyId: objid }];
  });
};

/** `addresses`: rows of `[id, "Storgatan 10, Sundsvall", x, y, property id]`. */
export const parseAddresses = (data: unknown): SearchHit[] => {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row: unknown): SearchHit[] => {
    if (!Array.isArray(row)) return [];
    const [id, label, x, y, propertyId] = row as unknown[];
    const coordinate = asCoordinate([x, y]);
    if (typeof id !== 'string' || typeof label !== 'string' || !coordinate) return [];
    return [
      {
        kind: 'address',
        key: `address-${id}`,
        label,
        coordinate,
        ...(typeof propertyId === 'string' ? { propertyId } : {}),
      },
    ];
  });
};

/** `placenames`: GeoJSON points, but with the coordinates north first: `[y, x]`. */
export const parsePlaces = (data: unknown): SearchHit[] => {
  if (!Array.isArray(data)) return [];
  return data.flatMap((feature: unknown): SearchHit[] => {
    if (!isRecord(feature) || !isRecord(feature.properties) || !isRecord(feature.geometry)) return [];
    const { id, name } = feature.properties;
    const northEast = asCoordinate(feature.geometry.coordinates);
    if ((typeof id !== 'string' && typeof id !== 'number') || typeof name !== 'string' || !northEast) return [];
    const [north, east] = northEast;
    return [{ kind: 'place', key: `place-${id}`, label: name, coordinate: [east, north] }];
  });
};

/** Natural order, so "Storgatan 2" comes before "Storgatan 10". */
const byLabel = (a: SearchHit, b: SearchHit) => a.label.localeCompare(b.label, 'sv', { numeric: true });

const searchUrl = (path: string, params: Record<string, string>) =>
  `${PLACE_SEARCH.url}/${path}?${new URLSearchParams({ lmuser: PLACE_SEARCH.user, srid: PROJECTION.code.replace('EPSG:', ''), ...params }).toString()}`;

const fetchJson = async (url: string, signal?: AbortSignal): Promise<unknown> => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response.json();
};

/** A designation as Lantmäteriet names the property, with the municipality: it may have been saved without. */
export const withMunicipality = (designation: string) => {
  const upper = designation.trim().toUpperCase();
  return upper.startsWith(`${MUNICIPALITY_NAME} `) ? upper : `${MUNICIPALITY_NAME} ${upper}`;
};

/** Lantmäteriet's id of the property with exactly this designation; null when there is none. */
export const findPropertyId = async (designation: string, signal?: AbortSignal): Promise<string | null> => {
  const name = withMunicipality(designation);
  const hits = parseProperties(await fetchJson(searchUrl('registerenheter', { q: name }), signal));
  return hits.find(({ label }) => label === name)?.propertyId ?? null;
};

/**
 * Searches properties, addresses and place names in the municipality, each kind sorted by name. A kind whose search
 * fails is left out; only when all three fail does this reject.
 */
export const searchPlaces = async (text: string, signal?: AbortSignal): Promise<SearchHit[]> => {
  const q = text.trim();
  const searches: [string, (data: unknown) => SearchHit[]][] = [
    // Property search goes by designation, which starts with the municipality: "SUNDSVALL GRANLO 1:53".
    [searchUrl('registerenheter', { q: `${MUNICIPALITY_NAME} ${q}` }), parseProperties],
    [searchUrl('addresses', { municipalityCodes: PLACE_SEARCH.municipalityCode, q }), parseAddresses],
    [searchUrl('placenames', { kommunkod: PLACE_SEARCH.municipalityCode, q }), parsePlaces],
  ];

  const results = await Promise.allSettled(
    searches.map(async ([url, parse]) =>
      parse(await fetchJson(url, signal))
        .sort(byLabel)
        .slice(0, PLACE_SEARCH.limitPerKind)
    )
  );
  const failed = results.filter((result) => result.status === 'rejected');
  if (failed.length === results.length) throw failed[0]?.reason;
  return results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
};

/** The property's areas (a property can be several separate pieces of land), as polygon coordinates. */
export const fetchPropertyAreas = async (propertyId: string, signal?: AbortSignal): Promise<PolygonCoordinates[]> => {
  const data = await fetchJson(
    searchUrl(`registerenheter/${encodeURIComponent(propertyId)}/enhetsomraden`, {}),
    signal
  );
  return extractPolygons(data);
};
