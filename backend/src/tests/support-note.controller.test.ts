// Drives the note routes over HTTP through the real App - auth, permissions and validation - with only the upstream
// ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { CONTROLLERS } from '@/controllers';

import { mockMunicipalityId, mockPersonNumber, mockSupportErrandId, mockSupportNamespace, mockSupportNoteId, mockUser } from './helpers/mock-data';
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

const ERRAND_URL = `supportmanagement/18.5/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const comment = { id: mockSupportNoteId, caseId: mockSupportErrandId, context: 'SUPPORT', subject: 'Anteckning', body: 'Ringde kunden' };
const notePage = { notes: [comment], _meta: { page: 1, limit: 12, count: 1, totalRecords: 1, totalPages: 1 } };

/** Answers the errand and the note by url. */
const upstreamHas = (errand: object, note: object = comment) =>
  upstream.get.mockImplementation(({ url }: { url: string }) => Promise.resolve({ data: url === ERRAND_URL ? errand : note, message: 'success' }));

describe('SupportNoteController', () => {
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

  const call = (path: string, init: { method?: string; body?: unknown } = {}, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${mockSupportErrandId}/notes${path}`, {
      method: init.method ?? 'GET',
      headers: { cookie, 'content-type': 'application/json' },
      ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
    });

  describe('GET /', () => {
    it('lists comments 12 at a time from the first page by default', async () => {
      upstream.get.mockResolvedValue({ data: notePage, message: 'success' });

      const response = await call('');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: notePage, message: 'success' });
      expect(upstream.get).toHaveBeenCalledWith(
        expect.objectContaining({ url: `${ERRAND_URL}/notes`, params: { context: 'SUPPORT', page: 1, limit: 12 } }),
      );
    });

    it('lists tjänsteanteckningar by their own context, at the page asked for', async () => {
      upstream.get.mockResolvedValue({ data: notePage, message: 'success' });

      await call('?noteType=PUBLIC&page=3&limit=5');

      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ params: { context: 'SERVICE_NOTE', page: 3, limit: 5 } }));
    });

    it.each(['?noteType=OTHER', '?page=0', '?limit=101', '?role=HANDLER'])('answers 400 to %s', async query => {
      const response = await call(query);

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('POST /', () => {
    it('writes the note and answers 201 with its id', async () => {
      upstreamHas({ status: 'NEW' });
      upstream.post.mockResolvedValue({ data: '', message: 'success', location: `/${ERRAND_URL}/notes/${mockSupportNoteId}` });

      const response = await call('', { method: 'POST', body: { body: 'Ringde kunden', subject: 'Samtal' } });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ data: { id: mockSupportNoteId }, message: 'success' });
      expect(upstream.post).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ subject: 'Samtal' }) as unknown }));
    });

    it('answers 403 on a closed errand', async () => {
      upstreamHas({ status: 'SOLVED' });

      const response = await call('', { method: 'POST', body: { body: 'Sent' } });

      expect(response.status).toBe(403);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it.each([
      ['a blank body', { body: '  ' }],
      ['a blank subject', { body: 'x', subject: ' ' }],
      ['an unknown note type', { body: 'x', noteType: 'OTHER' }],
      ['a party id that is not a UUID', { body: 'x', partyId: mockPersonNumber }],
      ['a field set by the BFF', { body: 'x', createdBy: 'Någon annan' }],
    ])('answers 400 to %s without calling upstream', async (_reason, body) => {
      const response = await call('', { method: 'POST', body });

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /:noteId', () => {
    it('changes the note and returns it', async () => {
      upstreamHas({ status: 'NEW' });
      upstream.patch.mockResolvedValue({ data: { ...comment, body: 'Efter' }, message: 'success' });

      const response = await call(`/${mockSupportNoteId}`, { method: 'PATCH', body: { body: 'Efter' } });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: { ...comment, body: 'Efter' }, message: 'success' });
    });

    it('answers 403 for a tjänsteanteckning', async () => {
      upstreamHas({ status: 'NEW' }, { ...comment, context: 'SERVICE_NOTE' });

      const response = await call(`/${mockSupportNoteId}`, { method: 'PATCH', body: { body: 'Efter' } });

      expect(response.status).toBe(403);
      expect(upstream.patch).not.toHaveBeenCalled();
    });

    it('answers 400 to a note id that is not a UUID', async () => {
      const response = await call('/not-a-uuid', { method: 'PATCH', body: { body: 'Efter' } });

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  it('DELETE /:noteId answers 204', async () => {
    upstreamHas({ status: 'NEW' });
    upstream.delete.mockResolvedValue({ data: '', message: 'success' });

    const response = await call(`/${mockSupportNoteId}`, { method: 'DELETE' });

    expect(response.status).toBe(204);
  });

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await call('', {}, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });
});
