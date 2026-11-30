// Drives the Citizen routes over HTTP through the real App - auth, permissions, rate limiting and
// validation - with only the upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { CONTROLLERS } from '@/controllers';
import { PERSON_LOOKUPS_PER_MINUTE } from '@/middlewares/person-lookup-limiter.middleware';
import { logger } from '@/utils/logger';

import {
  mockCitizenPartyId,
  mockCity,
  mockFirstName,
  mockInvalidPersonNumber,
  mockLastName,
  mockMunicipalityId,
  mockPersonNumber,
  mockPersonNumberShort,
  mockStreet,
  mockUser,
} from './helpers/mock-data';
import { startServer, TestServer } from './helpers/server';
import { loginCookie } from './helpers/session';

const upstream = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/services/api.service', () => ({
  default: class {
    get = upstream.get;
    post = upstream.post;
  },
}));

vi.mock('@/utils/redis', () => ({
  isRedisReady: () => true,
  closeRedisClient: () => Promise.resolve(),
  destroyRedisClient: () => undefined,
}));

const CITIZEN_URL = `citizen/3.0/${mockMunicipalityId}`;
const address = { address: mockStreet, city: mockCity };
const citizen = {
  personId: mockCitizenPartyId,
  givenname: mockFirstName,
  lastname: mockLastName,
  classified: 'N',
  protectedNR: 'N',
  addresses: [address],
};

const partyIdFound = { data: [{ personNumber: mockPersonNumber, personId: mockCitizenPartyId, success: true }], message: 'success' };

describe('CitizenController', () => {
  let server: TestServer;
  let handlerCookie: string;
  let unprivilegedCookie: string;
  const auditLog = vi.spyOn(logger, 'info');

  beforeAll(async () => {
    const store = new session.MemoryStore();
    server = await startServer(new App(CONTROLLERS, store).getServer());
    handlerCookie = await loginCookie(store, mockUser);
    unprivilegedCookie = await loginCookie(store, { ...mockUser, permissions: { canEditSupportManagement: false } });
  });

  afterAll(() => server.close());

  beforeEach(() => {
    upstream.get.mockReset();
    upstream.post.mockReset();
    auditLog.mockClear();
  });

  const search = (body: unknown, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/citizen/search`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  const loggedText = () => auditLog.mock.calls.flat().map(argument => (typeof argument === 'string' ? argument : JSON.stringify(argument)));
  const auditLines = () => loggedText().filter(line => line.startsWith('AUDIT'));

  it('resolves the personal number in the body and returns the person', async () => {
    upstream.post.mockResolvedValue(partyIdFound);
    upstream.get.mockResolvedValue({ data: citizen, message: 'success' });

    const response = await search({ personNumber: mockPersonNumber });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { partyId: mockCitizenPartyId, givenname: mockFirstName, lastname: mockLastName, protectedIdentity: false, addresses: [address] },
      message: 'success',
    });
    expect(upstream.post).toHaveBeenCalledWith(expect.objectContaining({ url: `${CITIZEN_URL}/guid/batch`, data: [mockPersonNumber] }));
    expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: `${CITIZEN_URL}/${mockCitizenPartyId}` }));
  });

  it('audits the lookup by party id, never by personal number', async () => {
    upstream.post.mockResolvedValue(partyIdFound);
    upstream.get.mockResolvedValue({ data: citizen, message: 'success' });

    await search({ personNumber: mockPersonNumber });

    expect(auditLines()).toEqual([`AUDIT person lookup: user=${mockUser.username} outcome=found partyId=${mockCitizenPartyId}`]);
    expect(loggedText().join(' ')).not.toContain(mockPersonNumber);
  });

  it('leaves out the addresses of a person with protected personal data', async () => {
    upstream.post.mockResolvedValue(partyIdFound);
    upstream.get.mockResolvedValue({ data: { ...citizen, protectedNR: 'J' }, message: 'success' });

    const response = await search({ personNumber: mockPersonNumber });

    expect(await response.json()).toMatchObject({ data: { protectedIdentity: true, addresses: [] } });
  });

  it('answers 404 when no one has the personal number', async () => {
    upstream.post.mockResolvedValue({ data: [{ personNumber: mockPersonNumber, success: false }], message: 'success' });

    const response = await search({ personNumber: mockPersonNumber });

    expect(response.status).toBe(404);
    expect(upstream.get).not.toHaveBeenCalled();
    expect(auditLines()).toEqual([`AUDIT person lookup: user=${mockUser.username} outcome=not found`]);
  });

  it.each([
    ['an invalid check digit', { personNumber: mockInvalidPersonNumber }],
    ['a 10-digit number, which Citizen rejects', { personNumber: mockPersonNumberShort }],
    ['an unknown field', { personNumber: mockPersonNumber, extra: 'x' }],
  ])('answers 400 to %s without calling upstream', async (_reason, body) => {
    const response = await search(body);

    expect(response.status).toBe(400);
    expect(upstream.post).not.toHaveBeenCalled();
  });

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await search({ personNumber: mockPersonNumber }, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.post).not.toHaveBeenCalled();
  });

  // Last, since it uses up the handler's lookups for this minute.
  it(`answers 429 after ${String(PERSON_LOOKUPS_PER_MINUTE)} lookups a minute`, async () => {
    upstream.post.mockResolvedValue(partyIdFound);
    upstream.get.mockResolvedValue({ data: citizen, message: 'success' });

    const statuses: number[] = [];
    for (let lookup = 0; lookup <= PERSON_LOOKUPS_PER_MINUTE; lookup++) {
      statuses.push((await search({ personNumber: mockPersonNumber })).status);
    }

    expect(statuses[statuses.length - 1]).toBe(429);
  });
});
