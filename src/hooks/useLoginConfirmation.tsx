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
        <h2 id={headingId} className={styles.heading}>로그인이 필요해요</h2>
        <p className={styles.message}>관심 혜택을 이용하려면 로그인해야 해요. 로그인할까요?</p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={cancel}>취소</button>
          <button type="button" className={styles.loginButton} onClick={continueToLogin}>로그인</button>
        </div>
      </dialog>,
      portalTarget
    )
    : null;

  return { requestLogin, dialog };
}
