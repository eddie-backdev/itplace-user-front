import { NextRequest, NextResponse } from 'next/server';
import { CARRIER_PAGE_CONFIGS } from '@/config/membershipPages';
import { isCarrierCode } from '@/utils/membership';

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

  if (segments[0] !== 'benefits' || segments[1] !== 'partners' || ![3, 4].includes(segments.length)) {
    return NextResponse.next();
  }

  const partnerIdSegment = segments[2];
  if (!/^\d+$/.test(partnerIdSegment)) return rewriteToNotFound(request);
  const partnerId = Number(partnerIdSegment);
  if (!Number.isSafeInteger(partnerId) || partnerId <= 0) return rewriteToNotFound(request);

  const destination = request.nextUrl.clone();
  destination.pathname = '/benefits';
  destination.search = '';
  destination.searchParams.set('partner', String(partnerId));
  const carrier = request.nextUrl.searchParams.get('carrier');
  const membership = request.nextUrl.searchParams.get('membership');
  if (isCarrierCode(carrier)) destination.searchParams.set('carrier', carrier);
  if (membership === 'mine') destination.searchParams.set('membership', 'mine');
  return NextResponse.redirect(destination, 308);
}

export const config = {
  matcher: ['/benefits/partners/:path*', '/membership/:path*'],
};
