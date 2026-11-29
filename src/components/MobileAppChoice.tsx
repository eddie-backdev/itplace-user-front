'use client';

import { useEffect, useState } from 'react';
import { APP_DOWNLOAD } from '@/lib/appDownload';
import {
  deferPlayStoreFallback,
  getMobileAppIntentHref,
  isMobileAppChoicePage,
} from '@/lib/mobileAppChoice';
import Modal from './Modal';
import styles from './MobileAppChoice.module.css';

const STORAGE_KEY = 'itplace-mobile-app-choice-dismissed';
let dismissedInCurrentSession = false;

function hasSavedChoice() {
  if (dismissedInCurrentSession) return true;

  try {
    if (window.localStorage.getItem(STORAGE_KEY) === '1') {
      dismissedInCurrentSession = true;
      return true;
    }
  } catch {
    // Keep the choice for this page session when persistent storage is unavailable.
  }

  return false;
}

function rememberChoice() {
  dismissedInCurrentSession = true;

  try {
    window.localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // The module-level flag is the in-memory fallback for this page session.
  }
}

export default function MobileAppChoice({ pathname }: { pathname: string }) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const isAndroid = /Android/i.test(window.navigator.userAgent);
    const mobileViewport = window.matchMedia('(max-width: 767px)');
    const syncVisibility = () => {
      setIsOpen(
        isAndroid && mobileViewport.matches && isMobileAppChoicePage(pathname) && !hasSavedChoice()
      );
    };

    syncVisibility();
    mobileViewport.addEventListener('change', syncVisibility);
    return () => mobileViewport.removeEventListener('change', syncVisibility);
  }, [pathname]);

  const dismiss = () => {
    rememberChoice();
    setIsOpen(false);
  };

  const openApp = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;

    dismiss();
    deferPlayStoreFallback(APP_DOWNLOAD.playStoreHref);
  };

  if (!isOpen) return null;

  const appIntentHref = getMobileAppIntentHref(pathname, APP_DOWNLOAD.playStoreHref);

  return (
    <Modal
      isOpen={isOpen}
      onClose={dismiss}
      title="잇플레이스 앱으로 볼까요?"
      message="앱이 없으면 Google Play로 이동해요."
      widthClass="w-full max-w-[420px]"
      mobilePresentation="bottom-sheet"
    >
      <div className={styles.actions}>
        <a className={styles.appAction} href={appIntentHref} onClick={openApp}>
          앱으로 보기
        </a>
        <button className={styles.webAction} type="button" onClick={dismiss}>
          웹으로 계속
        </button>
      </div>
    </Modal>
  );
}
