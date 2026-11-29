import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { TbX } from 'react-icons/tb';
import styles from './Modal.module.css';
import { entranceAnimation } from '../utils/Animation';
import { disableScroll, enableScroll } from '../utils/scrollLock';

interface ButtonType {
  label: string;
  onClick?: () => void;
  type?: 'primary' | 'secondary';
}

interface ModalProps {
  isOpen: boolean;
  busy?: boolean;
  title?: string;
  message?: string;
  subMessage?: string;
  subMessageClass?: string;
  input?: boolean;
  inputValue?: string;
  inputPlaceholder?: string;
  onInputChange?: (value: string) => void;
  onClose: () => void;
  buttons?: ButtonType[];
  children?: React.ReactNode;
  inputType?: string;
  widthClass?: string;
  animateOnOpen?: boolean;
  shadowStyle?: React.CSSProperties;
  mobilePresentation?: 'bottom-sheet';
}

const Modal: React.FC<ModalProps> = ({
  isOpen,
  busy = false,
  title,
  message,
  subMessage = '',
  subMessageClass = '',
  input = false,
  inputType = 'text',
  inputValue = '',
  inputPlaceholder = '',
  onInputChange,
  onClose,
  buttons = [],
  children,
  widthClass,
  animateOnOpen,
  shadowStyle,
  mobilePresentation,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  const pointerDownOnOverlayRef = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (isOpen && animateOnOpen && modalRef.current) {
      entranceAnimation.bounceToFront(modalRef.current);
    }
  }, [isOpen, animateOnOpen]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    if (mobilePresentation === 'bottom-sheet') {
      modalRef.current?.focus();
    } else if (closeButtonRef.current && !closeButtonRef.current.disabled) {
      closeButtonRef.current.focus();
    } else {
      modalRef.current?.focus();
    }
    disableScroll();

    const modalRoot = modalRef.current?.closest<HTMLElement>('[data-itplace-modal-root]');
    const hiddenBackground: Array<{
      element: HTMLElement;
      inert: boolean;
      ariaHidden: string | null;
    }> = [];
    if (modalRoot) {
      Array.from(document.body.children).forEach((child) => {
        if (child === modalRoot || !(child instanceof HTMLElement)) return;
        hiddenBackground.push({
          element: child,
          inert: child.inert,
          ariaHidden: child.getAttribute('aria-hidden'),
        });
        child.inert = true;
        child.setAttribute('aria-hidden', 'true');
      });
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busyRef.current) {
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && modalRef.current) {
        const focusable = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((element) => element.getAttribute('aria-hidden') !== 'true');
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) {
          event.preventDefault();
        } else if (
          event.shiftKey &&
          (document.activeElement === first ||
            (mobilePresentation === 'bottom-sheet' && document.activeElement === modalRef.current))
        ) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      enableScroll();
      hiddenBackground.forEach(({ element, inert, ariaHidden }) => {
        element.inert = inert;
        if (ariaHidden === null) element.removeAttribute('aria-hidden');
        else element.setAttribute('aria-hidden', ariaHidden);
      });
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, mobilePresentation]);

  const handleOverlayPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    pointerDownOnOverlayRef.current = event.target === event.currentTarget;
  };

  const handleOverlayClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!busy && pointerDownOnOverlayRef.current && event.target === event.currentTarget) {
      onClose();
    }

    pointerDownOnOverlayRef.current = false;
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      data-itplace-modal-root
      data-itplace-transient-layer="open"
      className={`fixed inset-0 z-[var(--itplace-layer-transient-backdrop)] flex min-h-[100dvh] items-center justify-center overflow-y-auto overscroll-contain bg-black/40 px-3 py-2 sm:py-4 ${mobilePresentation === 'bottom-sheet' ? styles.bottomSheetLayer : ''}`}
      onPointerDown={handleOverlayPointerDown}
      onClick={handleOverlayClick}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-busy={busy || undefined}
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={message || subMessage ? descriptionId : undefined}
        tabIndex={-1}
        className={`relative max-h-[calc(100dvh-1rem)] overflow-y-auto overscroll-contain ${widthClass ?? 'w-full max-w-[500px]'} bg-warmSurface rounded-[20px] shadow-xl p-10 flex flex-col items-center sm:max-h-[calc(100dvh-2rem)] max-sm:p-5 max-sm:w-full`}
        style={shadowStyle}
      >
        {/* 닫기 버튼 */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="모달 닫기"
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-grey04 hover:text-grey05 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple02 disabled:cursor-not-allowed disabled:opacity-40 sm:right-4 sm:top-4"
        >
          <TbX size={24} className="max-sm:w-5 max-sm:h-5" />
        </button>

        {/* 제목 */}
        {title && (
          <h2
            id={titleId}
            className="text-title-4 font-bold text-ink text-center w-full px-8 break-words max-sm:text-title-6 max-sm:font-bold"
          >
            {title}
          </h2>
        )}

        {/* 메시지 */}
        {message && (
          <p
            id={descriptionId}
            className="text-body-0 text-ink whitespace-pre-line text-center mt-[16px] w-full max-sm:text-body-2"
          >
            {message}
          </p>
        )}

        {/* 서브 메시지 */}
        {subMessage && (
          <p
            id={!message ? descriptionId : undefined}
            className={`text-center text-ink w-full mt-[8px] text-body-0 whitespace-pre-line max-sm:text-body-2 ${subMessageClass}`}
          >
            {subMessage}
          </p>
        )}

        {/* 입력창 */}
        {input && (
          <input
            type={inputType}
            name="modalInput"
            aria-label={inputPlaceholder || '입력'}
            className="w-full max-w-[436px] h-[50px] mt-[20px] px-[20px] bg-grey01 rounded-[10px] text-base text-ink placeholder:text-warmMuted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            placeholder={inputPlaceholder}
            value={inputValue}
            onChange={(e) => onInputChange?.(e.target.value)}
            disabled={busy}
          />
        )}

        {/* 하단 자식 요소 */}
        {children && <div className="mt-[20px] w-full flex justify-center">{children}</div>}

        {/* 버튼 영역 */}
        {buttons.length > 0 && (
          <div className="mt-[20px] w-full flex gap-4 max-sm:gap-3">
            {buttons.map((btn, idx) => {
              const typeClass =
                btn.type === 'primary'
                  ? 'bg-brand text-white hover:bg-brandStrong'
                  : 'border border-grey02 text-grey06 hover:bg-grey01 hover:border-grey04';

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={busy}
                  className={`flex-1 h-[56px] rounded-[10px] text-title-6 transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${typeClass} max-xl:h-[52px] max-sm:h-[46px] max-sm:text-title-7`}
                  onClick={btn.onClick}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>,
    document.body // ✅ 포탈 적용
  );
};

export default Modal;
