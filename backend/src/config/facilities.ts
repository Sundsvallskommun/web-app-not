/** Group set on every facility parameter, so the parameters that make up the errand's facilities read as one. */
export const FACILITY_PARAMETER_GROUP = 'facility';

/**
 * Where each facility field is kept on the errand: one parameter per field, and the n:th value of every one of them
 * belongs to the n:th facility, with '' where that facility has no value. The keys and display names of the first
 * three are Draken's, so NOT and Draken read each other's errands; the coordinates are NOT's own.
 */
export const FACILITY_PARAMETERS = {
  propertyDesignation: { key: 'propertyDesignation', displayName: 'Fastighetsbeteckning' },
  street: { key: 'street', displayName: 'Adress' },
  districtName: { key: 'districtname', displayName: 'Distriktnamn' },
  /** WGS84 decimal degrees, as a point clicked on the map gives them. */
  lat: { key: 'latitude', displayName: 'Latitud' },
  lon: { key: 'longitude', displayName: 'Longitud' },
} as const;

export type FacilityField = keyof typeof FACILITY_PARAMETERS;

export const FACILITY_FIELDS = Object.keys(FACILITY_PARAMETERS) as FacilityField[];

export const FACILITY_PARAMETER_KEYS: ReadonlySet<string> = new Set(FACILITY_FIELDS.map(field => FACILITY_PARAMETERS[field].key));

/** A sanity cap on how many facilities one errand carries. */
export const MAX_FACILITIES = 100;
