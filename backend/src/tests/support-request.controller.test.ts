// Drives the support request route over HTTP through the real App - auth, permissions and validation - with only the
// upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';
import { stakeholderKey } from '@/utils/stakeholder-key';

import {
  mockCaseDataErrandId,
  mockCaseDataErrandNumber,
  mockCasedataRequestNamespace,
  mockCitizenPartyId,
  mockEmail,
  mockFirstName,
  mockHandoverConversationId,
  mockHandoverErrandId,
  mockHandoverErrandNumber,
  mockHandoverTargetNamespace,
  mockIdempotencyKey,
  mockLastName,
  mockMunicipalityId,
  mockOrganizationNumberDigits,
  mockOrganizationPartyId,
  mockPersonNumberShort,
  mockPhoneNumber,
  mockRelationId,
  mockSecondaryHandoverTargetNamespace,
  mockSupportAttachmentId,
  mockSupportErrandId,
  mockSupportErrandNumber,
  mockSupportNamespace,
  mockTargetCategoryLabelId,
  mockTargetRootLabelId,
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

const SUPPORTMANAGEMENT = getApiBase('supportmanagement');
const ERRAND_URL = `${SUPPORTMANAGEMENT}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const TARGET_ERRANDS_URL = `${SUPPORTMANAGEMENT}/${mockMunicipalityId}/${mockHandoverTargetNamespace}/errands`;
const CREATED_URL = `${TARGET_ERRANDS_URL}/${mockHandoverErrandId}`;
const CONVERSATIONS_URL = `${CREATED_URL}/communication/conversations`;
const RELATIONS_URL = `${getApiBase('relations')}/${mockMunicipalityId}/relations`;
const CONFIGS_URL = `${SUPPORTMANAGEMENT}/namespace-configs`;
const CASEDATA_ERRANDS_URL = `${getApiBase('case-data')}/${mockMunicipalityId}/${mockCasedataRequestNamespace}/errands`;
const CASEDATA_CREATED_URL = `${CASEDATA_ERRANDS_URL}/${mockCaseDataErrandId}`;
const CASEDATA_ATTACHMENTS_URL = `${CASEDATA_CREATED_URL}/attachments`;
const CASEDATA_CONVERSATIONS_URL = `${CASEDATA_CREATED_URL}/communication/conversations`;
const ORGANIZATION_NUMBER_URL = `${getApiBase('legalentity')}/${mockMunicipalityId}/${mockOrganizationPartyId}/organizationnumber`;
const metadataUrl = (namespace: string) => `${SUPPORTMANAGEMENT}/${mockMunicipalityId}/${namespace}/metadata`;

// The uppdrag label, below a category of the target's own: its path differs from namespace to namespace.
const targetLabels = [
  {
    id: mockTargetRootLabelId,
    classification: 'ROOT',
    resourceName: 'CATEGORYROOT',
    labels: [{ id: mockTargetCategoryLabelId, classification: 'CATEGORY', resourceName: 'REQUEST_FROM_NOT', displayName: 'Förfrågan från NOT' }],
  },
];

const customer = { role: 'PRIMARY', firstName: 'Kim', lastName: 'Kund', externalId: 'aaaaaaaa-bbbb-4ccc-8ddd-000000000001' };
const contact = {
  role: 'CONTACT',
  organizationName: 'Bolaget AB',
  parameters: [{ key: 'organizationNumber', values: [mockOrganizationNumberDigits] }],
};
// Stakeholders as NOT saves them when found by search: a person and a company, each by party id.
const person = {
  role: 'PRIMARY',
  externalIdType: 'PRIVATE',
  externalId: mockCitizenPartyId,
  firstName: mockFirstName,
  lastName: mockLastName,
  address: 'Storgatan 1',
  zipCode: '85230',
  city: 'Sundsvall',
  contactChannels: [
    { type: 'EMAIL', value: mockEmail },
    { type: 'PHONE', value: mockPhoneNumber },
  ],
};
const company = { role: 'CONTACT', externalIdType: 'COMPANY', externalId: mockOrganizationPartyId, organizationName: 'Bolaget AB' };
const attachment = { id: mockSupportAttachmentId, fileName: 'karta.pdf', mimeType: 'application/pdf', channel: 'WEB_UI', hash: 'abc' };

// A place as Draken writes it, without a group: a property with its street, and no coordinates.
const placeParameters = [
  { key: 'propertyDesignation', displayName: 'Fastighetsbeteckning', values: ['SUNDSVALL GRANLO 1:53'] },
  { key: 'street', displayName: 'Adress', values: ['Granlovägen 1'] },
];

const ok = (data: unknown, location?: string) => Promise.resolve({ data, message: 'success', ...(location && { location }) });

interface UpstreamWorld {
  errandStatus?: string;
  /** The errand an earlier try created, found by its key. */
  createdBefore?: boolean;
  relations?: object[];
  copiedAttachments?: object[];
  conversations?: object[];
  uploadFails?: boolean;
  /** The created errand cannot be read back. */
  readBackFails?: boolean;
  relationFails?: boolean;
  /** The target errand's attachments cannot be listed. */
  listingFails?: boolean;
  /** The target's label structure; it has the uppdrag label unless given otherwise. */
  labelStructure?: object[];
  metadataFails?: boolean;
  /** What Casedata's search for an earlier try answers. */
  casedataFound?: object[];
  /** The conversations the Casedata errand holds already. */
  casedataConversations?: object[];
  /** The files the Casedata errand holds already. */
  casedataAttachments?: object[];
  /** What LegalEntity answers for the company's organization number: a sole trader's is a personal number. */
  organizationNumber?: string;
}

/** Answers each upstream call by url, as SupportManagement and Relations would. */
const upstreamHas = ({
  errandStatus = 'ONGOING',
  createdBefore = false,
  relations = [],
  copiedAttachments = [],
  conversations = [],
  uploadFails = false,
  readBackFails = false,
  relationFails = false,
  listingFails = false,
  labelStructure = targetLabels,
  metadataFails = false,
  casedataFound = [],
  casedataAttachments = [],
  casedataConversations = [],
  organizationNumber = mockOrganizationNumberDigits,
}: UpstreamWorld = {}) => {
  upstream.get.mockImplementation(({ url }: { url: string }) => {
    if (url === CONFIGS_URL)
      return ok([
        { namespace: mockHandoverTargetNamespace, displayName: 'Mottagaren' },
        { namespace: mockSecondaryHandoverTargetNamespace, displayName: 'Andra mottagaren' },
      ]);
    if (url === metadataUrl(mockHandoverTargetNamespace) && metadataFails)
      return Promise.reject(new HttpException(500, 'Internal server error from gateway'));
    if (url === metadataUrl(mockHandoverTargetNamespace)) return ok({ labels: { labelStructure }, contactReasons: [{ reason: 'Fråga' }] });
    if (url === metadataUrl(mockSecondaryHandoverTargetNamespace)) return ok({ labels: { labelStructure: [] } });
    if (url === ERRAND_URL)
      return ok({
        id: mockSupportErrandId,
        errandNumber: mockSupportErrandNumber,
        description: 'Gatlampan är trasig',
        status: errandStatus,
        version: 3,
        priority: 'HIGH',
        stakeholders: [customer, contact, person, company],
        parameters: [...placeParameters, { key: 'caseType', values: ['TIPS'] }],
      });
    if (url === `${ERRAND_URL}/attachments`) return ok([attachment]);
    if (url === `${ERRAND_URL}/attachments/${mockSupportAttachmentId}`) return ok(new ArrayBuffer(4));
    if (url === TARGET_ERRANDS_URL)
      return ok({ content: createdBefore ? [{ id: mockHandoverErrandId, errandNumber: mockHandoverErrandNumber }] : [] });
    if (url === CREATED_URL)
      return readBackFails
        ? Promise.reject(new HttpException(500, 'Internal server error from gateway'))
        : ok({ id: mockHandoverErrandId, errandNumber: mockHandoverErrandNumber });
    if (url === `${CREATED_URL}/attachments`)
      return listingFails ? Promise.reject(new HttpException(500, 'Internal server error from gateway')) : ok(copiedAttachments);
    if (url === RELATIONS_URL) return ok({ relations });
    if (url === CONVERSATIONS_URL) return ok(conversations);
    if (url === CASEDATA_ERRANDS_URL) return ok({ content: casedataFound });
    if (url === CASEDATA_ATTACHMENTS_URL) return ok(casedataAttachments);
    if (url === CASEDATA_CONVERSATIONS_URL) return ok(casedataConversations);
    if (url === ORGANIZATION_NUMBER_URL) return ok(organizationNumber);
    if (url === CASEDATA_CREATED_URL) return ok({ id: Number(mockCaseDataErrandId), errandNumber: mockCaseDataErrandNumber });
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
  upstream.post.mockImplementation(({ url }: { url: string }) => {
    if (url === TARGET_ERRANDS_URL) return ok(undefined, `/${mockHandoverTargetNamespace}/errands/${mockHandoverErrandId}`);
    if (url === RELATIONS_URL)
      return relationFails
        ? Promise.reject(new HttpException(500, 'Internal server error from gateway'))
        : ok(undefined, `/relations/${mockRelationId}`);
    if (url === `${CREATED_URL}/attachments`)
      return uploadFails ? Promise.reject(new HttpException(500, 'Internal server error from gateway')) : ok(undefined, '/attachments/x');
    if (url === CONVERSATIONS_URL) return ok(undefined, `/conversations/${mockHandoverConversationId}`);
    if (url === `${CONVERSATIONS_URL}/${mockHandoverConversationId}/messages`) return ok(undefined);
    if (url === CASEDATA_ATTACHMENTS_URL) return ok(undefined, '/attachments/1');
    if (url === CASEDATA_CONVERSATIONS_URL) return ok(undefined, `/conversations/${mockHandoverConversationId}`);
    if (url === `${CASEDATA_CONVERSATIONS_URL}/${mockHandoverConversationId}/messages`) return ok(undefined);
    if (url === CASEDATA_ERRANDS_URL) return ok(undefined, `/${mockMunicipalityId}/${mockCasedataRequestNamespace}/errands/${mockCaseDataErrandId}`);
    return Promise.reject(new Error(`unexpected POST ${url}`));
  });
};

const postedTo = (url: string) =>
  upstream.post.mock.calls.map(([config]) => config as { url: string; data: unknown }).filter(config => config.url === url);

const VALID_HEADERS = { 'Idempotency-Key': mockIdempotencyKey, 'If-Match': '"3"' };

describe('SupportRequestController', () => {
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

  const send = (body: object = {}, headers: Record<string, string> = VALID_HEADERS, cookie = handlerCookie) =>
    fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/errands/${mockSupportErrandId}/support-requests`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json', ...headers },
      body: JSON.stringify({
        targetNamespace: mockHandoverTargetNamespace,
        title: 'Laga gatlampan',
        stakeholderKeys: [],
        attachmentIds: [],
        includePlaces: false,
        ...body,
      }),
    });

  it('refuses a user without canEditSupportManagement', async () => {
    const response = await send({}, VALID_HEADERS, unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  it.each([
    ['no Idempotency-Key', { 'If-Match': '"3"' }, 400],
    ['an Idempotency-Key that is no UUID', { 'Idempotency-Key': 'retry-1', 'If-Match': '"3"' }, 400],
    ['no If-Match', { 'Idempotency-Key': mockIdempotencyKey }, 428],
  ])('refuses a request with %s', async (_case, headers, status) => {
    const response = await send({}, headers);

    expect(response.status).toBe(status);
    expect(upstream.post).not.toHaveBeenCalled();
  });

  it.each([
    ['a namespace that is no handover target', { targetNamespace: mockSupportNamespace }],
    ['a blank title', { title: ' ' }],
    ['no title', { title: undefined }],
    ['labels of its own choosing', { labelIds: [mockTargetCategoryLabelId] }],
    ['a namespace without the uppdrag label', { targetNamespace: mockSecondaryHandoverTargetNamespace }],
    ['a stakeholder key the errand does not have', { stakeholderKeys: ['0a1b2c3d456789def'] }],
    ['a stakeholder key that is no key', { stakeholderKeys: ['1'] }],
    ['an attachment the errand does not have', { attachmentIds: [mockHandoverConversationId] }],
  ])('refuses %s, creating nothing', async (_case, body) => {
    const response = await send(body);

    expect(response.status).toBe(400);
    expect(upstream.post).not.toHaveBeenCalled();
  });

  it('offers the handover targets with the uppdrag label, with their contact reasons, then the known Casedata targets', async () => {
    const response = await fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/support-requests/targets`, {
      headers: { cookie: handlerCookie },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: [
        { namespace: mockHandoverTargetNamespace, displayName: 'Mottagaren', system: 'SUPPORT_MANAGEMENT', contactReasons: ['Fråga'] },
        { namespace: mockCasedataRequestNamespace, displayName: 'Mark och exploatering (MEX)', system: 'CASE_DATA', contactReasons: [] },
      ],
      message: 'success',
    });
  });

  it('leaves out a target whose metadata cannot be read', async () => {
    upstreamHas({ metadataFails: true });

    const response = await fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/support-requests/targets`, {
      headers: { cookie: handlerCookie },
    });

    expect(response.status).toBe(200);
    expect(((await response.json()) as { data: { namespace: string }[] }).data.map(({ namespace }) => namespace)).toEqual([
      mockCasedataRequestNamespace,
    ]);
  });

  it('refuses a namespace that has the uppdrag label twice', async () => {
    upstreamHas({ labelStructure: [...targetLabels, { id: 'second', classification: 'CATEGORY', resourceName: 'REQUEST_FROM_NOT' }] });

    const response = await send();

    expect(response.status).toBe(400);
    expect(upstream.post).not.toHaveBeenCalled();
  });

  it('refuses an errand changed since the client read it with 412', async () => {
    const response = await send({}, { ...VALID_HEADERS, 'If-Match': '"2"' });

    expect(response.status).toBe(412);
    expect(upstream.post).not.toHaveBeenCalled();
  });

  it('refuses a closed errand with 403', async () => {
    upstreamHas({ errandStatus: 'SOLVED' });

    const response = await send();

    expect(response.status).toBe(403);
    expect(upstream.post).not.toHaveBeenCalled();
  });

  it('creates the errand with the chosen stakeholders, relates it, copies the chosen files and writes the message', async () => {
    const response = await send({
      description: 'Lampan vid busshållplatsen är trasig',
      contactReason: 'Fråga',
      stakeholderKeys: [stakeholderKey(contact)],
      attachmentIds: [mockSupportAttachmentId],
      message: 'Hör av er till kunden',
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      data: {
        errandId: mockHandoverErrandId,
        errandNumber: mockHandoverErrandNumber,
        namespace: mockHandoverTargetNamespace,
        relationId: mockRelationId,
        failedAttachmentIds: [],
        messageSent: true,
      },
      message: 'success',
    });
    expect(postedTo(TARGET_ERRANDS_URL)[0]?.data).toEqual({
      title: 'Laga gatlampan',
      description: 'Lampan vid busshållplatsen är trasig',
      priority: 'HIGH',
      status: 'NEW',
      channel: 'WEB_UI',
      reporterUserId: mockUser.username,
      labels: [{ id: mockTargetRootLabelId }, { id: mockTargetCategoryLabelId }],
      contactReason: 'Fråga',
      stakeholders: [{ role: 'CONTACT', organizationName: 'Bolaget AB', parameters: [] }],
      externalTags: [{ key: 'supportRequestKey', value: mockIdempotencyKey }],
    });
    expect(postedTo(RELATIONS_URL)[0]?.data).toEqual({
      type: 'SUPPORT_REQUEST',
      source: { resourceId: mockSupportErrandId, type: 'case', service: 'supportmanagement', namespace: mockSupportNamespace },
      target: { resourceId: mockHandoverErrandId, type: 'case', service: 'supportmanagement', namespace: mockHandoverTargetNamespace },
    });
    expect(postedTo(`${CREATED_URL}/attachments`)).toHaveLength(1);
    expect(postedTo(CONVERSATIONS_URL)[0]?.data).toEqual({ topic: 'Uppdrag', type: 'INTERNAL', relationIds: [mockRelationId] });
    expect(postedTo(`${CONVERSATIONS_URL}/${mockHandoverConversationId}/messages`)).toHaveLength(1);
  });

  it("copies the errand's places, and nothing else of its parameters, when asked", async () => {
    const response = await send({ includePlaces: true });

    expect(response.status).toBe(201);
    expect((postedTo(TARGET_ERRANDS_URL)[0]?.data as { parameters: unknown }).parameters).toEqual([
      { key: 'propertyDesignation', displayName: 'Fastighetsbeteckning', group: 'facility', values: ['SUNDSVALL GRANLO 1:53'] },
      { key: 'street', displayName: 'Adress', group: 'facility', values: ['Granlovägen 1'] },
      { key: 'districtname', displayName: 'Distriktnamn', group: 'facility', values: [''] },
      { key: 'latitude', displayName: 'Latitud', group: 'facility', values: [''] },
      { key: 'longitude', displayName: 'Longitud', group: 'facility', values: [''] },
    ]);
  });

  it('refuses a request that does not say whether the places go with it', async () => {
    const response = await send({ includePlaces: undefined });

    expect(response.status).toBe(400);
    expect(upstream.post).not.toHaveBeenCalled();
  });

  it('still answers 201 when a file cannot be copied, naming it', async () => {
    upstreamHas({ uploadFails: true });

    const response = await send({ attachmentIds: [mockSupportAttachmentId] });

    expect(response.status).toBe(201);
    expect(((await response.json()) as { data: { failedAttachmentIds: string[] } }).data.failedAttachmentIds).toEqual([mockSupportAttachmentId]);
  });

  it('still answers 201 without a relation id when the relation cannot be made, and sends the files and message anyway', async () => {
    upstreamHas({ relationFails: true });

    const response = await send({ attachmentIds: [mockSupportAttachmentId], message: 'Hör av er till kunden' });

    expect(response.status).toBe(201);
    const { data } = (await response.json()) as { data: Record<string, unknown> };
    expect(data).not.toHaveProperty('relationId');
    expect(data).toMatchObject({
      errandId: mockHandoverErrandId,
      errandNumber: mockHandoverErrandNumber,
      failedAttachmentIds: [],
      messageSent: true,
    });
    expect(postedTo(CONVERSATIONS_URL)[0]?.data).toEqual({ topic: 'Uppdrag', type: 'INTERNAL', relationIds: [] });
  });

  it('still answers 201 without an errand number when the created errand cannot be read back', async () => {
    upstreamHas({ readBackFails: true });

    const response = await send();

    expect(response.status).toBe(201);
    const { data } = (await response.json()) as { data: Record<string, unknown> };
    expect(data).not.toHaveProperty('errandNumber');
    expect(data).toMatchObject({ errandId: mockHandoverErrandId, relationId: mockRelationId });
  });

  it('names every chosen file as failed when the files of the target errand cannot be listed', async () => {
    upstreamHas({ listingFails: true });

    const response = await send({ attachmentIds: [mockSupportAttachmentId] });

    expect(response.status).toBe(201);
    expect(((await response.json()) as { data: { failedAttachmentIds: string[] } }).data.failedAttachmentIds).toEqual([mockSupportAttachmentId]);
    expect(postedTo(`${CREATED_URL}/attachments`)).toHaveLength(0);
  });

  it('looks for an earlier relation by both of its ends, so it is found however many relations the errand has', async () => {
    await send();

    expect(upstream.get).toHaveBeenCalledWith(
      expect.objectContaining({
        url: RELATIONS_URL,
        params: { filter: `type:'SUPPORT_REQUEST' and source.resourceId:'${mockSupportErrandId}' and target.resourceId:'${mockHandoverErrandId}'` },
      }),
    );
  });

  it('on a retry, finishes with the errand made before instead of making another', async () => {
    upstreamHas({
      createdBefore: true,
      relations: [
        {
          id: mockRelationId,
          type: 'SUPPORT_REQUEST',
          source: { resourceId: mockSupportErrandId, type: 'case', service: 'supportmanagement' },
          target: { resourceId: mockHandoverErrandId, type: 'case', service: 'supportmanagement' },
        },
      ],
      copiedAttachments: [{ ...attachment, id: 'copied' }],
      conversations: [{ id: mockHandoverConversationId, type: 'INTERNAL', topic: 'Uppdrag', relationIds: [mockRelationId] }],
    });

    const response = await send({ attachmentIds: [mockSupportAttachmentId], message: 'Hör av er till kunden' });

    expect(response.status).toBe(201);
    expect(upstream.post).not.toHaveBeenCalled();
  });

  describe('to Casedata', () => {
    const sendToCasedata = (body: object = {}) => send({ targetNamespace: mockCasedataRequestNamespace, ...body });

    it("creates a MEX_OTHER errand with the title as caseMeaning and the errand's description, priority and number, and relates it", async () => {
      const response = await sendToCasedata();

      expect(response.status).toBe(201);
      expect(postedTo(CASEDATA_ERRANDS_URL).map(({ data }) => data)).toEqual([
        {
          caseType: 'MEX_OTHER',
          channel: 'WEB_UI',
          priority: 'HIGH',
          description: 'Gatlampan är trasig',
          status: { statusType: 'Ärende inkommit', description: 'Ärende inkommit' },
          statuses: [{ statusType: 'Ärende inkommit', description: 'Ärende inkommit' }],
          extraParameters: [
            { key: 'supportManagementErrandNumber', values: [mockSupportErrandNumber] },
            { key: 'caseMeaning', values: ['Laga gatlampan'] },
            { key: 'supportRequestKey', values: [mockIdempotencyKey] },
          ],
        },
      ]);
      expect(postedTo(RELATIONS_URL).map(({ data }) => data)).toEqual([
        {
          type: 'SUPPORT_REQUEST',
          source: { resourceId: mockSupportErrandId, type: 'case', service: 'supportmanagement', namespace: mockSupportNamespace },
          target: { resourceId: mockCaseDataErrandId, type: 'case', service: 'case-data', namespace: mockCasedataRequestNamespace },
        },
      ]);
      expect(await response.json()).toEqual({
        data: {
          errandId: mockCaseDataErrandId,
          errandNumber: mockCaseDataErrandNumber,
          namespace: mockCasedataRequestNamespace,
          relationId: mockRelationId,
          failedAttachmentIds: [],
          messageSent: false,
        },
        message: 'success',
      });
    });

    it("sends the description given in place of the errand's own", async () => {
      await sendToCasedata({ description: 'Titta på lampan' });

      expect(postedTo(CASEDATA_ERRANDS_URL)[0]?.data).toMatchObject({ description: 'Titta på lampan' });
    });

    it('refuses a contact reason, which Casedata has none of, creating nothing', async () => {
      const response = await sendToCasedata({ contactReason: 'Fråga' });

      expect(response.status).toBe(400);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('writes the message in an internal Uppdrag conversation held with the relation, naming the handler as its writer', async () => {
      const response = await sendToCasedata({ message: 'Ring kunden' });

      expect(response.status).toBe(201);
      expect(postedTo(CASEDATA_CONVERSATIONS_URL).map(({ data }) => data)).toEqual([
        { topic: 'Uppdrag', type: 'INTERNAL', relationIds: [mockRelationId] },
      ]);
      const [posted] = postedTo(`${CASEDATA_CONVERSATIONS_URL}/${mockHandoverConversationId}/messages`);
      expect(JSON.parse((posted?.data as FormData).get('message') as string)).toEqual({
        content: 'Ring kunden',
        attachmentIds: [],
        createdBy: { type: 'adAccount', value: mockUser.username },
      });
      expect(((await response.json()) as { data: { messageSent: boolean } }).data.messageSent).toBe(true);
    });

    it('on a retry, leaves out the message when its conversation was started', async () => {
      upstreamHas({
        casedataFound: [
          {
            id: Number(mockCaseDataErrandId),
            extraParameters: [{ key: 'supportRequestKey', values: [mockIdempotencyKey] }],
          },
        ],
        relations: [
          {
            id: mockRelationId,
            type: 'SUPPORT_REQUEST',
            source: { resourceId: mockSupportErrandId },
            target: { resourceId: mockCaseDataErrandId },
          },
        ],
        casedataConversations: [{ id: mockHandoverConversationId, type: 'INTERNAL', topic: 'Uppdrag', relationIds: [mockRelationId] }],
      });

      const response = await sendToCasedata({ message: 'Ring kunden' });

      expect(response.status).toBe(201);
      expect(postedTo(`${CASEDATA_CONVERSATIONS_URL}/${mockHandoverConversationId}/messages`)).toEqual([]);
    });

    it('sends the chosen stakeholders, the company with its organization number and the person by party id', async () => {
      const response = await sendToCasedata({ stakeholderKeys: [stakeholderKey(person), stakeholderKey(company)] });

      expect(response.status).toBe(201);
      expect(postedTo(CASEDATA_ERRANDS_URL)[0]?.data).toMatchObject({
        stakeholders: [
          {
            type: 'PERSON',
            roles: ['APPLICANT'],
            personId: mockCitizenPartyId,
            firstName: mockFirstName,
            lastName: mockLastName,
            addresses: [{ addressCategory: 'POSTAL_ADDRESS', street: 'Storgatan 1', postalCode: '85230', city: 'Sundsvall' }],
            contactInformation: [
              { contactType: 'EMAIL', value: mockEmail },
              { contactType: 'PHONE', value: mockPhoneNumber },
            ],
          },
          {
            type: 'ORGANIZATION',
            roles: ['CONTACT_PERSON'],
            personId: mockOrganizationPartyId,
            organizationName: 'Bolaget AB',
            organizationNumber: `${mockOrganizationNumberDigits.slice(0, 6)}-${mockOrganizationNumberDigits.slice(6)}`,
            addresses: [],
            contactInformation: [],
          },
        ],
      });
    });

    it("leaves out a sole trader's organization number, which is the owner's personal number", async () => {
      upstreamHas({ organizationNumber: mockPersonNumberShort });

      await sendToCasedata({ stakeholderKeys: [stakeholderKey(company)] });

      const [stakeholder] = (postedTo(CASEDATA_ERRANDS_URL)[0]?.data as { stakeholders: object[] }).stakeholders;
      expect(stakeholder).toMatchObject({ type: 'ORGANIZATION', organizationName: 'Bolaget AB' });
      expect(stakeholder).not.toHaveProperty('organizationNumber');
    });

    it("sends the errand's places as facilities when asked", async () => {
      await sendToCasedata({ includePlaces: true });

      expect(postedTo(CASEDATA_ERRANDS_URL)[0]?.data).toMatchObject({
        facilities: [{ address: { propertyDesignation: 'SUNDSVALL GRANLO 1:53', street: 'Granlovägen 1' } }],
      });
    });

    it('copies the chosen attachments with their metadata, skipping one an earlier try copied', async () => {
      const response = await sendToCasedata({ attachmentIds: [mockSupportAttachmentId] });

      expect(response.status).toBe(201);
      const [upload] = postedTo(CASEDATA_ATTACHMENTS_URL);
      const form = upload?.data as FormData;
      expect(JSON.parse(await (form.get('attachment') as Blob).text())).toEqual({
        category: 'OTHER',
        name: 'karta.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        channel: 'WEB_UI',
      });
      expect(form.get('file')).toBeInstanceOf(Blob);

      upstream.post.mockClear();
      upstreamHas({ casedataAttachments: [{ id: 1, name: 'karta.pdf', hash: 'abc' }] });
      await sendToCasedata({ attachmentIds: [mockSupportAttachmentId] });
      expect(postedTo(CASEDATA_ATTACHMENTS_URL)).toEqual([]);
    });

    it('refuses a closed errand with 403', async () => {
      upstreamHas({ errandStatus: 'SOLVED' });

      const response = await sendToCasedata();

      expect(response.status).toBe(403);
      expect(upstream.post).not.toHaveBeenCalled();
    });

    it('on a retry, relates the errand made before instead of making another', async () => {
      upstreamHas({
        casedataFound: [
          {
            id: Number(mockCaseDataErrandId),
            errandNumber: mockCaseDataErrandNumber,
            extraParameters: [{ key: 'supportRequestKey', values: [mockIdempotencyKey] }],
          },
        ],
      });

      const response = await sendToCasedata();

      expect(response.status).toBe(201);
      expect(postedTo(CASEDATA_ERRANDS_URL)).toEqual([]);
      expect(postedTo(RELATIONS_URL)).toHaveLength(1);
    });

    it('does not take an errand without the key for one made before, should Casedata not apply the filter', async () => {
      upstreamHas({ casedataFound: [{ id: 999, extraParameters: [] }] });

      const response = await sendToCasedata();

      expect(response.status).toBe(201);
      expect(postedTo(CASEDATA_ERRANDS_URL)).toHaveLength(1);
    });
  });
});
