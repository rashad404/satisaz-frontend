import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { i18n } from './i18n-config';

const LOCALE_COOKIE = 'NEXT_LOCALE';

// In development Next builds request.url from its listen address (localhost). Redirect the browser
// back to the address it used, such as the Tailscale IP. Production keeps request.url.
function browserUrl(path: string, request: NextRequest): URL {
  const url = new URL(path, request.url);
  const host = request.headers.get('host');
  if (process.env.NODE_ENV === 'development' && host) url.host = host;
  return url;
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Skip middleware for static files, Next.js internals, and auth callbacks
  if (
    pathname.includes('_next') ||
    pathname.includes('/api/') ||
    pathname.startsWith('/auth/') ||
    pathname.includes('.') // has file extension
  ) {
    return NextResponse.next();
  }

  // Check if pathname starts with a non-default locale (en or ru)
  const nonDefaultLocales = i18n.locales.filter(locale => locale !== 'az');
  const hasNonDefaultLocale = nonDefaultLocales.some(
    locale => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
  );

  // Check if pathname starts with /az (which we want to redirect)
  const hasAzPrefix = pathname.startsWith('/az/') || pathname === '/az';

  // The loopback dev server can run middleware again on its own /az rewrite.
  if (hasAzPrefix && process.env.NODE_ENV === 'development' &&
      ['localhost', '127.0.0.1'].includes(request.nextUrl.hostname)) {
    return NextResponse.next();
  }

  // If URL has /az prefix, redirect to URL without it
  if (hasAzPrefix) {
    const newPathname = pathname.replace(/^\/az(\/|$)/, '/');
    const url = browserUrl(newPathname || '/', request);
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  // Get saved locale preference from cookie
  const savedLocale = request.cookies.get(LOCALE_COOKIE)?.value;

  // If user visits without locale prefix, check their preference
  if (!hasNonDefaultLocale && savedLocale && savedLocale !== 'az' && i18n.locales.includes(savedLocale as any)) {
    // Redirect to their preferred locale
    const newPathname = `/${savedLocale}${pathname === '/' ? '' : pathname}`;
    const url = browserUrl(newPathname, request);
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  // If no locale prefix, treat as 'az' locale (rewrite internally)
  if (!hasNonDefaultLocale) {
    const newUrl = `/az${pathname === '/' ? '' : pathname}`;
    const url = new URL(newUrl, request.url);
    url.search = request.nextUrl.search;
    return NextResponse.rewrite(url);
  }

  // Don't add cache headers in development
  const response = NextResponse.next();

  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Cache-Control', 's-maxage=1, stale-while-revalidate');
    response.headers.set('X-Build-Version', Date.now().toString());
  }

  return response;
}

export const config = {
  // Matcher ignoring `/_next/`, `/api/`, and static files
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};