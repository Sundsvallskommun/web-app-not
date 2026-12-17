import { afterEach, describe, expect, it, vi } from 'vitest';

import { randomUuid } from './random-uuid';

const VERSION_4_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('randomUuid', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('makes a different version 4 UUID each time', () => {
    const first = randomUuid();

    expect(first).toMatch(VERSION_4_UUID);
    expect(randomUuid()).not.toBe(first);
  });

  it('works where crypto.randomUUID is missing, as on a page served over plain http', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });

    expect(randomUuid()).toMatch(VERSION_4_UUID);
  });
});
