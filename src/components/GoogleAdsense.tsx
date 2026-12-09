'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { ADSENSE_MAIN_AD_SLOT_ID, ADSENSE_PUBLISHER_ID } from '@/lib/adsense';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const requestedSlots = new WeakSet<HTMLElement>();

export default function GoogleAdsense() {
  const slotRef = useRef<HTMLModElement>(null);
  const [filled, setFilled] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;

    const updateStatus = () => {
      const status = slot.getAttribute('data-ad-status');
      if (status === 'filled') setFilled(true);
      if (status === 'unfilled') setFailed(true);
    };
    const observer = new MutationObserver(updateStatus);
    observer.observe(slot, { attributes: true, attributeFilter: ['data-ad-status'] });
    updateStatus();

    const requestWhenVisible = () => {
      if (!slot.isConnected || slot.getBoundingClientRect().width <= 0 || requestedSlots.has(slot)) return;
      requestedSlots.add(slot);
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        setFailed(true);
      }
    };
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(requestWhenVisible);
    resizeObserver?.observe(slot);
    window.addEventListener('resize', requestWhenVisible);
    requestWhenVisible();

    return () => {
      observer.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', requestWhenVisible);
    };
  }, []);

  return (
    <section
      hidden={failed}
      className={`w-full min-w-0${filled ? ' mt-5' : ''}`}
      aria-label={filled ? '광고' : undefined}
    >
      {filled ? <p className="mb-1 text-xs text-grey05">광고</p> : null}
      <ins
        ref={slotRef}
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_PUBLISHER_ID}
        data-ad-slot={ADSENSE_MAIN_AD_SLOT_ID}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
      <Script
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER_ID}`}
        crossOrigin="anonymous"
        strategy="afterInteractive"
      />
    </section>
  );
}
