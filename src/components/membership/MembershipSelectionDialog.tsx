'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import MembershipProfileSelector from './MembershipProfileSelector';
import { CARRIER_OPTIONS, getCarrierLabel, getMembershipGradeOptions, isCarrierCode, isValidCarrierGradePair } from '@/utils/membership';
import styles from './MembershipSelectionDialog.module.css';
import { useReferenceData } from '@/components/ReferenceDataProvider';

export type MembershipSelectionDialogProps = {
  isOpen: boolean;
  carrier: string;
  grade: string;
  onClose: () => void;
  onApply: (carrier: string, grade: string) => void;
  mobileStepper?: boolean;
};

export default function MembershipSelectionDialog({
  isOpen,
  carrier,
  grade,
  onClose,
  onApply,
  mobileStepper = false,
}: MembershipSelectionDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { data, error, retry } = useReferenceData();
  const [draftCarrier, setDraftCarrier] = useState(carrier);
  const [draftGrade, setDraftGrade] = useState(grade);
  const [mobileStage, setMobileStage] = useState<'carrier' | 'grade'>('carrier');
  const gradeOptions = getMembershipGradeOptions(draftCarrier, data);

  useEffect(() => {
    if (!isOpen) return;
    setDraftCarrier(carrier);
    setDraftGrade(grade);
    setMobileStage(isCarrierCode(carrier) ? 'grade' : 'carrier');
  }, [carrier, grade, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isCarrierCode(draftCarrier) || !isValidCarrierGradePair(draftCarrier, draftGrade, data)) return;
    onApply(draftCarrier, draftGrade);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="membership-title"
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <div className={`${styles.heading} ${mobileStepper ? styles.mobileStepperDesktopHeading : ''}`}>
          <div>
            <h2 id="membership-title">내 멤버십 선택</h2>
            <p>선택한 통신사와 등급에 맞는 혜택을 먼저 보여드려요.</p>
          </div>
          <button type="button" className={styles.close} aria-label="닫기" onClick={onClose}>
            ×
          </button>
        </div>
        {mobileStepper ? (
          <div className={`${styles.mobileStepperHeader} md:hidden`}>
            <div className="mb-2 flex min-h-12 items-center justify-between gap-3">
              {mobileStage === 'grade' ? (
                <button type="button" onClick={() => setMobileStage('carrier')} className="min-h-11 px-1 text-sm font-bold text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">‹ 통신사 변경</button>
              ) : <span className="text-sm font-semibold text-grey05">통신사를 선택해 주세요</span>}
              <button type="button" className={styles.close} aria-label="닫기" onClick={onClose}>×</button>
            </div>
            <h2 className="mb-3 text-xl font-bold text-ink">{mobileStage === 'grade' ? `${getCarrierLabel(draftCarrier)} 멤버십 등급` : '통신사 선택'}</h2>
            {mobileStage === 'carrier' ? (
              <div role="group" aria-label="통신사" className="divide-y divide-warmBorder">
                {CARRIER_OPTIONS.map((option) => (
                  <button key={option.code} type="button" aria-pressed={draftCarrier === option.code} onClick={() => { setDraftCarrier(option.code); setDraftGrade(''); setMobileStage('grade'); }} className="flex min-h-16 w-full items-center justify-between px-2 text-left text-base font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    {option.label}<span aria-hidden="true" className={draftCarrier === option.code ? 'text-xl text-accent' : 'text-xl text-grey04'}>{draftCarrier === option.code ? '✓' : '›'}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div role="group" aria-label="멤버십 등급" className="divide-y divide-warmBorder">
                {gradeOptions.map((option) => (
                  <button key={option.code} type="button" aria-pressed={draftGrade === option.code} onClick={() => setDraftGrade(option.code)} className={`flex min-h-16 w-full items-center justify-between rounded-xl px-3 text-left text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${draftGrade === option.code ? 'bg-brandSoft font-bold text-accentStrong' : 'text-ink'}`}>
                    {option.label}<span aria-hidden="true" className={`grid h-8 w-8 place-items-center rounded-full border text-sm ${draftGrade === option.code ? 'border-accent bg-accent text-white' : 'border-warmBorder text-transparent'}`}>✓</span>
                  </button>
                ))}
                {!gradeOptions.length ? <p role="status" className="py-4 text-sm text-grey05">선택할 수 있는 멤버십 등급이 없어요.</p> : null}
              </div>
            )}
          </div>
        ) : null}
        <div className={mobileStepper ? 'max-md:hidden' : ''}>
          <MembershipProfileSelector
            carrier={draftCarrier}
            membershipGradeCode={draftGrade}
            onCarrierChange={setDraftCarrier}
            onGradeChange={setDraftGrade}
            variant="cards"
            compact
          />
        </div>
        <button
          type="submit"
          disabled={
            !isCarrierCode(draftCarrier) || !isValidCarrierGradePair(draftCarrier, draftGrade, data)
          }
          className={`${styles.submit} ${mobileStepper ? 'max-md:!h-12' : ''}`}
        >
          {mobileStepper ? <><span className="md:hidden">저장</span><span className="hidden md:inline">선택 완료</span></> : '선택 완료'}
        </button>
        {error ? <p role="alert">참조 코드 정보를 불러오지 못했습니다. <button type="button" onClick={retry}>다시 시도</button></p> : null}
      </form>
    </dialog>
  );
}
