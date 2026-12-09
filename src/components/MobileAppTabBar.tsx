'use client';

import { useSelector } from 'react-redux';
import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { NavLink, useLocation } from '@/lib/navigation';
import {
  IoBookmark,
  IoBookmarkOutline,
  IoGift,
  IoGiftOutline,
  IoHome,
  IoHomeOutline,
  IoMap,
  IoMapOutline,
  IoPerson,
  IoPersonOutline,
} from 'react-icons/io5';
import type { RootState } from '@/store';
import { getLoginHref } from '@/features/loginPage/utils/returnTo.mjs';
import { useClientReady } from '@/hooks/useClientReady';
import { useLoginConfirmation } from '@/hooks/useLoginConfirmation';

const tabs = [
  { to: '/', label: '홈', icon: IoHome, inactiveIcon: IoHomeOutline, match: (path: string) => path === '/' },
  { to: '/map', label: '내 주변 혜택', icon: IoMap, inactiveIcon: IoMapOutline, match: (path: string) => path === '/map' },
  {
    to: '/benefits',
    label: '혜택',
    icon: IoGift,
    inactiveIcon: IoGiftOutline,
    match: (path: string) => path.startsWith('/benefits'),
  },
  {
    to: '/mypage/favorites',
    label: '관심 혜택',
    icon: IoBookmark,
    inactiveIcon: IoBookmarkOutline,
    match: (path: string) => path.startsWith('/mypage/favorites'),
  },
  {
    to: '/mypage',
    label: '마이',
    icon: IoPerson,
    inactiveIcon: IoPersonOutline,
    match: (path: string) => path === '/contact' || (path.startsWith('/mypage') && !path.startsWith('/mypage/favorites')),
  },
];

const MobileAppTabBar = () => {
  const location = useLocation();
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const isClientReady = useClientReady();
  const isAuthenticated = useSelector(
    (state: RootState) =>
      isClientReady && state._persist.rehydrated && state.auth.isLoggedIn
  );
  const { requestLogin, dialog } = useLoginConfirmation();

  useEffect(() => {
    const syncPortalTarget = () => {
      const target = document.querySelector<HTMLElement>('dialog[open] [data-mobile-tabbar-portal]');
      setPortalTarget((current) => current === target ? current : target);
    };
    syncPortalTarget();
    const observer = new MutationObserver(syncPortalTarget);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
    return () => observer.disconnect();
  }, [location.pathname]);

  const tabBar = (
    <nav
      aria-label="모바일 주요 탭"
      className="itplace-mobile-app-tab-bar fixed bottom-0 left-0 right-0 z-[var(--itplace-layer-app-tab-bar)] border-t border-warmBorder bg-warmNav md:hidden"
      style={{
        height: 'var(--itplace-mobile-tab-bar-offset, 60px)',
        paddingBottom: 'var(--itplace-mobile-tab-bar-safe-bottom, 8px)',
        paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
      }}
    >
      <div className="mx-auto flex h-full max-w-[520px] items-center justify-between">
        {tabs.map((tab) => {
          const selected = tab.match(location.pathname);
          const Icon = selected ? tab.icon : tab.inactiveIcon;

          return (
            <NavLink
              key={tab.to}
              to={tab.to === '/mypage/favorites' && !isAuthenticated ? getLoginHref(tab.to) : tab.to}
              aria-label={`${tab.label} 탭으로 이동`}
              aria-current={selected ? 'page' : undefined}
              onClick={(event) => {
                if (tab.to !== '/mypage/favorites' || isAuthenticated) return;
                event.preventDefault();
                requestLogin(`${getLoginHref(tab.to)}&notice=login-required`);
              }}
              className={`relative flex min-h-12 min-w-0 flex-1 touch-manipulation flex-col items-center justify-center gap-0.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                selected ? 'text-accentStrong' : 'text-warmMuted'
              }`}
            >
              <Icon
                className="h-6 w-6"
                aria-hidden="true"
              />
              <span
                className={`text-[12px] leading-[18px] ${selected ? 'font-semibold' : 'font-medium'}`}
              >
                {tab.label}
              </span>
            </NavLink>
          );
        })}
      </div>
      {dialog}
    </nav>
  );

  return portalTarget ? createPortal(tabBar, portalTarget) : tabBar;
};

export default MobileAppTabBar;
