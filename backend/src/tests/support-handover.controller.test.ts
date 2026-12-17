// Drives the handover routes over HTTP through the real App - auth, permissions and validation - with only the upstream
// ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';

import {
  mockHandoverConversationId,
  mockHandoverErrandId,
  mockHandoverErrandNumber,
  mockHandoverTargetNamespace,
  mockIdempotencyKey,
  mockMunicipalityId,
  mockRelationId,
  mockSecondaryHandoverTargetNamespace,
  mockSupportErrandId,
  mockSupportLabelId,
  mockSupportNamespace,
  mockTargetCategoryLabelId,
  mockTargetRootLabelId,
  mockUser,
} from './helpers/mock-data';
import { startServer, TestServer } from './helpers/server';
import { loginCookie } from './helpers/session';

const upstream = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));

vi.mock('@/services/api.service', () => ({
  default: class {
    get = upstream.get;
    post = upstream.post;
    patch = upstream.patch;
  },
}));

vi.mock('@/utils/redis', () => ({
  isRedisReady: () => true,
  closeRedisClient: () => Promise.resolve(),
  destroyRedisClient: () => undefined,
}));

const SUPPORTMANAGEMENT = getApiBase('supportmanagement');
const ERRAND_URL = `${SUPPORTMANAGEMENT}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const CONFIGS_URL = `${SUPPORTMANAGEMENT}/namespace-configs`;
const TARGET_METADATA_URL = `${SUPPORTMANAGEMENT}/${mockMunicipalityId}/${mockHandoverTargetNamespace}/metadata`;
const TARGET_CONVERSATIONS_URL = `${SUPPORTMANAGEMENT}/${mockMunicipalityId}/${mockHandoverTargetNamespace}/errands/${mockHandoverErrandId}/communication/conversations`;

const category = { id: mockTargetCategoryLabelId, classification: 'CATEGORY', resourceName: 'PARKING', displayName: 'Parkering' };
const targetRoot = {
  id: mockTargetRootLabelId,
  classification: 'ROOT',
  resourceName: 'CATEGORIZATION_ROOT',
  resourcePath: 'CATEGORIZATION_ROOT',
  labels: [category],
};

const upstreamPreview = {
  directlyCopyable: { title: 'Nytt ärende', priority: 'MEDIUM', stakeholderCount: 2, externalTagCount: 0, attachmentCount: 1 },
  mappingRequired: {
    labels: {
      candidates: [],
      mappings: [{ sourceId: mockSupportLabelId, suggestedTargetId: mockTargetCategoryLabelId, matchReason: 'RESOURCE_PATH_MATCH' }],
    },
    contactReason: { candidates: ['Fråga', 'Klagomål'], suggested: 'Fråga' },
  },
  sourceHandling: { statusCandidates: [] },
  notCopyable: [{ field: 'phases', reason: 'Phase history is source-specific' }],
  warnings: [{ type: 'ROLE_NOT_IN_TARGET', value: 'HANDLER' }],
};

const newErrand = {
  newErrandId: mockHandoverErrandId,
  newErrandNumber: mockHandoverErrandNumber,
  relationId: mockRelationId,
  target: { namespace: mockHandoverTargetNamespace, municipalityId: mockMunicipalityId },
};

const ok = (data: unknown, location?: string) => Promise.resolve({ data, message: 'success', ...(location && { location }) });

interface UpstreamWorld {
  errandStatus?: string;
  /** The errand's status once handed over: closed by SupportManagement, or left as it was. */
  statusAfterHandover?: string;
  conversations?: object[];
  conversationFails?: boolean;
}

/** Answers each upstream call by url, as SupportManagement would. */
const upstreamHas = ({
  errandStatus = 'ONGOING',
  statusAfterHandover = 'SOLVED',
  conversations = [],
  conversationFails = false,
}: UpstreamWorld = {}) => {
  let handedOver = false;
  upstream.get.mockImplementation(({ url }: { url: string }) => {
    if (url === ERRAND_URL) {
      return ok(
        handedOver
          ? { id: mockSupportErrandId, status: statusAfterHandover, version: 5 }
          : { id: mockSupportErrandId, status: errandStatus, version: 3 },
      );
    }
    if (url === CONFIGS_URL) {
      return ok([
        { namespace: mockSupportNamespace, displayName: 'NOT' },
        { namespace: mockSecondaryHandoverTargetNamespace, displayName: 'Andra mottagaren' },
        { namespace: mockHandoverTargetNamespace, displayName: 'Mottagaren' },
      ]);
    }
    if (url === TARGET_METADATA_URL) return ok({ labels: { labelStructure: [targetRoot] } });
    if (url === TARGET_CONVERSATIONS_URL)
      return conversationFails ? Promise.reject(new HttpException(500, 'Internal server error from gateway')) : ok(conversations);
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
  upstream.post.mockImplementation(({ url }: { url: string }) => {
    if (url === `${ERRAND_URL}/handover/preview`) return ok(upstreamPreview);
    if (url === `${ERRAND_URL}/handover/execute`) {
      handedOver = true;
      return ok(newErrand);
    }
    if (url === TARGET_CONVERSATIONS_URL)
      return ok(undefined, `/${mockMunicipalityId}/${mockHandoverTargetNamespace}/conversations/${mockHandoverConversationId}`);
    if (url === `${TARGET_CONVERSATIONS_URL}/${mockHandoverConversationId}/messages`) return ok(undefined);
    return Promise.reject(new Error(`unexpected POST ${url}`));
  });
};

const postedTo = (url: string) =>
  upstream.post.mock.calls.map(([config]) => config as { url: string; data: unknown; headers?: unknown }).filter(config => config.url === url);

describe('SupportHandoverController', () => {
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

  const call = (path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement${path}`, {
      method: init.method ?? 'GET',
      headers: { cookie, 'content-type': 'application/json', ...init.headers },
      ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
    });

  const handOver = (body: object, headers: Record<string, string> = { 'Idempotency-Key': mockIdempotencyKey }) =>
    call(`/errands/${mockSupportErrandId}/handover`, {
      method: 'POST',
      body: { targetNamespace: mockHandoverTargetNamespace, closeErrand: false, shareAttachments: true, labelIds: [], ...body },
      headers,
    });

  it('refuses a user without canEditSupportManagement', async () => {
    const response = await call('/handover/targets', {}, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  describe('GET /handover/targets', () => {
    it("offers HANDOVER_TARGETS in their order with SupportManagement's display names, never NOT's own namespace", async () => {
      const response = await call('/handover/targets');

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        data: [
          { namespace: mockHandoverTargetNamespace, displayName: 'Mottagaren' },
          { namespace: mockSecondaryHandoverTargetNamespace, displayName: 'Andra mottagaren' },
        ],
        message: 'success',
      });
      expect(upstream.get).toHaveBeenCalledWith(expect.objectContaining({ url: CONFIGS_URL, params: { municipalityId: mockMunicipalityId } }));
    });

    it('leaves out a target SupportManagement has no config for', async () => {
      upstream.get.mockImplementation(() => ok([{ namespace: mockHandoverTargetNamespace, displayName: 'Mottagaren' }]));

      const response = await call('/handover/targets');

      expect(((await response.json()) as { data: unknown[] }).data).toEqual([{ namespace: mockHandoverTargetNamespace, displayName: 'Mottagaren' }]);
    });
  });

  describe('POST /errands/:errandId/handover/preview', () => {
    const preview = (targetNamespace: string, errandId = mockSupportErrandId) =>
      call(`/errands/${errandId}/handover/preview`, { method: 'POST', body: { targetNamespace } });

    it("matches the labels below both categorization roots and answers in the target's label tree", async () => {
      const response = await preview(mockHandoverTargetNamespace);

      expect(response.status).toBe(200);
      expect(postedTo(`${ERRAND_URL}/handover/preview`)[0]?.data).toEqual({
        targetNamespace: mockHandoverTargetNamespace,
        targetMunicipalityId: mockMunicipalityId,
        sourceLabelRoot: 'CATEGORYROOT',
        targetLabelRoot: 'CATEGORIZATION_ROOT',
      });
      expect(await response.json()).toEqual({
        data: {
          labelTree: [category],
          suggestedLabel: { id: mockTargetCategoryLabelId, matchReason: 'RESOURCE_PATH_MATCH' },
          nearestLabels: [],
          contactReasons: ['Fråga', 'Klagomål'],
          suggestedContactReason: 'Fråga',
          copied: { title: 'Nytt ärende', priority: 'MEDIUM', stakeholderCount: 2, externalTagCount: 0, attachmentCount: 1 },
          notCopyable: upstreamPreview.notCopyable,
          warnings: upstreamPreview.warnings,
        },
        message: 'success',
      });
    });

    it("refuses a namespace that is not a handover target, NOT's own included", async () => {
      for (const namespace of ['SOMEWHERE_ELSE', mockSupportNamespace]) {
        const response = await preview(namespace);

        expect(response.status).toBe(400);
      }
      expect(upstream.get).not.toHaveBeenCalled();
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('refuses an errand id that is not a UUID', async () => {
      expect((await preview(mockHandoverTargetNamespace, 'not-a-uuid')).status).toBe(400);
    });
  });

  describe('POST /errands/:errandId/handover', () => {
    it("hands the errand over keeping it open, with the handler's choices and the idempotency key", async () => {
      const response = await handOver({ labelIds: [mockTargetCategoryLabelId], contactReason: 'Fråga' });

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({
        data: {
          errandId: mockHandoverErrandId,
          errandNumber: mockHandoverErrandNumber,
          namespace: mockHandoverTargetNamespace,
          relationId: mockRelationId,
          messageSent: false,
        },
        message: 'success',
      });
      const [execute] = postedTo(`${ERRAND_URL}/handover/execute`);
      expect(execute?.headers).toEqual({ 'Idempotency-Key': mockIdempotencyKey });
      expect(execute?.data).toEqual({
        target: { namespace: mockHandoverTargetNamespace, municipalityId: mockMunicipalityId },
        mapping: { status: 'NEW', labels: [mockTargetCategoryLabelId], channel: 'WEB_UI', contactReason: 'Fråga' },
        include: {
          stakeholders: true,
          externalTags: true,
          parameters: true,
          jsonParameters: true,
          attachments: true,
          businessRelated: true,
          escalationEmail: true,
          contactReasonDescription: true,
        },
        sourceHandling: { action: 'RETAIN' },
      });
      expect(postedTo(TARGET_CONVERSATIONS_URL)).toEqual([]);
      expect(upstream.patch).not.toHaveBeenCalled();
    });

    it("names and describes the uppdrag's errand, and keeps the attachments back when they are not shared", async () => {
      await handOver({ title: 'Dra fram el', description: 'Till scenen på torget', shareAttachments: false });

      expect(postedTo(`${ERRAND_URL}/handover/execute`)[0]?.data).toMatchObject({
        overrides: { title: 'Dra fram el', description: 'Till scenen på torget' },
        include: { attachments: false, stakeholders: true },
        sourceHandling: { action: 'RETAIN' },
      });
    });

    describe('closing the errand', () => {
      const closing = (headers: Record<string, string> = { 'Idempotency-Key': mockIdempotencyKey, 'If-Match': '"3"' }) =>
        handOver({ closeErrand: true }, headers);

      it('has SupportManagement close it, and answers with the closed errand and its new version', async () => {
        const response = await closing();

        expect(response.status).toBe(201);
        expect(postedTo(`${ERRAND_URL}/handover/execute`)[0]?.data).toMatchObject({ sourceHandling: { action: 'CLOSE', status: 'SOLVED' } });
        expect(upstream.patch).not.toHaveBeenCalled();
        const { data } = (await response.json()) as { data: { closedErrand?: { status: string; version: number } } };
        expect(data.closedErrand).toMatchObject({ status: 'SOLVED', version: 5 });
      });

      it('closes it itself when SupportManagement left it open, as after an earlier handover to the namespace', async () => {
        upstreamHas({ statusAfterHandover: 'ONGOING' });
        upstream.patch.mockImplementation(() => ok(undefined));

        expect((await closing()).status).toBe(201);
        expect(upstream.patch).toHaveBeenCalledWith(
          expect.objectContaining({ url: ERRAND_URL, data: { status: 'SOLVED' }, headers: { 'If-Match': '"5"' } }),
        );
      });

      it('requires the version the client read', async () => {
        expect((await closing({ 'Idempotency-Key': mockIdempotencyKey })).status).toBe(428);
        expect(upstream.post).not.toHaveBeenCalled();
      });

      it('refuses an errand changed since the client read it', async () => {
        expect((await closing({ 'Idempotency-Key': mockIdempotencyKey, 'If-Match': '"2"' })).status).toBe(412);
        expect(upstream.post).not.toHaveBeenCalled();
      });
    });

    it('writes the message in a new internal conversation on the errand handed over', async () => {
      const response = await handOver({ message: 'Hej, det här är ert.' });

      expect(((await response.json()) as { data: { messageSent: boolean } }).data.messageSent).toBe(true);
      expect(postedTo(TARGET_CONVERSATIONS_URL)[0]?.data).toEqual({ topic: 'Överlämning', type: 'INTERNAL', relationIds: [mockRelationId] });
      const [messagePost] = postedTo(`${TARGET_CONVERSATIONS_URL}/${mockHandoverConversationId}/messages`);
      expect(JSON.parse((messagePost?.data as FormData).get('message') as string)).toEqual({ content: 'Hej, det här är ert.', attachmentIds: [] });
    });

    it('writes the message in the conversation an earlier handover started', async () => {
      upstreamHas({ conversations: [{ id: mockHandoverConversationId, topic: 'Överlämning', type: 'INTERNAL', relationIds: [mockRelationId] }] });

      await handOver({ message: 'En gång till.' });

      expect(postedTo(TARGET_CONVERSATIONS_URL)).toEqual([]);
      expect(postedTo(`${TARGET_CONVERSATIONS_URL}/${mockHandoverConversationId}/messages`)).toHaveLength(1);
    });

    it('still answers 201 when the message cannot be written, as the errand is already handed over', async () => {
      upstreamHas({ conversationFails: true });

      const response = await handOver({ message: 'Hej.' });

      expect(response.status).toBe(201);
      expect(((await response.json()) as { data: { messageSent: boolean } }).data.messageSent).toBe(false);
    });

    it('refuses a closed errand', async () => {
      upstreamHas({ errandStatus: 'SOLVED' });

      expect((await handOver({})).status).toBe(403);
      expect(postedTo(`${ERRAND_URL}/handover/execute`)).toEqual([]);
    });

    it.each([
      ['without an Idempotency-Key', {}],
      ['with an Idempotency-Key that is not a UUID', { 'Idempotency-Key': 'once' }],
    ])('refuses a handover %s', async (_case, headers) => {
      expect((await handOver({}, headers)).status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it.each([
      ['a namespace that is not a target', { targetNamespace: 'SOMEWHERE_ELSE' }],
      ['a label id that is not a UUID', { labelIds: ['PARKING'] }],
      ['a blank message', { message: '  ' }],
      ['no word on closing the errand', { closeErrand: undefined }],
      ['no word on sharing the attachments', { shareAttachments: undefined }],
      ['a blank title', { title: ' ' }],
      ['a field the route does not take', { sourceHandling: { action: 'CLOSE' } }],
    ])('refuses %s', async (_case, body) => {
      expect((await handOver(body)).status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });
  });
});
