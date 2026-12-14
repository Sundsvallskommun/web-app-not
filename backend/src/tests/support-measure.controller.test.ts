// Drives the measure routes over HTTP through the real App - auth, permissions, multer and validation - with only the
// upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';

import {
  mockAdUsername,
  mockMunicipalityId,
  mockSupportAttachmentId,
  mockSupportErrandId,
  mockSupportMeasureId,
  mockSupportNamespace,
  mockUser,
} from './helpers/mock-data';
import { startServer, TestServer } from './helpers/server';
import { loginCookie } from './helpers/session';

const upstream = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));

vi.mock('@/services/api.service', () => ({
  default: class {
    get = upstream.get;
    post = upstream.post;
    patch = upstream.patch;
    delete = upstream.delete;
  },
}));

vi.mock('@/utils/redis', () => ({
  isRedisReady: () => true,
  closeRedisClient: () => Promise.resolve(),
  destroyRedisClient: () => undefined,
}));

const ERRAND_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const MEASURES_URL = `${ERRAND_URL}/measures`;
const MEASURE_URL = `${MEASURES_URL}/${mockSupportMeasureId}`;
const ERRAND_VERSION = 8;
const READ_VERSION = `"${String(ERRAND_VERSION)}"`;

const todo = { id: mockSupportMeasureId, type: 'INTERNAL', title: 'Ring tillbaka', status: 'ACTIVE', version: 1 };
const customerAction = { id: 'cccccccc-dddd-4eee-8fff-000000000008', type: 'EXTERNAL', title: 'Skicka ritning', status: 'ACTIVE', version: 1 };

/** Answers the errand, the measure list and the measure by url. */
const upstreamHas = (errand: object = { status: 'ONGOING', version: ERRAND_VERSION }) =>
  upstream.get.mockImplementation(({ url }: { url: string }) => {
    const data = url === ERRAND_URL ? errand : url === MEASURES_URL ? [todo, customerAction] : todo;
    return Promise.resolve({ data, message: 'success' });
  });

const fileForm = (type = 'application/pdf') => {
  const form = new FormData();
  form.append('file', new Blob(['%PDF'], { type }), 'Bilaga.pdf');
  return form;
};

/** One request per write route, each valid as it stands. */
const WRITES: [string, string, string, () => unknown][] = [
  ['create', 'POST', '', () => ({ type: 'INTERNAL', title: 'Ring tillbaka' })],
  ['update', 'PATCH', `/${mockSupportMeasureId}`, () => ({ status: 'COMPLETED' })],
  ['delete', 'DELETE', `/${mockSupportMeasureId}`, () => undefined],
  ['file upload', 'POST', `/${mockSupportMeasureId}/attachments`, () => fileForm()],
  ['file unlink', 'DELETE', `/${mockSupportMeasureId}/attachments/${mockSupportAttachmentId}`, () => undefined],
];

const anyUpstreamWrite = () => [upstream.post, upstream.patch, upstream.delete].some(fn => fn.mock.calls.length > 0);

describe('SupportMeasureController', () => {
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
    upstreamHas();
  });

  /** Sends If-Match with the errand version read, unless given another or null for none. A FormData body goes as multipart. */
  const call = (path: string, init: { method?: string; body?: unknown; ifMatch?: string | null } = {}, cookie = handlerCookie) => {
    const ifMatch = init.ifMatch === undefined ? READ_VERSION : init.ifMatch;
    const multipart = init.body instanceof FormData;
    return fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${mockSupportErrandId}/measures${path}`, {
      method: init.method ?? 'GET',
      headers: { cookie, ...(!multipart && { 'content-type': 'application/json' }), ...(ifMatch !== null && { 'if-match': ifMatch }) },
      ...(init.body !== undefined && { body: multipart ? (init.body as FormData) : JSON.stringify(init.body) }),
    });
  };

  it('answers 403 without the permission', async () => {
    const response = await call('', {}, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  it('lists the measures of every type', async () => {
    const response = await call('');

    expect(await response.json()).toEqual({ data: [todo, customerAction], message: 'success' });
  });

  describe.each(WRITES)('every write: %s', (_name, method, path, body) => {
    it.each([
      ['412 when the errand has changed since it was read', 412, { status: 'ONGOING', version: ERRAND_VERSION }, '"7"'],
      ['428 without If-Match', 428, { status: 'ONGOING', version: ERRAND_VERSION }, null],
      ['403 on a closed errand', 403, { status: 'SOLVED', version: ERRAND_VERSION }, READ_VERSION],
      ['502 when SupportManagement leaves out the errand version', 502, { status: 'ONGOING' }, READ_VERSION],
    ])('answers %s, without writing', async (_case, status, errand, ifMatch) => {
      upstreamHas(errand);

      const response = await call(path, { method, body: body(), ifMatch });

      expect(response.status).toBe(status);
      expect(anyUpstreamWrite()).toBe(false);
    });
  });

  describe('POST /', () => {
    it("adds the measure as the user, as a handler, to anyone's errand, and answers 201 with it and the errand version", async () => {
      upstreamHas({ status: 'ONGOING', version: ERRAND_VERSION, assignedUserId: 'other01' });
      upstream.post.mockResolvedValue({ data: '', message: 'success', location: `/${MEASURE_URL}` });

      const response = await call('', { method: 'POST', body: { type: 'INTERNAL', title: 'Ring tillbaka', dueAt: '2026-12-31T00:00:00+01:00' } });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ data: { measure: todo, errandVersion: ERRAND_VERSION }, message: 'success' });
      expect(upstream.post).toHaveBeenCalledWith(
        expect.objectContaining({
          url: MEASURES_URL,
          data: {
            type: 'INTERNAL',
            title: 'Ring tillbaka',
            dueAt: '2026-12-31T00:00:00+01:00',
            status: 'ACTIVE',
            addedByUser: mockAdUsername,
            addedByRole: 'HANDLER',
          },
        }),
      );
    });

    it('answers 502 when SupportManagement does not say where the measure was saved', async () => {
      upstream.post.mockResolvedValue({ data: '', message: 'success' });

      const response = await call('', { method: 'POST', body: { type: 'INTERNAL', title: 'Ring tillbaka' } });

      expect(response.status).toBe(502);
    });

    it.each([
      ['no title', { type: 'INTERNAL' }],
      ['a blank title', { type: 'INTERNAL', title: '  ' }],
      ['a title too long', { type: 'INTERNAL', title: 'x'.repeat(256) }],
      ['a description too long', { type: 'INTERNAL', title: 'x', description: 'x'.repeat(3001) }],
      ['an unknown type', { type: 'OBSERVATION', title: 'x' }],
      ['no type', { title: 'x' }],
      ['an unknown status', { type: 'INTERNAL', title: 'x', status: 'DONE' }],
      ['a due date without a time', { type: 'INTERNAL', title: 'x', dueAt: '2026-12-31' }],
      ['a due date without an offset', { type: 'INTERNAL', title: 'x', dueAt: '2026-12-31T00:00:00' }],
      ['a field set by the BFF', { type: 'INTERNAL', title: 'x', addedByRole: 'PRIMARY' }],
      ['completedAt, which the BFF sets', { type: 'INTERNAL', title: 'x', completedAt: '2026-12-10T09:00:00Z' }],
    ])('answers 400 to %s', async (_case, body) => {
      const response = await call('', { method: 'POST', body });

      expect(response.status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /:measureId', () => {
    it('passes the change on, with completedAt when completed, and answers with the measure and the errand version', async () => {
      const done = { ...todo, status: 'COMPLETED', version: 2 };
      upstream.patch.mockResolvedValue({ data: done, message: 'success' });

      const response = await call(`/${mockSupportMeasureId}`, { method: 'PATCH', body: { status: 'COMPLETED' } });

      expect(await response.json()).toEqual({ data: { measure: done, errandVersion: ERRAND_VERSION }, message: 'success' });
      expect(upstream.patch).toHaveBeenCalledWith(
        expect.objectContaining({ url: MEASURE_URL, data: { status: 'COMPLETED', completedAt: expect.any(String) as string } }),
      );
    });

    it('leaves completedAt alone on any other change, as SupportManagement cannot clear it', async () => {
      upstream.patch.mockResolvedValue({ data: todo, message: 'success' });

      await call(`/${mockSupportMeasureId}`, { method: 'PATCH', body: { status: 'ACTIVE' } });

      const [[{ data }]] = upstream.patch.mock.calls as [[{ data: object }]];
      expect(data).not.toHaveProperty('completedAt', expect.anything());
    });

    it.each([
      ['a type', `/${mockSupportMeasureId}`, { type: 'EXTERNAL' }],
      ['a blank title', `/${mockSupportMeasureId}`, { title: ' ' }],
      ['a measure id that is not a UUID', '/not-a-uuid', { status: 'COMPLETED' }],
    ])('answers 400 to %s', async (_case, path, body) => {
      const response = await call(path, { method: 'PATCH', body });

      expect(response.status).toBe(400);
    });
  });

  it('removes a measure and answers with the errand version', async () => {
    upstream.delete.mockResolvedValue({ data: '', message: 'success' });

    const response = await call(`/${mockSupportMeasureId}`, { method: 'DELETE' });

    expect(await response.json()).toEqual({ data: { errandVersion: ERRAND_VERSION }, message: 'success' });
    expect(upstream.delete).toHaveBeenCalledWith(expect.objectContaining({ url: MEASURE_URL }));
  });

  describe('files', () => {
    it('uploads the file to the measure and answers 201 with its id and the errand version', async () => {
      upstream.post.mockResolvedValue({ data: '', message: 'success', location: `/${ERRAND_URL}/attachments/${mockSupportAttachmentId}` });

      const response = await call(`/${mockSupportMeasureId}/attachments`, { method: 'POST', body: fileForm() });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ data: { id: mockSupportAttachmentId, errandVersion: ERRAND_VERSION }, message: 'success' });
      const [[{ url, data }]] = upstream.post.mock.calls as [[{ url: string; data: FormData }]];
      expect(url).toBe(`${MEASURE_URL}/attachments`);
      expect((data.get('attachment') as File).name).toBe('Bilaga.pdf');
    });

    it('answers 415 to a file type that is not allowed', async () => {
      const response = await call(`/${mockSupportMeasureId}/attachments`, { method: 'POST', body: fileForm('text/html') });

      expect(response.status).toBe(415);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('only unlinks a file from the measure, leaving it on the errand', async () => {
      upstream.delete.mockResolvedValue({ data: '', message: 'success' });

      const response = await call(`/${mockSupportMeasureId}/attachments/${mockSupportAttachmentId}`, { method: 'DELETE' });

      expect(await response.json()).toEqual({ data: { errandVersion: ERRAND_VERSION }, message: 'success' });
      expect((upstream.delete.mock.calls as [{ url: string }][]).map(([{ url }]) => url)).toEqual([
        `${MEASURE_URL}/attachments/${mockSupportAttachmentId}`,
      ]);
    });
  });
});
