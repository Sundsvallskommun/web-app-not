import type { ShownPlace } from './origo/origo.types';

/** Whether `PlaceMap` has something to show of the place: a property or a point. A street alone is not looked up. */
export const canShowOnMap = ({ propertyDesignation, lat, lon }: ShownPlace) =>
  !!propertyDesignation?.trim() || (lat !== undefined && lon !== undefined);
