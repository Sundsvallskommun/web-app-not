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
  mockUser,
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

const COMMUNICATION_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}/communication`;
const FILE_NAME = 'Bilaga åäö.pdf';
const FILE_CONTENT = Buffer.from('%PDF-1.4 bilaga');

const myErrand = { id: mockSupportErrandId, status: 'ONGOING', assignedUserId: mockAdUsername };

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
    form([['recipients', mockRecipientEmail], ['subject', 'Ärende'], ['htmlMessage', '<p>Hej</p>'], ['message', 'Hej'], ...extra], files);

  describe('POST /email', () => {
    it('sends the email from the configured sender, with new files and attachments on the errand', async () => {
      const response = await send('email', email([['attachmentIds', mockSupportAttachmentId]], [pdf()]));

      expect(response.status).toBe(204);
      expect(upstream.post).toHaveBeenCalledWith(expect.objectContaining({ url: `${COMMUNICATION_URL}/email` }));
      expect(sentData()).toEqual({
        sender: mockSenderEmail,
        recipients: [mockRecipientEmail],
        subject: 'Ärende',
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

    it('sends the web message with its files', async () => {
      upstream.get.mockResolvedValue({ data: { ...myErrand, channel: 'ESERVICE' }, message: 'success' });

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

  it('passes on 409 for a draft errand', async () => {
    upstream.post.mockRejectedValue(new HttpException(409, 'The errand is a draft'));

    const response = await send('sms', { recipient: mockPhoneNumberCountryCode, message: 'Hej' });

    expect(response.status).toBe(409);
  });
});
