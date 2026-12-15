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

const errandPath = /^supportmanagement\/errands\/([^/]+)$/;
const errandListPath = /^supportmanagement\/errands\/([^/]+)\/(notes|attachments|measures)$/;

/** `"3"` → 3; anything else, such as a missing header, matches no version. */
const parseIfMatch = (header: string | undefined): number => Number(header?.replace(/"/g, '') ?? Number.NaN);

const answer = (mock: BackendMock, method: string, path: string, request: Request): MockResponse | undefined => {
  if (method === 'GET' && path === 'me') return ok(sampleUser);
  if (method === 'GET' && path === 'supportmanagement/metadata') return ok(sampleMetadata);
  if (method === 'GET' && path === 'users/admins') return ok([]);

  // The side nav's counts and the errand list: every filter finds the one errand.
  if (method === 'GET' && path === 'supportmanagement/errands/count') return ok({ count: 1 });
  if (method === 'GET' && path === 'supportmanagement/errands') {
    return ok({
      content: [mock.errand],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 12,
      first: true,
      last: true,
    });
  }

  if (method === 'GET' && path.startsWith('supportmanagement/errands/errandnumber/')) {
    const errandNumber = decodeURIComponent(path.slice(path.lastIndexOf('/') + 1));
    return errandNumber === mock.errand.errandNumber ? ok(mock.errand) : notFound;
  }

  const listMatch = errandListPath.exec(path);
  if (method === 'GET' && listMatch) {
    if (listMatch[1] !== mock.errand.id) return notFound;
    return ok(listMatch[2] === 'notes' ? { notes: [] } : []);
  }

  const errandMatch = errandPath.exec(path);
  if (errandMatch && errandMatch[1] !== mock.errand.id) return notFound;
  if (errandMatch && method === 'GET') return ok(mock.errand);
  if (errandMatch && method === 'PATCH') {
    if (parseIfMatch(request.headers()['if-match']) !== mock.errand.version) {
      return { status: 412, body: { message: 'Precondition Failed' } };
    }
    const changes = request.postDataJSON() as Partial<StoredErrand>;
    mock.errand = { ...mock.errand, ...changes, version: mock.errand.version + 1 };
    return ok(mock.errand);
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
