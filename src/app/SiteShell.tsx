'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Header from '@/components/Header';
import AppDownloadLauncher from '@/components/AppDownloadLauncher';
import MobileAppTabBar from '@/components/MobileAppTabBar';
import PageScrollbarLayout from '@/components/PageScrollbarLayout';
import ScrollToTop from '@/components/ScrollToTop';
import SiteFooter from '@/components/SiteFooter';
import ThemeToggle from '@/components/ThemeToggle';
import { BENEFIT_CHAT_ENABLED, isBenefitChatRouteEnabled } from '@/config/features';

const hasMobileTabs = (pathname: string) =>
  pathname === '/' ||
  pathname === '/map' ||
  pathname.startsWith('/benefits') ||
  pathname.startsWith('/mypage');

export default function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const showTabBar = hasMobileTabs(pathname);
  const mobileLauncherInAppDownload = pathname === '/' || pathname === '/benefits';

  return (
    <div className={`itplace-site-shell min-h-screen ${showTabBar && pathname !== '/map' ? 'pb-[var(--itplace-mobile-tab-bar-offset)] md:pb-0' : ''}`}>
      <a href="#site-content" className="skip-link">
        본문으로 건너뛰기
      </a>
      <PageScrollbarLayout />
      <ScrollToTop />
      <Header />
      {BENEFIT_CHAT_ENABLED && isBenefitChatRouteEnabled(pathname) && <div id="site-chat-launcher" className={`${mobileLauncherInAppDownload ? 'hidden md:flex' : 'flex'} mx-auto w-full max-w-[1280px] justify-end px-7 py-3 max-md:px-4`} />}
      <ThemeToggle />
      {(pathname === '/' || pathname === '/benefits') && <AppDownloadLauncher />}
      <main
        id="site-content"
        tabIndex={-1}
        className="min-w-0"
      >
        {children}
      </main>
      {pathname === '/' || pathname.startsWith('/places') ? <SiteFooter /> : null}
      {showTabBar ? <MobileAppTabBar /> : null}
    </div>
  );
}
