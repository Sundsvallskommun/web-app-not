import { describe, expect, it } from 'vitest';

import { isWithinExtent } from './municipality-boundary';
import type { MapExtent } from './origo.types';

describe('isWithinExtent', () => {
  const extent: MapExtent = [0, 0, 10, 10];

  it('accepts coordinates inside or on the edge', () => {
    expect(isWithinExtent([5, 5], extent)).toBe(true);
    expect(isWithinExtent([10, 0], extent)).toBe(true);
  });

  it('rejects coordinates outside', () => {
    expect(isWithinExtent([11, 5], extent)).toBe(false);
    expect(isWithinExtent([5, -1], extent)).toBe(false);
  });
});
