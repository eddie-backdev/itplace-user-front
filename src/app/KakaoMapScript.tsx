'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  KAKAO_MAP_ERROR_EVENT,
  KAKAO_MAP_LOAD_TIMEOUT_MS,
  KAKAO_MAP_READY_EVENT,
  KAKAO_MAP_RETRY_EVENT,
  getKakaoMapSdkStatus,
  setKakaoMapSdkStatus,
} from '@/constants/kakaoMapSdk';

const SCRIPT_ID = 'itplace-kakao-map-sdk';

interface KakaoMapScriptProps {
  enabled?: boolean;
}

export default function KakaoMapScript({ enabled = false }: KakaoMapScriptProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (!enabled && pathname !== '/map') return;

    const key = process.env.NEXT_PUBLIC_KAKAO_JAVASCRIPT_KEY?.trim();
    let isActive = true;
    let loadTimeout: number | undefined;
    let script: HTMLScriptElement | null = null;
    let attemptId = 0;

    const clearLoadTimeout = () => {
      if (loadTimeout !== undefined) {
        window.clearTimeout(loadTimeout);
        loadTimeout = undefined;
      }
    };
    const notifyError = (expectedAttempt = attemptId) => {
      if (!isActive || expectedAttempt !== attemptId) return;
      // Ignore a late load or maps.load callback after this attempt has failed.
      attemptId += 1;
      clearLoadTimeout();
      // A script that never completed cannot be reused by the next attempt.
      if (!window.kakao?.maps) script?.remove();
      setKakaoMapSdkStatus('error');
      window.dispatchEvent(new Event(KAKAO_MAP_ERROR_EVENT));
    };
    const notifyReady = (expectedAttempt: number) => {
      if (!isActive || expectedAttempt !== attemptId) return;
      clearLoadTimeout();
      if (
        typeof window.kakao?.maps?.Map !== 'function' ||
        typeof window.kakao?.maps?.LatLng !== 'function'
      ) {
        notifyError(expectedAttempt);
        return;
      }
      setKakaoMapSdkStatus('ready');
      window.dispatchEvent(new Event(KAKAO_MAP_READY_EVENT));
    };
    const initialize = (expectedAttempt: number) => {
      if (!isActive || expectedAttempt !== attemptId) return;
      if (!window.kakao?.maps) return;
      if (window.kakao.maps.load) window.kakao.maps.load(() => notifyReady(expectedAttempt));
      else notifyReady(expectedAttempt);
    };

    const startLoad = (forceNewScript = false) => {
      if (!key) {
        notifyError();
        return;
      }

      clearLoadTimeout();
      const currentAttempt = ++attemptId;
      if (forceNewScript && !window.kakao?.maps) {
        document.getElementById(SCRIPT_ID)?.remove();
      }
      setKakaoMapSdkStatus('loading');
      loadTimeout = window.setTimeout(() => notifyError(currentAttempt), KAKAO_MAP_LOAD_TIMEOUT_MS);

      if (window.kakao?.maps) {
        initialize(currentAttempt);
        return;
      }

      script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = SCRIPT_ID;
        script.async = true;
        script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
        document.head.appendChild(script);
      }
      script.addEventListener('load', () => initialize(currentAttempt), { once: true });
      script.addEventListener('error', () => notifyError(currentAttempt), { once: true });
    };

    const retry = () => {
      if (getKakaoMapSdkStatus() === 'error') startLoad(true);
    };
    window.addEventListener(KAKAO_MAP_RETRY_EVENT, retry);
    startLoad();

    return () => {
      isActive = false;
      clearLoadTimeout();
      window.removeEventListener(KAKAO_MAP_RETRY_EVENT, retry);
    };
  }, [enabled, pathname]);

  return null;
}
