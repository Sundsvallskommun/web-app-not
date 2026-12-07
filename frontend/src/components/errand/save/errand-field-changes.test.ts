import { describe, expect, it } from 'vitest';

import { errandChanges } from './errand-field-changes';

const values = {
  description: '<p>Text</p>',
  labels: [{ id: 'type', version: 2, displayName: 'Typ' }],
  stakeholders: [{ externalId: '199001012385' }],
};

describe('errandChanges', () => {
  it('saves the named fields in one update, labels by id and version only', () => {
    expect(errandChanges(values, ['description', 'labels'])).toEqual({
      description: '<p>Text</p>',
      labels: [{ id: 'type', version: 2 }],
    });
  });

  it('sends nothing for stakeholders, which may hold person numbers', () => {
    expect(errandChanges(values, ['stakeholders'])).toEqual({});
  });
});
