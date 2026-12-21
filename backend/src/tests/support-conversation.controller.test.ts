// Drives the conversation routes over HTTP through the real App - auth, permissions, multer and validation - with only
// the upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';
import { logger } from '@/utils/logger';

import {
  mockAdUsername,
  mockCitizenPartyId,
  mockFirstName,
  mockLastName,
  mockMunicipalityId,
  mockOrganizationPartyId,
  mockSupportAttachmentId,
  mockSupportErrandId,
  mockSupportNamespace,
  mockSupportNoteId,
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

// Any UUIDs do: SupportManagement only checks that they belong to the errand.
const CONVERSATION_ID = mockSupportNoteId;
const MESSAGE_ID = mockSupportAttachmentId;

const ERRAND_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const CONVERSATIONS_URL = `${ERRAND_URL}/communication/conversations`;
const RELATIONS_URL = `${getApiBase('relations')}/${mockMunicipalityId}/relations`;
// The errand's relations: any UUIDs do, as only their ids are compared.
const errandRelations = { relations: [{ id: mockSupportAttachmentId }, { id: mockSupportNoteId }] };
const FILE_NAME = 'Bilaga åäö.pdf';
const FILE_CONTENT = Buffer.from('%PDF-1.4 bilaga');

const customer = { role: 'PRIMARY', externalIdType: 'COMPANY', externalId: mockOrganizationPartyId };
const myErrand = { id: mockSupportErrandId, status: 'ONGOING', assignedUserId: mockAdUsername, stakeholders: [customer] };
const conversation = { id: CONVERSATION_ID, topic: 'Fråga', type: 'EXTERNAL' };
const newConversation = { topic: 'Fråga', type: 'EXTERNAL', participants: [{ type: 'partyId', value: mockCitizenPartyId }] };

const postedTo = (url: string) => (upstream.post.mock.calls as [{ url: string; data: unknown }][]).find(([config]) => config.url === url)?.[0];

describe('SupportConversationController', () => {
  let server: TestServer;
  let handlerCookie: string;

  beforeAll(async () => {
    const store = new session.MemoryStore();
    server = await startServer(new App(CONTROLLERS, store).getServer());
    handlerCookie = await loginCookie(store, mockUser);
  });

  afterAll(() => server.close());

  /** Answers the errand, one conversation, or the errand's conversations (none unless given), as SupportManagement would. */
  const upstreamHolds = (errand: object, conversations: object[] = []) => {
    upstream.get.mockImplementation(({ url }: { url: string }) => {
      const byUrl: Record<string, unknown> = {
        [ERRAND_URL]: errand,
        [CONVERSATIONS_URL]: conversations,
        [`${CONVERSATIONS_URL}/${CONVERSATION_ID}`]: conversation,
        [RELATIONS_URL]: errandRelations,
      };
      return Promise.resolve({ data: byUrl[url] ?? [], message: 'success' });
    });
  };

  beforeEach(() => {
    upstream.get.mockReset();
    upstreamHolds(myErrand);
    upstream.post.mockReset().mockResolvedValue({ data: undefined, message: 'success', location: `/${CONVERSATIONS_URL}/${CONVERSATION_ID}` });
  });

  const call = (method: string, path: string, body?: FormData | object) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${mockSupportErrandId}/conversations${path}`, {
      method,
      headers: { cookie: handlerCookie, ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}) },
      ...(body && { body: body instanceof FormData ? body : JSON.stringify(body) }),
    });

  it("lists the errand's conversations", async () => {
    upstreamHolds(myErrand, [conversation]);

    const response = await call('GET', '');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [conversation], message: 'success' });
    expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: CONVERSATIONS_URL }));
  });

  it('answers 400 to a conversation id that is not a UUID', async () => {
    const response = await call('GET', '/not-a-uuid');

    expect(response.status).toBe(400);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  describe('POST /', () => {
    it('starts the conversation and answers with its id', async () => {
      const response = await call('POST', '', newConversation);

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ data: { id: CONVERSATION_ID }, message: 'success' });
      expect(postedTo(CONVERSATIONS_URL)?.data).toEqual(newConversation);
    });

    it("answers with the errand's external conversation when it has one, rather than starting another", async () => {
      upstreamHolds(myErrand, [{ id: MESSAGE_ID, type: 'INTERNAL' }, conversation]);

      const response = await call('POST', '', newConversation);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ data: { id: CONVERSATION_ID }, message: 'success' });
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it.each([
      ['the same relation', [mockSupportAttachmentId], 200],
      ['the same relation, in upper case', [mockSupportAttachmentId.toUpperCase()], 200],
      ['another relation', [mockSupportNoteId], 201],
    ])('keeps one internal conversation per relation: asked for %s', async (_label, relationIds, expected) => {
      const internal = { id: CONVERSATION_ID, type: 'INTERNAL', relationIds: [mockSupportAttachmentId] };
      upstreamHolds(myErrand, [internal]);

      const response = await call('POST', '', { topic: 'Fråga', type: 'INTERNAL', relationIds });

      expect(response.status).toBe(expected);
    });

    it("answers 400 to an internal conversation with a relation the errand is not part of, as it would reach that relation's errand", async () => {
      const response = await call('POST', '', { topic: 'Fråga', type: 'INTERNAL', relationIds: [mockOrganizationPartyId] });

      expect(response.status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
      const relationsCall = (upstream.get.mock.calls as [{ url: string; params?: { filter?: string } }][]).find(
        ([config]) => config.url === RELATIONS_URL,
      );
      expect(relationsCall?.[0].params?.filter).toContain(mockSupportErrandId);
    });

    it('starts an internal conversation with a relation of the errand, whatever the case of its id', async () => {
      const response = await call('POST', '', { topic: 'Fråga', type: 'INTERNAL', relationIds: [mockSupportNoteId.toUpperCase()] });

      expect(response.status).toBe(201);
    });

    it.each([
      ['an unknown type', { ...newConversation, type: 'PRIVATE' }],
      ['a participant of an unknown kind', { ...newConversation, participants: [{ type: 'email', value: 'x' }] }],
      ['no topic', { type: 'INTERNAL', relationIds: [mockSupportAttachmentId] }],
      ['an internal conversation without relations, as Draken never starts one', { topic: 'Fråga', type: 'INTERNAL' }],
      ['an internal conversation with an empty list of relations', { topic: 'Fråga', type: 'INTERNAL', relationIds: [] }],
      ['the same relation twice', { topic: 'Fråga', type: 'INTERNAL', relationIds: [mockSupportAttachmentId, mockSupportAttachmentId] }],
      [
        'the same relation twice, in different case',
        { topic: 'Fråga', type: 'INTERNAL', relationIds: [mockSupportAttachmentId, mockSupportAttachmentId.toUpperCase()] },
      ],
      ['relations that are not strings', { topic: 'Fråga', type: 'INTERNAL', relationIds: [1, 2] }],
    ])('answers 400 to %s', async (_label, body) => {
      const response = await call('POST', '', body);

      expect(response.status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });
  });

  it('passes the page asked for on to SupportManagement', async () => {
    const response = await call('GET', `/${CONVERSATION_ID}/messages?page=2&size=10`);

    expect(response.status).toBe(200);
    expect(upstream.get).toHaveBeenCalledWith(
      expect.objectContaining({
        url: `${CONVERSATIONS_URL}/${CONVERSATION_ID}/messages`,
        params: { page: 2, size: 10, sort: 'created,desc' },
      }),
    );
  });

  it('sorts the messages oldest first when asked to', async () => {
    const response = await call('GET', `/${CONVERSATION_ID}/messages?direction=asc`);

    expect(response.status).toBe(200);
    expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ params: { sort: 'created,asc' } }));
  });

  describe('names of the writers', () => {
    const CITIZEN_URL = `${getApiBase('citizen')}/${mockMunicipalityId}/${mockCitizenPartyId}`;
    const byPerson = { id: MESSAGE_ID, createdBy: { type: 'partyId', value: mockCitizenPartyId }, content: 'Hej' };
    const byHandler = { id: CONVERSATION_ID, createdBy: { type: 'adAccount', value: mockAdUsername }, content: 'Hej' };
    const OTHER_HANDLER = 'other01';
    const EMPLOYEE_URL = `${getApiBase('employee')}/${mockMunicipalityId}/portalpersondata/PERSONAL/${OTHER_HANDLER}`;
    const byOtherHandler = { id: mockSupportNoteId, createdBy: { type: 'adAccount', value: OTHER_HANDLER }, content: 'Vi tittar på det' };
    const auditLog = vi.spyOn(logger, 'info');
    const auditLines = () =>
      auditLog.mock.calls
        .flat()
        .map(argument => (typeof argument === 'string' ? argument : JSON.stringify(argument)))
        .filter(line => line.startsWith('AUDIT'));

    /** The errand, a page with the messages, and what Citizen answers for the person and Employee for another handler. */
    const upstreamWith = (
      messages: object[],
      citizen: () => Promise<unknown>,
      errand: object = myErrand,
      employee: () => Promise<unknown> = () => Promise.resolve({ data: {}, message: 'success' }),
    ) => {
      upstream.get.mockImplementation(({ url }: { url: string }) => {
        if (url === CITIZEN_URL) return citizen();
        if (url === EMPLOYEE_URL) return employee();
        const byUrl: Record<string, unknown> = {
          [ERRAND_URL]: errand,
          [`${CONVERSATIONS_URL}/${CONVERSATION_ID}/messages`]: { content: messages, last: true },
        };
        return Promise.resolve({ data: byUrl[url], message: 'success' });
      });
    };

    const messagesOf = async (response: Response) => ((await response.json()) as { data: { content: object[] } }).data.content;

    beforeEach(() => {
      auditLog.mockClear();
    });

    it('names a person who is not a stakeholder, such as one writing for an organization, and audits the lookup', async () => {
      upstreamWith([byPerson, byHandler], () => Promise.resolve({ data: { givenname: mockFirstName, lastname: mockLastName }, message: 'success' }));

      const response = await call('GET', `/${CONVERSATION_ID}/messages`);

      expect(response.status).toBe(200);
      expect(await messagesOf(response)).toEqual([{ ...byPerson, senderName: `${mockFirstName} ${mockLastName}` }, byHandler]);
      expect(auditLines()).toEqual([`AUDIT person lookup: user=${mockUser.username} outcome=found partyId=${mockCitizenPartyId}`]);
    });

    it('does not look up a writer who is a stakeholder, whom the client names from the errand', async () => {
      const citizen = vi.fn();
      upstreamWith([byPerson], citizen, { ...myErrand, stakeholders: [customer, { role: 'CONTACT', externalId: mockCitizenPartyId }] });

      const response = await call('GET', `/${CONVERSATION_ID}/messages`);

      expect(await messagesOf(response)).toEqual([byPerson]);
      expect(citizen).not.toHaveBeenCalled();
      expect(auditLines()).toEqual([]);
    });

    it('reads neither the errand nor Citizen when only handlers wrote', async () => {
      upstreamWith([byHandler], vi.fn());

      await call('GET', `/${CONVERSATION_ID}/messages`);

      expect(upstream.get).not.toHaveBeenCalledWith(expect.objectContaining({ url: ERRAND_URL }));
    });

    it('names another handler, such as one of a related errand, from Employee, but not the signed-in one', async () => {
      const employee = vi.fn().mockResolvedValue({ data: { givenname: mockFirstName, lastname: mockLastName }, message: 'success' });
      upstreamWith([byOtherHandler, byHandler, byOtherHandler], vi.fn(), myErrand, employee);

      const response = await call('GET', `/${CONVERSATION_ID}/messages`);

      const named = { ...byOtherHandler, senderName: `${mockFirstName} ${mockLastName}` };
      expect(await messagesOf(response)).toEqual([named, byHandler, named]);
      expect(employee).toHaveBeenCalledTimes(1);
      expect(upstream.get).not.toHaveBeenCalledWith(expect.objectContaining({ url: ERRAND_URL }));
    });

    it.each([
      ['a handler Employee does not know', new HttpException(404, 'Not found'), false],
      ['a lookup that fails, which is logged', new HttpException(500, 'Failed'), true],
    ])('leaves the name out for %s, and still lists the messages', async (_label, error, logged) => {
      const errorLog = vi.spyOn(logger, 'error').mockClear();
      upstreamWith([byOtherHandler], vi.fn(), myErrand, vi.fn().mockRejectedValue(error));

      const response = await call('GET', `/${CONVERSATION_ID}/messages`);

      expect(response.status).toBe(200);
      expect(await messagesOf(response)).toEqual([byOtherHandler]);
      expect(JSON.stringify(errorLog.mock.calls).includes(OTHER_HANDLER)).toBe(logged);
    });

    it.each([
      [
        'a protected identity',
        () => Promise.resolve({ data: { givenname: mockFirstName, lastname: mockLastName, classified: 'J' }, message: 'success' }),
        'found',
      ],
      ['a person Citizen does not know', () => Promise.reject(new HttpException(404, 'Not found')), 'not found'],
      ['a lookup that fails', () => Promise.reject(new HttpException(500, 'Failed')), 'failed'],
    ])('leaves the name out for %s, and still lists the messages', async (_label, citizen, outcome) => {
      upstreamWith([byPerson], citizen);

      const response = await call('GET', `/${CONVERSATION_ID}/messages`);

      expect(response.status).toBe(200);
      expect(await messagesOf(response)).toEqual([byPerson]);
      expect(auditLines()).toEqual([`AUDIT person lookup: user=${mockUser.username} outcome=${outcome} partyId=${mockCitizenPartyId}`]);
    });
  });

  it('answers 400 to an unknown direction', async () => {
    const response = await call('GET', `/${CONVERSATION_ID}/messages?direction=newest`);

    expect(response.status).toBe(400);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  describe('POST /:conversationId/messages', () => {
    it('sends the message as a JSON part, with new files as attachments', async () => {
      const form = new FormData();
      form.append('content', 'Hej');
      form.append('attachmentIds', mockSupportAttachmentId);
      form.append('files', new Blob([FILE_CONTENT], { type: 'application/pdf' }), FILE_NAME);

      const response = await call('POST', `/${CONVERSATION_ID}/messages`, form);

      expect(response.status).toBe(204);
      const sent = postedTo(`${CONVERSATIONS_URL}/${CONVERSATION_ID}/messages`)?.data as FormData;
      expect(JSON.parse(sent.get('message') as string)).toEqual({ content: 'Hej', attachmentIds: [mockSupportAttachmentId] });
      const [file] = sent.getAll('attachments') as [File];
      expect(file.name).toBe(FILE_NAME);
      expect(Buffer.from(await file.arrayBuffer())).toEqual(FILE_CONTENT);
    });

    it('answers 400 to a message without content', async () => {
      const response = await call('POST', `/${CONVERSATION_ID}/messages`, new FormData());

      expect(response.status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });
  });

  describe('who may write', () => {
    it('answers 403 on a closed errand, to a new conversation and to a message', async () => {
      upstreamHolds({ ...myErrand, status: 'SOLVED' });
      const form = new FormData();
      form.append('content', 'Hej');

      const created = await call('POST', '', newConversation);
      const written = await call('POST', `/${CONVERSATION_ID}/messages`, form);

      expect([created.status, written.status]).toEqual([403, 403]);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it.each([
      ["someone else's errand", { ...myErrand, assignedUserId: 'other01' }],
      ['an unassigned errand', { ...myErrand, assignedUserId: undefined }],
    ])('lets anyone write on %s, to a new conversation and to a message', async (_label, errand) => {
      upstreamHolds(errand);
      const form = new FormData();
      form.append('content', 'Hej');

      const created = await call('POST', '', newConversation);
      const written = await call('POST', `/${CONVERSATION_ID}/messages`, form);

      expect([created.status, written.status]).toEqual([201, 204]);
    });

    it.each([
      ['without a customer', { ...myErrand, stakeholders: [] }],
      ['from an internal e-service', { ...myErrand, channel: 'ESERVICE_INTERNAL' }],
    ])(
      'answers 409 to an external conversation, and to a message in one, on an errand %s, as no one outside would see it',
      async (_label, errand) => {
        upstreamHolds(errand);
        const form = new FormData();
        form.append('content', 'Hej');

        const created = await call('POST', '', newConversation);
        const written = await call('POST', `/${CONVERSATION_ID}/messages`, form);

        expect([created.status, written.status]).toEqual([409, 409]);
        expect(upstream.post).not.toHaveBeenCalled();
      },
    );

    it('lets an internal conversation be held on an errand without a customer', async () => {
      upstreamHolds({ ...myErrand, stakeholders: [] });

      const response = await call('POST', '', { topic: 'Fråga', type: 'INTERNAL', relationIds: [mockSupportAttachmentId] });

      expect(response.status).toBe(201);
    });

    it("lets anyone mark messages as read, without looking at the errand's handler", async () => {
      const response = await call('POST', `/${CONVERSATION_ID}/messages/mark-as-read`, { messageIds: [MESSAGE_ID] });

      expect(response.status).toBe(204);
      expect(postedTo(`${CONVERSATIONS_URL}/${CONVERSATION_ID}/messages/mark-as-read`)?.data).toEqual({ messageIds: [MESSAGE_ID] });
      expect(upstream.get).not.toHaveBeenCalled();
    });
  });

  it('asks for read counts without system messages unless told otherwise', async () => {
    const response = await call('GET', `/count-read-by?conversationId=${CONVERSATION_ID}`);

    expect(response.status).toBe(200);
    expect(upstream.get).toHaveBeenCalledWith(
      expect.objectContaining({
        url: `${CONVERSATIONS_URL}/count-read-by`,
        params: { includeSystemMessages: false, conversationId: CONVERSATION_ID },
      }),
    );
  });

  it('serves an attachment as a sandboxed download', async () => {
    upstream.get.mockResolvedValue({
      data: FILE_CONTENT,
      message: 'success',
      headers: { 'content-type': 'text/html', 'content-disposition': 'inline; filename="x.html"' },
    });

    const response = await call('GET', `/${CONVERSATION_ID}/messages/${MESSAGE_ID}/attachments/${mockSupportAttachmentId}`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/octet-stream');
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="x.html"');
    expect(response.headers.get('content-security-policy')).toContain('sandbox');
  });

  it('passes on 409 for a draft errand', async () => {
    upstream.post.mockRejectedValue(new HttpException(409, 'The errand is a draft'));

    const response = await call('POST', '', newConversation);

    expect(response.status).toBe(409);
  });
});
