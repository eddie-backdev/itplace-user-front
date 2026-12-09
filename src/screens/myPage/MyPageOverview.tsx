'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/apis/axiosInstance';
import { fetchFavorites } from '@/features/myPage/apis/favorites';
import { fetchBenefitUsageMonth } from '@/features/benefitUsage/api';
import { getCarrierLabel, getMembershipGradeLabel } from '@/utils/membership';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import { useLogout } from '@/hooks/useLogout';
import MembershipSelectionDialog from '@/components/membership/MembershipSelectionDialog';
import { useDispatch } from 'react-redux';
import { setLoginSuccess } from '@/store/authSlice';
import { showToast } from '@/utils/toast';

interface UserSummary {
  nickname: string;
  email: string | null;
  carrier: string | null;
  membershipGrade: string | null;
  membershipGradeCode: string | null;
}

const currentMonth = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 7);
const number = new Intl.NumberFormat('ko-KR');

export default function MyPageOverview() {
  const { data } = useReferenceData();
  const [user, setUser] = useState<UserSummary | null>(null);
  const [favoriteCount, setFavoriteCount] = useState<number | null>(null);
  const [activity, setActivity] = useState<{
    recordCount: number;
    totalSavedAmountKrw: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [favoritesLoading, setFavoritesLoading] = useState(true);
  const [favoritesError, setFavoritesError] = useState(false);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [membershipEditorOpen, setMembershipEditorOpen] = useState(false);
  const dispatch = useDispatch();
  const { handleLogout, isLoggingOut } = useLogout();
  const saveMembership = async (carrier: string, membershipGradeCode: string) => {
    if (!user) return;
    try {
      await api.patch('api/v1/users/membership-profile', { carrier, membershipGradeCode });
      setUser((previous) => previous ? { ...previous, carrier, membershipGradeCode, membershipGrade: membershipGradeCode } : previous);
      dispatch(setLoginSuccess({ nickname: user.nickname, carrier, membershipGrade: membershipGradeCode, membershipGradeCode, membershipVerified: false }));
      showToast('멤버십 프로필이 저장되었습니다.', 'success');
    } catch {
      showToast('멤버십 프로필 저장에 실패했습니다.', 'error');
    }
  };

  useEffect(() => {
    let active = true;
    const month = currentMonth();
    setLoading(true);
    setFavoritesLoading(true);
    setFavoritesError(false);
    setActivityLoading(true);
    setActivityError(false);
    void Promise.allSettled([
      api.get<{ data: UserSummary }>('api/v1/users'),
      fetchFavorites(undefined, 0, 1),
      fetchBenefitUsageMonth(month),
    ]).then(([userResult, favoriteResult, activityResult]) => {
      if (!active) return;
      if (userResult.status === 'fulfilled') setUser(userResult.value.data.data);
      else setUser(null);
      if (favoriteResult.status === 'fulfilled') {
        setFavoriteCount(favoriteResult.value.data.totalElements);
      } else {
        setFavoriteCount(null);
        setFavoritesError(true);
      }
      if (activityResult.status === 'fulfilled') {
        setActivity({
          recordCount: activityResult.value.recordCount,
          totalSavedAmountKrw: activityResult.value.totalSavedAmountKrw,
        });
      } else {
        setActivity(null);
        setActivityError(true);
      }
      setLoading(false);
      setFavoritesLoading(false);
      setActivityLoading(false);
    });
    return () => {
      active = false;
    };
  }, [retryCount]);

  const grade = user?.membershipGradeCode ?? user?.membershipGrade;
  const hasMembership = Boolean(user?.carrier && grade);
  const isMvno = user?.carrier === 'MVNO';

  return (
    <div className="flex min-w-0 flex-col gap-6 pb-8 max-md:gap-4">
      <header className="flex items-start justify-between gap-4 border-b border-warmBorder pb-5 max-md:flex-col max-md:gap-4 max-md:border-0 max-md:pb-0">
        <div>
          <h1 data-mobile-title className="text-[32px] font-bold leading-tight tracking-[-0.035em] text-ink max-md:text-2xl">
            마이페이지
          </h1>
          {loading ? (
            <div role="status" className="mt-4">
              <LoadingSpinner />
            </div>
          ) : user ? (
            <div className="mt-4 hidden items-center gap-3 md:flex">
              <span
                aria-hidden="true"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-brandSoft text-lg font-bold text-accent"
              >
                {user.nickname.slice(0, 1) || '나'}
              </span>
              <div>
                <p className="text-base font-bold text-ink">{user.nickname}</p>
                <p className="mt-1 text-sm text-grey05">{user.email ?? '이메일 정보 없음'}</p>
              </div>
            </div>
          ) : (
            <p role="status" className="mt-3 text-sm text-grey05">
              회원 정보를 불러오지 못했어요.
            </p>
          )}
        </div>
        <Link
          href="/mypage/info"
          className="hidden min-h-11 items-center font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:inline-flex"
        >
          프로필 수정 →
        </Link>
        <Link href="/mypage/info" className="-mx-1 flex min-h-[72px] w-full items-center gap-3 rounded-2xl px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:hidden">
          <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brandSoft text-lg font-bold text-accent">
            {user?.nickname.slice(0, 1) || '나'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-bold text-ink">{user?.nickname ? `${user.nickname}님` : '내 정보'}</span>
          </span>
          <span aria-hidden="true" className="text-2xl leading-none text-grey04">›</span>
        </Link>
      </header>

      <div className="grid gap-5 lg:grid-cols-2 max-md:gap-4">
        <section
          aria-labelledby="overview-membership"
          className="relative overflow-hidden rounded-2xl border border-warmBorder bg-warmSurface p-6 max-md:border-0 max-md:bg-brandSoft max-md:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
                <h2 id="overview-membership" className="text-xl font-bold text-ink max-md:text-grey05 max-md:text-base">
                내 멤버십
              </h2>
              <p className="mt-2 text-lg font-bold leading-6 text-ink max-md:text-[22px]">
                {loading
                  ? '불러오는 중…'
                  : isMvno
                    ? getCarrierLabel(user?.carrier)
                    : hasMembership
                    ? `${getCarrierLabel(user?.carrier)} ${getMembershipGradeLabel(grade, data)}`
                    : '등록된 멤버십 프로필이 없어요.'}
              </p>
            </div>
            <Link href="/mypage/membership" className="hidden min-h-11 shrink-0 rounded-lg px-2 py-2 text-sm font-semibold text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:inline-flex">
              {hasMembership ? '변경' : '등록'}
            </Link>
            <span aria-hidden="true" className="min-h-11 shrink-0 rounded-lg px-2 py-2 text-sm font-semibold text-accent md:hidden">
              {hasMembership ? '변경' : '등록'}
            </span>
          </div>
          <p className="mt-4 text-sm text-grey05 max-md:hidden">
            {hasMembership
              ? '통신사와 등급에 맞는 혜택을 확인해 보세요.'
              : '통신 3사 멤버십 혜택을 둘러볼 수 있어요.'}
          </p>
          <span aria-hidden="true" className="pointer-events-none absolute bottom-5 right-5 flex h-16 w-24 items-end justify-center rounded-xl bg-accent px-3 pb-3 text-xs font-bold tracking-wide text-white md:hidden">
            IT·PLACE
          </span>
          <button type="button" aria-label={hasMembership ? '내 멤버십 변경' : '내 멤버십 등록'} onClick={() => setMembershipEditorOpen(true)} className="absolute inset-0 z-10 rounded-2xl border-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent md:hidden" />
        </section>
        <section
          aria-labelledby="overview-favorites"
          className="rounded-2xl border border-warmBorder bg-warmSurface p-6 max-md:hidden"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="overview-favorites" className="text-xl font-bold text-ink">
                관심 혜택
              </h2>
              <p className="mt-2 text-sm leading-6 text-grey05">
                {favoritesLoading
                  ? '불러오는 중…'
                  : favoritesError
                    ? '관심 혜택 수를 확인하지 못했어요.'
                    : `${number.format(favoriteCount ?? 0)}개 관심 혜택`}
              </p>
            </div>
            <Link
              href="/mypage/favorites"
              className="min-h-11 shrink-0 px-2 py-2 text-sm font-semibold text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              목록 보기
            </Link>
          </div>
          <p className="mt-4 text-sm text-grey05">관심 혜택을 빠르게 다시 확인하세요.</p>
          {favoritesError ? (
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              다시 시도
            </button>
          ) : null}
        </section>
      </div>

      <section
        aria-labelledby="overview-activity"
        className="rounded-2xl border border-warmBorder bg-warmSurface p-6 max-md:hidden"
      >
        <div className="flex items-start justify-between gap-4 max-sm:flex-col">
          <div>
            <h2 id="overview-activity" className="text-xl font-bold text-ink">
              이번 달 사용 기록
            </h2>
            <p className="mt-2 text-sm leading-6 text-grey05">
              직접 기록한 혜택 이용 내역이에요. 실제 결제 내역과 연결되지 않습니다.
            </p>
          </div>
          <Link
            href="/mypage/activity"
            className="min-h-11 shrink-0 py-2 text-sm font-semibold text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            기록 보기 →
          </Link>
        </div>
        <p className="mt-5 text-sm text-grey05">
          {activityLoading
            ? '불러오는 중…'
            : activityError
              ? '사용 기록을 불러오지 못했어요.'
              : `${activity?.recordCount ?? 0}건 · 절약액 ${number.format(activity?.totalSavedAmountKrw ?? 0)}원`}
        </p>
        {activityError ? (
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            다시 시도
          </button>
        ) : null}
      </section>

      <section aria-labelledby="overview-app-use" className="rounded-2xl border border-warmBorder bg-warmSurface px-5 md:hidden">
        <h2 id="overview-app-use" className="pt-4 text-sm font-bold text-grey05">앱 이용</h2>
        <div className="mt-2 divide-y divide-warmBorder">
          <div className="flex min-h-14 items-center justify-between gap-4 text-sm font-semibold text-grey06" aria-label="내 주변 혜택 알림은 Android 앱에서 설정할 수 있습니다.">
            <span>내 주변 혜택 알림</span><span className="rounded-full bg-warmCanvas px-2.5 py-1 text-xs font-medium text-grey05">Android 앱에서 설정</span>
          </div>
          <Link href="/contact" className="flex min-h-14 items-center justify-between text-sm font-semibold text-grey06 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            문의 <span aria-hidden="true" className="text-xl font-normal text-grey04">›</span>
          </Link>
          <Link href="/privacy" className="flex min-h-14 items-center justify-between text-sm font-semibold text-grey06 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            개인정보처리방침 <span aria-hidden="true" className="text-xl font-normal text-grey04">›</span>
          </Link>
        </div>
      </section>
      <button type="button" disabled={isLoggingOut} onClick={() => void handleLogout()} className="mx-auto flex min-h-14 items-center justify-center px-6 text-base text-grey05 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60 md:hidden">
        {isLoggingOut ? '로그아웃 중…' : '로그아웃'}
      </button>
      <MembershipSelectionDialog
        isOpen={membershipEditorOpen}
        carrier={user?.carrier ?? ''}
        grade={user?.membershipGradeCode ?? user?.membershipGrade ?? ''}
        mobileStepper
        onClose={() => setMembershipEditorOpen(false)}
        onApply={(carrier, grade) => void saveMembership(carrier, grade)}
      />

    </div>
  );
}
