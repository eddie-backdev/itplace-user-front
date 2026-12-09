'use client';

import { useState, type FormEvent } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '@/store';
import { useClientReady } from '@/hooks/useClientReady';
import api from '@/apis/axiosInstance';
import { ensureCsrfToken } from '@/apis/csrf';
import { Link } from '@/lib/navigation';
import InfoPageShell from '../components/InfoPageShell';
import { CONTACT_EMAIL, CONTACT_MAILTO } from '../config/contact';

const inquiryTypes = [
  {
    label: '혜택 정보 수정·누락 제보',
    subject: '[혜택 정보 제보]',
    description: '제휴처명, 통신사, 잘못된 조건과 확인한 위치를 알려주세요.',
  },
  {
    label: '서비스 오류 문의',
    subject: '[서비스 오류 문의]',
    description: '문제가 나타난 화면과 사용한 기기·브라우저를 적어주세요.',
  },
  {
    label: '제휴 제안',
    subject: '[제휴 문의]',
    description: '제휴 내용과 회신받을 연락처를 보내주세요.',
  },
  {
    label: '개인정보·계정 관련 문의',
    subject: '[개인정보·계정 문의]',
    description: '개인정보 요청이나 계정 삭제 방법을 문의할 수 있어요.',
  },
];

const getContactHref = (subject: string) =>
  `${CONTACT_MAILTO}?subject=${encodeURIComponent(subject)}`;

const ContactPage = () => {
  const isClientReady = useClientReady();
  const isLoggedIn = useSelector((state: RootState) => isClientReady && state._persist.rehydrated && state.auth.isLoggedIn);
  const [category, setCategory] = useState('오류 신고');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const submitInquiry = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isLoggedIn || busy || !title.trim() || !content.trim()) return;
    setBusy(true);
    setError('');
    try {
      await ensureCsrfToken();
      await api.post('api/v1/inquiries', { category, title: title.trim(), content: content.trim() });
      setSubmitted(true);
      setTitle('');
      setContent('');
    } catch {
      setError('문의를 등록하지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <InfoPageShell
      title="문의"
      description="문의 유형을 고르면 제목이 채워진 이메일을 작성할 수 있습니다."
      mobileNavTo="/mypage"
      mobileNavLabel="마이페이지"
      mobileSectionLabel="문의"
      compactMobile
    >
      <section aria-labelledby="contact-form-title" className="rounded-2xl border border-warmBorder bg-warmSurface p-5 sm:p-6 md:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="contact-form-title" className="text-lg font-bold text-ink">문의 등록</h2>
            <p className="mt-1 text-sm leading-6 text-grey05">등록한 문의는 고객 지원 담당자가 확인합니다.</p>
          </div>
        </div>
        {submitted ? <p role="status" className="mt-4 rounded-xl bg-brandSoft p-4 text-sm font-semibold text-accentStrong">문의가 등록됐어요. 확인 후 안내드리겠습니다.</p> : null}
        {isLoggedIn ? (
          <form onSubmit={submitInquiry} className="mt-5 grid gap-4">
            <fieldset className="grid gap-2">
              <legend className="text-sm font-semibold text-ink">문의 유형</legend>
              <div role="group" aria-label="문의 유형 선택" className="flex flex-wrap gap-2">
                {['오류 신고', '혜택 정보 수정', '제휴 문의', '기타'].map((option) => (
                  <button key={option} type="button" aria-pressed={category === option} onClick={() => { setCategory(option); setSubmitted(false); setError(''); }} className={`min-h-11 rounded-xl border px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${category === option ? 'border-accent bg-brandSoft text-accentStrong' : 'border-warmBorder bg-warmSurface text-grey05'}`}>
                    {option}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="grid gap-2 text-sm font-semibold text-ink">
              제목
              <input value={title} onChange={(event) => { setTitle(event.target.value.slice(0, 200)); setSubmitted(false); setError(''); }} maxLength={200} required className="min-h-12 rounded-xl border border-warmBorder bg-warmSurface px-3 text-sm font-normal text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20" placeholder="문의 제목을 입력해 주세요" />
              <span className="text-right text-xs font-normal text-grey05">{title.length}/200</span>
            </label>
            <label className="grid gap-2 text-sm font-semibold text-ink">
              내용
              <textarea value={content} onChange={(event) => { setContent(event.target.value.slice(0, 4000)); setSubmitted(false); setError(''); }} maxLength={4000} required rows={6} className="min-h-36 resize-y rounded-xl border border-warmBorder bg-warmSurface px-3 py-3 text-sm font-normal leading-6 text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20" placeholder="문의 내용을 자세히 적어 주세요" />
              <span className="text-right text-xs font-normal text-grey05">{content.length}/4000</span>
            </label>
            {error ? <p role="alert" className="text-sm font-medium text-danger">{error}</p> : null}
            <button type="submit" disabled={busy || !title.trim() || !content.trim()} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-5 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{busy ? '등록 중…' : '문의 등록'}</button>
          </form>
        ) : (
          <div className="mt-4 rounded-xl bg-warmCanvas p-4 text-sm text-grey06">
            문의를 등록하려면 <Link to="/login?returnTo=%2Fcontact" className="font-bold text-accentStrong underline underline-offset-2">로그인</Link>해 주세요.
          </div>
        )}
      </section>
      <section aria-labelledby="contact-actions-title" className="max-md:hidden">
        <h2 id="contact-actions-title" className="sr-only">
          문의 유형
        </h2>
        <div className="mb-4 pb-1">
          <p className="text-sm leading-6 text-grey06">
            아래 유형을 선택해 메일을 작성한 뒤 직접 보내주세요. 메일 앱이 열리지 않으면 이 주소로
            보내면 됩니다.
          </p>
          <a
            href={CONTACT_MAILTO}
            className="mt-1 inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {CONTACT_EMAIL}
          </a>
        </div>
        <div className="divide-y divide-warmBorder border-y border-warmBorder">
          {inquiryTypes.map(({ label, subject, description }) => (
            <a
              key={subject}
              href={getContactHref(subject)}
              className="grid gap-1 py-5 hover:text-accentStrong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:grid-cols-[200px_1fr] md:gap-6"
            >
              <span className="font-semibold text-ink">{label}</span>
              <span className="text-[14px] leading-6 text-grey06">{description}</span>
            </a>
          ))}
        </div>
      </section>

      <section aria-labelledby="privacy-help-title" className="pt-6 max-md:hidden">
        <h2
          id="privacy-help-title"
          className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl"
        >
          개인정보와 계정
        </h2>
        <p className="mt-2 max-w-[70ch] text-[15px] leading-7 text-grey06">
          열람·정정·삭제 요청은 이메일로 보내주세요. 계정 삭제 절차와 개인정보 처리 기준도 확인할 수
          있습니다.
        </p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
          <Link
            to="/privacy"
            className="inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            개인정보처리방침
          </Link>
          <Link
            to="/account-deletion"
            className="inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            계정 삭제 안내
          </Link>
        </div>
      </section>
    </InfoPageShell>
  );
};

export default ContactPage;
