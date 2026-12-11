import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fetchPropertyAreas,
  findPropertyId,
  parseAddresses,
  parsePlaces,
  parseProperties,
  searchPlaces,
  withMunicipality,
} from './place-search';

// Shapes as the Lantmäteriet proxy answers, with srid=3014.
const PROPERTIES = [
  {
    geometry: { coordinates: [[152521.4, 6920374.7]], type: 'Point' },
    properties: { name: 'SUNDSVALL LÄROVERKET 1', objid: 'property-1', fnr: 'fnr-1' },
    type: 'Feature',
  },
];
const ADDRESSES = [
  ['address-10', 'Storgatan 10, Sundsvall', 153232.3, 6920466.4, 'property-10'],
  ['address-2', 'Storgatan 2, Sundsvall', 153200.1, 6920400.2, 'property-2'],
];
const PLACES = [
  {
    geometry: { coordinates: [6920488.4, 152948.0], type: 'Point' },
    properties: { id: '5422538', name: 'Stora torget', municipality: 'Sundsvall' },
    type: 'Feature',
  },
];

describe('parsers', () => {
  it('reads properties with their id and point', () => {
    expect(parseProperties(PROPERTIES)).toEqual([
      {
        kind: 'property',
        key: 'property-property-1',
        label: 'SUNDSVALL LÄROVERKET 1',
        coordinate: [152521.4, 6920374.7],
        propertyId: 'property-1',
      },
    ]);
  });

  it('reads address rows with the property they lie on', () => {
    expect(parseAddresses(ADDRESSES)[0]).toEqual({
      kind: 'address',
      key: 'address-address-10',
      label: 'Storgatan 10, Sundsvall',
      coordinate: [153232.3, 6920466.4],
      propertyId: 'property-10',
    });
  });

  it('turns place names, which come north first, into x, y', () => {
    expect(parsePlaces(PLACES)[0]?.coordinate).toEqual([152948.0, 6920488.4]);
  });

  it('skips what is not a hit', () => {
    expect(parseProperties({ error: 'x' })).toEqual([]);
    expect(parseAddresses([['id', 'No coordinates']])).toEqual([]);
    expect(parsePlaces([{ properties: { id: 1, name: 'Nowhere' }, geometry: { coordinates: ['a', 'b'] } }])).toEqual(
      []
    );
  });
});

describe('searchPlaces', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const respond = (byPath: Record<string, unknown>) =>
    vi.fn((url: string) => {
      const path = new URL(url).pathname.split('/').pop() ?? '';
      const body = byPath[path];
      return Promise.resolve(body === undefined ? new Response('', { status: 500 }) : Response.json(body));
    });

  it('searches the three kinds in the municipality and the map projection, addresses in natural order', async () => {
    const fetchMock = respond({ registerenheter: PROPERTIES, addresses: ADDRESSES, placenames: PLACES });
    vi.stubGlobal('fetch', fetchMock);

    const hits = await searchPlaces(' storgatan ');

    expect(hits.map(({ label }) => label)).toEqual([
      'SUNDSVALL LÄROVERKET 1',
      'Storgatan 2, Sundsvall',
      'Storgatan 10, Sundsvall',
      'Stora torget',
    ]);
    const urls = fetchMock.mock.calls.map(([url]) => new URL(url));
    expect(urls.every((url) => url.searchParams.get('srid') === '3014')).toBe(true);
    expect(urls[0]?.searchParams.get('q')).toBe('SUNDSVALL storgatan');
    expect(urls[1]?.searchParams.get('municipalityCodes')).toBe('2281');
    expect(urls[2]?.searchParams.get('kommunkod')).toBe('2281');
  });

  it('leaves out a kind whose search fails', async () => {
    vi.stubGlobal('fetch', respond({ addresses: ADDRESSES }));
    expect((await searchPlaces('storgatan')).map(({ kind }) => kind)).toEqual(['address', 'address']);
  });

  it('rejects when every search fails', async () => {
    vi.stubGlobal('fetch', respond({}));
    await expect(searchPlaces('storgatan')).rejects.toThrow('HTTP 500');
  });
});

describe('fetchPropertyAreas', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns every polygon, also those of a multipolygon', async () => {
    const square = [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          Response.json({
            features: [
              { geometry: { type: 'Polygon', coordinates: square } },
              { geometry: { type: 'MultiPolygon', coordinates: [square, square] } },
              { geometry: { type: 'Point', coordinates: [0, 0] } },
            ],
          })
        )
      )
    );
    expect(await fetchPropertyAreas('property-1')).toHaveLength(3);
  });
});

describe('withMunicipality', () => {
  it('adds the municipality to a designation saved without it, and leaves one with it as it is', () => {
    expect(withMunicipality(' granlo 1:53 ')).toBe('SUNDSVALL GRANLO 1:53');
    expect(withMunicipality('SUNDSVALL GRANLO 1:53')).toBe('SUNDSVALL GRANLO 1:53');
  });
});

describe('findPropertyId', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const property = (name: string, objid: string) => ({
    geometry: { coordinates: [[1, 2]], type: 'Point' },
    properties: { name, objid },
    type: 'Feature',
  });

  it('finds the property with exactly the designation, not one it begins', async () => {
    const fetchMock = vi.fn((_url: string) =>
      Promise.resolve(
        Response.json([property('SUNDSVALL GRANLO 1:530', 'wrong'), property('SUNDSVALL GRANLO 1:53', 'right')])
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    expect(await findPropertyId('GRANLO 1:53')).toBe('right');
    expect(fetchMock.mock.calls[0]?.[0]).toContain('q=SUNDSVALL+GRANLO+1%3A53');
  });

  it('is null when no property has the designation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json([property('SUNDSVALL GRANLO 1:530', 'wrong')])))
    );
    expect(await findPropertyId('GRANLO 1:53')).toBeNull();
  });
});
