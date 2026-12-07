import { describe, expect, it } from 'vitest';

import { relabeling } from './errand-label-changes';

describe('relabeling', () => {
  it('sends each label by id and version only, leaving out labels without an id', () => {
    const labels = [
      { id: 'root', version: 1, classification: 'ROOT', resourceName: 'CATEGORYROOT' },
      {
        id: 'type',
        version: 4,
        classification: 'CATEGORY',
        displayName: 'Etablering',
        attributes: [{ key: 'processKey', value: 'ETABLERING' }],
      },
      { classification: 'TYPE', displayName: 'Utan id' },
    ];
    expect(relabeling(labels)).toEqual({
      labels: [
        { id: 'root', version: 1 },
        { id: 'type', version: 4 },
      ],
    });
  });
});
