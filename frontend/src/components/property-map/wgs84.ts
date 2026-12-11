/** Decimals of a degree that WGS 84 coordinates are shown and saved with: six, about a decimetre. */
const DECIMALS = 6;

const degrees = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: DECIMALS, maximumFractionDigits: DECIMALS });

/** Rounds to the precision coordinates are shown and saved with. */
export const roundDegrees = (value: number) => Math.round(value * 10 ** DECIMALS) / 10 ** DECIMALS;

/** A WGS 84 point as it is shown, e.g. `62,377496° N, 17,339548° E`. */
export const formatLatLon = (lat: number, lon: number) => `${degrees.format(lat)}° N, ${degrees.format(lon)}° E`;
