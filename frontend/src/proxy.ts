import i18nConfig from '@app/i18nConfig';
import { isProtectedPath, parseProtectedRoutes } from '@utils/protected-routes';
import { serverApiUrl } from '@utils/server-api-url';
import { NextRequest, NextResponse } from 'next/server';
import { i18nRouter } from 'next-i18n-router';

// Next 16 runs the proxy on the Node runtime, so it reads the environment directly.
const envs = {
  protectedRoutes: process.env.NEXT_PUBLIC_PROTECTED_ROUTES ?? '',
  adminUrl: process.env.ADMIN_URL ?? '',
  basePath: process.env.BASE_PATH ?? '',
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? '',
};

const protectedRoutes = parseProtectedRoutes(envs.protectedRoutes);

export async function proxy(req: NextRequest) {
  const { pathname, origin } = req.nextUrl;

  if (pathname === '/admin') {
    return NextResponse.redirect(new URL(envs.adminUrl));
  }

  if (isProtectedPath(pathname, protectedRoutes)) {
    const cookieName = 'connect.sid';
    const token = req.cookies.get(cookieName)?.value ?? '';

    const response = await fetch(`${serverApiUrl(process.env, envs.apiUrl)}/me`, {
      cache: 'no-cache',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Cookie: `${cookieName}=${encodeURIComponent(token)}`,
      },
    });

    if (response.status === 401) {
      const loginUrl = new URL(`${envs.basePath}/login`, origin);
      loginUrl.searchParams.set('path', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  req.headers.set('x-path', pathname);
  return i18nRouter(req, { ...i18nConfig, basePath: envs.basePath });
}

export const config = {
  matcher: '/((?!api|static|.*\\..*|_next).*)',
};
