import { mockAdUsername } from '@utils/test/mock-data';
import { describe, expect, it } from 'vitest';

import { NO_FILTERS } from './errand-filters';
import { errandListHref, parseErrandListParams, toErrandListQuery } from './errand-list-params';

const defaults = { page: 1, size: 12, sortKey: 'touched', direction: 'desc', filters: NO_FILTERS, view: 'alla' };

describe('errandListHref', () => {
  it('keeps the filters and sorting, from the first page of the view', () => {
    expect(errandListHref('vy=nya&page=4&size=30&sort=status,asc&priority=HIGH', 'parkerade')).toBe(
      '/arenden?vy=parkerade&page=1&size=30&sort=status%2Casc&priority=HIGH'
    );
    expect(errandListHref('', 'alla')).toBe('/arenden?page=1&size=12&sort=touched%2Cdesc');
  });
});

describe('parseErrandListParams', () => {
  it.each([
    '',
    'page=0&size=7&sort=title,asc',
    'page=x&size=x&sort=x',
    'page=1.5',
    'vy=x',
    "status='x'&type=a b&priority=URGENT&from=2026-02-31&to=x",
  ])('gives defaults for "%s"', (query) => {
    expect(parseErrandListParams(new URLSearchParams(query))).toEqual(defaults);
  });

  it('reads back what toErrandListQuery writes', () => {
    const filters = {
      status: ['NEW', 'ONGOING'],
      type: ['ROOT/A'],
      priority: ['HIGH'],
      channel: ['PHONE'],
      assignee: [mockAdUsername],
      from: '2026-11-01',
      to: '2026-11-30',
    };
    const params = { view: 'nya', page: 3, size: 50, sortKey: 'status', direction: 'asc', filters } as const;
    expect(parseErrandListParams(new URLSearchParams(toErrandListQuery(params)))).toEqual(params);
  });
});
