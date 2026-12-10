import type { MapLocation, PropertyRow } from '@components/property-map';
import { PropertyHit, SupportPlace } from '@data-contracts/backend/data-contracts';

/**
 * Whether the place is the property in the row. Draken, and handlers by hand, have also written designations without
 * the municipality, so both forms count.
 */
export const isPlaceOfProperty = (
  { propertyDesignation }: SupportPlace,
  { designation, fullDesignation }: PropertyRow
) => {
  const saved = propertyDesignation?.trim().toUpperCase();
  return saved === fullDesignation || saved === designation;
};

/** Six decimals of a degree, about a decimetre: as "Vald plats" and the place show them. */
const roundDegrees = (degrees: number) => Math.round(degrees * 1e6) / 1e6;

/** Whether the place is at the point, to the precision it is saved with. */
export const isPlaceAtLocation = ({ lat, lon }: SupportPlace, location: MapLocation) =>
  lat === roundDegrees(location.lat) && lon === roundDegrees(location.lon);

/**
 * The place for a property picked on the map: its designation, and its district when the property search finds it.
 * Its street is left out: estate-info gives one address of the property, while a handler picking a property on the map
 * has no particular street in mind.
 */
export const placeFromProperty = ({ fullDesignation }: PropertyRow, hits: PropertyHit[]): SupportPlace => {
  const hit = hits.find(({ designation }) => designation === fullDesignation);
  return {
    propertyDesignation: fullDesignation,
    ...(hit?.districtname ? { districtName: hit.districtname } : {}),
  };
};

/** The place for a point picked on the map, with the property it lies in when there is one. */
export const placeFromLocation = (
  { lat, lon }: MapLocation,
  property: PropertyRow | null,
  hits: PropertyHit[]
): SupportPlace => ({
  ...(property ? placeFromProperty(property, hits) : {}),
  lat: roundDegrees(lat),
  lon: roundDegrees(lon),
});
