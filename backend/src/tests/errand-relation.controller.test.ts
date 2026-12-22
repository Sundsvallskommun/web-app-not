// Drives the errand relation routes over HTTP through the real App - auth, permissions and validation - with only the
// upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';

import {
  mockByggrCaseId,
  mockCaseDataErrandId,
  mockCaseDataErrandNumber,
  mockMexErrandId,
  mockMexErrandNumber,
  mockMunicipalityId,
  mockRelationId,
  mockSecondaryRelationId,
  mockSecondarySupportErrandId,
  mockSupportErrandId,
  mockSupportErrandNumber,
  mockSupportNamespace,
  mockUser,
} from './helpers/mock-data';
import { startServer, TestServer } from './helpers/server';
import { loginCookie } from './helpers/session';

const upstream = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));

vi.mock('@/services/api.service', () => ({
  default: class {
    get = upstream.get;
    post = upstream.post;
    delete = upstream.delete;
  },
}));

vi.mock('@/utils/redis', () => ({
  isRedisReady: () => true,
  closeRedisClient: () => Promise.resolve(),
  destroyRedisClient: () => undefined,
}));

const ERRAND_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const MEX_ERRAND_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/SBK_MEX/errands/${mockMexErrandId}`;
const RELATIONS_URL = `${getApiBase('relations')}/${mockMunicipalityId}/relations`;
const casedataErrandUrl = (namespace: string) => `${getApiBase('case-data')}/${mockMunicipalityId}/${namespace}/errands/${mockCaseDataErrandId}`;
const caseTypesUrl = (namespace: string) => `${getApiBase('case-data')}/${mockMunicipalityId}/${namespace}/metadata/casetypes`;
const CASE_STATUS_URL = `${getApiBase('casestatus')}/${mockMunicipalityId}/errands/statuses`;

const ownErrand = { id: mockSupportErrandId, errandNumber: mockSupportErrandNumber };
const notErrandEnd = { resourceId: mockSupportErrandId, type: 'case', service: 'supportmanagement', namespace: mockSupportNamespace };
const mexEnd = { resourceId: mockMexErrandId, type: 'case', service: 'supportmanagement', namespace: 'SBK_MEX' };
const caseDataEnd = { resourceId: mockCaseDataErrandId, type: 'case', service: 'case-data', namespace: 'SBK_PARKING_PERMIT' };

const linkToMex = { id: mockRelationId, type: 'LINK', created: '2026-12-01T10:00:00+01:00', source: notErrandEnd, target: mexEnd };
const handoverFromCaseData = { id: mockSecondaryRelationId, type: 'HANDOVER', source: caseDataEnd, target: notErrandEnd };

const mexCase = {
  caseId: mockMexErrandId,
  errandNumber: mockMexErrandNumber,
  system: 'SUPPORT_MANAGEMENT',
  namespace: 'SBK_MEX',
  status: 'Under behandling',
};
const caseDataCase = {
  caseId: mockCaseDataErrandId,
  errandNumber: mockCaseDataErrandNumber,
  system: 'CASE_DATA',
  namespace: 'SBK_PARKING_PERMIT',
  status: 'Ärendet är registrerat',
};
const byggrCase = { caseId: mockByggrCaseId, errandNumber: mockByggrCaseId, system: 'BYGGR', status: 'Inkommet' };

const notFound = () => Promise.reject(new HttpException(404, 'Not found'));
const gatewayError = () => Promise.reject(new HttpException(500, 'Internal server error from gateway'));

interface UpstreamWorld {
  ownErrandExists?: boolean;
  relations?: object[];
  /** All the relations Relations holds, when more than the page it answers. */
  totalRecords?: number;
  relation?: object;
  mexErrand?: object | 'removed' | 'failing';
  /** The Casedata errand at the other end of a relation, in either namespace; removed unless a spec gives one. */
  casedataErrand?: object | 'removed';
  /** Casedata's case types, which it cannot read for SBK_MEX. */
  caseTypes?: object[];
  cases?: object[] | 'failing';
}

/** Answers each upstream GET by url, as the services would. */
const upstreamHas = ({
  ownErrandExists = true,
  relations = [],
  totalRecords,
  relation,
  mexErrand = { errandNumber: mockMexErrandNumber, title: 'Markupplåtelse', status: 'ONGOING' },
  casedataErrand = 'removed',
  caseTypes = [{ type: 'PARKING_PERMIT', displayName: 'Nytt parkeringstillstånd' }],
  cases = [],
}: UpstreamWorld) =>
  upstream.get.mockImplementation(({ url }: { url: string }) => {
    if (url === ERRAND_URL) return ownErrandExists ? Promise.resolve({ data: ownErrand, message: 'success' }) : notFound();
    if (url === MEX_ERRAND_URL) {
      if (mexErrand === 'removed') return notFound();
      return mexErrand === 'failing' ? gatewayError() : Promise.resolve({ data: mexErrand, message: 'success' });
    }
    if (url === casedataErrandUrl('SBK_PARKING_PERMIT') || url === casedataErrandUrl('SBK_MEX')) {
      return casedataErrand === 'removed' ? notFound() : Promise.resolve({ data: casedataErrand, message: 'success' });
    }
    if (url === caseTypesUrl('SBK_PARKING_PERMIT')) return Promise.resolve({ data: caseTypes, message: 'success' });
    // Case types are cached for an hour, so the failure is played in a namespace no other spec reads them for.
    if (url === caseTypesUrl('SBK_MEX')) return gatewayError();
    if (url === RELATIONS_URL) return Promise.resolve({ data: { relations, ...(totalRecords && { _meta: { totalRecords } }) }, message: 'success' });
    if (url.startsWith(`${RELATIONS_URL}/`)) return relation ? Promise.resolve({ data: relation, message: 'success' }) : notFound();
    if (url === CASE_STATUS_URL) return cases === 'failing' ? gatewayError() : Promise.resolve({ data: cases, message: 'success' });
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });

describe('ErrandRelationController', () => {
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
    Object.values(upstream).forEach(fn => fn.mockReset());
  });

  const call = (path: string, init: { method?: string; body?: unknown; errandId?: string } = {}, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${init.errandId ?? mockSupportErrandId}/relations${path}`, {
      method: init.method ?? 'GET',
      headers: { cookie, 'content-type': 'application/json' },
      ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
    });

  describe('GET /', () => {
    it('lists relations in both directions, resolving SupportManagement errands through CaseStatus', async () => {
      upstreamHas({ relations: [linkToMex, handoverFromCaseData], cases: [mexCase] });

      const response = await call('');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        data: [
          {
            id: mockRelationId,
            type: 'LINK',
            direction: 'OUTGOING',
            removable: true,
            created: linkToMex.created,
            related: mexEnd,
            relatedErrand: mexCase,
            relatedTitle: 'Markupplåtelse',
            relatedStatus: 'ONGOING',
          },
          { id: mockSecondaryRelationId, type: 'HANDOVER', direction: 'INCOMING', removable: false, related: caseDataEnd },
        ],
        message: 'success',
      });
      expect(upstream.get).toHaveBeenCalledWith(
        expect.objectContaining({
          url: RELATIONS_URL,
          params: {
            filter: `source.resourceId:'${mockSupportErrandId}' or target.resourceId:'${mockSupportErrandId}'`,
            sortDirection: 'ASC',
            limit: 100,
          },
        }),
      );
      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: CASE_STATUS_URL, params: { errandNumber: mockMexErrandNumber } }));
    });

    it("resolves a Casedata errand: CaseStatus's entry by its number, caseMeaning as title, its case type's name, NEW while just come in", async () => {
      upstreamHas({
        relations: [handoverFromCaseData],
        casedataErrand: {
          id: Number(mockCaseDataErrandId),
          errandNumber: mockCaseDataErrandNumber,
          caseType: 'PARKING_PERMIT',
          status: { statusType: 'Ärende inkommit' },
          extraParameters: [{ key: 'caseMeaning', values: ['Laga gatlampan'] }],
        },
        cases: [caseDataCase],
      });

      const response = await call('');

      expect(response.status).toBe(200);
      expect(((await response.json()) as { data: object[] }).data).toEqual([
        {
          id: mockSecondaryRelationId,
          type: 'HANDOVER',
          direction: 'INCOMING',
          removable: false,
          related: caseDataEnd,
          relatedErrand: caseDataCase,
          relatedTitle: 'Laga gatlampan',
          relatedStatus: 'NEW',
          relatedCaseType: 'Nytt parkeringstillstånd',
        },
      ]);
    });

    it('shows a Casedata errand past its first status without a status code, and its case type by code when the case types cannot be read', async () => {
      const toMex = { ...handoverFromCaseData, source: { ...caseDataEnd, namespace: 'SBK_MEX' } };
      upstreamHas({
        relations: [toMex],
        casedataErrand: { errandNumber: mockCaseDataErrandNumber, caseType: 'MEX_OTHER', status: { statusType: 'Under utredning' } },
      });

      const response = await call('');

      const [relation] = ((await response.json()) as { data: object[] }).data;
      expect(relation).toMatchObject({ relatedCaseType: 'MEX_OTHER' });
      expect(relation).not.toHaveProperty('relatedStatus');
    });

    it('leaves a removed errand unresolved', async () => {
      upstreamHas({ relations: [linkToMex], mexErrand: 'removed' });

      const response = await call('');

      expect(response.status).toBe(200);
      expect(((await response.json()) as { data: object[] }).data[0]).not.toHaveProperty('relatedErrand');
    });

    it.each([
      ['its errand cannot be read', { mexErrand: 'failing' as const }],
      ['CaseStatus fails', { cases: 'failing' as const }],
    ])('still lists every relation when %s, leaving that one unresolved', async (_reason, failure) => {
      upstreamHas({ relations: [linkToMex, handoverFromCaseData], ...failure });

      const response = await call('');

      expect(response.status).toBe(200);
      const { data } = (await response.json()) as { data: { id: string }[] };
      expect(data.map(relation => relation.id)).toEqual([mockRelationId, mockSecondaryRelationId]);
      expect(data[0]).not.toHaveProperty('relatedErrand');
    });

    it('does not read errands in namespaces NOT does not show', async () => {
      const hidden = { ...linkToMex, target: { ...mexEnd, namespace: 'SOME_OTHER_NAMESPACE' } };
      upstreamHas({ relations: [hidden] });

      const response = await call('');

      expect(response.status).toBe(200);
      expect(((await response.json()) as { data: object[] }).data[0]).not.toHaveProperty('relatedErrand');
      expect(upstream.get).toHaveBeenCalledTimes(2);
    });

    it('answers 404 for an errand outside the namespace', async () => {
      upstreamHas({ ownErrandExists: false, relations: [linkToMex] });

      expect((await call('')).status).toBe(404);
    });

    it('answers 400 to an errand id that is not a UUID', async () => {
      expect((await call('', { errandId: mockSupportErrandNumber })).status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });

    it('answers 403 without the permission', async () => {
      expect((await call('', {}, unprivilegedCookie)).status).toBe(403);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('POST /', () => {
    const created = { data: '', message: 'success', location: `/${RELATIONS_URL}/${mockRelationId}` };

    it.each([
      ['a SupportManagement errand', mexCase, { resourceId: mockMexErrandId, type: 'case', service: 'supportmanagement', namespace: 'SBK_MEX' }],
      ['a CaseData errand', caseDataCase, { resourceId: mockCaseDataErrandId, type: 'case', service: 'case-data', namespace: 'SBK_PARKING_PERMIT' }],
      ['an errand in a system without namespaces', byggrCase, { resourceId: mockByggrCaseId, type: 'case', service: 'byggr' }],
    ])('links with %s, naming it as CaseStatus places it', async (_kind, found, target) => {
      upstreamHas({ cases: [found] });
      upstream.post.mockResolvedValue(created);

      const response = await call('', { method: 'POST', body: { errandNumber: found.errandNumber, caseId: found.caseId } });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({
        data: { id: mockRelationId, type: 'LINK', direction: 'OUTGOING', removable: true, related: target, relatedErrand: found },
        message: 'success',
      });
      expect(upstream.post).toHaveBeenCalledWith(
        expect.objectContaining({ url: RELATIONS_URL, data: { type: 'LINK', source: notErrandEnd, target } }),
      );
    });

    it.each([
      ['another caseId', [{ ...mexCase, caseId: mockSecondarySupportErrandId }]],
      ['a namespace NOT does not show', [{ ...mexCase, namespace: 'SOME_OTHER_NAMESPACE' }]],
      ['no hit at all', []],
    ])('answers 404 when CaseStatus has %s', async (_reason, cases) => {
      upstreamHas({ cases });

      const response = await call('', { method: 'POST', body: { errandNumber: mockMexErrandNumber, caseId: mockMexErrandId } });

      expect(response.status).toBe(404);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('answers 409 when the errands are related already, in either direction', async () => {
      const fromMex = { ...linkToMex, source: mexEnd, target: notErrandEnd };
      upstreamHas({ relations: [fromMex], cases: [mexCase] });

      const response = await call('', { method: 'POST', body: { errandNumber: mockMexErrandNumber, caseId: mockMexErrandId } });

      expect(response.status).toBe(409);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it.each([
      ['a link with itself', { errandNumber: mockSupportErrandNumber, caseId: mockSupportErrandId }],
      ['a blank errand number', { errandNumber: ' ', caseId: mockMexErrandId }],
      ['no caseId', { errandNumber: mockMexErrandNumber }],
      ['a field set by the BFF', { errandNumber: mockMexErrandNumber, caseId: mockMexErrandId, service: 'case-data' }],
    ])('answers 400 to %s without calling upstream', async (_reason, body) => {
      const response = await call('', { method: 'POST', body });

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /:relationId', () => {
    it('removes a link the errand made', async () => {
      upstreamHas({ relation: linkToMex });
      upstream.delete.mockResolvedValue({ data: '', message: 'success' });

      const response = await call(`/${mockRelationId}`, { method: 'DELETE' });

      expect(response.status).toBe(204);
      expect(upstream.delete).toHaveBeenCalledWith(expect.objectContaining({ url: `${RELATIONS_URL}/${mockRelationId}` }));
    });

    it.each([
      ['a relation made to the errand', { ...linkToMex, source: mexEnd, target: notErrandEnd }],
      ['a relation other than a link', { ...linkToMex, type: 'REFERRED_FROM' }],
    ])('answers 403 to %s', async (_kind, relation) => {
      upstreamHas({ relation });

      expect((await call(`/${mockRelationId}`, { method: 'DELETE' })).status).toBe(403);
      expect(upstream.delete).not.toHaveBeenCalled();
    });

    it("answers 404 to another errand's relation", async () => {
      upstreamHas({ relation: { ...handoverFromCaseData, target: mexEnd } });

      expect((await call(`/${mockSecondaryRelationId}`, { method: 'DELETE' })).status).toBe(404);
      expect(upstream.delete).not.toHaveBeenCalled();
    });

    it('answers 400 to a relation id that is not a UUID', async () => {
      expect((await call('/LINK', { method: 'DELETE' })).status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });
});
