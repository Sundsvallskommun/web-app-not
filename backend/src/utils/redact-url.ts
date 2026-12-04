/** Query parameters that may hold personal data, such as a personal number typed into the errand search. */
const SENSITIVE_PARAMS = ['query'];

/** The url with the values of sensitive query parameters replaced, for the request log. */
export const redactUrl = (url: string): string => {
  const start = url.indexOf('?');
  if (start === -1) return url;
  const params = new URLSearchParams(url.slice(start + 1));
  if (!SENSITIVE_PARAMS.some(name => params.has(name))) return url;
  for (const name of SENSITIVE_PARAMS) {
    if (params.has(name)) params.set(name, 'redacted');
  }
  return `${url.slice(0, start)}?${params.toString()}`;
};
