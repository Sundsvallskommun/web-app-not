import { mockStreet } from '@utils/test/mock-data';
import { expect, it } from 'vitest';

import { placeCoordinates, placeName } from './place-helpers';

it('writes the coordinates with six decimals', () => {
  expect(placeCoordinates({ lat: 62.377496, lon: 17.339548 })).toBe('WGS 84 62,377496° N, 17,339548° E');
  expect(placeCoordinates({ lat: 62.1, lon: 17.12345678 })).toBe('WGS 84 62,100000° N, 17,123457° E');
});

it('gives nothing for a place without coordinates', () => {
  expect(placeCoordinates({ propertyDesignation: 'FASTIGHET 1' })).toBeUndefined();
});

it('names a place by its address, else its property designation, else its coordinates', () => {
  const property = { propertyDesignation: 'FASTIGHET 1', lat: 1, lon: 2 };
  expect(placeName({ ...property, street: mockStreet })).toBe(mockStreet);
  expect(placeName(property)).toBe('FASTIGHET 1');
  expect(placeName({ lat: 1, lon: 2 })).toBe('WGS 84 1,000000° N, 2,000000° E');
});
