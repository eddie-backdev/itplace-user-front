// src/pages/myPage/MyInfoPage.tsx
import { useCallback, useEffect, useState } from 'react';
import UserInfoForm from '../../features/myPage/components/MyInfo/UserInfoForm';
import PasswordChangeModal from '../../features/myPage/components/MyInfo/PasswordChangeModal';
import UserDeleteModal from '../../features/myPage/components/MyInfo/UserDeleteModal';
import MembershipProfileSelector from '../../components/membership/MembershipProfileSelector';
import MembershipSelectionDialog from '../../components/membership/MembershipSelectionDialog';
import PhoneVerificationModal from '../../features/myPage/components/MyInfo/PhoneVerificationModal';
import api from '../../apis/axiosInstance';
import LoadingSpinner from '../../components/LoadingSpinner';
import NoResult from '../../components/NoResult';
import { showToast } from '../../utils/toast';
import { AxiosError } from 'axios';
import { useDispatch } from 'react-redux';
import { logout, setLoginSuccess } from '../../store/authSlice';
import { Link, useLocation, useNavigate } from '@/lib/navigation';
import {
  getCarrierLabel,
  getMembershipGradeLabel,
  isValidCarrierGradePair,
} from '../../utils/membership';
import { useReferenceData } from '../../components/ReferenceDataProvider';
import { useLogout } from '@/hooks/useLogout';
import { useResponsive } from '@/hooks/useResponsive';

interface UserInfo {
  id: number;
  nickname: string;
  email: string | null;
  phoneNumber: string | null;
  gender: string | null;
  birthday: string | null;
  carrier: string | null;
  membershipGrade: string | null;
  membershipGradeCode: string | null;
  membershipVerified?: boolean;
  phoneVerified?: boolean;
  hasLocalPassword?: boolean;
  socialAccount?: boolean;
}

export default function MyInfoPage() {
  const { data: referenceData } = useReferenceData();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [isPwModalOpen, setIsPwModalOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [passwordChanging, setPasswordChanging] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [accountDeleting, setAccountDeleting] = useState(false);

  const [draftCarrier, setDraftCarrier] = useState('');
  const [draftGrade, setDraftGrade] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [membershipEditorOpen, setMembershipEditorOpen] = useState(false);
  const [phoneVerificationModalOpen, setPhoneVerificationModalOpen] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { handleLogout, isLoggingOut } = useLogout();
  const { isMobile } = useResponsive();
  const { pathname } = useLocation();
  const section = pathname.endsWith('/membership')
    ? 'membership'
    : pathname.endsWith('/settings')
      ? 'settings'
      : 'profile';

  // ✅ 사용자 정보 조회
  const fetchUser = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const res = await api.get<{ data: UserInfo }>('api/v1/users');
      setUser(res.data.data);
    } catch {
      setUser(null);
      setLoadError(true);
      showToast('사용자 정보 조회에 실패했습니다.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  useEffect(() => {
    if (!user) return;
    setDraftCarrier(user.carrier ?? '');
    setDraftGrade(user.membershipGradeCode ?? user.membershipGrade ?? '');
  }, [user]);

  const handlePhoneVerificationComplete = useCallback(async () => {
    await fetchUser();
    setPhoneVerificationModalOpen(false);
  }, [fetchUser]);

  const pageHeader = (
    <header>
      <h1 className="text-[32px] font-bold leading-tight tracking-[-0.035em] text-ink max-md:text-2xl">
        {section === 'membership' ? '멤버십' : section === 'settings' ? '설정' : '프로필'}
      </h1>
      <p className="mt-2 text-sm leading-6 text-grey05 max-md:hidden">
        {section === 'membership'
          ? '혜택을 볼 통신사와 멤버십 등급을 설정할 수 있어요.'
          : section === 'settings'
            ? '계정 보안과 탈퇴 절차를 관리할 수 있어요.'
            : '가입할 때 등록한 회원 정보를 확인할 수 있어요.'}
      </p>
    </header>
  );

  const mobileSettingsMenu = section === 'settings' && (
    <nav
      aria-label="계정 및 서비스 메뉴"
      className="rounded-2xl border border-warmBorder bg-warmSurface px-5 md:hidden"
    >
      <div className="divide-y divide-warmBorder">
        <Link
          to="/contact"
          className="flex min-h-14 items-center text-sm font-semibold text-grey06 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          문의
        </Link>
        <Link
          to="/terms"
          className="flex min-h-14 items-center text-sm font-semibold text-grey06 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          이용약관
        </Link>
        <button
          type="button"
          disabled={isLoggingOut}
          onClick={() => void handleLogout()}
          className="flex min-h-14 w-full items-center text-left text-sm font-semibold text-grey06 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-wait disabled:opacity-60"
        >
          {isLoggingOut ? '로그아웃 중…' : '로그아웃'}
        </button>
      </div>
    </nav>
  );

  // Keep the page title visible in loading and error states on every screen size.
  if (loading) {
    return (
      <div className="flex min-w-0 flex-1 flex-col gap-5 pb-8 max-md:px-4">
        {pageHeader}
        <div
          role="status"
          aria-label="회원 정보를 불러오는 중"
          className="flex min-h-[220px] items-center justify-center"
        >
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  // User information may be absent when the initial request fails.
  if (!user) {
    return (
      <div className="flex min-w-0 flex-1 flex-col gap-5 pb-8 max-md:px-4">
        {pageHeader}
        <div className="flex min-h-[220px] items-center justify-center">
          <NoResult
            variant="error"
            message1="회원 정보를 불러오지 못했어요"
            message2={
              loadError
                ? '네트워크 상태를 확인한 뒤 다시 시도해 주세요.'
                : '잠시 후 다시 확인해 주세요.'
            }
            buttonText="다시 시도"
            onButtonClick={fetchUser}
            message1FontSize="text-title-5 max-xl:text-title-6"
            message2FontSize="text-body-2 max-xl:text-body-3"
          />
        </div>
        {mobileSettingsMenu}
      </div>
    );
  }

  const handleMembershipProfileSave = async (carrier: string, membershipGradeCode: string) => {
    if (profileSaving) return;
    if (!isValidCarrierGradePair(carrier, membershipGradeCode, referenceData)) {
      showToast('통신사에 맞는 멤버십 등급을 선택해 주세요.', 'error');
      return;
    }

    try {
      setProfileSaving(true);
      await api.patch('api/v1/users/membership-profile', {
        carrier,
        membershipGradeCode,
      });
      showToast('멤버십 프로필이 저장되었습니다.', 'success');
      setUser((prev) =>
        prev
          ? {
              ...prev,
              carrier,
              membershipGrade: membershipGradeCode,
              membershipGradeCode,
              membershipVerified: false,
            }
          : prev
      );
      dispatch(
        setLoginSuccess({
          nickname: user.nickname,
          carrier,
          membershipGrade: membershipGradeCode,
          membershipGradeCode,
          membershipVerified: false,
        })
      );
      fetchUser();
    } catch {
      showToast('멤버십 프로필 저장에 실패했습니다.', 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const closePasswordChangeModal = () => {
    if (passwordChanging) return;

    setIsPwModalOpen(false);
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
  };

  const handlePasswordChange = async () => {
    if (passwordChanging) return;

    try {
      setPasswordChanging(true);
      await api.patch('api/v1/users/changePassword', {
        oldPassword: currentPw,
        newPassword: newPw,
        newPasswordConfirm: confirmPw,
      });
      showToast('비밀번호가 성공적으로 변경되었습니다.', 'success');
      setIsPwModalOpen(false);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err) {
      const axiosErr = err as AxiosError<{ code: string }>;
      const code = axiosErr.response?.data?.code;
      if (code === 'PASSWORD_MISMATCH') {
        showToast('현재 비밀번호가 일치하지 않습니다.', 'error');
      } else if (code === 'UNAUTHORIZED_ACCESS') {
        showToast('인증이 유효하지 않습니다. 다시 로그인해 주세요.', 'error');
      } else {
        showToast('비밀번호 변경에 실패했습니다.', 'error');
      }
    } finally {
      setPasswordChanging(false);
    }
  };

  const closeUserDeleteModal = () => {
    if (accountDeleting) return;

    setDeleteModalOpen(false);
    setPassword('');
  };

  const handleUserDelete = async () => {
    if (accountDeleting) return;

    try {
      setAccountDeleting(true);
      await api.delete('api/v1/users', {
        data: user.hasLocalPassword === false ? {} : { password },
      });

      showToast('회원 탈퇴가 완료되었습니다.', 'success');
      setDeleteModalOpen(false);
      setPassword('');
      dispatch(logout());
      navigate('/login');
    } catch (err) {
      const axiosErr = err as AxiosError<{ code?: string }>;
      const code = axiosErr.response?.data?.code;

      if (code === 'PASSWORD_MISMATCH') {
        showToast('비밀번호가 일치하지 않습니다.', 'error');
      } else if (code === 'USER_NOT_FOUND') {
        showToast('사용자 정보를 찾을 수 없습니다.', 'error');
      } else {
        showToast('회원 탈퇴에 실패했습니다.', 'error');
      }
    } finally {
      setAccountDeleting(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-5 pb-8">
      {pageHeader}
      {isMobile && section === 'profile' ? (
        <div className="flex min-h-[88px] items-center gap-3">
          <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brandSoft text-xl font-bold text-accent">{user.nickname.slice(0, 1) || '나'}</span>
          <div className="min-w-0">
            <p className="truncate text-xl font-bold text-ink">안녕하세요, {user.nickname}님</p>
            <p className="mt-1 truncate text-sm text-grey05">{user.email ?? '이메일 정보 없음'}</p>
          </div>
        </div>
      ) : null}
      {section === 'membership' && isMobile ? (
        <section aria-labelledby="membership-profile-heading" className="rounded-2xl border border-warmBorder bg-brandSoft p-5">
          <p className="text-sm font-semibold text-grey05">내 멤버십</p>
          <h2 id="membership-profile-heading" className="mt-2 text-2xl font-bold text-ink">
            {user.carrier === 'MVNO'
              ? getCarrierLabel(user.carrier)
              : user.carrier && (user.membershipGradeCode || user.membershipGrade)
                ? `${getCarrierLabel(user.carrier)} ${getMembershipGradeLabel(user.membershipGradeCode ?? user.membershipGrade, referenceData)}`
                : '멤버십 등록하기'}
          </h2>
          <p className="mt-2 text-sm leading-6 text-grey05">통신사와 등급을 선택해 맞춤 혜택을 확인하세요.</p>
          <button type="button" onClick={() => setMembershipEditorOpen(true)} className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-5 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
            {user.carrier ? '멤버십 변경' : '멤버십 등록'}
          </button>
          <MembershipSelectionDialog
            isOpen={membershipEditorOpen}
            carrier={draftCarrier}
            grade={draftGrade}
            mobileStepper
            onClose={() => setMembershipEditorOpen(false)}
            onApply={(carrier, grade) => void handleMembershipProfileSave(carrier, grade)}
          />
        </section>
      ) : section === 'membership' ? (
        <section
          aria-labelledby="membership-profile-heading"
          className="rounded-2xl border border-warmBorder bg-warmSurface p-6 max-md:p-5"
        >
          <h2 id="membership-profile-heading" className="text-xl font-bold text-ink">
            혜택을 찾을 멤버십 선택
          </h2>
          <p className="mt-2 text-sm leading-6 text-grey05">
            선택한 통신사와 등급을 혜택 목록에 적용합니다. 이 정보는 통신사 실인증이 아닙니다.
          </p>
          <div className="mt-6">
          <MembershipProfileSelector
              carrier={draftCarrier}
              membershipGradeCode={draftGrade}
              variant="cards"
              onCarrierChange={setDraftCarrier}
              onGradeChange={setDraftGrade}
              className="gap-5"
              selectClassName="!min-h-12 rounded-xl focus:border-accent focus:ring-accent/20"
            />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!draftCarrier || !draftGrade || profileSaving}
              onClick={() => void handleMembershipProfileSave(draftCarrier, draftGrade)}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brandStrong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {profileSaving ? '저장 중…' : '선택 적용'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftCarrier(user.carrier ?? '');
                setDraftGrade(user.membershipGradeCode ?? user.membershipGrade ?? '');
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warmBorder px-5 text-sm font-semibold text-grey06 hover:bg-warmCanvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              취소
            </button>
            <p className="ml-auto text-sm text-grey05 max-md:w-full">
              현재:{' '}
              {user.carrier === 'MVNO'
                ? getCarrierLabel(user.carrier)
                : user.carrier && (user.membershipGradeCode || user.membershipGrade)
                  ? `${getCarrierLabel(user.carrier)} ${getMembershipGradeLabel(user.membershipGradeCode ?? user.membershipGrade, referenceData)}`
                  : '선택 안 됨'}
            </p>
          </div>
        </section>
      ) : (
        <UserInfoForm
          nickname={user.nickname}
          gender={user.gender}
          birthday={user.birthday}
          phoneNumber={user.phoneNumber}
          phoneVerified={user.phoneVerified ?? Boolean(user.phoneNumber)}
          email={user.email}
          hasLocalPassword={user.hasLocalPassword}
          socialAccount={user.socialAccount}
          membershipLabel={isMobile && section === 'profile'
            ? user.carrier === 'MVNO'
              ? getCarrierLabel(user.carrier)
              : user.carrier && (user.membershipGradeCode || user.membershipGrade)
                ? `${getCarrierLabel(user.carrier)} ${getMembershipGradeLabel(user.membershipGradeCode ?? user.membershipGrade, referenceData)}`
                : '등록하기'
            : undefined}
          onMembershipClick={isMobile ? () => setMembershipEditorOpen(true) : undefined}
          onChangePasswordClick={() => setIsPwModalOpen(true)}
          onPhoneVerificationClick={() => setPhoneVerificationModalOpen(true)}
          onDeleteClick={() => setDeleteModalOpen(true)}
          showProfile={section === 'profile'}
          showSecurity={section === 'settings' || (section === 'profile' && isMobile)}
        />
      )}
      {isMobile && section === 'profile' ? (
        <>
          <nav aria-label="마이페이지 더 보기" className="mt-4 rounded-2xl border border-warmBorder bg-warmSurface px-5 md:hidden">
            <Link to="/mypage/activity" className="flex min-h-14 items-center justify-between border-b border-warmBorder text-sm font-semibold text-grey06 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">사용 기록 <span aria-hidden="true" className="text-xl font-normal text-grey04">›</span></Link>
            <Link to="/mypage/settings" className="flex min-h-14 items-center justify-between text-sm font-semibold text-grey06 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">계정 설정 <span aria-hidden="true" className="text-xl font-normal text-grey04">›</span></Link>
          </nav>
          <MembershipSelectionDialog
            isOpen={membershipEditorOpen}
            carrier={draftCarrier}
            grade={draftGrade}
            mobileStepper
            onClose={() => setMembershipEditorOpen(false)}
            onApply={(carrier, grade) => void handleMembershipProfileSave(carrier, grade)}
          />
        </>
      ) : null}
      {mobileSettingsMenu}
      {/* 비밀번호 변경 */}
      {(section === 'settings' || (section === 'profile' && isMobile)) && (
        <PasswordChangeModal
          isOpen={isPwModalOpen}
          submitting={passwordChanging}
          currentPassword={currentPw}
          newPassword={newPw}
          confirmPassword={confirmPw}
          onCurrentChange={setCurrentPw}
          onNewChange={setNewPw}
          onConfirmChange={setConfirmPw}
          onCancel={closePasswordChangeModal}
          onSubmit={handlePasswordChange}
        />
      )}
      {/* 회원탈퇴 */}
      {(section === 'settings' || (section === 'profile' && isMobile)) && (
        <UserDeleteModal
          isOpen={deleteModalOpen}
          submitting={accountDeleting}
          password={password}
          requiresPassword={user.hasLocalPassword !== false}
          onPasswordChange={setPassword}
          onCancel={closeUserDeleteModal}
          onDelete={handleUserDelete}
        />
      )}
      {(section === 'settings' || (section === 'profile' && isMobile)) && (
        <PhoneVerificationModal
          isOpen={phoneVerificationModalOpen}
          userId={user.id}
          phoneNumber={user.phoneNumber}
          onClose={() => setPhoneVerificationModalOpen(false)}
          onVerified={handlePhoneVerificationComplete}
        />
      )}
    </div>
  );
}
