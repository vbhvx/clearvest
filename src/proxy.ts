import { NextResponse, type NextRequest } from 'next/server';

// Pages that need a signed-in user. The real checks (session row, status, onboarding) run in the layouts,
// which can reach the database; the proxy only does the cheap cookie test so logged-out visitors bounce early.
// "/explore" is both: signed out it is the public static page (see the rewrites in next.config.mjs), signed in
// it is the in-app investment comparison.
const PROTECTED = [
  '/dashboard', '/goals', '/plan', '/portfolio', '/assistant', '/privacy', '/settings', '/admin',
  '/onboarding', '/notifications', '/messages', '/profile', '/billing', '/security', '/help',
];

const isProtected = (path: string) => PROTECTED.some((p) => path === p || path.startsWith(`${p}/`));

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = !!req.cookies.get('clearvest_session');

  // CSRF defence in depth on top of SameSite=Lax cookies: a state-changing API call from another origin is refused.
  if (pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.get('origin');
    const usesBearer = req.headers.get('authorization')?.startsWith('Bearer ');
    if (origin && !usesBearer && new URL(origin).host !== req.headers.get('host')) {
      return NextResponse.json({ success: false, error: { code: 'CSRF', message: 'Cross-site request refused' } }, { status: 403 });
    }
    return withPath(req);
  }

  if (!hasSession && isProtected(pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  return withPath(req);
}

/** Layouts read the requested path from this header (to build the login `next` link). */
function withPath(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set('x-pathname', req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

// Everything except Next internals and files with an extension (static assets, the landing HTML, icons).
export const config = {
  matcher: ['/((?!_next/static|_next/image|.*\\..*).*)'],
};
