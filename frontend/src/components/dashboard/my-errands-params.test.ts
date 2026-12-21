import { NO_FILTERS } from '@components/errand-list/errand-filters';
import { mockAdUsername } from '@utils/test/mock-data';
import { describe, expect, it } from 'vitest';

import { myErrandsListParams, parseMyErrandsParams, toMyErrandsQuery } from './my-errands-params';

const defaults = { tab: 'open', page: 1, size: 12, sortKey: 'touched', direction: 'desc' };

describe('parseMyErrandsParams', () => {
  it.each(['', 'flik=x', 'flik=open&page=0'])('gives defaults for "%s"', (query) => {
    expect(parseMyErrandsParams(new URLSearchParams(query))).toEqual(defaults);
  });

  it('reads back what toMyErrandsQuery writes', () => {
    const params = { tab: 'closed', page: 2, size: 30, sortKey: 'status', direction: 'asc' } as const;
    expect(parseMyErrandsParams(new URLSearchParams(toMyErrandsQuery(params)))).toEqual(params);
  });

  it('leaves the first tab out of the URL', () => {
    expect(toMyErrandsQuery({ ...defaults, tab: 'open', sortKey: 'touched', direction: 'desc' })).toBe(
      'page=1&size=12&sort=touched%2Cdesc'
    );
  });
});

describe('myErrandsListParams', () => {
  it.each([
    ['open', ['NEW', 'ONGOING', 'PENDING']],
    ['suspended', ['SUSPENDED']],
    ['closed', ['SOLVED']],
  ] as const)('lists my errands in the %s tab', (tab, status) => {
    expect(myErrandsListParams({ ...defaults, tab, sortKey: 'touched', direction: 'desc' }, mockAdUsername)).toEqual({
      view: 'alla',
      page: 1,
      size: 12,
      sortKey: 'touched',
      direction: 'desc',
      filters: { ...NO_FILTERS, status, assignee: [mockAdUsername] },
    });
  });
});
