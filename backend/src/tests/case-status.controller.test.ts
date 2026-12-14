// Drives the CaseStatus errand search over HTTP through the real App - auth, permissions and validation - with only the
// upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';

import {
  mockByggrCaseId,
  mockCaseDataErrandId,
  mockCaseDataErrandNumber,
  mockMexErrandId,
  mockMexErrandNumber,
  mockMunicipalityId,
  mockPropertyDesignation,
  mockSupportErrandId,
  mockSupportErrandNumber,
  mockSupportNamespace,
  mockUser,
} from './helpers/mock-data';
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

const CASE_STATUS_URL = `${getApiBase('casestatus')}/${mockMunicipalityId}/errands/statuses`;

const ownCase = {
  caseId: mockSupportErrandId,
  errandNumber: mockSupportErrandNumber,
  system: 'SUPPORT_MANAGEMENT',
  namespace: mockSupportNamespace,
  firstSubmitted: '2026-12-01T10:00:00+01:00',
};
const mexCase = {
  caseId: mockMexErrandId,
  errandNumber: mockMexErrandNumber,
  system: 'SUPPORT_MANAGEMENT',
  namespace: 'SBK_MEX',
  firstSubmitted: '2026-12-05T10:00:00+01:00',
};
const byggrCase = { caseId: mockByggrCaseId, errandNumber: mockByggrCaseId, system: 'BYGGR', firstSubmitted: '2026-11-01T10:00:00+01:00' };
const hiddenNamespaceCase = { ...mexCase, caseId: mockCaseDataErrandId, errandNumber: mockCaseDataErrandNumber, namespace: 'SOME_OTHER_NAMESPACE' };
const hiddenSystemCase = { caseId: mockCaseDataErrandId, errandNumber: mockCaseDataErrandNumber, system: 'SOME_OTHER_SYSTEM' };
const withoutCaseId = { errandNumber: mockCaseDataErrandNumber, system: 'BYGGR' };

describe('CaseStatusController', () => {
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

  const search = (query: string, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/casestatus/errands${query}`, { headers: { cookie } });

  it('searches by errand number and by property designation, and keeps the errands NOT shows, latest first', async () => {
    upstream.get.mockImplementation(({ params }: { params: Record<string, string> }) =>
      Promise.resolve({
        data: 'errandNumber' in params ? [ownCase, hiddenNamespaceCase] : [byggrCase, mexCase, ownCase, hiddenSystemCase, withoutCaseId],
        message: 'success',
      }),
    );

    const response = await search(`?query=${encodeURIComponent(mockPropertyDesignation)}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [mexCase, ownCase, byggrCase], message: 'success' });
    expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: CASE_STATUS_URL, params: { errandNumber: mockPropertyDesignation } }));
    expect(upstream.get).toHaveBeenCalledWith(
      expect.objectContaining({ url: CASE_STATUS_URL, params: { propertyDesignation: mockPropertyDesignation } }),
    );
  });

  it.each(['', '?query=', '?query=%20%20', '?query=N', '?query=NOT-*', '?query=NOT%0A1', `?query=${mockSupportErrandNumber}&system=BYGGR`])(
    'answers 400 to %s without calling upstream',
    async query => {
      expect((await search(query)).status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    },
  );

  it('answers 403 without the permission', async () => {
    expect((await search(`?query=${mockSupportErrandNumber}`, unprivilegedCookie)).status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });
});
