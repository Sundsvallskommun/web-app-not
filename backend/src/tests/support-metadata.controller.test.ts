// Drives the SupportManagement metadata route over HTTP through the real App, with only the upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CATEGORIZATION_ROOT } from '@/config/supportmanagement';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';

import { mockAdUsername, mockMunicipalityId, mockSupportNamespace, mockUser } from './helpers/mock-data';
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

const METADATA_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/metadata`;
const metadata = {
  categories: [{ name: 'CATEGORY', displayName: 'Kategori', types: [{ name: 'TYPE', displayName: 'Typ' }] }],
  statuses: [{ name: 'NEW', displayName: 'Ny', sortOrder: null }],
  labels: { labelStructure: [{ classification: 'CATEGORY', resourceName: 'CATEGORY', labels: [] }] },
};

/** Matches the session user the upstream requests are sent on behalf of. */
const sentByHandler = expect.objectContaining({ username: mockAdUsername }) as unknown;

describe('SupportMetadataController', () => {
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

  const getMetadata = (cookie = handlerCookie) => fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/metadata`, { headers: { cookie } });

  it('returns the metadata of the configured municipality and namespace, on behalf of the user', async () => {
    upstream.get.mockResolvedValue({ data: metadata, message: 'success' });

    const response = await getMetadata();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: metadata, message: 'success' });
    expect(upstream.get).toHaveBeenCalledWith({ url: METADATA_URL, sentBy: sentByHandler });
  });

  it('returns the labels below the categorization root', async () => {
    const root = { classification: 'ROOT', resourceName: CATEGORIZATION_ROOT, labels: metadata.labels.labelStructure };
    const tagRoot = { classification: 'ROOT', resourceName: 'TAGROOT', labels: [] };
    upstream.get.mockResolvedValue({ data: { ...metadata, labels: { labelStructure: [tagRoot, root] } }, message: 'success' });

    const response = await getMetadata();

    expect(await response.json()).toEqual({ data: metadata, message: 'success' });
  });

  it('passes on an upstream error', async () => {
    upstream.get.mockRejectedValue(new HttpException(502, 'Bad gateway'));

    const response = await getMetadata();

    expect(response.status).toBe(502);
  });

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await getMetadata(unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });
});
