import { describe, expect, it } from 'vitest';

import { assertIfMatch } from './assert-if-match';

describe('assertIfMatch', () => {
  it('returns a quoted version', () => {
    expect(assertIfMatch('"12"')).toBe('"12"');
  });

  it.each([undefined, ''])('refuses a missing If-Match with 428: %o', ifMatch => {
    expect(() => assertIfMatch(ifMatch)).toThrow(expect.objectContaining({ status: 428 }));
  });

  it.each(['12', 'W/"12"', '*', '"12", "13"', '"abc"'])('refuses %s with 400', ifMatch => {
    expect(() => assertIfMatch(ifMatch)).toThrow(expect.objectContaining({ status: 400 }));
  });
});
