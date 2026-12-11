import type { PolygonCoordinates } from './origo.types';

/** Narrows an untyped JSON value to an object whose members can be read. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Collects every polygon from a GeoJSON FeatureCollection, flattening MultiPolygons. */
export const extractPolygons = (geojson: unknown): PolygonCoordinates[] => {
  if (!isRecord(geojson) || !Array.isArray(geojson.features)) return [];

  const polygons: PolygonCoordinates[] = [];
  for (const feature of geojson.features as unknown[]) {
    if (!isRecord(feature) || !isRecord(feature.geometry)) continue;
    const { type, coordinates } = feature.geometry;
    if (!Array.isArray(coordinates)) continue;

    if (type === 'Polygon') {
      polygons.push(coordinates as PolygonCoordinates);
    } else if (type === 'MultiPolygon') {
      polygons.push(...(coordinates as PolygonCoordinates[]));
    }
  }
  return polygons;
};
