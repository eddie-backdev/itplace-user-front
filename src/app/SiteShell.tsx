'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import MobileOfflineBoundary from '@/components/MobileOfflineBoundary';
import Header from '@/components/Header';
import AppDownloadLauncher from '@/components/AppDownloadLauncher';
import MobileAppChoice from '@/components/MobileAppChoice';
import MobileAppTabBar from '@/components/MobileAppTabBar';
import PageScrollbarLayout from '@/components/PageScrollbarLayout';
import ScrollToTop from '@/components/ScrollToTop';
import SiteFooter from '@/components/SiteFooter';
import ThemeToggle from '@/components/ThemeToggle';
import { BENEFIT_CHAT_ENABLED, isBenefitChatRouteEnabled } from '@/config/features';

const hasMobileTabs = (pathname: string) =>
  pathname === '/' ||
  pathname === '/map' ||
  pathname === '/contact' ||
  pathname.startsWith('/benefits') ||
  pathname.startsWith('/mypage');

const hasSiteFooter = (pathname: string) =>
  pathname === '/' ||
  pathname.startsWith('/benefits') ||
  pathname.startsWith('/places') ||
  pathname.startsWith('/membership') ||
  pathname === '/about' ||
  pathname === '/account-deletion' ||
  pathname === '/contact' ||
  pathname === '/download' ||
  pathname === '/faq' ||
  pathname === '/guide' ||
  pathname === '/privacy' ||
  pathname === '/terms';

const mayRenderNotFoundWithoutFooter = (pathname: string) =>
  pathname.startsWith('/stores') || pathname === '/dev/signup';

export default function SiteShell({
  children,
  includeFooter = false,
}: {
  children: ReactNode;
  includeFooter?: boolean;
}) {
  const pathname = usePathname();
  const showTabBar = hasMobileTabs(pathname);
  const showFooter = includeFooter || hasSiteFooter(pathname);
  const footerNotFoundCandidate = mayRenderNotFoundWithoutFooter(pathname);
  const benefitChatEnabled = BENEFIT_CHAT_ENABLED && isBenefitChatRouteEnabled(pathname);

  return (
    <div
      className={`itplace-site-shell min-h-screen ${showFooter ? 'flex flex-col' : ''} ${showTabBar && pathname !== '/map' ? 'pb-[var(--itplace-mobile-tab-bar-offset)] md:pb-0' : ''}`}
      data-footer-enabled={showFooter ? '' : undefined}
      data-footer-not-found-candidate={footerNotFoundCandidate ? '' : undefined}
      data-benefit-chat-enabled={benefitChatEnabled ? '' : undefined}
    >
      <a href="#site-content" className="skip-link">
        본문으로 건너뛰기
      </a>
      <PageScrollbarLayout />
      <ScrollToTop />
      <Header />
      <ThemeToggle />
      <MobileAppChoice pathname={pathname} />
      {(pathname === '/' || pathname === '/benefits') && <AppDownloadLauncher />}
      <main id="site-content" tabIndex={-1} className={`min-w-0 ${showFooter ? 'flex flex-1 flex-col' : ''}`}>
        {pathname === '/map' || pathname === '/login' || pathname === '/contact' || pathname.startsWith('/mypage') ? (
          <MobileOfflineBoundary description={pathname === '/map' ? '연결되면 주변 혜택을 보여드릴게요.' : undefined}>
            {children}
          </MobileOfflineBoundary>
        ) : children}
      </main>
      {showFooter || footerNotFoundCandidate ? <SiteFooter /> : null}
      {showTabBar ? <MobileAppTabBar /> : null}
    </div>
  );
}
