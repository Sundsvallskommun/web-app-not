// Drives the facility routes over HTTP through the real App - auth, permissions and validation - with only the
// upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { MAX_FACILITIES } from '@/config/facilities';
import { CONTROLLERS } from '@/controllers';
import { facilityParameters } from '@/services/supportmanagement/facility-parameters';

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

const PARAMETERS_URL = `supportmanagement/18.5/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}/parameters`;
const searched = { propertyDesignation: mockPropertyDesignation, street: mockStreet, districtName: mockDistrictName };
const clicked = { lat: mockLatitude, lon: mockLongitude };

describe('SupportFacilityController', () => {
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

  const call = (method: string, body?: unknown, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${mockSupportErrandId}/facilities`, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });

  it('GET lists the facilities read from the parameters', async () => {
    upstream.get.mockResolvedValue({ data: facilityParameters([searched, clicked]), message: 'success' });

    const response = await call('GET');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [searched, clicked], message: 'success' });
    expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: PARAMETERS_URL }));
  });

  describe('PUT', () => {
    it('saves the facilities and returns them', async () => {
      upstream.get.mockResolvedValue({ data: facilityParameters([]), message: 'success' });
      upstream.patch.mockResolvedValue({ data: {}, message: 'success' });

      const response = await call('PUT', { facilities: [searched, clicked] });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: [searched, clicked], message: 'success' });
    });

    it('accepts an empty list, which removes every facility', async () => {
      upstream.get.mockResolvedValue({ data: facilityParameters([searched]), message: 'success' });
      upstream.patch.mockResolvedValue({ data: {}, message: 'success' });

      const response = await call('PUT', { facilities: [] });

      expect(response.status).toBe(200);
      expect(upstream.patch).toHaveBeenCalledWith(expect.objectContaining({ url: `${PARAMETERS_URL}/propertyDesignation`, data: [] }));
    });

    it.each([
      ['neither a property designation nor coordinates', { street: mockStreet }],
      ['a blank property designation', { propertyDesignation: ' ' }],
      ['lat without lon', { propertyDesignation: mockPropertyDesignation, lat: mockLatitude }],
      ['lon without lat', { lon: mockLongitude }],
      ['a latitude out of range', { lat: 91, lon: mockLongitude }],
      ['a coordinate sent as text', { lat: String(mockLatitude), lon: mockLongitude }],
      ['an unknown field', { propertyDesignation: mockPropertyDesignation, districtname: mockDistrictName }],
    ])('answers 400 to a facility with %s, without calling upstream', async (_reason, facility) => {
      const response = await call('PUT', { facilities: [facility] });

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });

    it(`answers 400 to more than ${String(MAX_FACILITIES)} facilities`, async () => {
      const response = await call('PUT', { facilities: Array.from({ length: MAX_FACILITIES + 1 }, () => clicked) });

      expect(response.status).toBe(400);
    });
  });

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await call('GET', undefined, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });
});
