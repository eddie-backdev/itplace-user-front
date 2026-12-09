import { NextRequest, NextResponse } from 'next/server';
import { CARRIER_PAGE_CONFIGS } from '@/config/membershipPages';

const membershipSlugs = new Set<string>(CARRIER_PAGE_CONFIGS.map((carrier) => carrier.slug));

const rewriteToNotFound = (request: NextRequest) => {
  const destination = request.nextUrl.clone();
  destination.pathname = '/__itplace-partner-not-found';
  return NextResponse.rewrite(destination, { status: 404 });
};

// OpenNext supports Edge middleware; Node.js proxy support is experimental.
export async function middleware(request: NextRequest) {
  const segments = request.nextUrl.pathname.split('/').filter(Boolean);
  if (segments[0] === 'membership' && segments.length === 2) {
    return membershipSlugs.has(segments[1])
      ? NextResponse.next()
      : rewriteToNotFound(request);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/membership/:path*'],
};
