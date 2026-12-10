/**
 * Group set on every place parameter, so the parameters that make up the errand's places read as one. Its value is
 * still 'facility', the name places once had: errands carry it, so it stays.
 */
export const PLACE_PARAMETER_GROUP = 'facility';

/**
 * Where each place field is kept on the errand: one parameter per field, and the n:th value of every one of them
 * belongs to the n:th place, with '' where that place has no value. The keys and display names of the first
 * three are Draken's, so NOT and Draken read each other's errands; the coordinates are NOT's own.
 */
export const PLACE_PARAMETERS = {
  propertyDesignation: { key: 'propertyDesignation', displayName: 'Fastighetsbeteckning' },
  street: { key: 'street', displayName: 'Adress' },
  districtName: { key: 'districtname', displayName: 'Distriktnamn' },
  /** WGS84 decimal degrees, as a point clicked on the map gives them. */
  lat: { key: 'latitude', displayName: 'Latitud' },
  lon: { key: 'longitude', displayName: 'Longitud' },
} as const;

export type PlaceField = keyof typeof PLACE_PARAMETERS;

export const PLACE_FIELDS = Object.keys(PLACE_PARAMETERS) as PlaceField[];

export const PLACE_PARAMETER_KEYS: ReadonlySet<string> = new Set(PLACE_FIELDS.map(field => PLACE_PARAMETERS[field].key));

/** A sanity cap on how many places one errand carries. */
export const MAX_PLACES = 100;
