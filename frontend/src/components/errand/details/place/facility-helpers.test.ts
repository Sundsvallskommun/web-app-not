import { mockStreet } from '@utils/test/mock-data';
import { expect, it } from 'vitest';

import { facilityCoordinates, facilityName } from './facility-helpers';

it('writes the coordinates with six decimals', () => {
  expect(facilityCoordinates({ lat: 62.377496, lon: 17.339548 })).toBe('WGS 84 62,377496° N, 17,339548° E');
  expect(facilityCoordinates({ lat: 62.1, lon: 17.12345678 })).toBe('WGS 84 62,100000° N, 17,123457° E');
});

it('gives nothing for a facility without coordinates', () => {
  expect(facilityCoordinates({ propertyDesignation: 'FASTIGHET 1' })).toBeUndefined();
});

it('names a facility by its address, else its property designation, else its coordinates', () => {
  const property = { propertyDesignation: 'FASTIGHET 1', lat: 1, lon: 2 };
  expect(facilityName({ ...property, street: mockStreet })).toBe(mockStreet);
  expect(facilityName(property)).toBe('FASTIGHET 1');
  expect(facilityName({ lat: 1, lon: 2 })).toBe('WGS 84 1,000000° N, 2,000000° E');
});
