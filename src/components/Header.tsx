'use client';

import Image from 'next/image';
import { useSelector } from 'react-redux';
import { Link, NavLink, useLocation } from '@/lib/navigation';
import type { RootState } from '@/store';
import { getLoginHref } from '@/features/loginPage/utils/returnTo.mjs';
import { useLogout } from '@/hooks/useLogout';
import { useClientReady } from '@/hooks/useClientReady';
import { useLoginConfirmation } from '@/hooks/useLoginConfirmation';
import styles from './Header.module.css';

const links = [
  { href: '/', label: '홈', exact: true },
  { href: '/map', label: '내 주변 혜택', exact: true },
  { href: '/benefits', label: '전체 혜택' },
  { href: '/mypage/favorites', label: '관심 혜택' },
];

export default function Header() {
  const { pathname } = useLocation();
  const isClientReady = useClientReady();
  const isAuthenticated = useSelector(
    (state: RootState) => isClientReady && state._persist.rehydrated && state.auth.isLoggedIn
  );
  const { handleLogout, isLoggingOut } = useLogout();
  const { requestLogin, dialog } = useLoginConfirmation();

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.brand} aria-label="잇플레이스 홈">
          <Image
            src="/images/brand/mark.svg"
            alt=""
            width={100}
            height={100}
            className={styles.brandMark}
            priority
          />
        </Link>
        <nav className={styles.nav} aria-label="주요 메뉴">
          {links.map(({ href, label, exact }) => {
            const active = exact ? pathname === href : pathname.startsWith(href);
            return (
              <NavLink
                key={href}
                to={href === '/mypage/favorites' && !isAuthenticated ? getLoginHref(href) : href}
                end={exact}
                aria-current={active ? 'page' : undefined}
                className={`${styles.navLink}${active ? ` ${styles.active}` : ''}`}
                onClick={(event) => {
                  if (href !== '/mypage/favorites' || isAuthenticated) return;
                  event.preventDefault();
                  requestLogin(`${getLoginHref(href)}&notice=login-required`);
                }}
              >
                {label}
              </NavLink>
            );
          })}
        </nav>
        <div className={styles.account}>
          {isAuthenticated ? (
            <>
              <Link to="/mypage" className={styles.accountLink} aria-label="마이페이지">
                마이페이지
              </Link>
              <button
                type="button"
                className={styles.accountLink}
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-busy={isLoggingOut}
              >
                {isLoggingOut ? '로그아웃 중…' : '로그아웃'}
              </button>
            </>
          ) : (
            <Link to="/login" prefetch className={styles.accountLink} aria-label="로그인">
              로그인
            </Link>
          )}
        </div>
      </div>
      {dialog}
    </header>
  );
}
