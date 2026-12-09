// Drives the LegalEntity routes over HTTP through the real App - auth, permissions and validation -
// with only the upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';

import {
  mockCitizenPartyId,
  mockCity,
  mockInvalidOrganizationNumber,
  mockInvalidPersonNumber,
  mockMunicipalityId,
  mockOrganizationName,
  mockOrganizationNumber,
  mockOrganizationNumberDigits,
  mockOrganizationPartyId,
  mockPersonNumber,
  mockPersonNumberShort,
  mockStreet,
  mockUser,
  mockZipCode,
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

const LEGALENTITY_URL = `legalentity/2.0/${mockMunicipalityId}`;
const CITIZEN_URL = `citizen/3.0/${mockMunicipalityId}`;

const legalEntity = {
  name: mockOrganizationName,
  organizationNumber: mockOrganizationNumberDigits,
  form: 'Aktiebolag',
  postAddress: { address1: mockStreet, postalCode: mockZipCode, city: mockCity, country: 'Sverige' },
  phoneNumber: 'not passed on',
  officers: 'not passed on',
};

const profile = {
  partyId: mockOrganizationPartyId,
  name: mockOrganizationName,
  organizationNumber: mockOrganizationNumberDigits,
  form: 'Aktiebolag',
  postAddress: { address1: mockStreet, postalCode: mockZipCode, city: mockCity },
};

/** Answers GETs by url, and 404 for anything else. */
const upstreamAnswers = (answers: Record<string, unknown>) =>
  upstream.get.mockImplementation(({ url }: { url: string }) =>
    url in answers ? Promise.resolve({ data: answers[url], message: 'success' }) : Promise.reject(new HttpException(404, 'Not found')),
  );

describe('LegalEntityController', () => {
  const auditLog = vi.spyOn(logger, 'info');
  const auditLines = () =>
    auditLog.mock.calls
      .flat()
      .map(argument => (typeof argument === 'string' ? argument : JSON.stringify(argument)))
      .filter(line => line.startsWith('AUDIT'));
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
    upstream.post.mockReset();
    auditLog.mockClear();
  });

  const get = (path: string, cookie = handlerCookie) => fetch(`${server.baseUrl}${BASE_URL_PREFIX}/legalentity${path}`, { headers: { cookie } });

  const search = (body: unknown, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/legalentity/search`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  describe('POST /search', () => {
    it('resolves the organization number through LegalEntity and returns the company profile', async () => {
      upstreamAnswers({
        [`${LEGALENTITY_URL}/${mockOrganizationNumberDigits}/guid`]: mockOrganizationPartyId,
        [`${LEGALENTITY_URL}/${mockOrganizationPartyId}`]: legalEntity,
      });

      const response = await search({ organizationNumber: mockOrganizationNumber });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: profile, message: 'success' });
      expect(auditLines()).toEqual([]);
    });

    it.each([
      ['ten digits', mockPersonNumberShort],
      ['twelve digits', mockPersonNumber],
    ])("finds a sole trader by the owner's personal number in %s, asking LegalEntity with ten", async (_form, organizationNumber) => {
      upstreamAnswers({
        [`${LEGALENTITY_URL}/${mockPersonNumberShort}/guid`]: mockOrganizationPartyId,
        [`${LEGALENTITY_URL}/${mockOrganizationPartyId}`]: legalEntity,
      });

      const response = await search({ organizationNumber });

      expect(response.status).toBe(200);
      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ logUrl: `${LEGALENTITY_URL}/***/guid` }));
      expect(auditLines()).toEqual([`AUDIT person lookup: user=${mockUser.username} outcome=found partyId=${mockOrganizationPartyId}`]);
    });

    it('audits a sole-trader search that finds no one, without the personal number', async () => {
      upstreamAnswers({});

      const response = await search({ organizationNumber: mockPersonNumber });

      expect(response.status).toBe(404);
      expect(auditLines()).toEqual([`AUDIT person lookup: user=${mockUser.username} outcome=not found`]);
      expect(JSON.stringify(auditLog.mock.calls)).not.toContain(mockPersonNumberShort);
    });

    it('audits a sole-trader search that fails upstream', async () => {
      upstream.get.mockRejectedValue(new HttpException(500, 'Upstream down'));

      const response = await search({ organizationNumber: mockPersonNumberShort });

      expect(response.status).toBe(500);
      expect(auditLines()).toEqual([`AUDIT person lookup: user=${mockUser.username} outcome=failed`]);
    });

    it('answers 404 when LegalEntity knows of no such company', async () => {
      upstreamAnswers({});

      const response = await search({ organizationNumber: mockOrganizationNumberDigits });

      expect(response.status).toBe(404);
      expect(upstream.get).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['an invalid check digit', { organizationNumber: mockInvalidOrganizationNumber }],
      ['a personal number with an invalid check digit', { organizationNumber: mockInvalidPersonNumber }],
      ['twelve digits not starting with 19 or 20', { organizationNumber: `16${mockOrganizationNumberDigits}` }],
      ['an unknown field', { organizationNumber: mockOrganizationNumber, extra: 'x' }],
    ])('answers 400 to %s without calling upstream', async (_reason, body) => {
      const response = await search(body);

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('GET /:partyId', () => {
    it('returns the company profile', async () => {
      upstreamAnswers({ [`${LEGALENTITY_URL}/${mockOrganizationPartyId}`]: legalEntity });

      const response = await get(`/${mockOrganizationPartyId}`);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: profile, message: 'success' });
    });

    it('answers 400 to a party id that is not a UUID', async () => {
      const response = await get('/not-a-uuid');

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  it('GET /:partyId/engagements returns the people engaged in the company', async () => {
    const engagements = { engagements: [{ name: mockOrganizationName, relations: [{ description: 'Styrelseledamot' }] }] };
    upstreamAnswers({
      [`${LEGALENTITY_URL}/${mockOrganizationPartyId}`]: legalEntity,
      [`${LEGALENTITY_URL}/engagements/organization/${mockOrganizationNumberDigits}`]: engagements,
    });

    const response = await get(`/${mockOrganizationPartyId}/engagements`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: engagements, message: 'success' });
  });

  describe('GET /person/:partyId/engagements', () => {
    it('resolves the personal number through Citizen and returns the companies, keeping only what is needed', async () => {
      upstreamAnswers({
        [`${CITIZEN_URL}/${mockCitizenPartyId}/personnumber`]: mockPersonNumber,
        [`${LEGALENTITY_URL}/engagements/person/${mockPersonNumber}`]: [
          {
            organizationNumber: mockOrganizationNumberDigits,
            name: mockOrganizationName,
            form: 'Aktiebolag',
            source: 'not passed on',
            roles: [{ description: 'Styrelseledamot', code: 'LE' }],
          },
        ],
      });

      const response = await get(`/person/${mockCitizenPartyId}/engagements`);

      expect(response.status).toBe(200);
      const body: unknown = await response.json();
      expect(body).toEqual({
        data: [
          {
            organizationNumber: mockOrganizationNumberDigits,
            name: mockOrganizationName,
            form: 'Aktiebolag',
            roles: [{ description: 'Styrelseledamot', code: 'LE' }],
          },
        ],
        message: 'success',
      });
      expect(JSON.stringify(body)).not.toContain(mockPersonNumber);
    });

    it('returns no engagements for a party id Citizen does not know', async () => {
      upstreamAnswers({});

      const response = await get(`/person/${mockOrganizationPartyId}/engagements`);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: [], message: 'success' });
      expect(upstream.get).toHaveBeenCalledTimes(1);
    });
  });

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await get(`/${mockOrganizationPartyId}`, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });
});
