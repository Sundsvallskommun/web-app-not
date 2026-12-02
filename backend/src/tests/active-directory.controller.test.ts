// Drives the Active Directory admin-group route over HTTP through the real App, with only the upstream ApiService mocked.

import session from 'express-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '@/app';
import { BASE_URL_PREFIX } from '@/config';
import { CONTROLLERS } from '@/controllers';
import { HttpException } from '@/exceptions/HttpException';

import { MOCK_AD_DOMAIN, MOCK_ADMIN_GROUP, mockAdUsername, mockMunicipalityId, mockUser } from './helpers/mock-data';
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

const GROUP_MEMBERS_URL = `activedirectory/2.0/${mockMunicipalityId}/groupmembers/${MOCK_AD_DOMAIN}/${MOCK_ADMIN_GROUP}`;
const HOUR_MS = 60 * 60 * 1000;

const groupMember = {
  name: 'adm01adm',
  displayName: 'Admin Adminsson',
  guid: '5f0c6a5e-0000-4000-8000-000000000001',
  ouPath: 'OU=Users,DC=personal',
  schemaClassName: 'user',
  isLinked: false,
};

/** Matches the session user the upstream requests are sent on behalf of. */
const sentByHandler = expect.objectContaining({ username: mockAdUsername }) as unknown;

describe('ActiveDirectoryController', () => {
  let server: TestServer;
  let store: session.MemoryStore;
  let handlerCookie: string;
  let unprivilegedCookie: string;
  let now = Date.now();

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    store = new session.MemoryStore();
    server = await startServer(new App(CONTROLLERS, store).getServer());
  });

  afterAll(() => {
    vi.useRealTimers();
    return server.close();
  });

  beforeEach(async () => {
    upstream.get.mockReset();
    // The members are cached for an hour across requests; move past it so every test starts uncached. Test sessions
    // also last an hour, so they are planted after the clock has moved.
    now += 2 * HOUR_MS;
    vi.setSystemTime(now);
    handlerCookie = await loginCookie(store, mockUser);
    unprivilegedCookie = await loginCookie(store, { ...mockUser, permissions: { canEditSupportManagement: false } });
  });

  const getAdmins = (cookie = handlerCookie) => fetch(`${server.baseUrl}${BASE_URL_PREFIX}/users/admins`, { headers: { cookie } });

  it('returns the name, display name and guid of the admin group members, on behalf of the user', async () => {
    upstream.get.mockResolvedValue({ data: [groupMember], message: 'success' });

    const response = await getAdmins();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: [{ name: groupMember.name, displayName: groupMember.displayName, guid: groupMember.guid }],
      message: 'success',
    });
    expect(upstream.get).toHaveBeenCalledWith({ url: GROUP_MEMBERS_URL, sentBy: sentByHandler });
  });

  it('serves the members from the cache within an hour and fetches them again after it', async () => {
    upstream.get.mockResolvedValue({ data: [groupMember], message: 'success' });

    await getAdmins();
    vi.setSystemTime(now + HOUR_MS - 1);
    const cached = await getAdmins();

    expect(cached.status).toBe(200);
    expect(upstream.get).toHaveBeenCalledTimes(1);

    vi.setSystemTime(now + HOUR_MS);
    await getAdmins(await loginCookie(store, mockUser));

    expect(upstream.get).toHaveBeenCalledTimes(2);
  });

  it('passes on an upstream error and does not cache it', async () => {
    upstream.get.mockRejectedValueOnce(new HttpException(502, 'Bad gateway')).mockResolvedValueOnce({ data: [groupMember], message: 'success' });

    expect((await getAdmins()).status).toBe(502);
    expect((await getAdmins()).status).toBe(200);
    expect(upstream.get).toHaveBeenCalledTimes(2);
  });

  it('answers 403 to a user without canEditSupportManagement', async () => {
    const response = await getAdmins(unprivilegedCookie);

    expect(response.status).toBe(403);
    expect(upstream.get).not.toHaveBeenCalled();
  });
});
