import { describe, expect, it } from 'vitest';

import { errandChanges } from './errand-field-changes';

const values = {
  description: '<p>Text</p>',
  labels: [{ id: 'type', version: 2, displayName: 'Typ' }],
  channel: 'EMAIL',
};

describe('errandChanges', () => {
  it('saves the named fields in one update, labels by id and version only', () => {
    expect(errandChanges(values, ['description', 'labels', 'channel'])).toEqual({
      description: '<p>Text</p>',
      labels: [{ id: 'type', version: 2 }],
      channel: 'EMAIL',
    });
  });
});
