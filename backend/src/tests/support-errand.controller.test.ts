// Drives the SupportManagement errand routes over HTTP through the real App - auth, permissions,
// DTO transformation and validation, and error handling - with only the upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';

import {
  mockAdUsername,
  mockCitizenPartyId,
  mockInvalidOrganizationNumberDigits,
  mockMunicipalityId,
  mockOrganizationNumberDigits,
  mockOrganizationPartyId,
  mockPersonNumber,
  mockPropertyDesignation,
  mockSupportErrandId,
  mockSupportErrandNumber,
  mockSupportLabelId,
  mockSupportNamespace,
  mockUser,
} from './helpers/mock-data';
import { startServer, TestServer } from './helpers/server';
import { loginCookie } from './helpers/session';

const upstream = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));

vi.mock('@/services/api.service', () => ({
  default: class {
    get = upstream.get;
    post = upstream.post;
    patch = upstream.patch;
  },
}));

vi.mock('@/utils/redis', () => ({
  isRedisReady: () => true,
  closeRedisClient: () => Promise.resolve(),
  destroyRedisClient: () => undefined,
}));

const ERRAND_ID = mockSupportErrandId;
const ERRANDS_URL = `supportmanagement/18.5/${mockMunicipalityId}/${mockSupportNamespace}/errands`;
const errand = { id: ERRAND_ID, errandNumber: mockSupportErrandNumber, title: 'Ett ärende', status: 'NEW' };

/** Matches the session user the upstream requests are sent on behalf of. */
const sentByHandler = expect.objectContaining({ username: mockAdUsername }) as unknown;

describe('SupportErrandController', () => {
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
    upstream.patch.mockReset();
  });

  const call = (
    method: string,
    path: string,
    { body, cookie = handlerCookie, headers = {} }: { body?: unknown; cookie?: string; headers?: Record<string, string> } = {},
  ) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands${path}`, {
      method,
      headers: { cookie, ...headers, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  describe('GET /:errandId', () => {
    it('returns the errand from the configured municipality and namespace, on behalf of the user', async () => {
      upstream.get.mockResolvedValue({ data: errand, message: 'success' });

      const response = await call('GET', `/${ERRAND_ID}`);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: errand, message: 'success' });
      expect(upstream.get).toHaveBeenCalledWith({ url: `${ERRANDS_URL}/${ERRAND_ID}`, sentBy: sentByHandler });
    });

    it("adds the person stakeholders' personal numbers from Citizen", async () => {
      const stakeholder = { externalId: mockCitizenPartyId, externalIdType: 'PRIVATE', role: 'PRIMARY' };
      upstream.get.mockImplementation(({ url }: { url: string }) =>
        Promise.resolve({
          data: url.startsWith('citizen/') ? mockPersonNumber : { ...errand, stakeholders: [stakeholder] },
          message: 'success',
        }),
      );

      const response = await call('GET', `/${ERRAND_ID}`);

      expect(await response.json()).toMatchObject({ data: { stakeholders: [{ ...stakeholder, personNumber: mockPersonNumber }] } });
      expect(upstream.get).toHaveBeenCalledWith({
        url: `citizen/3.0/${mockMunicipalityId}/${mockCitizenPartyId}/personnumber`,
        sentBy: sentByHandler,
      });
    });

    it('answers 400 without calling upstream when the id is not a UUID', async () => {
      const response = await call('GET', '/..%2F..%2Fmetadata');

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });

    it('passes on an upstream 404', async () => {
      upstream.get.mockRejectedValue(new HttpException(404, 'Not found'));

      const response = await call('GET', `/${ERRAND_ID}`);

      expect(response.status).toBe(404);
    });

    it('answers 403 to a user without canEditSupportManagement', async () => {
      const response = await call('GET', `/${ERRAND_ID}`, { cookie: unprivilegedCookie });

      expect(response.status).toBe(403);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('GET /errandnumber/:errandNumber', () => {
    it('finds the errand by filtering on its number', async () => {
      upstream.get.mockResolvedValue({ data: { content: [errand] }, message: 'success' });

      const response = await call('GET', `/errandnumber/${mockSupportErrandNumber}`);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: errand, message: 'success' });
      expect(upstream.get).toHaveBeenCalledWith(
        expect.objectContaining({ url: ERRANDS_URL, params: { filter: `errandNumber:'${mockSupportErrandNumber}'`, size: 1 } }),
      );
    });

    it('answers 404 when no errand has the number', async () => {
      upstream.get.mockResolvedValue({ data: { content: [] }, message: 'success' });

      const response = await call('GET', '/errandnumber/NOT-1');

      expect(response.status).toBe(404);
    });

    it("answers 400 to a number that could break out of the filter's quotes", async () => {
      const response = await call('GET', `/errandnumber/${encodeURIComponent("NOT-1' or id:'x")}`);

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('GET /', () => {
    it('turns the query into a SupportManagement filter and paging parameters', async () => {
      upstream.get.mockResolvedValue({ data: { content: [errand], totalElements: 1 }, message: 'success' });

      const response = await call('GET', '?status=NEW,ONGOING&priority=HIGH&hasCustomer=true&page=2&size=5&sort=modified,desc');

      expect(response.status).toBe(200);
      expect(upstream.get).toHaveBeenCalledWith(
        expect.objectContaining({
          url: ERRANDS_URL,
          params: {
            filter: "exists(stakeholders.role:'PRIMARY') and (priority:'HIGH') and (status:'NEW' or status:'ONGOING')",
            page: 2,
            size: 5,
            sort: ['modified,desc', 'id,desc'],
          },
        }),
      );
    });

    it('accepts a URL-encoded timestamp with offset', async () => {
      upstream.get.mockResolvedValue({ data: { content: [] }, message: 'success' });

      const response = await call('GET', `?createdFrom=${encodeURIComponent('2026-11-01T00:00:00.000+01:00')}`);

      expect(response.status).toBe(200);
      expect(upstream.get).toHaveBeenCalledWith(
        expect.objectContaining({ params: expect.objectContaining({ filter: "created>'2026-11-01T00:00:00.000+01:00'" }) as unknown }),
      );
    });

    it('defaults to the first page and sends no filter when there are no filters', async () => {
      upstream.get.mockResolvedValue({ data: { content: [] }, message: 'success' });

      await call('GET', '');

      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ params: { filter: undefined, page: 0, size: 10, sort: undefined } }));
    });

    it.each([
      ['an unknown priority', '?priority=URGENT'],
      ['a status with a quote', `?status=${encodeURIComponent("NEW'")}`],
      ['an unknown parameter', '?statuses=NEW'],
      ['a date without time', '?createdFrom=2026-11-01'],
      ['a page size over 100', '?size=500'],
    ])('answers 400 to %s', async (_label, query) => {
      const response = await call('GET', query);

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('GET /count', () => {
    it('counts with the same filter', async () => {
      upstream.get.mockResolvedValue({ data: { count: 3 }, message: 'success' });

      const response = await call('GET', '/count?status=NEW');

      expect(await response.json()).toEqual({ data: { count: 3 }, message: 'success' });
      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: `${ERRANDS_URL}/count`, params: { filter: "(status:'NEW')" } }));
    });
  });

  describe('POST /', () => {
    it('creates an errand with defaults and the prefill, and returns it as stored', async () => {
      const labelId = mockSupportLabelId;
      upstream.post.mockResolvedValue({
        data: '',
        message: 'success',
        location: `/${mockMunicipalityId}/${mockSupportNamespace}/errands/${ERRAND_ID}`,
      });
      upstream.get.mockResolvedValue({ data: errand, message: 'success' });

      const response = await call('POST', '', { body: { labels: [{ id: labelId }] } });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ data: errand, message: 'success' });
      expect(upstream.post).toHaveBeenCalledWith(
        expect.objectContaining({
          url: ERRANDS_URL,
          data: {
            title: 'Nytt ärende',
            priority: 'MEDIUM',
            status: 'NEW',
            channel: 'PHONE',
            reporterUserId: mockAdUsername,
            assignedUserId: mockAdUsername,
            labels: [{ id: labelId }],
          },
        }),
      );
      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: `${ERRANDS_URL}/${ERRAND_ID}` }));
    });

    it('creates an errand without a body', async () => {
      upstream.post.mockResolvedValue({ data: '', message: 'success', location: `/errands/${ERRAND_ID}` });
      upstream.get.mockResolvedValue({ data: errand, message: 'success' });

      const response = await call('POST', '');

      expect(response.status).toBe(201);
      expect(upstream.post).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ labels: [] }) as unknown }));
    });

    it('answers 502 when SupportManagement does not say where the errand is', async () => {
      upstream.post.mockResolvedValue({ data: '', message: 'success' });

      const response = await call('POST', '', { body: {} });

      expect(response.status).toBe(502);
    });
  });

  describe('PATCH /:errandId', () => {
    /** The version the client read; SupportManagement wants it quoted. */
    const READ_VERSION = '"3"';
    /** `null` sends no If-Match at all. */
    const patchErrand = (body: unknown, ifMatch: string | null = READ_VERSION) =>
      call('PATCH', `/${ERRAND_ID}`, { body, headers: ifMatch === null ? {} : { 'if-match': ifMatch } });

    beforeEach(() => {
      upstream.get.mockResolvedValue({ data: { ...errand, version: 4 }, message: 'success' });
    });

    it('sends only the changed fields, with the version the client read', async () => {
      upstream.patch.mockResolvedValue({ data: { ...errand, title: 'Ny titel' }, message: 'success' });

      const response = await patchErrand({ title: 'Ny titel', assignedUserId: mockAdUsername });

      expect(response.status).toBe(200);
      expect(upstream.patch).toHaveBeenCalledWith({
        url: `${ERRANDS_URL}/${ERRAND_ID}`,
        data: { title: 'Ny titel', assignedUserId: mockAdUsername },
        headers: { 'If-Match': READ_VERSION },
        sentBy: sentByHandler,
      });
    });

    it('saves a company stakeholder with its organization number from LegalEntity when the one sent is not valid', async () => {
      upstream.patch.mockResolvedValue({ data: errand, message: 'success' });
      upstream.get.mockImplementation(({ url }: { url: string }) =>
        Promise.resolve({ data: url.startsWith('legalentity/') ? mockOrganizationNumberDigits : errand, message: 'success' }),
      );
      const company = { externalId: mockOrganizationPartyId, externalIdType: 'COMPANY', role: 'PRIMARY' };

      const response = await patchErrand({
        stakeholders: [{ ...company, parameters: [{ key: 'organizationNumber', values: [mockInvalidOrganizationNumberDigits] }] }],
      });

      expect(response.status).toBe(200);
      expect(upstream.patch).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            stakeholders: [
              { ...company, parameters: [{ key: 'organizationNumber', displayName: 'Organisationsnummer', values: [mockOrganizationNumberDigits] }] },
            ],
          },
        }),
      );
    });

    it('saves a sole trader without asking LegalEntity, and never passes on the personal number sent back', async () => {
      upstream.patch.mockResolvedValue({ data: errand, message: 'success' });
      upstream.get.mockResolvedValue({ data: errand, message: 'success' });
      const soleTrader = { externalId: mockOrganizationPartyId, externalIdType: 'COMPANY', role: 'PRIMARY' };

      const response = await patchErrand({ stakeholders: [{ ...soleTrader, organizationNumber: mockPersonNumber }] });

      expect(response.status).toBe(200);
      expect(upstream.patch).toHaveBeenCalledWith(expect.objectContaining({ data: { stakeholders: [{ ...soleTrader, parameters: [] }] } }));
      expect(JSON.stringify(upstream.patch.mock.calls)).not.toContain(mockPersonNumber.slice(2));
      expect(JSON.stringify(upstream.get.mock.calls)).not.toContain('legalentity/');
    });

    it('returns the errand read again after saving, since the PATCH answer carries the version from before it', async () => {
      upstream.patch.mockResolvedValue({ data: { ...errand, status: 'SOLVED', version: 3 }, message: 'success' });
      upstream.get.mockResolvedValue({ data: { ...errand, status: 'SOLVED', version: 4 }, message: 'success' });

      const response = await patchErrand({ status: 'SOLVED' });

      expect(await response.json()).toMatchObject({ data: { status: 'SOLVED', version: 4 } });
      expect(upstream.get).toHaveBeenCalledWith({ url: `${ERRANDS_URL}/${ERRAND_ID}`, sentBy: sentByHandler });
    });

    it("returns the saved errand with the person stakeholders' personal numbers, like GET", async () => {
      const stakeholder = { externalId: mockCitizenPartyId, externalIdType: 'PRIVATE', role: 'PRIMARY' };
      upstream.patch.mockResolvedValue({ data: errand, message: 'success' });
      upstream.get.mockImplementation(({ url }: { url: string }) =>
        Promise.resolve({
          data: url.startsWith('citizen/') ? mockPersonNumber : { ...errand, status: 'SOLVED', stakeholders: [stakeholder] },
          message: 'success',
        }),
      );

      const response = await patchErrand({ status: 'SOLVED' });

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        data: { status: 'SOLVED', stakeholders: [{ ...stakeholder, personNumber: mockPersonNumber }] },
      });
    });

    it('answers 428 to an update without If-Match, so no change overwrites another unseen', async () => {
      const response = await patchErrand({ title: 'Ny titel' }, null);

      expect(response.status).toBe(428);
      expect(upstream.patch).not.toHaveBeenCalled();
    });

    it.each([
      ['a bare number', '3'],
      ['a weak ETag', 'W/"3"'],
      ['a wildcard', '*'],
    ])('answers 400 to If-Match as %s', async (_label, ifMatch) => {
      const response = await patchErrand({ title: 'Ny titel' }, ifMatch);

      expect(response.status).toBe(400);
      expect(upstream.patch).not.toHaveBeenCalled();
    });

    it.each([
      ['a server-managed field', { version: 3 }],
      ['a parameter version', { parameters: [{ key: 'contactReason', values: ['Fråga'], version: 2 }] }],
      [
        'a facility parameter, which is saved through /facilities',
        { parameters: [{ key: 'propertyDesignation', values: [mockPropertyDesignation] }] },
      ],
      ['an unknown priority', { priority: 'URGENT' }],
    ])('answers 400 to %s, naming the problem', async (_label, body) => {
      const response = await patchErrand(body);

      expect(response.status).toBe(400);
      expect(((await response.json()) as { message: string }).message).not.toMatch(/check 'errors'/);
      expect(upstream.patch).not.toHaveBeenCalled();
    });

    it('keeps the saved facilities when the update replaces the parameters', async () => {
      const facility = { key: 'propertyDesignation', displayName: 'Fastighetsbeteckning', group: 'facility', values: [mockPropertyDesignation] };
      upstream.get.mockImplementation(({ url }: { url: string }) =>
        Promise.resolve({
          data: url.endsWith('/parameters')
            ? [
                { key: 'contactReason', values: ['Fråga'], version: 1 },
                { ...facility, version: 3 },
              ]
            : errand,
          message: 'success',
        }),
      );
      upstream.patch.mockResolvedValue({ data: errand, message: 'success' });

      const response = await patchErrand({ parameters: [{ key: 'contactReason', values: ['Klagomål'] }] });

      expect(response.status).toBe(200);
      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: `${ERRANDS_URL}/${ERRAND_ID}/parameters` }));
      expect(upstream.patch).toHaveBeenCalledWith(
        expect.objectContaining({ data: { parameters: [{ key: 'contactReason', values: ['Klagomål'] }, facility] } }),
      );
    });

    describe("changes only the errand's handler may make", () => {
      beforeEach(() => {
        upstream.patch.mockResolvedValue({ data: errand, message: 'success' });
      });

      it("saves a priority change by the errand's handler", async () => {
        upstream.get.mockResolvedValue({ data: { ...errand, assignedUserId: mockAdUsername, priority: 'MEDIUM' }, message: 'success' });

        const response = await patchErrand({ priority: 'HIGH' });

        expect(response.status).toBe(200);
        expect(upstream.patch).toHaveBeenCalledWith(expect.objectContaining({ data: { priority: 'HIGH' } }));
      });

      it("answers 403 to a priority change on someone else's errand", async () => {
        upstream.get.mockResolvedValue({ data: { ...errand, assignedUserId: 'other01', priority: 'MEDIUM' }, message: 'success' });

        const response = await patchErrand({ priority: 'HIGH' });

        expect(response.status).toBe(403);
        expect(upstream.patch).not.toHaveBeenCalled();
      });

      it("answers 403 to a status change on someone else's errand", async () => {
        upstream.get.mockResolvedValue({ data: { ...errand, assignedUserId: 'other01', status: 'ONGOING' }, message: 'success' });

        const response = await patchErrand({ status: 'PENDING' });

        expect(response.status).toBe(403);
        expect(upstream.patch).not.toHaveBeenCalled();
      });

      it("lets anyone reopen someone else's closed errand", async () => {
        upstream.get.mockResolvedValue({ data: { ...errand, assignedUserId: 'other01', status: 'SOLVED' }, message: 'success' });

        const response = await patchErrand({ status: 'ONGOING' });

        expect(response.status).toBe(200);
      });
    });

    describe('labels', () => {
      beforeEach(() => {
        upstream.patch.mockResolvedValue({ data: errand, message: 'success' });
      });

      it('sends the labels upstream by id and version only', async () => {
        const response = await patchErrand({ labels: [{ id: mockSupportLabelId, version: 2 }] });

        expect(response.status).toBe(200);
        expect(upstream.patch).toHaveBeenCalledWith(expect.objectContaining({ data: { labels: [{ id: mockSupportLabelId, version: 2 }] } }));
      });

      it('answers 400 to a label sent with more than its id and version', async () => {
        const response = await patchErrand({ labels: [{ id: mockSupportLabelId, resourceName: 'TYPE', labels: [] }] });

        expect(response.status).toBe(400);
        expect(upstream.patch).not.toHaveBeenCalled();
      });
    });

    it.each([
      [412, 'If-Match version does not match current resource version'],
      [409, 'The errand was changed by someone else'],
    ])('passes on an upstream %i with its message', async (status, message) => {
      upstream.patch.mockRejectedValue(new HttpException(status, message));

      const response = await patchErrand({ title: 'Ny titel' });

      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ message });
    });
  });
});
