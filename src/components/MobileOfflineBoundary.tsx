'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { BREAKPOINTS } from '@/hooks/useResponsive';

const query = `(max-width: ${BREAKPOINTS.mobileMax}px)`;

function subscribe(notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', notify);
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    media.removeEventListener('change', notify);
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
}

const getOffline = () => !navigator.onLine && window.matchMedia(query).matches;
const getServerOffline = () => false;

export default function MobileOfflineBoundary({
  children,
  description = '연결되면 자동으로 이어집니다.',
}: {
  children: ReactNode;
  description?: string;
}) {
  const offline = useSyncExternalStore(subscribe, getOffline, getServerOffline);
  return (
    <>
      <div style={{ display: offline ? 'none' : 'contents' }}>{children}</div>
      <div hidden={!offline} role="status" aria-live="polite">
        <div className="flex min-h-[55dvh] flex-col items-center justify-center gap-2 px-6 text-center">
          {/* Load the small local asset while online so it remains visible after disconnection. */}
          <img src="/images/app/offline-cloud.webp" alt="" width={190} height={190} loading="eager" />
          <strong className="text-2xl font-extrabold text-ink">인터넷 연결이 필요합니다</strong>
          <p className="text-[17px] leading-[25px] text-warmMuted">{description}</p>
        </div>
      </div>
    </>
  );
}
