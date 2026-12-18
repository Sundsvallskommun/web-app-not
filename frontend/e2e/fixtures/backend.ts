import type { Page, Request, Route } from '@playwright/test';

import { API_URL } from '../test-env';
import { sampleErrand, sampleMetadata, sampleUser, type StoredErrand } from './sample-data';

/**
 * The NOT backend as the browser sees it, answered in the browser so no backend has to run. It holds one errand and
 * saves to it the way SupportManagement does: a PATCH is refused with 412 unless its If-Match is the current version.
 */
export interface BackendMock {
  /** The errand as the backend holds it now. Replace it to play someone else's change. */
  errand: StoredErrand;
  /** Calls no mock answers, as `METHOD path`. A spec should leave it empty, so new calls get mocked on purpose. */
  unhandled: string[];
}

interface MockResponse {
  status: number;
  body?: unknown;
}

const ok = (data: unknown): MockResponse => ({ status: 200, body: { data, message: 'success' } });
const notFound: MockResponse = { status: 404, body: { message: 'Not found' } };

/** The browser calls the API cross-origin with credentials, so a mocked answer must pass CORS too. */
const corsHeaders = (request: Request): Record<string, string> => ({
  'access-control-allow-origin': request.headers().origin ?? '*',
  'access-control-allow-credentials': 'true',
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type, if-match',
});

/** `"3"` → 3; anything else, such as a missing header, matches no version. */
const parseIfMatch = (header: string | undefined): number => Number(header?.replaceAll('"', '') ?? Number.NaN);

/** One endpoint of the mock: `match` holds the groups `pattern` captured from the path. */
interface MockRoute {
  method: string;
  pattern: RegExp;
  handle: (mock: BackendMock, match: RegExpExecArray, request: Request) => MockResponse;
}

/** Answers only for the errand the mock holds, by its id: any other is not found. */
const forHeldErrand =
  (handle: MockRoute['handle']): MockRoute['handle'] =>
  (mock, match, request) =>
    match[1] === mock.errand.id ? handle(mock, match, request) : notFound;

/** Saves the changes when they are based on the current version, as SupportManagement does. */
const saveErrand: MockRoute['handle'] = (mock, _match, request) => {
  if (parseIfMatch(request.headers()['if-match']) !== mock.errand.version) {
    return { status: 412, body: { message: 'Precondition Failed' } };
  }
  const changes = request.postDataJSON() as Partial<StoredErrand>;
  mock.errand = { ...mock.errand, ...changes, version: mock.errand.version + 1 };
  return ok(mock.errand);
};

/** The first route that matches answers; `count` and `errandnumber` come before the errand id they would match. */
const ROUTES: MockRoute[] = [
  { method: 'GET', pattern: /^me$/, handle: () => ok(sampleUser) },
  { method: 'GET', pattern: /^supportmanagement\/metadata$/, handle: () => ok(sampleMetadata) },
  { method: 'GET', pattern: /^users\/admins$/, handle: () => ok([]) },
  // The side nav's counts and the errand list: every filter finds the one errand.
  { method: 'GET', pattern: /^supportmanagement\/errands\/count$/, handle: () => ok({ count: 1 }) },
  {
    method: 'GET',
    pattern: /^supportmanagement\/errands$/,
    handle: (mock) =>
      ok({ content: [mock.errand], totalElements: 1, totalPages: 1, number: 0, size: 12, first: true, last: true }),
  },
  {
    method: 'GET',
    pattern: /^supportmanagement\/errands\/errandnumber\/([^/]+)$/,
    handle: (mock, match) =>
      decodeURIComponent(match[1] ?? '') === mock.errand.errandNumber ? ok(mock.errand) : notFound,
  },
  {
    method: 'GET',
    pattern: /^supportmanagement\/errands\/([^/]+)\/notes$/,
    handle: forHeldErrand(() => ok({ notes: [] })),
  },
  {
    method: 'GET',
    // No files, to-dos, messages or conversations on Mina sidor.
    pattern: /^supportmanagement\/errands\/([^/]+)\/(?:attachments|measures|messages|conversations)$/,
    handle: forHeldErrand(() => ok([])),
  },
  { method: 'GET', pattern: /^supportmanagement\/errands\/([^/]+)$/, handle: forHeldErrand((mock) => ok(mock.errand)) },
  { method: 'PATCH', pattern: /^supportmanagement\/errands\/([^/]+)$/, handle: forHeldErrand(saveErrand) },
  {
    method: 'GET',
    pattern: /^supportmanagement\/errands\/([^/]+)\/relations$/,
    handle: forHeldErrand(() => ok([])),
  },
  {
    method: 'GET',
    pattern: /^supportmanagement\/handover\/targets$/,
    handle: () => ok([]),
  },
];

const answer = (mock: BackendMock, method: string, path: string, request: Request): MockResponse | undefined => {
  for (const route of ROUTES) {
    const match = route.method === method ? route.pattern.exec(path) : null;
    if (match) return route.handle(mock, match, request);
  }
  return undefined;
};

/** Answers the page's calls to the backend from now on, and returns the mock to arrange and inspect them with. */
export const mockBackend = async (page: Page): Promise<BackendMock> => {
  const mock: BackendMock = { errand: sampleErrand(), unhandled: [] };

  await page.route(`${API_URL}/**`, async (route: Route) => {
    const request = route.request();
    const headers = corsHeaders(request);
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }
    const path = new URL(request.url()).pathname.slice(new URL(API_URL).pathname.length + 1);
    const response = answer(mock, request.method(), path, request);
    if (!response) mock.unhandled.push(`${request.method()} ${path}`);
    const { status, body } = response ?? { status: 501, body: { message: `Not mocked: ${path}` } };
    await route.fulfill({ status, headers, json: body });
  });

  return mock;
};
