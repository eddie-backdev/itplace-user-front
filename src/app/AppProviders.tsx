'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { setupInterceptors } from '@/apis/interceptorSetup';
import ToastProvider from '@/components/ToastProvider';
import {
  clearPendingAuthExpiration,
  finishDefinitiveRefreshFailure,
  getAuthGeneration,
  getAuthPathnameRevision,
  hasPendingAuthExpiration,
  isDefinitiveRefreshFailure,
  noteSuccessfulLogin,
  notifyAuthPathnameNavigation,
  refreshToken,
  setAuthExpirationHandler,
} from '@/features/loginPage/apis/auth';
import { store, persistor, type RootState } from '@/store';
import { logout } from '@/store/authSlice';
import { clearCsrfToken } from '@/apis/csrf';
import KakaoMapScript from './KakaoMapScript';
import { BENEFIT_CHAT_ENABLED, isBenefitChatRouteEnabled } from '@/config/features';
import { clearQuestionRecommendationChatStorage } from '@/features/questionRecommendationChat/utils/chatSessionStorage.mjs';
import { useClientReady } from '@/hooks/useClientReady';
import { useResponsive } from '@/hooks/useResponsive';
import ReferenceDataProvider from '@/components/ReferenceDataProvider';
import type { ReferenceData } from '@/utils/referenceData';
import {
  applyCurrentTheme,
  subscribeToThemeChanges,
} from '@/utils/desktopTheme';

// Descendant mount effects can issue API requests immediately. Configure the
// shared Axios instance before any of those descendants render.
setupInterceptors();

const QuestionRecommendationChatWidget = dynamic(
  () => import('@/features/questionRecommendationChat/components/QuestionRecommendationChatWidget'),
  { ssr: false }
);

function QuestionRecommendationLoader() {
  const pathname = usePathname();
  const { isMobile } = useResponsive();
  const { isLoggedIn, user } = useSelector((state: RootState) => state.auth);
  const isRehydrated = useSelector((state: RootState) => state._persist.rehydrated);
  const isClientReady = useClientReady();
  const previousAuth = useRef({ isRehydrated: false, isLoggedIn: false, user });

  useEffect(() => {
    const previous = previousAuth.current;
    if (previous.isRehydrated && previous.isLoggedIn) {
      if (!isLoggedIn || (isLoggedIn && previous.user !== user)) {
        clearQuestionRecommendationChatStorage();
      }
    }
    previousAuth.current = { isRehydrated, isLoggedIn, user };
  }, [isLoggedIn, isRehydrated, user]);

  const mobileAppRoute = pathname === '/' || pathname.startsWith('/benefits') || pathname === '/map' || pathname.startsWith('/mypage') || pathname.startsWith('/login');
  if (!isClientReady || !isRehydrated || !isBenefitChatRouteEnabled(pathname) || (isMobile && mobileAppRoute)) return null;

  return <QuestionRecommendationChatWidget />;
}

function AuthSessionValidator() {
  const dispatch = useDispatch();
  const pathname = usePathname();
  const { isLoggedIn, user } = useSelector((state: RootState) => state.auth);
  const isRehydrated = useSelector((state: RootState) => state._persist.rehydrated);
  const previousAuth = useRef({ isLoggedIn, user, isRehydrated: false });

  useEffect(() => {
    const previous = previousAuth.current;
    if (
      previous.isRehydrated &&
      ((!previous.isLoggedIn && isLoggedIn) || (previous.isLoggedIn && isLoggedIn && previous.user !== user))
    ) {
      noteSuccessfulLogin();
    }
    previousAuth.current = { isLoggedIn, user, isRehydrated };
  }, [isLoggedIn, isRehydrated, user]);

  useEffect(() => {
    const handlePendingExpiration = () => {
      if (!isRehydrated || !hasPendingAuthExpiration()) return;
      clearPendingAuthExpiration();
      clearCsrfToken();
      dispatch(logout());
      void persistor.purge();
    };

    setAuthExpirationHandler(handlePendingExpiration);
    handlePendingExpiration(); // Also handles a marker left by a hard reload.
    return () => setAuthExpirationHandler(null);
  }, [dispatch, isRehydrated]);

  useEffect(() => {
    notifyAuthPathnameNavigation();
  }, [pathname]);

  useEffect(() => {
    if (!isLoggedIn || hasPendingAuthExpiration()) return;

    const timer = window.setTimeout(async () => {
      if (hasPendingAuthExpiration()) return;
      const startedAtGeneration = getAuthGeneration();
      const startedAtPathRevision = getAuthPathnameRevision();
      try {
        await refreshToken();
      } catch (error) {
        if (isDefinitiveRefreshFailure(error)) {
          finishDefinitiveRefreshFailure(startedAtGeneration, startedAtPathRevision);
        }
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [isLoggedIn]);

  return null;
}

export default function AppProviders({
  children,
  initialReferenceData,
}: {
  children: ReactNode;
  initialReferenceData: ReferenceData | null;
}) {
  useLayoutEffect(() => {
    // The inline head script prevents first-paint flash; reapply after dev Strict Mode remounts <html>.
    applyCurrentTheme();
    return subscribeToThemeChanges();
  }, []);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  return (
    <Provider store={store}>
      <ReferenceDataProvider initialData={initialReferenceData}>
        <AuthSessionValidator />
        <KakaoMapScript />
        {children}
        <ToastProvider />
        {BENEFIT_CHAT_ENABLED && <QuestionRecommendationLoader />}
      </ReferenceDataProvider>
    </Provider>
  );
}
