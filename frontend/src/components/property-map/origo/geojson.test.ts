import { describe, expect, it } from 'vitest';

import { extractPolygons } from './geojson';
import type { PolygonCoordinates } from './origo.types';

const square: PolygonCoordinates = [
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 0],
  ],
];

describe('extractPolygons', () => {
  it('collects Polygon and flattens MultiPolygon geometries', () => {
    const geojson = {
      type: 'FeatureCollection',
      features: [
        { geometry: { type: 'Polygon', coordinates: square } },
        { geometry: { type: 'MultiPolygon', coordinates: [square, square] } },
        { geometry: { type: 'Point', coordinates: [1, 2] } },
      ],
    };
    expect(extractPolygons(geojson)).toEqual([square, square, square]);
  });

  it('returns an empty list for malformed input', () => {
    expect(extractPolygons(null)).toEqual([]);
    expect(extractPolygons({ features: 'nope' })).toEqual([]);
    expect(extractPolygons({ features: [null, { geometry: { type: 'Polygon' } }] })).toEqual([]);
  });
});
