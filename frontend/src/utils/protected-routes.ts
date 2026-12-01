/** Parses a comma-separated route list such as `/oversikt,/arende`. Trailing slashes are ignored. */
export const parseProtectedRoutes = (routeList: string): string[] =>
  routeList
    .split(',')
    .map((route) => route.trim().replace(/\/+$/, ''))
    .filter((route) => route.length > 0);

/**
 * True when `pathname` (relative to the basePath) is a protected route or lies beneath one:
 * `/arende` protects `/arende/NOT-11122333`, but not `/arendelista`.
 */
export const isProtectedPath = (pathname: string, routes: string[]): boolean =>
  routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));

export const protectedRoutes = parseProtectedRoutes(process.env.NEXT_PUBLIC_PROTECTED_ROUTES ?? '');
