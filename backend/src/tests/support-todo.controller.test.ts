// Drives GET /supportmanagement/todos over HTTP through the real App, with only the upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { getApiBase } from '@/config/api-config';
import { CONTROLLERS } from '@/controllers';

import { mockAdUsername, mockMunicipalityId, mockSupportErrandId, mockSupportNamespace, mockUser } from './helpers/mock-data';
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

const ERRANDS_URL = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands`;

const mine = {
  id: 'aaaaaaaa-bbbb-4ccc-8ddd-000000000001',
  type: 'INTERNAL',
  title: 'Ring tillbaka',
  status: 'ACTIVE',
  responsibleUser: mockAdUsername,
};
const someoneElses = { ...mine, id: 'aaaaaaaa-bbbb-4ccc-8ddd-000000000002', responsibleUser: 'other01' };
const done = { ...mine, id: 'aaaaaaaa-bbbb-4ccc-8ddd-000000000003', status: 'COMPLETED' };
const cancelled = { ...mine, id: 'aaaaaaaa-bbbb-4ccc-8ddd-000000000004', status: 'CANCELLED' };
const forTheCustomer = { ...mine, id: 'aaaaaaaa-bbbb-4ccc-8ddd-000000000005', type: 'EXTERNAL' };

const errand = {
  id: mockSupportErrandId,
  errandNumber: 'KC-2020-000001',
  title: 'Bygglov',
  version: 4,
  measures: [mine, someoneElses, done, cancelled, forTheCustomer],
};

const page = (content: object[], last = true) => Promise.resolve({ data: { content, last }, message: 'success' });

describe('SupportTodoController', () => {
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
    upstream.get.mockImplementation(() => page([errand]));
  });

  const call = (cookie = handlerCookie) => fetch(`${server.baseUrl}${BASE_URL_PREFIX}/supportmanagement/todos`, { headers: { cookie } });

  it('answers 403 without the permission', async () => {
    const response = await call(unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });

  it('searches the open errands with an open to-do the user is responsible for', async () => {
    await call();

    expect(upstream.get).toHaveBeenCalledWith(
      expect.objectContaining({
        url: ERRANDS_URL,
        params: {
          filter: `exists(measures.type:'INTERNAL' and measures.responsibleUser:'${mockAdUsername}' and measures.status!'COMPLETED' and measures.status!'CANCELLED') and status!'SOLVED'`,
          page: 0,
          size: 100,
        },
      }),
    );
  });

  it("lists only the user's open to-dos, each with its errand's id, number, title and version", async () => {
    const response = await call();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: [{ measure: mine, errandId: mockSupportErrandId, errandNumber: 'KC-2020-000001', errandTitle: 'Bygglov', errandVersion: 4 }],
      message: 'success',
    });
  });

  it('reads every page', async () => {
    const other = { ...errand, id: 'bbbbbbbb-cccc-4ddd-8eee-000000000001', errandNumber: 'KC-2020-000002' };
    upstream.get.mockImplementationOnce(() => page([errand], false)).mockImplementationOnce(() => page([other]));

    const { data } = (await (await call()).json()) as { data: { errandNumber: string }[] };

    expect(upstream.get).toHaveBeenCalledTimes(2);
    expect(data.map(todo => todo.errandNumber)).toEqual(['KC-2020-000001', 'KC-2020-000002']);
  });

  it('leaves out an errand without a version, as its to-dos could not be written', async () => {
    upstream.get.mockImplementation(() => page([{ ...errand, version: undefined }]));

    expect(await (await call()).json()).toEqual({ data: [], message: 'success' });
  });
});
