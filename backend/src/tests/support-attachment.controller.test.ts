// Drives the attachment routes over HTTP through the real App - auth, permissions, multer and validation - with only
// the upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';
import { MAX_ATTACHMENT_BYTES } from '@/utils/file-upload';

import {
  mockAttachmentPurposeId,
  mockMunicipalityId,
  mockSupportAttachmentId,
  mockSupportErrandId,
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

const ATTACHMENTS_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}/attachments`;
const FILE_NAME = 'Bilaga åäö.pdf';
/** Every byte value, so a lossy text or base64 round trip would show. */
const BINARY = Buffer.from(Array.from({ length: 256 }, (_, byte) => byte));

const attachment = { id: mockSupportAttachmentId, fileName: FILE_NAME, mimeType: 'application/pdf', purpose: { id: mockAttachmentPurposeId } };

describe('SupportAttachmentController', () => {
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

  const url = (path = '', errandId = mockSupportErrandId) =>
    `${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${errandId}/attachments${path}`;
  const call = (path: string, init: RequestInit = {}, cookie = handlerCookie) =>
    fetch(url(path), { ...init, headers: { cookie, ...(init.headers as Record<string, string> | undefined) } });

  /** A form with the file and the channel it came through, plus `fields`; a field set to undefined is left out. */
  const fileForm = (
    fields: Record<string, string | undefined> = {},
    file: Blob = new Blob([BINARY], { type: 'application/pdf' }),
    name = FILE_NAME,
  ) => {
    const form = new FormData();
    form.append('file', file, name);
    Object.entries({ channel: 'EMAIL', ...fields }).forEach(([key, value]) => {
      if (value !== undefined) form.append(key, value);
    });
    return form;
  };
  const upload = (body: FormData) => call('', { method: 'POST', body });

  it('lists the attachments', async () => {
    upstream.get.mockResolvedValue({ data: [attachment], message: 'success' });

    const response = await call('');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [attachment], message: 'success' });
    expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: ATTACHMENTS_URL }));
  });

  describe('download', () => {
    const upstreamFile = (headers: Record<string, string>) =>
      upstream.get.mockResolvedValue({
        data: BINARY.buffer.slice(BINARY.byteOffset, BINARY.byteOffset + BINARY.length),
        message: 'success',
        headers,
      });

    it('sends the file itself, every byte intact, as a download that cannot run anything', async () => {
      upstreamFile({ 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="bilaga.pdf"` });

      const response = await call(`/${mockSupportAttachmentId}`);

      expect(response.status).toBe(200);
      expect(Buffer.from(await response.arrayBuffer())).toEqual(BINARY);
      expect(response.headers.get('content-type')).toBe('application/pdf');
      expect(response.headers.get('content-disposition')).toBe('attachment; filename="bilaga.pdf"');
      expect(response.headers.get('content-security-policy')).toBe("sandbox; default-src 'none'");
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(upstream.get).toHaveBeenCalledWith(
        expect.objectContaining({ url: `${ATTACHMENTS_URL}/${mockSupportAttachmentId}`, responseType: 'arraybuffer' }),
      );
    });

    it.each([
      ['text/html; charset=utf-8', 'inline; filename="page.html"'],
      ['image/svg+xml', 'inline'],
      ['', ''],
    ])('serves %s as plain bytes and as a download', async (contentType, disposition) => {
      upstreamFile({ 'content-type': contentType, 'content-disposition': disposition });

      const response = await call(`/${mockSupportAttachmentId}`);

      expect(response.headers.get('content-type')).toBe('application/octet-stream');
      expect(response.headers.get('content-disposition')).toMatch(/^attachment\b/);
    });
  });

  describe('upload', () => {
    it('passes the file on and answers 201 with its id', async () => {
      upstream.post.mockResolvedValue({ data: '', message: 'success', location: `/${ATTACHMENTS_URL}/${mockSupportAttachmentId}` });

      const response = await upload(fileForm());

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ data: { id: mockSupportAttachmentId }, message: 'success' });
      const [[{ data }]] = upstream.post.mock.calls as [[{ data: FormData }]];
      const part = data.get('errandAttachment') as File;
      expect(part.name).toBe(FILE_NAME);
      expect(Buffer.from(await part.arrayBuffer())).toEqual(BINARY);
      expect(data.get('channel')).toBe('EMAIL');
      expect(upstream.patch).not.toHaveBeenCalled();
    });

    it('sets the purpose sent with the file', async () => {
      upstream.post.mockResolvedValue({ data: '', message: 'success', location: `/${ATTACHMENTS_URL}/${mockSupportAttachmentId}` });
      upstream.patch.mockResolvedValue({ data: attachment, message: 'success' });

      const response = await upload(fileForm({ purposeId: mockAttachmentPurposeId }));

      expect(response.status).toBe(201);
      expect(upstream.patch).toHaveBeenCalledWith(expect.objectContaining({ data: { purpose: { id: mockAttachmentPurposeId } } }));
    });

    it.each([
      ['an HTML file', 415, fileForm({}, new Blob(['<script></script>'], { type: 'text/html' }), 'page.html')],
      ['a file over the size limit', 413, fileForm({}, new Blob([Buffer.alloc(MAX_ATTACHMENT_BYTES + 1)], { type: 'application/pdf' }))],
      [
        'no file',
        400,
        (() => {
          const form = new FormData();
          form.append('purposeId', mockAttachmentPurposeId);
          return form;
        })(),
      ],
      ['no channel', 400, fileForm({ channel: undefined })],
      ['an unknown channel', 400, fileForm({ channel: 'POST' })],
      ['a purpose id that is not a UUID', 400, fileForm({ purposeId: 'RESPONSE' })],
      ['an unknown field', 400, fileForm({ extra: 'x' })],
    ])('answers %s with %i without calling upstream', async (_reason, status, body) => {
      const response = await upload(body);

      expect(response.status).toBe(status);
      expect(upstream.post).not.toHaveBeenCalled();
    });
  });

  it('changes the purpose and returns the attachment', async () => {
    upstream.patch.mockResolvedValue({ data: attachment, message: 'success' });

    const response = await call(`/${mockSupportAttachmentId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ purposeId: mockAttachmentPurposeId }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: attachment, message: 'success' });
  });

  describe('delete', () => {
    it('answers 204', async () => {
      upstream.delete.mockResolvedValue({ data: '', message: 'success' });

      const response = await call(`/${mockSupportAttachmentId}`, { method: 'DELETE' });

      expect(response.status).toBe(204);
      expect(upstream.delete).toHaveBeenCalledWith(expect.objectContaining({ url: `${ATTACHMENTS_URL}/${mockSupportAttachmentId}` }));
    });

    it('passes on 409 for an attachment that something keeps', async () => {
      upstream.delete.mockRejectedValue(new HttpException(409, 'Attachment is linked to a decision'));

      const response = await call(`/${mockSupportAttachmentId}`, { method: 'DELETE' });

      expect(response.status).toBe(409);
    });
  });

  it.each([
    ['errand id', '', 'not-a-uuid'],
    ['attachment id', '/not-a-uuid', mockSupportErrandId],
  ])('answers 400 to an %s that is not a UUID', async (_which, path, errandId) => {
    const response = await fetch(url(path, errandId), { headers: { cookie: handlerCookie } });

    expect(response.status).toBe(400);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await call('', {}, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });
});
