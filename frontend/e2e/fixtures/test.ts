import { test as base } from '@playwright/test';

import { type BackendMock, mockBackend } from './backend';
import { consentToNecessaryCookies } from './cookie-consent';

/** A handler's browser: cookie consent given, and the backend mocked as `backend`. */
export const test = base.extend<{ backend: BackendMock }>({
  // Playwright's `use`, renamed: react-hooks would take it for a React hook.
  backend: async ({ page, context, baseURL }, provide) => {
    if (baseURL) await consentToNecessaryCookies(context, baseURL);
    await provide(await mockBackend(page));
  },
});

export { expect } from '@playwright/test';
