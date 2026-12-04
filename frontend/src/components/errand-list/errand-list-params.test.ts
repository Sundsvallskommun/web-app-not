import { describe, expect, it } from 'vitest';

import { parseErrandListParams, toErrandListQuery } from './errand-list-params';

const defaults = { page: 1, size: 12, sortKey: 'touched', direction: 'desc' };

describe('parseErrandListParams', () => {
  it.each(['', 'page=0&size=7&sort=title,asc', 'page=x&size=x&sort=x', 'page=1.5'])(
    'gives defaults for "%s"',
    (query) => {
      expect(parseErrandListParams(new URLSearchParams(query))).toEqual(defaults);
    }
  );

  it('reads back what toErrandListQuery writes', () => {
    const params = { page: 3, size: 50, sortKey: 'status', direction: 'asc' } as const;
    expect(parseErrandListParams(new URLSearchParams(toErrandListQuery(params)))).toEqual(params);
  });
});
