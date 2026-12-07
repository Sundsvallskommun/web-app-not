/** Absolute URL to a page in this app. `path` is relative to the basePath, as returned by `usePathname`. */
export const appURL = (path?: string): string => {
  return `${globalThis.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path ?? ''}`;
};

/** `pathname` relative to the basePath, as `usePathname` and `router.push` take it; undefined when outside it. */
export const appPathOf = (pathname: string): string | undefined => {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
  if (!basePath) return pathname;
  if (pathname !== basePath && !pathname.startsWith(`${basePath}/`)) return undefined;
  return pathname.slice(basePath.length) || '/';
};

/** The current page's path relative to the basePath, as `usePathname` gives it; empty outside the browser. */
export const currentAppPath = (): string => {
  const pathname = globalThis.location?.pathname ?? '';
  return appPathOf(pathname) ?? pathname;
};
