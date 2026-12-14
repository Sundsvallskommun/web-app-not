// Drives the note routes over HTTP through the real App - auth, permissions and validation - with only the upstream
// ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';

import {
  mockMunicipalityId,
  mockSupportAttachmentId,
  mockSupportErrandId,
  mockSupportNamespace,
  mockSupportNoteId,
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
const NOTES_URL = `${ERRAND_URL}/errand-notes`;
const NOTE_URL = `${NOTES_URL}/${mockSupportNoteId}`;
const READ_VERSION = '"3"';
const note = { id: mockSupportNoteId, category: 'MEETING', subject: 'Uppstartsmöte', body: 'Gick igenom ansökan', version: 3 };
const notePage = { notes: [note], _meta: { page: 1, limit: 100, count: 1, totalRecords: 1, totalPages: 1 } };
const newNote = { category: 'MEETING', subject: 'Uppstartsmöte', body: 'Gick igenom ansökan', participants: [{ name: 'Kim Testsson' }] };

const fileForm = (type = 'application/pdf') => {
  const form = new FormData();
  form.append('file', new Blob(['%PDF'], { type }), 'Protokoll.pdf');
  return form;
};

const errandIs = (status: string) => upstream.get.mockResolvedValue({ data: { status }, message: 'success' });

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

  /** Sends If-Match with the note version read, unless given another or null for none. A FormData body goes as multipart. */
  const call = (path: string, init: { method?: string; body?: unknown; ifMatch?: string | null } = {}, cookie = handlerCookie) => {
    const ifMatch = init.ifMatch === undefined ? READ_VERSION : init.ifMatch;
    const multipart = init.body instanceof FormData;
    return fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${mockSupportErrandId}/notes${path}`, {
      method: init.method ?? 'GET',
      headers: { cookie, ...(!multipart && { 'content-type': 'application/json' }), ...(ifMatch !== null && { 'if-match': ifMatch }) },
      ...(init.body !== undefined && { body: multipart ? (init.body as FormData) : JSON.stringify(init.body) }),
    });
  };

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await call('', {}, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  describe('GET /', () => {
    it('lists the notes, all of them on the first page by default', async () => {
      upstream.get.mockResolvedValue({ data: notePage, message: 'success' });

      const response = await call('');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: notePage, message: 'success' });
      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: NOTES_URL, params: { page: 1, limit: 100 } }));
    });

    it('narrows the notes to a category, at the page asked for', async () => {
      upstream.get.mockResolvedValue({ data: notePage, message: 'success' });

      await call('?category=MEETING&page=3&limit=5');

      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ params: { page: 3, limit: 5, category: 'MEETING' } }));
    });

    it.each(['?page=0', '?limit=101', '?role=HANDLER'])('answers 400 to %s', async query => {
      const response = await call(query);

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('POST /', () => {
    it('writes the note and answers 201 with its id', async () => {
      errandIs('NEW');
      upstream.post.mockResolvedValue({ data: '', message: 'success', location: `/${NOTES_URL}/${mockSupportNoteId}` });

      const response = await call('', { method: 'POST', body: newNote });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ data: { id: mockSupportNoteId }, message: 'success' });
      expect(upstream.post).toHaveBeenCalledWith(expect.objectContaining({ url: NOTES_URL, data: { role: 'HANDLER', ...newNote } }));
    });

    it('answers 403 on a closed errand', async () => {
      errandIs('SOLVED');

      const response = await call('', { method: 'POST', body: newNote });

      expect(response.status).toBe(403);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it.each([
      ['no category', { subject: 'x', body: 'x' }],
      ['no subject', { category: 'MEETING', body: 'x' }],
      ['a blank body', { ...newNote, body: '  ' }],
      ['a participant without a name', { ...newNote, participants: [{ name: ' ' }] }],
      ['a field set by SupportManagement', { ...newNote, createdBy: 'Någon annan' }],
    ])('answers 400 to %s without calling upstream', async (_reason, body) => {
      const response = await call('', { method: 'POST', body });

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /:noteId', () => {
    it('changes the note against the version read and returns it', async () => {
      errandIs('NEW');
      upstream.patch.mockResolvedValue({ data: { ...note, body: 'Efter', version: 4 }, message: 'success' });

      const response = await call(`/${mockSupportNoteId}`, { method: 'PATCH', body: { body: 'Efter', participants: [] } });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: { ...note, body: 'Efter', version: 4 }, message: 'success' });
      expect(upstream.patch).toHaveBeenCalledWith(
        expect.objectContaining({ url: NOTE_URL, data: { body: 'Efter', participants: [] }, headers: { 'If-Match': READ_VERSION } }),
      );
    });

    it('answers 428 without If-Match and 400 to one that is not a quoted version', async () => {
      expect((await call(`/${mockSupportNoteId}`, { method: 'PATCH', body: { body: 'Efter' }, ifMatch: null })).status).toBe(428);
      expect((await call(`/${mockSupportNoteId}`, { method: 'PATCH', body: { body: 'Efter' }, ifMatch: '3' })).status).toBe(400);
      expect(upstream.patch).not.toHaveBeenCalled();
    });

    it('answers 400 to a note id that is not a UUID', async () => {
      const response = await call('/not-a-uuid', { method: 'PATCH', body: { body: 'Efter' } });

      expect(response.status).toBe(400);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /:noteId', () => {
    it('removes the note against the version read', async () => {
      errandIs('NEW');
      upstream.delete.mockResolvedValue({ data: '', message: 'success' });

      const response = await call(`/${mockSupportNoteId}`, { method: 'DELETE' });

      expect(response.status).toBe(204);
      expect(upstream.delete).toHaveBeenCalledWith(expect.objectContaining({ url: NOTE_URL, headers: { 'If-Match': READ_VERSION } }));
    });

    it('answers 428 without If-Match', async () => {
      const response = await call(`/${mockSupportNoteId}`, { method: 'DELETE', ifMatch: null });

      expect(response.status).toBe(428);
      expect(upstream.delete).not.toHaveBeenCalled();
    });
  });

  describe('attachments', () => {
    it('uploads a file to the note and answers 201 with its id', async () => {
      errandIs('NEW');
      upstream.post.mockResolvedValue({ data: '', message: 'success', location: `/${ERRAND_URL}/attachments/${mockSupportAttachmentId}` });

      const response = await call(`/${mockSupportNoteId}/attachments`, { method: 'POST', body: fileForm() });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ data: { id: mockSupportAttachmentId }, message: 'success' });
      const [[{ url, data }]] = upstream.post.mock.calls as [[{ url: string; data: FormData }]];
      expect(url).toBe(`${NOTE_URL}/attachments`);
      expect((data.get('attachment') as File).name).toBe('Protokoll.pdf');
    });

    it('answers 415 to a file type that is not allowed', async () => {
      const response = await call(`/${mockSupportNoteId}/attachments`, { method: 'POST', body: fileForm('text/html') });

      expect(response.status).toBe(415);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('unlinks a file from the note, leaving it on the errand', async () => {
      errandIs('NEW');
      upstream.delete.mockResolvedValue({ data: '', message: 'success' });

      const response = await call(`/${mockSupportNoteId}/attachments/${mockSupportAttachmentId}`, { method: 'DELETE' });

      expect(response.status).toBe(204);
      expect(upstream.delete).toHaveBeenCalledWith(expect.objectContaining({ url: `${NOTE_URL}/attachments/${mockSupportAttachmentId}` }));
    });

    it('answers 403 to an upload on a closed errand', async () => {
      errandIs('SOLVED');

      const response = await call(`/${mockSupportNoteId}/attachments`, { method: 'POST', body: fileForm() });

      expect(response.status).toBe(403);
      expect(upstream.post).not.toHaveBeenCalled();
    });
  });
});
