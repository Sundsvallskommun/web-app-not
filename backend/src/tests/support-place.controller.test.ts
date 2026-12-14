// Drives the place routes over HTTP through the real App - auth, permissions and validation - with only the
// upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { MAX_PLACES } from '@/config/places';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';
import { placeParameters } from '@/services/supportmanagement/place-parameters';

import {
  mockDistrictName,
  mockLatitude,
  mockLongitude,
  mockMunicipalityId,
  mockPropertyDesignation,
  mockStreet,
  mockSupportErrandId,
  mockSupportNamespace,
  mockUser,
} from './helpers/mock-data';
import { startServer, TestServer } from './helpers/server';
import { loginCookie } from './helpers/session';

const upstream = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));

vi.mock('@/services/api.service', () => ({
  default: class {
    get = upstream.get;
    patch = upstream.patch;
  },
}));

vi.mock('@/utils/redis', () => ({
  isRedisReady: () => true,
  closeRedisClient: () => Promise.resolve(),
  destroyRedisClient: () => undefined,
}));

const ERRAND_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const searched = { propertyDesignation: mockPropertyDesignation, street: mockStreet, districtName: mockDistrictName };
const clicked = { lat: mockLatitude, lon: mockLongitude };
const errandAt = (version: number, places: object[]) => ({
  data: { id: mockSupportErrandId, version, parameters: placeParameters(places) },
  message: 'success',
});

describe('SupportPlaceController', () => {
  let server: TestServer;
  let handlerCookie: string;
  let unprivilegedCookie: string;

  beforeAll(async () => {
    const store = new session.MemoryStore();
    server = await startServer(new App(CONTROLLERS, store).getServer());
    handlerCookie = await loginCookie(store, mockUser);
    unprivilegedCookie = await loginCookie(store, { ...mockUser, permissions: { canEditSupportManagement: false } });
  });

  afterAll(() => server.close());

  beforeEach(() => {
    upstream.get.mockReset();
    upstream.patch.mockReset();
  });

  const put = (body: unknown, { cookie = handlerCookie, ifMatch = '"3"' }: { cookie?: string; ifMatch?: string | null } = {}) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${mockSupportErrandId}/places`, {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json', ...(ifMatch !== null && { 'if-match': ifMatch }) },
      body: JSON.stringify(body),
    });

  it('saves the places against the version given and returns the errand as saved, with its places', async () => {
    upstream.get.mockResolvedValueOnce(errandAt(3, [])).mockResolvedValueOnce(errandAt(4, [searched, clicked]));
    upstream.patch.mockResolvedValue({ data: {}, message: 'success' });

    const response = await put({ places: [searched, clicked] });

    expect(response.status).toBe(200);
    const { data } = (await response.json()) as { data: { version: number; places: unknown } };
    expect(data.version).toBe(4);
    expect(data.places).toEqual([searched, clicked]);
    expect(upstream.patch).toHaveBeenCalledWith(
      expect.objectContaining({ url: ERRAND_URL, data: { parameters: placeParameters([searched, clicked]) }, headers: { 'If-Match': '"3"' } }),
    );
  });

  it('accepts an empty list, which removes every place', async () => {
    upstream.get.mockResolvedValueOnce(errandAt(3, [searched])).mockResolvedValueOnce(errandAt(4, []));
    upstream.patch.mockResolvedValue({ data: {}, message: 'success' });

    const response = await put({ places: [] });

    expect(response.status).toBe(200);
    expect(upstream.patch).toHaveBeenCalledWith(expect.objectContaining({ data: { parameters: placeParameters([]) } }));
  });

  it('answers 428 without If-Match and 400 to a malformed one, without calling upstream', async () => {
    expect((await put({ places: [] }, { ifMatch: null })).status).toBe(428);
    expect((await put({ places: [] }, { ifMatch: '3' })).status).toBe(400);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  it('passes on 412 when the errand has changed since the version given', async () => {
    upstream.get.mockResolvedValue(errandAt(5, []));
    upstream.patch.mockRejectedValue(new HttpException(412, 'If-Match version does not match current resource version'));

    const response = await put({ places: [searched] });

    expect(response.status).toBe(412);
  });

  it.each([
    ['neither a property designation nor coordinates', { street: mockStreet }],
    ['a blank property designation', { propertyDesignation: ' ' }],
    ['lat without lon', { propertyDesignation: mockPropertyDesignation, lat: mockLatitude }],
    ['lon without lat', { lon: mockLongitude }],
    ['a latitude out of range', { lat: 91, lon: mockLongitude }],
    ['a coordinate sent as text', { lat: String(mockLatitude), lon: mockLongitude }],
    ['an unknown field', { propertyDesignation: mockPropertyDesignation, districtname: mockDistrictName }],
  ])('answers 400 to a place with %s, without calling upstream', async (_reason, place) => {
    const response = await put({ places: [place] });

    expect(response.status).toBe(400);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  it(`answers 400 to more than ${String(MAX_PLACES)} places`, async () => {
    const response = await put({ places: Array.from({ length: MAX_PLACES + 1 }, () => clicked) });

    expect(response.status).toBe(400);
  });

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await put({ places: [] }, { cookie: unprivilegedCookie });

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });
});
