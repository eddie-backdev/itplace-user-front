'use client';

import { useCallback, useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { TbCheck, TbChevronDown, TbHeart, TbHeartFilled, TbShare2, TbX } from 'react-icons/tb';
import { getCarrierLabel, type CarrierCode } from '@/utils/membership';
import styles from './PartnerBenefitControls.module.css';

export type PartnerMembershipPickerProps = {
  carrier: CarrierCode;
  carriers: CarrierCode[];
  onApply: (carrier: CarrierCode) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function PartnerMembershipPicker({
  carrier,
  carriers,
  onApply,
  open,
  onOpenChange,
}: PartnerMembershipPickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wasOpenRef = useRef(false);
  const [isMobile, setIsMobile] = useState(false);
  const [panelPosition, setPanelPosition] = useState({ top: 0, left: 0 });
  const titleId = useId();
  const latest = useRef({ onOpenChange, open });
  latest.current = { onOpenChange, open };

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = dialogRef.current;
    if (!trigger || !panel) return;
    const rect = trigger.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const maxTop = Math.max(12, window.innerHeight - panelRect.height - 12);
    const belowTop = rect.bottom + 8;
    const aboveTop = rect.top - panelRect.height - 8;
    const top = belowTop <= maxTop ? belowTop : aboveTop >= 12 ? aboveTop : maxTop;
    setPanelPosition({
      top: Math.max(12, Math.min(top, maxTop)),
      left: Math.max(
        12,
        Math.min(rect.right - panelRect.width, window.innerWidth - panelRect.width - 12)
      ),
    });
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open) {
      if (wasOpenRef.current) {
        if (dialog?.open) dialog.close();
        requestAnimationFrame(() => {
          const trigger = triggerRef.current;
          if (trigger?.getClientRects().length) trigger.focus();
        });
      }
      wasOpenRef.current = false;
      return;
    }
    wasOpenRef.current = true;
    if (dialog && !dialog.open) dialog.showModal();
    const priorOverflow = document.body.style.overflow;
    if (isMobile) document.body.style.overflow = 'hidden';
    if (!isMobile) updatePosition();
    const onResize = () => {
      const query = window.matchMedia('(max-width: 767px)');
      setIsMobile(query.matches);
      if (!query.matches) {
        if (!triggerRef.current?.getClientRects().length) latest.current.onOpenChange(false);
        else updatePosition();
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', updatePosition, true);
      document.body.style.overflow = priorOverflow;
    };
  }, [open, isMobile, updatePosition]);

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onOpenChange(false);
  };
  const chooseCarrier = (nextCarrier: CarrierCode) => {
    onApply(nextCarrier);
    onOpenChange(false);
  };

  if (carriers.length < 2) {
    return <span className={styles.membershipStatic}>{getCarrierLabel(carrier)}</span>;
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.membershipTrigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`통신사 선택, 현재 ${getCarrierLabel(carrier)}`}
        onClick={() => onOpenChange(true)}
      >
        <span>{getCarrierLabel(carrier)}</span>
        <TbChevronDown aria-hidden="true" size={15} />
      </button>
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className={isMobile ? styles.sheetLayer : styles.popoverLayer}>
            <dialog
              ref={dialogRef}
              className={`${styles.pickerPanel} ${isMobile ? styles.sheet : styles.popover}`}
              style={!isMobile ? { top: panelPosition.top, left: panelPosition.left } : undefined}
              aria-labelledby={titleId}
              onCancel={handleCancel}
              onClose={() => {
                if (latest.current.open) latest.current.onOpenChange(false);
              }}
              onClick={(event) => {
                if (event.target === event.currentTarget) onOpenChange(false);
              }}
            >
              <div className={styles.panelHeading}>
                <h2 id={titleId}>통신사 선택</h2>
                <button
                  autoFocus
                  type="button"
                  className={styles.closeButton}
                  aria-label="닫기"
                  onClick={() => onOpenChange(false)}
                >
                  <TbX aria-hidden="true" size={20} />
                </button>
              </div>
              <div className={styles.carrierOptions} role="group" aria-label="통신사 목록">
                {carriers.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={item === carrier}
                    onClick={() => chooseCarrier(item)}
                  >
                    {getCarrierLabel(item)}
                  </button>
                ))}
              </div>
            </dialog>
          </div>,
          document.body
        )}
    </>
  );
}

export type PartnerBenefitActionsProps = {
  favorite: boolean;
  favoriteDisabled: boolean;
  onFavorite: () => void;
  sharePath: string;
};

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
    <div className={styles.actionsWrap}>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.favoriteButton}
          aria-pressed={favorite}
          aria-label={favorite ? '관심 혜택 해제' : '관심 혜택에 추가'}
          disabled={favoriteDisabled}
          onClick={onFavorite}
        >
          {favorite ? (
            <TbHeartFilled aria-hidden="true" size={19} />
          ) : (
            <TbHeart aria-hidden="true" size={19} />
          )}
          <span>{favorite ? '관심 혜택 저장됨' : '관심 혜택'}</span>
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
