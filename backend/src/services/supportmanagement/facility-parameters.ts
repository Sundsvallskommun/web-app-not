import { FACILITY_FIELDS, FACILITY_PARAMETER_GROUP, FACILITY_PARAMETER_KEYS, FACILITY_PARAMETERS, FacilityField } from '@/config/facilities';
import { Parameter } from '@/data-contracts/supportmanagement/data-contracts';
import { SupportFacility } from '@/responses/supportmanagement/support-facility.response';

type FacilityParameter = Required<Pick<Parameter, 'key' | 'displayName' | 'group' | 'values'>>;

export const isFacilityParameter = (parameter: Pick<Parameter, 'key'>): boolean => FACILITY_PARAMETER_KEYS.has(parameter.key);

const coordinateOrUndefined = (value: string | undefined): number | undefined => {
  const coordinate = value ? Number(value) : Number.NaN;
  return Number.isFinite(coordinate) ? coordinate : undefined;
};

/**
 * The errand's facilities, read from its parameters by key alone - Draken writes them without a group. A position
 * that has neither a property designation nor both coordinates is no facility, and is left out.
 */
export const facilitiesFromParameters = (parameters: Parameter[]): SupportFacility[] => {
  const valuesOf = (field: FacilityField): string[] => parameters.find(parameter => parameter.key === FACILITY_PARAMETERS[field].key)?.values ?? [];
  const values = Object.fromEntries(FACILITY_FIELDS.map(field => [field, valuesOf(field)])) as Record<FacilityField, string[]>;
  const count = Math.max(0, ...FACILITY_FIELDS.map(field => values[field].length));

  return Array.from({ length: count }, (_, index): SupportFacility => {
    const lat = coordinateOrUndefined(values.lat[index]);
    const lon = coordinateOrUndefined(values.lon[index]);
    const hasCoordinates = lat !== undefined && lon !== undefined;
    // '' marks a facility without that value, so only non-empty texts are taken.
    const text = (field: 'propertyDesignation' | 'street' | 'districtName') => (values[field][index] ? { [field]: values[field][index] } : {});
    return {
      ...text('propertyDesignation'),
      ...text('street'),
      ...text('districtName'),
      ...(hasCoordinates && { lat, lon }),
    };
  }).filter(facility => facility.propertyDesignation !== undefined || facility.lat !== undefined);
};

const toValue = (value: string | number | undefined): string => (value === undefined ? '' : String(value));

/** One parameter per facility field, every one with a value for every facility, so the positions line up. */
export const facilityParameters = (facilities: SupportFacility[]): FacilityParameter[] =>
  FACILITY_FIELDS.map(field => ({
    ...FACILITY_PARAMETERS[field],
    group: FACILITY_PARAMETER_GROUP,
    values: facilities.map(facility => toValue(facility[field])),
  }));
