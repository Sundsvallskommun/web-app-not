import { SupportPlace } from '@data-contracts/backend/data-contracts';

const degrees = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 6, maximumFractionDigits: 6 });

/** The place's coordinates, written the way the map does; undefined when it has none. */
export const placeCoordinates = ({ lat, lon }: SupportPlace): string | undefined =>
  lat === undefined || lon === undefined ? undefined : `WGS 84 ${degrees.format(lat)}° N, ${degrees.format(lon)}° E`;

/** What the place is called where there is only room for one thing about it. */
export const placeName = (place: SupportPlace): string | undefined =>
  place.street ?? place.propertyDesignation ?? placeCoordinates(place);
