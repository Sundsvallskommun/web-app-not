type Environment = Readonly<Record<string, string | undefined>>;

/**
 * Base URL for server-side calls to the backend. Prefers INTERNAL_API_URL (the in-cluster
 * service URL) so server-to-server traffic skips the public route and its TLS chain; falls
 * back to the public API URL when it is not configured (e.g. local dev).
 */
export const serverApiUrl = (environment: Environment, publicApiUrl: string): string => {
  const internalApiUrl = environment.INTERNAL_API_URL?.trim();
  const baseUrl = internalApiUrl === undefined || internalApiUrl === '' ? publicApiUrl : internalApiUrl;
  return baseUrl.replace(/\/+$/, '');
};
