import { formatLatLon } from '@components/property-map';
import { SupportPlace } from '@data-contracts/backend/data-contracts';

/** The place's coordinates, written the way the map does; undefined when it has none. */
export const placeCoordinates = ({ lat, lon }: SupportPlace): string | undefined =>
  lat === undefined || lon === undefined ? undefined : `WGS 84 ${formatLatLon(lat, lon)}`;

/** What the place is called where there is only room for one thing about it. */
export const placeName = (place: SupportPlace): string | undefined =>
  place.street ?? place.propertyDesignation ?? placeCoordinates(place);
