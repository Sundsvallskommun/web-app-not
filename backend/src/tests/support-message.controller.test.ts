// Drives the message routes over HTTP through the real App - auth, permissions, multer and validation - with only the
// upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';

import {
  mockAdUsername,
  mockMunicipalityId,
  mockPhoneNumber,
  mockPhoneNumberCountryCode,
  mockRecipientEmail,
  mockSenderEmail,
  mockSenderSms,
  mockSupportAttachmentId,
  mockSupportErrandId,
  mockSupportNamespace,
  mockSupportNoteId,
  mockUser,
} from './helpers/mock-data';
import { startServer, TestServer } from './helpers/server';
import { loginCookie } from './helpers/session';

const upstream = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));

vi.mock('@/services/api.service', () => ({
  default: class {
    get = upstream.get;
    post = upstream.post;
    put = upstream.put;
  },
}));

vi.mock('@/utils/redis', () => ({
  isRedisReady: () => true,
  closeRedisClient: () => Promise.resolve(),
  destroyRedisClient: () => undefined,
}));

const COMMUNICATION_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}/communication`;
const FILE_NAME = 'Bilaga åäö.pdf';
const FILE_CONTENT = Buffer.from('%PDF-1.4 bilaga');

const COMMUNICATION_ID = mockSupportNoteId;

const myErrand = { id: mockSupportErrandId, errandNumber: 'KC-2020-000001', status: 'ONGOING', assignedUserId: mockAdUsername };

const sentData = (): unknown => (upstream.post.mock.calls[0] as [{ data: unknown }] | undefined)?.[0].data;

describe('SupportMessageController', () => {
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
    upstream.get.mockReset().mockResolvedValue({ data: myErrand, message: 'success' });
    upstream.post.mockReset().mockResolvedValue({ data: undefined, message: 'success' });
    upstream.put.mockReset().mockResolvedValue({ data: undefined, message: 'success' });
  });

  const send = (kind: string, body: FormData | object, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${mockSupportErrandId}/messages/${kind}`, {
      method: 'POST',
      headers: { cookie, ...(body instanceof FormData ? {} : { 'content-type': 'application/json' }) },
      body: body instanceof FormData ? body : JSON.stringify(body),
    });

  const form = (fields: [string, string][], files: Blob[] = []) => {
    const data = new FormData();
    fields.forEach(([key, value]) => {
      data.append(key, value);
    });
    files.forEach(file => {
      data.append('files', file, FILE_NAME);
    });
    return data;
  };

  const pdf = () => new Blob([FILE_CONTENT], { type: 'application/pdf' });

  const email = (extra: [string, string][] = [], files: Blob[] = []) =>
    form([['recipients', mockRecipientEmail], ['subject', 'Fråga'], ['htmlMessage', '<p>Hej</p>'], ['message', 'Hej'], ...extra], files);

  describe('POST /email', () => {
    it("sends the email from the configured sender in the handler's name, with new files and attachments on the errand", async () => {
      const response = await send('email', email([['attachmentIds', mockSupportAttachmentId]], [pdf()]));

      expect(response.status).toBe(204);
      expect(upstream.post).toHaveBeenCalledWith(expect.objectContaining({ url: `${COMMUNICATION_URL}/email` }));
      expect(sentData()).toEqual({
        sender: mockSenderEmail,
        senderName: mockUser.name,
        recipients: [mockRecipientEmail],
        subject: 'Ärende #KC-2020-000001 – Fråga',
        htmlMessage: '<p>Hej</p>',
        message: 'Hej',
        attachments: [{ fileName: FILE_NAME, base64EncodedString: FILE_CONTENT.toString('base64') }],
        attachmentIds: [mockSupportAttachmentId],
      });
    });

    it('takes several recipients and cc, each as a repeated field', async () => {
      const response = await send(
        'email',
        email([
          ['recipients', 'second@example.com'],
          ['cc', 'copy@example.com'],
        ]),
      );

      expect(response.status).toBe(204);
      expect(sentData()).toMatchObject({ recipients: [mockRecipientEmail, 'second@example.com'], cc: ['copy@example.com'] });
    });

    it.each([
      ['an invalid recipient', [['recipients', 'not-an-address']]],
      ['an unknown field', [['sender', 'someone@example.com']]],
    ] as [string, [string, string][]][])('answers 400 to %s', async (_label, extra) => {
      const response = await send('email', email(extra));

      expect(response.status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('answers 400 to a subject longer than SupportManagement keeps', async () => {
      const response = await send(
        'email',
        form([
          ['recipients', mockRecipientEmail],
          ['subject', 'x'.repeat(256)],
          ['htmlMessage', '<p>Hej</p>'],
          ['message', 'Hej'],
        ]),
      );

      expect(response.status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('answers 400 to an email without recipients', async () => {
      const response = await send(
        'email',
        form([
          ['subject', 'Ärende'],
          ['htmlMessage', '<p>Hej</p>'],
          ['message', 'Hej'],
        ]),
      );

      expect(response.status).toBe(400);
    });

    it('answers 415 to a file type that is not allowed', async () => {
      const response = await send('email', email([], [new Blob(['<svg/>'], { type: 'image/svg+xml' })]));

      expect(response.status).toBe(415);
      expect(upstream.post).not.toHaveBeenCalled();
    });
  });

  describe('POST /sms', () => {
    it('sends the SMS from the configured sender', async () => {
      const response = await send('sms', { recipient: mockPhoneNumberCountryCode, message: 'Hej' });

      expect(response.status).toBe(204);
      expect(upstream.post).toHaveBeenCalledWith(expect.objectContaining({ url: `${COMMUNICATION_URL}/sms` }));
      expect(sentData()).toEqual({ sender: mockSenderSms, recipient: mockPhoneNumberCountryCode, message: 'Hej' });
    });

    it('answers 400 to a number not in international mobile format', async () => {
      const response = await send('sms', { recipient: mockPhoneNumber, message: 'Hej' });

      expect(response.status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });
  });

  describe('POST /webmessage', () => {
    it('answers 409 on an errand that did not come from an e-service, since the message would reach no one', async () => {
      upstream.get.mockResolvedValue({ data: { ...myErrand, channel: 'PHONE' }, message: 'success' });

      const response = await send('webmessage', form([['message', 'Hej']]));

      expect(response.status).toBe(409);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('answers 409 on an e-service errand without the case id, which SupportManagement needs to send it', async () => {
      upstream.get.mockResolvedValue({ data: { ...myErrand, channel: 'ESERVICE', externalTags: [] }, message: 'success' });

      const response = await send('webmessage', form([['message', 'Hej']]));

      expect(response.status).toBe(409);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('sends the web message with its files', async () => {
      upstream.get.mockResolvedValue({
        data: { ...myErrand, channel: 'ESERVICE', externalTags: [{ key: 'caseId', value: '1234' }] },
        message: 'success',
      });

      const response = await send('webmessage', form([['message', 'Hej']], [pdf()]));

      expect(response.status).toBe(204);
      expect(upstream.post).toHaveBeenCalledWith(expect.objectContaining({ url: `${COMMUNICATION_URL}/webmessage` }));
      expect(sentData()).toEqual({
        message: 'Hej',
        attachments: [{ fileName: FILE_NAME, base64EncodedString: FILE_CONTENT.toString('base64') }],
        attachmentIds: [],
      });
    });
  });

  describe('who may send', () => {
    it.each([
      ["someone else's errand", { ...myErrand, assignedUserId: 'other01' }],
      ['an unassigned errand', { ...myErrand, assignedUserId: undefined }],
    ])('lets anyone send on %s', async (_label, errand) => {
      upstream.get.mockResolvedValue({ data: errand, message: 'success' });

      const response = await send('sms', { recipient: mockPhoneNumberCountryCode, message: 'Hej' });

      expect(response.status).toBe(204);
    });

    it('answers 403 on a closed errand', async () => {
      upstream.get.mockResolvedValue({ data: { ...myErrand, status: 'SOLVED' }, message: 'success' });

      const response = await send('sms', { recipient: mockPhoneNumberCountryCode, message: 'Hej' });

      expect(response.status).toBe(403);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('answers 403 to a user without permission to edit errands', async () => {
      const response = await send('sms', { recipient: mockPhoneNumberCountryCode, message: 'Hej' }, unprivilegedCookie);

      expect(response.status).toBe(403);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  const call = (method: string, path: string, body?: object, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${mockSupportErrandId}/messages${path}`, {
      method,
      headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
      ...(body && { body: JSON.stringify(body) }),
    });

  describe('GET /', () => {
    it("lists the errand's messages", async () => {
      const messages = [{ communicationID: COMMUNICATION_ID, communicationType: 'SMS', messageBody: 'Hej' }];
      upstream.get.mockResolvedValue({ data: messages, message: 'success' });

      const response = await call('GET', '');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: messages, message: 'success' });
      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: COMMUNICATION_URL }));
    });

    it('answers 403 to a user without permission to edit errands', async () => {
      const response = await call('GET', '', undefined, unprivilegedCookie);

      expect(response.status).toBe(403);
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  describe('PUT /:communicationId/viewed', () => {
    it.each([true, false])('marks the message as viewed %s', async viewed => {
      const response = await call('PUT', `/${COMMUNICATION_ID}/viewed`, { viewed });

      expect(response.status).toBe(204);
      expect(upstream.put).toHaveBeenCalledWith(
        expect.objectContaining({ url: `${COMMUNICATION_URL}/${COMMUNICATION_ID}/viewed/${String(viewed)}` }),
      );
    });

    it.each([
      ['a malformed id', '/not-a-uuid/viewed', { viewed: true }],
      ['a missing flag', `/${COMMUNICATION_ID}/viewed`, {}],
      ['a flag that is not a boolean', `/${COMMUNICATION_ID}/viewed`, { viewed: 'yes' }],
    ])('answers 400 to %s', async (_case, path, body) => {
      const response = await call('PUT', path, body);

      expect(response.status).toBe(400);
      expect(upstream.put).not.toHaveBeenCalled();
    });
  });

  it('serves an attachment as a sandboxed download', async () => {
    upstream.get.mockResolvedValue({
      data: FILE_CONTENT,
      message: 'success',
      headers: { 'content-type': 'text/html', 'content-disposition': 'inline; filename="x.html"' },
    });

    const response = await call('GET', `/${COMMUNICATION_ID}/attachments/${mockSupportAttachmentId}`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/octet-stream');
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="x.html"');
    expect(response.headers.get('content-security-policy')).toContain('sandbox');
    expect(upstream.get).toHaveBeenCalledWith(
      expect.objectContaining({ url: `${COMMUNICATION_URL}/${COMMUNICATION_ID}/attachments/${mockSupportAttachmentId}` }),
    );
  });

  describe('a file sent from the errand by attachmentIds', () => {
    const ERRAND_ATTACHMENT_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}/attachments/${mockSupportAttachmentId}`;

    it("is served from the errand's attachments, which SupportManagement lists it under", async () => {
      upstream.get
        .mockRejectedValueOnce(new HttpException(404, 'Not found'))
        .mockResolvedValueOnce({ data: FILE_CONTENT, message: 'success', headers: {} });

      const response = await call('GET', `/${COMMUNICATION_ID}/attachments/${mockSupportAttachmentId}`);

      expect(response.status).toBe(200);
      expect(Buffer.from(await response.arrayBuffer())).toEqual(FILE_CONTENT);
      expect(upstream.get).toHaveBeenLastCalledWith(expect.objectContaining({ url: ERRAND_ATTACHMENT_URL }));
    });

    it('answers 404 when the errand has no such file either', async () => {
      upstream.get.mockRejectedValue(new HttpException(404, 'Not found'));

      const response = await call('GET', `/${COMMUNICATION_ID}/attachments/${mockSupportAttachmentId}`);

      expect(response.status).toBe(404);
      expect(upstream.get).toHaveBeenCalledTimes(2);
    });

    it('does not try the errand on other errors', async () => {
      upstream.get.mockRejectedValue(new HttpException(500, 'Upstream error'));

      const response = await call('GET', `/${COMMUNICATION_ID}/attachments/${mockSupportAttachmentId}`);

      expect(response.status).toBe(500);
      expect(upstream.get).toHaveBeenCalledTimes(1);
    });
  });

  describe('replying to an email', () => {
    const answered = {
      communicationID: COMMUNICATION_ID,
      communicationType: 'EMAIL',
      emailHeaders: { MESSAGE_ID: ['<b@not>'], REFERENCES: ['<a@not>'] },
    };

    beforeEach(() => {
      upstream.get.mockImplementation(({ url }: { url: string }) =>
        Promise.resolve({ data: url === COMMUNICATION_URL ? [answered] : myErrand, message: 'success' }),
      );
    });

    it('sends the headers that keep the reply in the same thread', async () => {
      const response = await send('email', email([['replyTo', COMMUNICATION_ID]]));

      expect(response.status).toBe(204);
      expect(sentData()).toEqual(expect.objectContaining({ emailHeaders: { IN_REPLY_TO: ['<b@not>'], REFERENCES: ['<a@not>', '<b@not>'] } }));
    });

    it('answers 403 on a closed errand before looking for the email', async () => {
      upstream.get.mockResolvedValue({ data: { ...myErrand, status: 'SOLVED' }, message: 'success' });

      const response = await send('email', email([['replyTo', COMMUNICATION_ID]]));

      expect(response.status).toBe(403);
      expect(upstream.get).toHaveBeenCalledTimes(1);
    });

    it('answers 400 when the email is not on the errand', async () => {
      const response = await send('email', email([['replyTo', mockSupportAttachmentId]]));

      expect(response.status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });
  });

  it('passes on 409 for a draft errand', async () => {
    upstream.post.mockRejectedValue(new HttpException(409, 'The errand is a draft'));

    const response = await send('sms', { recipient: mockPhoneNumberCountryCode, message: 'Hej' });

    expect(response.status).toBe(409);
  });
});
