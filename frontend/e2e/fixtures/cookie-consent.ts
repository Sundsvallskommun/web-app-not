import type { BrowserContext } from '@playwright/test';

/**
 * Gives consent to the necessary cookies up front, as `@sk-web-gui/cookie-consent` stores it, so its banner does not
 * cover the page. A spec about the banner itself should not use this.
 */
export const consentToNecessaryCookies = (context: BrowserContext, baseURL: string): Promise<void> =>
  context.addCookies([{ name: 'SKCookieConsent', value: 'necessary', url: baseURL }]);
