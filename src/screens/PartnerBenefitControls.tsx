'use client';

import { useEffect, useRef, useState } from 'react';
import { TbBookmark, TbBookmarkFilled, TbCheck, TbShare2 } from 'react-icons/tb';
import styles from './PartnerBenefitControls.module.css';

export type PartnerBenefitActionsProps = {
  favorite: boolean;
  favoriteDisabled: boolean;
  onFavorite: () => void;
  sharePath: string;
};

export function PartnerBenefitShare({ sharePath }: { sharePath: string }) {
  const [copied, setCopied] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const fallbackRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const share = async () => {
    const url = new URL(sharePath, window.location.origin).href;
    setCopied(false);
    setFallbackUrl(null);
    try {
      if (navigator.share) {
        try {
          await navigator.share({ url });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return;
        }
      }
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      setFallbackUrl(url);
      requestAnimationFrame(() => { fallbackRef.current?.focus(); fallbackRef.current?.select(); });
    }
  };

  return (
    <div className={styles.shareControl} data-share-control>
      <button type="button" className={styles.headerShare} data-share-icon onClick={() => void share()} aria-label={copied ? '링크 복사됨' : '혜택 공유'}>
        {copied ? <TbCheck aria-hidden="true" size={18} /> : <TbShare2 aria-hidden="true" size={18} />}
      </button>
      <span className={styles.shareStatus} data-share-status role="status" aria-live="polite">{copied ? '혜택 링크를 복사했어요.' : fallbackUrl ? '링크를 선택했습니다. 복사해 공유해 주세요.' : ''}</span>
      {fallbackUrl ? <label className={styles.fallbackField}><span>공유 링크</span><input ref={fallbackRef} readOnly value={fallbackUrl} onFocus={(event) => event.currentTarget.select()} /></label> : null}
    </div>
  );
}

export function PartnerBenefitActions({
  favorite,
  favoriteDisabled,
  onFavorite,
  sharePath,
}: PartnerBenefitActionsProps) {
  const [copied, setCopied] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const fallbackRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const share = async () => {
    const url = new URL(sharePath, window.location.origin).href;
    setCopied(false);
    setFallbackUrl(null);
    try {
      if (navigator.share) {
        try {
          await navigator.share({ url });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return;
        }
      }
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      setFallbackUrl(url);
      requestAnimationFrame(() => {
        fallbackRef.current?.focus();
        fallbackRef.current?.select();
      });
    }
  };

  return (
    <div className={styles.actionsWrap} data-benefit-actions>
      <div className={styles.actions} data-action-buttons>
        <button
          type="button"
          className={styles.favoriteButton}
          aria-pressed={favorite}
          aria-label={favorite ? '저장 해제' : '관심 저장'}
          disabled={favoriteDisabled}
          onClick={onFavorite}
        >
          {favorite ? (
            <TbBookmarkFilled aria-hidden="true" size={19} />
          ) : (
            <TbBookmark aria-hidden="true" size={19} />
          )}
          <span>{favorite ? '저장 해제' : '저장'}</span>
        </button>
        <button type="button" className={styles.shareButton} onClick={() => void share()}>
          {copied ? (
            <TbCheck aria-hidden="true" size={19} />
          ) : (
            <TbShare2 aria-hidden="true" size={19} />
          )}
          <span>{copied ? '복사됨' : '공유'}</span>
        </button>
      </div>
      <p className={styles.shareStatus} role="status" aria-live="polite">
        {copied
          ? '혜택 링크를 복사했어요.'
          : fallbackUrl
            ? '링크를 선택했습니다. 복사해 공유해 주세요.'
            : ''}
      </p>
      {fallbackUrl && (
        <label className={styles.fallbackField}>
          <span>공유 링크</span>
          <input
            ref={fallbackRef}
            readOnly
            value={fallbackUrl}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      )}
    </div>
  );
}
