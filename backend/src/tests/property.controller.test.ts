// Drives the property search over HTTP through the real App - auth, permissions and validation - with only the
// upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { CONTROLLERS } from '@/controllers';

import { mockDistrictName, mockMunicipalityId, mockPropertyDesignation, mockStreet, mockUser } from './helpers/mock-data';
import { startServer, TestServer } from './helpers/server';
import { loginCookie } from './helpers/session';

const upstream = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/services/api.service', () => ({
  default: class {
    get = upstream.get;
  },
}));

vi.mock('@/utils/redis', () => ({
  isRedisReady: () => true,
  closeRedisClient: () => Promise.resolve(),
  destroyRedisClient: () => undefined,
}));

const ESTATE_INFO_URL = `estateinfo/2.2/${mockMunicipalityId}`;
const estate = {
  designation: mockPropertyDesignation,
  address: mockStreet,
  districtname: mockDistrictName,
  objectidentifier: 'id',
  districtcode: '1',
};
const hit = { designation: mockPropertyDesignation, address: mockStreet, districtname: mockDistrictName };

describe('PropertyController', () => {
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
  });

  const search = (query: Record<string, string>, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/properties?${new URLSearchParams(query).toString()}`, { headers: { cookie } });

  it('searches by designation and returns the hits without estate-info internals', async () => {
    upstream.get.mockResolvedValue({ data: [estate], message: 'success' });

    const response = await search({ designation: mockPropertyDesignation });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [hit], message: 'success' });
    expect(upstream.get).toHaveBeenCalledWith(
      expect.objectContaining({ url: `${ESTATE_INFO_URL}/estate-by-designation`, params: { designation: mockPropertyDesignation, maxHits: 10 } }),
    );
  });

  it('searches by address', async () => {
    upstream.get.mockResolvedValue({ data: [estate], message: 'success' });

    const response = await search({ address: mockStreet });

    expect(response.status).toBe(200);
    expect(upstream.get).toHaveBeenCalledWith(
      expect.objectContaining({ url: `${ESTATE_INFO_URL}/estate-by-address`, params: { address: mockStreet, maxHits: 10 } }),
    );
  });

  it.each([
    ['neither designation nor address', {}],
    ['both designation and address', { designation: mockPropertyDesignation, address: mockStreet }],
    ['a too short designation', { designation: 'B' }],
    ['a blank address', { address: '   ' }],
    ['an unknown parameter', { designation: mockPropertyDesignation, maxHits: '100' }],
  ])('answers 400 to %s, without calling upstream', async (_reason, query) => {
    const response = await search(query);

    expect(response.status).toBe(400);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await search({ designation: mockPropertyDesignation }, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });
});
