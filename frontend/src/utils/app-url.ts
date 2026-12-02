/** Absolute URL to a page in this app. `path` is relative to the basePath, as returned by `usePathname`. */
export const appURL = (path?: string): string => {
  return `${globalThis.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path ?? ''}`;
};

/** The current page's path relative to the basePath, as `usePathname` gives it; empty outside the browser. */
export const currentAppPath = (): string => {
  const pathname = globalThis.location?.pathname ?? '';
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
  if (!basePath || (pathname !== basePath && !pathname.startsWith(`${basePath}/`))) return pathname;
  return pathname.slice(basePath.length) || '/';
};
