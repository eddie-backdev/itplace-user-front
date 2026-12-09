import { useFavorites } from '../../features/myPage/hooks/useFavorites';
import { LoadingSpinner, Pagination } from '../../components';
import BenefitFilterToggle from '../../components/BenefitFilterToggle';
import SearchBar from '../../components/SearchBar';
import NoResult from '../../components/NoResult';
import BenefitCardList from '../../features/myPage/components/Favorites/BenefitCardList';
import EditControls from '../../features/myPage/components/Favorites/EditControls';
import MyPageContentLayout from '../../features/myPage/layout/MyPageContentLayout';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { useResponsive } from '../../hooks/useResponsive';
import { useCallback, useEffect, useRef, useState } from 'react';
import BenefitExplorerDetail from '@/features/allBenefitsPage/components/BenefitExplorerDetail';
import { fetchFavoriteDetail } from '@/features/myPage/apis/favorites';
import type { PartnerBenefitItem } from '@/features/allBenefitsPage/apis/allBenefitsApi';
import explorerStyles from '@/features/allBenefitsPage/BenefitsExplorer.module.css';
import { isCarrierCode } from '@/utils/membership';
import { TbBuildingStore, TbGridDots, TbHeart, TbMovie, TbPlane, TbSchool, TbShoppingBag, TbTicket, TbToolsKitchen2 } from 'react-icons/tb';

const favoriteCategories = [
  { id: '전체', label: '전체', Icon: TbGridDots },
  { id: '엑티비티', label: '여가/체험', Icon: TbTicket },
  { id: '뷰티/건강', label: '뷰티·건강', Icon: TbHeart },
  { id: '쇼핑', label: '쇼핑', Icon: TbShoppingBag },
  { id: '생활/편의', label: '생활·편의', Icon: TbBuildingStore },
  { id: '푸드', label: '음식·카페', Icon: TbToolsKitchen2 },
  { id: '문화/여가', label: '문화·여가', Icon: TbMovie },
  { id: '교육', label: '교육', Icon: TbSchool },
  { id: '여행/교통', label: '여행·교통', Icon: TbPlane },
];

export default function MyFavoritesPage() {
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailPartner, setDetailPartner] = useState<PartnerBenefitItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [category, setCategory] = useState('전체');
  const favoriteChangedRef = useRef(false);
  const detailRequestRef = useRef(0);
  const detailTriggerRef = useRef<HTMLElement | null>(null);
  const favoritesDialogRef = useRef<HTMLDialogElement>(null);
  const restoreSelectionRef = useRef<number | null>(null);
  const user = useSelector((state: RootState) => state.auth.user);
  const userCarrier = user?.carrier;
  const userGrade = user?.membershipGradeCode ?? user?.membershipGrade;
  const { isMobile } = useResponsive();

  const {
    loading,
    loadError,
    membershipFilterError,
    allFavorites,
    totalElements,
    currentItems,
    selectedId,
    setSelectedId,
    benefitFilter,
    setBenefitFilter,
    keyword,
    setKeyword,
    isEditing,
    setIsEditing,
    selectedItems,
    setSelectedItems,
    pendingRemovalIds,
    setFavoriteRemoval,
    stageSelectedRemovals,
    handlePageChange,
    itemsPerPage,
    currentPage,
    reloadFavorites,
    hasMembershipProfile,
  } = useFavorites(4, userCarrier, userGrade, category);
  const selectedFavorite =
    selectedId === null
      ? undefined
      : allFavorites.find((favorite) => favorite.benefitId === selectedId);
  const hasNoResults = keyword.trim() ? currentItems.length === 0 : allFavorites.length === 0;

  const openFavoriteDetail = useCallback(async (benefitId: number, trigger: HTMLElement) => {
    const requestId = ++detailRequestRef.current;
    const favorite = allFavorites.find((item) => item.benefitId === benefitId);
    detailTriggerRef.current = trigger;
    setSelectedId(benefitId);
    setDetailPartner(null);
    setDetailError(false);
    setDetailLoading(true);
    setIsDetailOpen(true);
    try {
      const response = await fetchFavoriteDetail(benefitId);
      if (detailRequestRef.current !== requestId) return;
      const detail = response.data;
      if (!detail.partnerId) {
        setDetailError(true);
        return;
      }
      setDetailPartner({
        partnerId: detail.partnerId,
        partnerName: detail.partnerName || favorite?.partnerName || detail.benefitName,
        category: null,
        image: detail.partnerImage || favorite?.partnerImage || null,
        carriers: [],
        previews: favorite?.previews,
      });
    } catch {
      if (detailRequestRef.current === requestId) setDetailError(true);
    } finally {
      if (detailRequestRef.current === requestId) setDetailLoading(false);
    }
  }, [allFavorites, setSelectedId]);

  useEffect(() => {
    const dialog = favoritesDialogRef.current;
    if (!dialog) return;
    if (isDetailOpen && !dialog.open) dialog.showModal();
    else if (!isDetailOpen && dialog.open) dialog.close();
  }, [isDetailOpen]);

  useEffect(() => {
    const benefitId = restoreSelectionRef.current;
    if (benefitId === null) return;
    restoreSelectionRef.current = null;
    if (allFavorites.some((favorite) => favorite.benefitId === benefitId)) setSelectedId(benefitId);
  }, [allFavorites, setSelectedId]);

  const closeFavoriteDetail = useCallback(async () => {
    const openedBenefitId = selectedId;
    detailRequestRef.current += 1;
    setIsDetailOpen(false);
    setDetailPartner(null);
    if (favoriteChangedRef.current) {
      favoriteChangedRef.current = false;
      restoreSelectionRef.current = openedBenefitId;
      await reloadFavorites();
    }
    requestAnimationFrame(() => detailTriggerRef.current?.focus());
  }, [reloadFavorites, selectedId]);

  return (
    <div className="flex w-full min-w-0 flex-1 items-stretch gap-4 max-lg:flex-col max-md:pb-8 max-md:pt-4">
      <MyPageContentLayout
        main={
          <div className={`flex min-w-0 flex-1 flex-col ${isMobile && isEditing ? 'pb-20' : ''}`}>
            <header className="mb-5 max-md:sr-only">
              <h1 className="text-title-4 font-bold tracking-tight text-ink max-md:text-title-5">
                관심 혜택
              </h1>
            </header>
            <section
              aria-label="관심 혜택 검색 및 필터"
              className="flex flex-col gap-3"
            >
              <SearchBar
                placeholder={isMobile ? '저장한 제휴처 검색' : '브랜드 또는 혜택 검색'}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onClear={() => setKeyword('')}
                backgroundColor="bg-warmSurface"
                className="h-12 w-full"
              />
              <div role="group" aria-label="관심 혜택 카테고리" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:hidden">
                {favoriteCategories.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={category === id}
                    onClick={() => setCategory(id)}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${category === id ? 'border-accent bg-brandSoft text-accentStrong' : 'border-warmBorder bg-warmSurface text-grey06'}`}
                  >
                    <Icon aria-hidden="true" size={18} />{label}
                  </button>
                ))}
              </div>
              <div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
                <BenefitFilterToggle
                  value={benefitFilter}
                  onChange={setBenefitFilter}
                  width="w-full sm:w-[240px]"
                  heightClass="min-h-11"
                  className="!mb-0 !bg-warmCanvas"
                  fontSize="text-sm"
                  disabledMyMembership={!hasMembershipProfile}
                />

              </div>
            </section>
            {benefitFilter === 'myMembership' &&
              membershipFilterError &&
              !loading &&
              !loadError && (
                <div
                  role="status"
                  className="mb-3 rounded-lg border border-accentSoft bg-brandSoft/50 px-3 py-2 text-sm leading-6 text-grey06"
                >
                  일부 혜택의 멤버십 조건을 확인하지 못해 관심 혜택도 함께 표시하고 있어요.
                  <button
                    type="button"
                    onClick={() => void reloadFavorites()}
                    className="ml-2 min-h-11 font-semibold text-accentStrong underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    다시 확인
                  </button>
                </div>
              )}
            <div className="mt-3 hidden min-h-11 items-center justify-between gap-2 md:flex">
              <p className="shrink-0 text-sm font-semibold text-ink">관심 혜택 <span className="text-accent">{totalElements}</span></p>
            {currentItems.length > 0 && (
              <EditControls
                isEditing={isEditing}
                setIsEditing={setIsEditing}
                currentItems={currentItems}
                selectedItems={selectedItems}
                setSelectedItems={setSelectedItems}
              />
            )}
            </div>
            {loading ? (
              <div
                className="flex min-h-[220px] items-center justify-center"
                role="status"
                aria-label="관심 혜택 불러오는 중"
              >
                <LoadingSpinner />
              </div>
            ) : loadError ? (
              <div className="mt-8 rounded-2xl border border-warmBorder bg-warmSurface">
                <NoResult
                  variant="error"
                  message1="관심 혜택을 불러오지 못했어요"
                  message2="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
                  buttonText="다시 시도"
                  onButtonClick={reloadFavorites}
                  message1FontSize="max-xl:text-title-6"
                  message2FontSize="max-xl:text-body-3"
                />
              </div>
            ) : hasNoResults ? (
              keyword.trim() ? (
                <div className="mt-8 rounded-2xl border border-warmBorder bg-warmSurface">
                  <NoResult
                    message1="검색 결과가 없어요."
                    message2="다른 키워드로 검색해보세요."
                    message1FontSize="max-xl:text-title-6"
                    message2FontSize="max-xl:text-body-3"
                  />
                </div>
              ) : (
                <div className="mt-8 rounded-2xl border border-warmBorder bg-warmSurface">
                  <NoResult
                    message1={
                      benefitFilter === 'myMembership'
                        ? '내 멤버십에 맞는 관심 혜택이 없어요'
                        : '관심 혜택이 아직 없어요.'
                    }
                    message2={
                      benefitFilter === 'myMembership'
                        ? hasMembershipProfile
                          ? '전체 혜택으로 전환하거나 다른 혜택을 추가해 보세요.'
                          : '회원 정보에서 통신사와 등급을 먼저 선택해 주세요.'
                        : '마음에 드는 혜택을 추가해 보세요.'
                    }
                    buttonText="전체 혜택 보러가기"
                    buttonRoute="/benefits"
                    message1FontSize="max-xl:text-title-6"
                    message2FontSize="max-xl:text-body-3"
                  />
                </div>
              )
            ) : (
              <BenefitCardList
                items={currentItems}
                userCarrier={userCarrier}
                userGrade={userGrade}
                setSelectedId={setSelectedId}
                onOpenDetails={(id, trigger) => void openFavoriteDetail(id, trigger)}
                isEditing={isEditing}
                selectedItems={selectedItems}
                setSelectedItems={setSelectedItems}
                pendingRemovalIds={pendingRemovalIds}
                onSetRemovalPending={setFavoriteRemoval}
              />
            )}

            {/* 페이지네이션 */}
            {!hasNoResults && (
              <div className="relative mt-6 flex items-end justify-center max-md:mb-4">
                <Pagination
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  totalItems={totalElements}
                  onPageChange={handlePageChange}
                />
                {!isMobile && isEditing && (
                  <div className="absolute right-[8px] top-[20px] flex gap-3 max-xl:gap-1 max-xl:top-[18px]">
                    <button
                      onClick={() => {
                        setIsEditing(false);
                        setSelectedItems([]);
                      }}
                      className="inline-flex min-h-11 items-center rounded-lg border border-warmBorder bg-warmSurface px-4 text-sm font-semibold text-grey05 hover:bg-warmCanvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent max-xl:text-body-5"
                    >
                      편집 취소
                    </button>
                    <button
                      onClick={stageSelectedRemovals}
                      disabled={!selectedItems.length}
                      className="disabled:opacity-45 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brandStrong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 max-xl:text-body-5"
                    >
                      저장 해제
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        }
        aside={null}
      />

      {/* ✅ 모바일에서만, 편집 모드일 때 하단 고정 버튼 */}
      {isMobile && isEditing && (
        <div
          className="fixed left-0 z-[9999] flex w-full border-grey03 bg-warmSurface p-4"
          style={{ bottom: 'var(--itplace-mobile-tab-bar-offset, 64px)' }}
        >
          <button
            onClick={() => {
              setIsEditing(false);
              setSelectedItems([]);
            }}
            className="min-h-11 rounded-xl border border-warmBorder bg-warmSurface px-5 text-sm font-semibold text-grey05 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            취소
          </button>
          <button
            onClick={stageSelectedRemovals}
            disabled={!selectedItems.length}
            className={`ml-3 min-h-11 flex-1 rounded-xl text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
              selectedItems.length > 0 ? 'bg-purple04' : 'bg-grey03 text-grey04'
            }`}
          >
            저장 해제
          </button>
        </div>
      )}

      <dialog
        ref={favoritesDialogRef}
        className={explorerStyles.previewDialog}
        aria-label={selectedFavorite ? `${selectedFavorite.partnerName} 혜택 상세` : '상세 혜택'}
        onCancel={(event) => {
          event.preventDefault();
          void closeFavoriteDetail();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) void closeFavoriteDetail();
        }}
      >
        <div data-mobile-tabbar-portal style={{ display: 'contents' }} />
        {isDetailOpen ? detailLoading ? (
          <div className="flex h-full flex-col items-center justify-center gap-3">
            <div role="status" aria-label="혜택 상세 불러오는 중"><LoadingSpinner /></div>
            <button type="button" onClick={() => void closeFavoriteDetail()} className="min-h-11 px-4 text-sm text-grey05">닫기</button>
          </div>
        ) : detailError || !detailPartner ? (
          <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="font-semibold text-ink">혜택 상세를 불러오지 못했어요</p>
            <button
              type="button"
              onClick={() => selectedId !== null && detailTriggerRef.current && void openFavoriteDetail(selectedId, detailTriggerRef.current)}
              className="min-h-11 rounded-lg border border-warmBorder px-4 text-sm font-semibold text-accentStrong focus-visible:outline focus-visible:ring-2 focus-visible:ring-accent"
            >다시 시도</button>
            <button type="button" onClick={() => void closeFavoriteDetail()} className="min-h-11 px-4 text-sm text-grey05">닫기</button>
          </div>
        ) : (
          <BenefitExplorerDetail
            key={`${detailPartner.partnerId}|${selectedId ?? ''}`}
            partner={detailPartner}
            carrier={isCarrierCode(userCarrier) ? userCarrier : undefined}
            grade={userGrade ?? undefined}
            initialBenefitId={selectedId ?? undefined}
            showUsageLink
            onFavoriteChange={() => { favoriteChangedRef.current = true; }}
            pendingRemovalIds={pendingRemovalIds}
            onSetRemovalPending={setFavoriteRemoval}
            onClose={() => void closeFavoriteDetail()}
          />
        ) : null}
      </dialog>
    </div>
  );
}
