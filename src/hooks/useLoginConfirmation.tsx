'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './LoginConfirmationDialog.module.css';

type PendingLogin = {
  href: string;
  navigate?: (href: string) => void;
};

export function useLoginConfirmation() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [pendingLogin, setPendingLogin] = useState<PendingLogin | null>(null);

  useEffect(() => setPortalTarget(document.body), []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingLogin && !dialog.open) dialog.showModal();
    else if (!pendingLogin && dialog.open) dialog.close();
  }, [pendingLogin, portalTarget]);

  const requestLogin = useCallback((href: string, navigate?: (href: string) => void) => {
    setPendingLogin({ href, navigate });
  }, []);

  const cancel = () => setPendingLogin(null);
  const continueToLogin = () => {
    const pending = pendingLogin;
    setPendingLogin(null);
    if (!pending) return;
    if (pending.navigate) pending.navigate(pending.href);
    else window.location.assign(pending.href);
  };

  const dialog = portalTarget
    ? createPortal(
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={headingId}
        onCancel={(event) => {
          event.preventDefault();
          cancel();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) cancel();
        }}
      >
        <span aria-hidden="true" className={styles.icon}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.5L6 21V4.75Z" />
          </svg>
        </span>
        <h2 id={headingId} className={styles.heading}>로그인이 필요해요</h2>
        <p className={styles.message}>관심 혜택은 로그인 후 이용할 수 있어요.</p>
        <div className={styles.actions}>
          <button type="button" className={styles.loginButton} onClick={continueToLogin}>로그인하기</button>
          <button type="button" className={styles.cancelButton} onClick={cancel}>취소</button>
        </div>
      </dialog>,
      portalTarget
    )
    : null;

  return { requestLogin, dialog };
}
