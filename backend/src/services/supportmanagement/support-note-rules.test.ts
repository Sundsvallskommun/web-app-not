import { describe, expect, it } from 'vitest';

import { assertNotesWritable } from './support-note-rules';

describe('assertNotesWritable', () => {
  it('allows writing on an open errand', () => {
    expect(() => {
      assertNotesWritable({ status: 'NEW' });
    }).not.toThrow();
  });

  it('refuses writing on a closed errand', () => {
    expect(() => {
      assertNotesWritable({ status: 'SOLVED' });
    }).toThrow(expect.objectContaining({ status: 403 }));
  });
});
