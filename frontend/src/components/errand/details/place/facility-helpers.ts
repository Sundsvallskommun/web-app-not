import { SupportFacility } from '@data-contracts/backend/data-contracts';

const degrees = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 6, maximumFractionDigits: 6 });

/** The facility's coordinates, written the way the map does; undefined when it has none. */
export const facilityCoordinates = ({ lat, lon }: SupportFacility): string | undefined =>
  lat === undefined || lon === undefined ? undefined : `WGS 84 ${degrees.format(lat)}° N, ${degrees.format(lon)}° E`;

/** What the facility is called where there is only room for one thing about it. */
export const facilityName = (facility: SupportFacility): string | undefined =>
  facility.street ?? facility.propertyDesignation ?? facilityCoordinates(facility);
