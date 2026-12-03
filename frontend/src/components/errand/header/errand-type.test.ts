import { describe, expect, it } from 'vitest';

import { errandTypeOf } from './errand-type';

describe('errandTypeOf', () => {
  it('is the CATEGORY label', () => {
    const errand = {
      title: 'Title for the errand',
      labels: [
        { classification: 'ROOT', displayName: 'Kategori-rot' },
        { classification: 'CATEGORY', displayName: 'Etableringsärende' },
      ],
    };
    expect(errandTypeOf(errand)).toBe('Etableringsärende');
  });

  it('falls back to the title, then the errand number', () => {
    expect(errandTypeOf({ title: 'Ett ärende', errandNumber: 'NOT-1' })).toBe('Ett ärende');
    expect(errandTypeOf({ errandNumber: 'NOT-1' })).toBe('NOT-1');
  });
});
