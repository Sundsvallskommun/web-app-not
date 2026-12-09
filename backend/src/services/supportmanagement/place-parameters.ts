import { PLACE_FIELDS, PLACE_PARAMETER_GROUP, PLACE_PARAMETER_KEYS, PLACE_PARAMETERS, PlaceField } from '@/config/places';
import { Parameter } from '@/data-contracts/supportmanagement/data-contracts';
import { SupportPlace } from '@/responses/supportmanagement/support-place.response';

type PlaceParameter = Required<Pick<Parameter, 'key' | 'displayName' | 'group' | 'values'>>;

export const isPlaceParameter = (parameter: Pick<Parameter, 'key'>): boolean => PLACE_PARAMETER_KEYS.has(parameter.key);

const coordinateOrUndefined = (value: string | undefined): number | undefined => {
  const coordinate = value ? Number(value) : Number.NaN;
  return Number.isFinite(coordinate) ? coordinate : undefined;
};

/**
 * The errand's places, read from its parameters by key alone - Draken writes them without a group. A position
 * that has neither a property designation nor both coordinates is no place, and is left out.
 */
export const placesFromParameters = (parameters: Parameter[]): SupportPlace[] => {
  const valuesOf = (field: PlaceField): string[] => parameters.find(parameter => parameter.key === PLACE_PARAMETERS[field].key)?.values ?? [];
  const values = Object.fromEntries(PLACE_FIELDS.map(field => [field, valuesOf(field)])) as Record<PlaceField, string[]>;
  const count = Math.max(0, ...PLACE_FIELDS.map(field => values[field].length));

  return Array.from({ length: count }, (_, index): SupportPlace => {
    const lat = coordinateOrUndefined(values.lat[index]);
    const lon = coordinateOrUndefined(values.lon[index]);
    const hasCoordinates = lat !== undefined && lon !== undefined;
    // '' marks a place without that value, so only non-empty texts are taken.
    const text = (field: 'propertyDesignation' | 'street' | 'districtName') => (values[field][index] ? { [field]: values[field][index] } : {});
    return {
      ...text('propertyDesignation'),
      ...text('street'),
      ...text('districtName'),
      ...(hasCoordinates && { lat, lon }),
    };
  }).filter(place => place.propertyDesignation !== undefined || place.lat !== undefined);
};

const toValue = (value: string | number | undefined): string => (value === undefined ? '' : String(value));

/** One parameter per place field, every one with a value for every place, so the positions line up. */
export const placeParameters = (places: SupportPlace[]): PlaceParameter[] =>
  PLACE_FIELDS.map(field => ({
    ...PLACE_PARAMETERS[field],
    group: PLACE_PARAMETER_GROUP,
    values: places.map(place => toValue(place[field])),
  }));
