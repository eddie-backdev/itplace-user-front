'use client';

import { TbBookmark, TbSearch } from 'react-icons/tb';
import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from '@/lib/navigation';
import type { RootState } from '@/store';
import { useClientReady } from '@/hooks/useClientReady';
import { useLoginConfirmation } from '@/hooks/useLoginConfirmation';
import SafeImage from '@/components/SafeImage';
import MobileHeader from '@/components/MobileHeader';
import GoogleAdsense from '@/components/GoogleAdsense';
import MobileAppEntryLink from '@/components/MobileAppEntryLink';
import MembershipSelectionDialog from '@/components/membership/MembershipSelectionDialog';
import BenefitExplorerCard from './components/BenefitExplorerCard';
import BenefitExplorerDetail from './components/BenefitExplorerDetail';
import BenefitFilterSelect from './components/BenefitFilterSelect';
import {
  getPartnerBenefits,
  type PartnerBenefitDetailResponse,
  type PartnerBenefitItem,
  type PartnerBenefitResponse,
} from './apis/allBenefitsApi';
import { addFavorite, removeFavorite } from './apis/allBenefitsApi';
import { getFavoritesList } from '@/features/mainPage/api/favoritesListApi';
import { getLoginHref } from '@/features/loginPage/utils/returnTo.mjs';
import { showToast } from '@/utils/toast';
import {
  CARRIER_OPTIONS,
  getCarrierLabel,
  getMembershipGradeLabel,
  getBenefitMembershipGradeOptions,
  isCarrierCode,
  isValidBenefitCarrierGradePair,
  isValidCarrierGradePair,
} from '@/utils/membership';
import { toCategoryOptions } from '@/utils/referenceData';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import { getPartnerBenefitPath } from '@/utils/partnerSeo';
import { isPreviewSummaryEligible } from '@/utils/benefitPreview';
import { getBenefitRefreshState } from './apis/benefitRefreshState.mjs';
import styles from './BenefitsExplorer.module.css';

const ITEMS_PER_PAGE = 15;
type AllBenefitsLayoutProps = {
  initialData?: PartnerBenefitResponse | null;
  initialRequestKey?: string;
  initialPartnerDetail?: PartnerBenefitDetailResponse | null;
  initialRelatedStores?: Array<{ storeId: number; storeName: string; address: string; href: string }>;
};
type QueryChanges = Record<string, string | null>;

export default function AllBenefitsLayout({
  initialData = null,
  initialRequestKey,
  initialPartnerDetail = null,
  initialRelatedStores = [],
}: AllBenefitsLayoutProps) {
  const { data: referenceData } = useReferenceData();
  const searchParams = useSearchParams();
  const navigate = useNavigate();
  const router = useRouter();
  const { requestLogin, dialog: loginConfirmationDialog } = useLoginConfirmation();
  const keyword = searchParams.get('q')?.trim().slice(0, 100) ?? '';
  const carrierValue = searchParams.get('carrier')?.trim();
  const selectedCarrier = isCarrierCode(carrierValue) ? carrierValue : undefined;
  const gradeValue = searchParams.get('grade')?.trim();
  const selectedGrade = isValidBenefitCarrierGradePair(selectedCarrier, gradeValue, referenceData)
    ? gradeValue
    : undefined;
  const partnerValue = Number(searchParams.get('partner'));
  const requestedPartnerId =
    Number.isSafeInteger(partnerValue) && partnerValue > 0 ? partnerValue : null;
  const categoryValue = searchParams.get('category')?.trim();
  const selectedCategory =
    toCategoryOptions(referenceData).find((category) => category.id === categoryValue)?.id ?? '전체';
  const pageValue = Number(searchParams.get('page') ?? 1);
  const currentPage = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  const membershipRequested = searchParams.get('membership') === 'mine';

  const { isLoggedIn: storedIsLoggedIn, user } = useSelector((state: RootState) => state.auth);
  const isAuthRehydrated = useSelector((state: RootState) => state._persist.rehydrated);
  const isClientReady = useClientReady();
  const isAuthReady = isClientReady && isAuthRehydrated;
  const isLoggedIn = isAuthReady && storedIsLoggedIn;
  const profileCarrier = isLoggedIn && isCarrierCode(user?.carrier) ? user.carrier : undefined;
  const profileGrade = user?.membershipGradeCode || user?.membershipGrade || '';
  const hasMembershipProfile = Boolean(
    profileCarrier && profileGrade && isValidCarrierGradePair(profileCarrier, profileGrade, referenceData)
  );
  const membershipOnly = membershipRequested && isLoggedIn && hasMembershipProfile;
  const waitingForMembership = membershipRequested && !isAuthReady;
  const effectiveCarrier = membershipOnly ? profileCarrier : selectedCarrier;
  const effectiveGrade = membershipOnly ? profileGrade : selectedGrade;
  const dialogCarrier = effectiveCarrier ?? (isCarrierCode(user?.carrier) ? user.carrier : 'SKT');
  const dialogGrade =
    effectiveGrade ??
    (profileCarrier === dialogCarrier && isValidCarrierGradePair(dialogCarrier, profileGrade, referenceData)
      ? profileGrade
      : (getBenefitMembershipGradeOptions(dialogCarrier, referenceData)[0]?.code ?? ''));
  const requestKey = [
    keyword,
    effectiveCarrier,
    selectedCategory,
    currentPage,
    effectiveGrade,
  ].join('|');
  const hasMatchingInitialData = Boolean(initialData && initialRequestKey === requestKey);

  const [result, setResult] = useState<{
    data: PartnerBenefitResponse | null;
    dataCarrier?: typeof effectiveCarrier;
    dataGrade?: string;
    dataKey: string | null;
    status: 'loading' | 'ready' | 'error';
  }>({
    data: hasMatchingInitialData ? initialData : null,
    dataCarrier: hasMatchingInitialData ? effectiveCarrier : undefined,
    dataGrade: hasMatchingInitialData ? effectiveGrade : undefined,
    dataKey: hasMatchingInitialData ? requestKey : null,
    status: hasMatchingInitialData ? 'ready' : 'loading',
  });
  const [retry, setRetry] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(() => new Set());
  const [favoriteStatus, setFavoriteStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [pendingFavoriteIds, setPendingFavoriteIds] = useState<Set<number>>(() => new Set());
  const pendingFavoriteIdsRef = useRef(new Set<number>());
  const [isMembershipDialogOpen, setIsMembershipDialogOpen] = useState(false);
  const openedViaPushRef = useRef(false);
  const [searchDraft, setSearchDraft] = useState(keyword);
  const [brandSuggestions, setBrandSuggestions] = useState<PartnerBenefitItem[]>([]);
  const [brandSuggestionStatus, setBrandSuggestionStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [isBrandSuggestionsOpen, setIsBrandSuggestionsOpen] = useState(false);
  const [activeBrandSuggestion, setActiveBrandSuggestion] = useState(-1);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const additionalFiltersRef = useRef<HTMLDetailsElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const brandSuggestionPanelRef = useRef<HTMLDivElement>(null);
  const isSearchComposingRef = useRef(false);
  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const previewTriggerRef = useRef<{ element: HTMLElement; partnerId: number } | null>(null);

  const matchingInitialDetail = initialPartnerDetail?.partnerId === requestedPartnerId
    ? initialPartnerDetail
    : null;
  const [initialDialogOpen] = useState(() => Boolean(matchingInitialDetail));
  const previewPartner = useMemo<PartnerBenefitItem | null>(() => {
    if (matchingInitialDetail) {
      return {
        partnerId: matchingInitialDetail.partnerId,
        partnerName: matchingInitialDetail.partnerName,
        category: matchingInitialDetail.category,
        image: matchingInitialDetail.image,
        carriers: matchingInitialDetail.carrierGroups.map((group) => group.carrier),
      };
    }
    if (requestedPartnerId && result.dataKey === requestKey) {
      return result.data?.content.find(({ partnerId }) => partnerId === requestedPartnerId) ?? null;
    }
    return null;
  }, [matchingInitialDetail, requestedPartnerId, result.data, result.dataKey, requestKey]);
  const previewDetail = matchingInitialDetail;
  const previewStores = matchingInitialDetail ? initialRelatedStores : [];

  useEffect(() => {
    const dialog = previewDialogRef.current;
    if (!dialog) return;
    if (previewPartner && !dialog.matches(':modal')) {
      if (dialog.open) dialog.close();
      dialog.showModal();
      if (window.matchMedia('(max-width: 640px)').matches) {
        dialog.querySelector<HTMLElement>('#benefit-explorer-heading')?.focus({ preventScroll: true });
      }
    } else if (!previewPartner && dialog.open) dialog.close();
  }, [previewPartner]);

  useEffect(() => {
    const restoreOpenHistoryEntry = () => {
      openedViaPushRef.current = Boolean(new URLSearchParams(window.location.search).get('partner'));
    };
    window.addEventListener('popstate', restoreOpenHistoryEntry);
    return () => window.removeEventListener('popstate', restoreOpenHistoryEntry);
  }, []);

  useEffect(() => {
    if (requestedPartnerId) return;
    openedViaPushRef.current = false;
    const trigger = previewTriggerRef.current;
    if (!trigger) return;
    const target = trigger.element === searchInputRef.current && trigger.element.isConnected
      ? trigger.element
      : document.querySelector<HTMLElement>(
          `a[href="${getPartnerBenefitPath(trigger.partnerId)}"]`
        ) ?? (trigger.element.isConnected ? trigger.element : searchInputRef.current);
    previewTriggerRef.current = null;
    target?.focus({ preventScroll: true });
  }, [requestedPartnerId]);

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isLoggedIn) {
      setFavoriteIds(new Set());
      setFavoriteStatus('ready');
      return;
    }
    let cancelled = false;
    setFavoriteStatus('loading');
    void getFavoritesList({}).then(
      (favorites) => {
        if (cancelled) return;
        setFavoriteIds(new Set(favorites.map(({ benefitId }) => benefitId)));
        setFavoriteStatus('ready');
      },
      () => {
        if (!cancelled) setFavoriteStatus('error');
      }
    );
    return () => {
      cancelled = true;
    };
  }, [isAuthReady, isLoggedIn]);

  useEffect(() => {
    const query = searchDraft.trim().slice(0, 100);
    if (!isBrandSuggestionsOpen || waitingForMembership || !query) {
      setBrandSuggestions([]);
      setBrandSuggestionStatus('idle');
      setActiveBrandSuggestion(-1);
      return;
    }

    const controller = new AbortController();
    let isStale = false;
    setBrandSuggestions([]);
    setBrandSuggestionStatus('loading');
    setActiveBrandSuggestion(-1);
    const timeout = window.setTimeout(() => {
      void getPartnerBenefits({
        mainCategory: effectiveGrade ? undefined : 'BASIC_BENEFIT',
        page: 0,
        size: 8,
        keyword: query,
        searchScope: 'BRAND',
        category: selectedCategory !== '전체' ? selectedCategory : undefined,
        carriers: effectiveCarrier ? [effectiveCarrier] : undefined,
        grade: effectiveGrade,
        signal: controller.signal,
      }).then(
        (response) => {
          if (isStale) return;
          setBrandSuggestions(response.content.slice(0, 8));
          setBrandSuggestionStatus('ready');
        },
        () => {
          if (!isStale) {
            setBrandSuggestions([]);
            setBrandSuggestionStatus('error');
          }
        }
      );
    }, 280);

    return () => {
      isStale = true;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [
    searchDraft,
    isBrandSuggestionsOpen,
    waitingForMembership,
    effectiveGrade,
    effectiveCarrier,
    selectedCategory,
  ]);

  useEffect(() => {
    if (activeBrandSuggestion < 0) return;
    brandSuggestionPanelRef.current
      ?.querySelector<HTMLElement>(`#benefit-brand-option-${activeBrandSuggestion}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeBrandSuggestion]);

  useEffect(() => {
    if (!isBrandSuggestionsOpen) return;
    const closeWhenOutside = (event: PointerEvent) => {
      if (!searchContainerRef.current?.contains(event.target as Node)) {
        setIsBrandSuggestionsOpen(false);
        setActiveBrandSuggestion(-1);
      }
    };
    document.addEventListener('pointerdown', closeWhenOutside);
    return () => document.removeEventListener('pointerdown', closeWhenOutside);
  }, [isBrandSuggestionsOpen]);

  useEffect(() => {
    const closeWhenOutside = (event: PointerEvent) => {
      const details = additionalFiltersRef.current;
      if (details?.open && !details.contains(event.target as Node)) details.open = false;
    };
    document.addEventListener('pointerdown', closeWhenOutside);
    return () => document.removeEventListener('pointerdown', closeWhenOutside);
  }, []);

  useEffect(() => {
    setSearchDraft(keyword);
    setIsBrandSuggestionsOpen(false);
    setActiveBrandSuggestion(-1);
  }, [keyword]);

  const setFavoriteState = (benefitId: number, isFavorite: boolean) => {
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (isFavorite) next.add(benefitId);
      else next.delete(benefitId);
      return next;
    });
  };

  const toggleFavorite = async (benefitId: number) => {
    if (pendingFavoriteIdsRef.current.has(benefitId)) return;
    if (!isAuthReady || !isLoggedIn) {
      requestLogin(
        getLoginHref(`${window.location.pathname}${window.location.search}`),
        (href) => navigate(href)
      );
      return;
    }
    if (favoriteStatus !== 'ready') {
      showToast('관심 혜택 정보를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.', 'info');
      return;
    }
    const wasFavorite = favoriteIds.has(benefitId);
    pendingFavoriteIdsRef.current.add(benefitId);
    setPendingFavoriteIds(new Set(pendingFavoriteIdsRef.current));
    try {
      if (wasFavorite) await removeFavorite(benefitId);
      else await addFavorite(benefitId);
      setFavoriteState(benefitId, !wasFavorite);
      showToast(wasFavorite ? '관심 혜택에서 해제했어요.' : '관심 혜택으로 저장했어요.', 'success');
    } catch {
      showToast('관심 혜택을 변경하지 못했어요. 잠시 후 다시 시도해 주세요.', 'error');
    } finally {
      pendingFavoriteIdsRef.current.delete(benefitId);
      setPendingFavoriteIds(new Set(pendingFavoriteIdsRef.current));
    }
  };

  useEffect(() => {
    if (waitingForMembership) return;
    if (initialData && initialRequestKey === requestKey) {
      if (
        result.dataKey !== requestKey ||
        result.data !== initialData
      ) {
        setResult({
          data: initialData,
          dataCarrier: effectiveCarrier,
          dataGrade: effectiveGrade,
          dataKey: requestKey,
          status: 'ready',
        });
      }
      return;
    }
    if (result.dataKey === requestKey && result.data) return;
    let cancelled = false;
    setResult((current) => ({ ...current, status: 'loading' }));

    void getPartnerBenefits({
      mainCategory: effectiveGrade ? undefined : 'BASIC_BENEFIT',
      page: currentPage - 1,
      size: ITEMS_PER_PAGE,
      keyword: keyword || undefined,
      category: selectedCategory !== '전체' ? selectedCategory : undefined,
      carriers: effectiveCarrier ? [effectiveCarrier] : undefined,
      grade: effectiveGrade,
    }).then(
      (data) => {
        if (cancelled) return;
        setResult({ data, dataCarrier: effectiveCarrier, dataGrade: effectiveGrade, dataKey: requestKey, status: 'ready' });
      },
      () => {
        if (!cancelled) setResult((current) => ({ ...current, status: 'error' }));
      }
    );
    return () => {
      cancelled = true;
    };
  }, [
    requestKey,
    keyword,
    selectedCategory,
    currentPage,
    effectiveCarrier,
    effectiveGrade,
    membershipOnly,
    waitingForMembership,
    initialData,
    initialRequestKey,
    retry,
    result.dataKey,
    result.data,
  ]);

  const hrefFor = (changes: QueryChanges) => {
    const next = new URLSearchParams(searchParams.toString());
    if (Object.keys(changes).some((key) => key !== 'partner')) next.delete('partner');
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    const query = next.toString();
    return query ? `/benefits?${query}` : '/benefits';
  };

  const updateQuery = (changes: QueryChanges) => {
    const href = hrefFor(changes);
    if (`${window.location.pathname}${window.location.search}` === href) return;
    router.push(href, { scroll: false });
  };

  const openPreview = (partner: PartnerBenefitItem, trigger?: HTMLElement | null) => {
    if (trigger) previewTriggerRef.current = { element: trigger, partnerId: partner.partnerId };
    openedViaPushRef.current = true;
    router.push(hrefFor({ partner: String(partner.partnerId) }), { scroll: false });
  };

  const selectBrandSuggestion = (partner: PartnerBenefitItem) => {
    setIsBrandSuggestionsOpen(false);
    setActiveBrandSuggestion(-1);
    searchInputRef.current?.focus({ preventScroll: true });
    openPreview(partner, searchInputRef.current);
  };

  const closePreview = () => {
    const next = new URLSearchParams(window.location.search);
    if (next.has('partner')) {
      if (openedViaPushRef.current) router.back();
      else {
        next.delete('partner');
        const query = next.toString();
        router.replace(query ? `${window.location.pathname}?${query}` : window.location.pathname, {
          scroll: false,
        });
      }
    }
  };

  const followFilter = (
    event: MouseEvent<HTMLAnchorElement>,
    changes: QueryChanges,
    scrollToResults = false
  ) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    updateQuery(changes);
    if (scrollToResults && window.matchMedia('(max-width: 767px)').matches) {
      document
        .getElementById('benefit-results-title')
        ?.closest('section')
        ?.scrollIntoView({ block: 'start' });
    }
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    if (isSearchComposingRef.current) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    setIsBrandSuggestionsOpen(false);
    setActiveBrandSuggestion(-1);
    const submitted = new FormData(event.currentTarget).get('q');
    updateQuery({
      q: typeof submitted === 'string' ? submitted.trim().slice(0, 100) : null,
      page: null,
    });
  };

  const resetChanges = {
    q: null,
    carrier: null,
    grade: null,
    category: null,
    membership: null,
    page: null,
  };
  const partners = result.data?.content ?? [];
  const dataIsForCurrentQuery = result.dataKey === requestKey;
  const displayCarrier = dataIsForCurrentQuery ? effectiveCarrier : result.dataCarrier;
  const displayGrade = dataIsForCurrentQuery ? effectiveGrade : result.dataGrade;
  const queryStatus = dataIsForCurrentQuery && result.data ? 'ready' : result.status;
  const retryLoad = () => {
    setResult((current) => ({ ...current, status: 'loading' }));
    setRetry((value) => value + 1);
  };
  const totalElements = result.data?.totalElements ?? 0;
  const totalPages = result.data?.totalPages ?? Math.ceil(totalElements / ITEMS_PER_PAGE);
  const { hasStaleResults, isRefreshing, resultsLocked: staleResultsLocked } =
    getBenefitRefreshState(result.data !== null, queryStatus, dataIsForCurrentQuery);
  const isLoading = waitingForMembership || queryStatus === 'loading' || isRefreshing;
  const resultsLocked = isLoading || staleResultsLocked;
  const isFirstLoad = isLoading && result.data === null;
  const pageGroupStart =
    Math.floor((Math.min(currentPage, Math.max(totalPages, 1)) - 1) / 5) * 5 + 1;
  const visiblePages = Array.from(
    { length: Math.max(0, Math.min(5, totalPages - pageGroupStart + 1)) },
    (_, index) => pageGroupStart + index
  );
  const hasFilters = Boolean(
    keyword ||
      selectedCarrier ||
      selectedGrade ||
      selectedCategory !== '전체' ||
      membershipRequested
  );
  const numberFormatter = new Intl.NumberFormat('ko-KR');
  const refreshCondition = [
    keyword ? `“${keyword}”` : null,
    effectiveCarrier ? getCarrierLabel(effectiveCarrier) : null,
    effectiveGrade ? getMembershipGradeLabel(effectiveGrade, referenceData) : null,
    selectedCategory !== '전체'
      ? toCategoryOptions(referenceData).find(({ id }) => id === selectedCategory)?.name
      : null,
  ].filter(Boolean).join(' · ');
  const refreshMessage = `${refreshCondition ? `${refreshCondition} ` : '전체 '}혜택 갱신 중 · 이전 결과 ${numberFormatter.format(result.data?.totalElements ?? 0)}개`;
  const profileDescription = !isAuthReady
    ? '멤버십 확인 중…'
    : hasMembershipProfile
      ? `${getCarrierLabel(profileCarrier)} · ${getMembershipGradeLabel(profileGrade, referenceData)}`
      : isLoggedIn
        ? '통신사와 등급을 설정하면 내 조건으로 볼 수 있어요.'
        : '통신사와 등급을 선택해 혜택을 살펴보세요.';

  const pageLink = (page: number, label: string, disabled = false) =>
    disabled ? (
      <span aria-disabled="true" className={styles.pageNumber}>
        {label}
      </span>
    ) : (
      <Link
        to={hrefFor({ page: page > 1 ? String(page) : null })}
        prefetch={false}
        onClick={(event) => followFilter(event, { page: page > 1 ? String(page) : null }, true)}
        aria-label={label === String(page) ? `${page}페이지` : `${label} 페이지`}
        aria-current={currentPage === page ? 'page' : undefined}
        className={`${styles.pageNumber} ${currentPage === page ? styles.pageNumberSelected : ''}`}
      >
        {label}
      </Link>
    );

  const ResultsHeading = previewPartner ? 'h2' : 'h1';

  return (
    <div className={styles.page} data-preview-open={previewPartner ? 'true' : undefined}>
      <div className={styles.mobileHeader}>
        <MobileHeader title="혜택찾기" />
      </div>
      <div className={styles.content}>
        <header className={styles.header}>
          <div className={styles.titleGroup}>
            <div className={styles.titleLine}>
              <ResultsHeading className={styles.title}>혜택찾기</ResultsHeading>
              <MobileAppEntryLink />
            </div>
            <p className={styles.pageDescription}>
              통신사와 등급, 필요한 조건으로 혜택을 찾아보세요.
            </p>
          </div>
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.membershipButton}
              onClick={() => setIsMembershipDialogOpen(true)}
            >
              {effectiveCarrier && effectiveGrade
                ? `${getCarrierLabel(effectiveCarrier)} · ${getMembershipGradeLabel(effectiveGrade, referenceData)}`
                : '멤버십 선택'}
            </button>
            <details
              ref={additionalFiltersRef}
              className={styles.additionalFilters}
              onKeyDown={(event) => {
                if (event.key === 'Tab') {
                  const details = event.currentTarget;
                  window.requestAnimationFrame(() => {
                    if (!details.contains(document.activeElement)) details.open = false;
                  });
                  return;
                }
                if (event.key !== 'Escape') return;
                event.preventDefault();
                event.currentTarget.open = false;
                event.currentTarget.querySelector('summary')?.focus({ preventScroll: true });
              }}
            >
              <summary>
                <TbBookmark aria-hidden="true" size={15} />
                {membershipOnly ? '내 멤버십 적용 중' : '내 멤버십'}
              </summary>
              <div className={styles.advancedPanel}>
                <h2>내 멤버십으로 보기</h2>
                <div className={styles.membershipBody}>
                  {isLoggedIn ? (
                    <>
                      <label className={styles.membershipToggle}>
                        <input
                          type="checkbox"
                          checked={membershipOnly}
                          disabled={!hasMembershipProfile}
                          onChange={(event) =>
                            updateQuery({
                              membership: event.target.checked ? 'mine' : null,
                              page: null,
                            })
                          }
                          aria-describedby="membership-filter-description"
                        />
                        내 멤버십 혜택만 보기
                      </label>
                      <p id="membership-filter-description">{profileDescription}</p>
                      {isAuthReady && !hasMembershipProfile ? (
                        <Link to="/mypage/info" className={styles.inlineLink}>
                          멤버십 설정
                        </Link>
                      ) : null}
                    </>
                  ) : (
                    <p>{profileDescription}</p>
                  )}
                  <p className={styles.membershipNote}>
                    횟수·기간·매장 조건은 상세에서 확인하세요.
                  </p>
                </div>
              </div>
            </details>
          </div>
        </header>

        <section aria-label="혜택 필터" className={styles.filters}>
          <div className={styles.filterToolbar}>
            <div className={styles.searchContainer} ref={searchContainerRef}>
              <form
                action="/benefits"
                method="get"
                role="search"
                onSubmit={submitSearch}
                className={styles.searchForm}
              >
              <label htmlFor="benefits-search" className="sr-only">
                혜택 검색
              </label>
              {selectedCarrier ? (
                <input type="hidden" name="carrier" value={selectedCarrier} />
              ) : null}
              {selectedCategory !== '전체' ? (
                <input type="hidden" name="category" value={selectedCategory} />
              ) : null}
              {!membershipOnly && selectedGrade ? (
                <input type="hidden" name="grade" value={selectedGrade} />
              ) : null}
              {membershipOnly ? <input type="hidden" name="membership" value="mine" /> : null}
              <TbSearch size={18} aria-hidden="true" className={styles.searchIcon} />
              <input
                key={keyword}
                ref={searchInputRef}
                id="benefits-search"
                type="search"
                name="q"
                value={searchDraft}
                maxLength={100}
                autoComplete="off"
                placeholder="혜택 검색"
                className={styles.searchInput}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={isBrandSuggestionsOpen && brandSuggestions.length > 0}
                aria-controls={
                  isBrandSuggestionsOpen && brandSuggestions.length > 0
                    ? 'benefits-brand-suggestions'
                    : undefined
                }
                aria-activedescendant={
                  isBrandSuggestionsOpen && activeBrandSuggestion >= 0
                    ? `benefit-brand-option-${activeBrandSuggestion}`
                    : undefined
                }
                onFocus={() => {
                  if (searchDraft.trim()) setIsBrandSuggestionsOpen(true);
                }}
                onChange={(event) => {
                  setSearchDraft(event.target.value);
                  setIsBrandSuggestionsOpen(Boolean(event.target.value.trim()));
                  setActiveBrandSuggestion(-1);
                }}
                onCompositionStart={() => {
                  isSearchComposingRef.current = true;
                }}
                onCompositionEnd={(event) => {
                  const value = event.currentTarget.value;
                  isSearchComposingRef.current = false;
                  setSearchDraft(value);
                  setIsBrandSuggestionsOpen(Boolean(value.trim()));
                  setActiveBrandSuggestion(-1);
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || isSearchComposingRef.current) {
                    if (event.key === 'Enter') event.preventDefault();
                    return;
                  }
                  if (event.key === 'Tab') {
                    setIsBrandSuggestionsOpen(false);
                    setActiveBrandSuggestion(-1);
                    return;
                  }
                  if (event.key === 'Escape' && isBrandSuggestionsOpen) {
                    event.preventDefault();
                    setIsBrandSuggestionsOpen(false);
                    setActiveBrandSuggestion(-1);
                    return;
                  }
                  if (!isBrandSuggestionsOpen || brandSuggestions.length === 0) return;
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setActiveBrandSuggestion((current) => (current + 1) % brandSuggestions.length);
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setActiveBrandSuggestion((current) =>
                      current <= 0 ? brandSuggestions.length - 1 : current - 1
                    );
                  } else if (event.key === 'Enter' && activeBrandSuggestion >= 0) {
                    event.preventDefault();
                    selectBrandSuggestion(brandSuggestions[activeBrandSuggestion]);
                  }
                }}
              />
              <button type="submit" className={styles.searchButton}>
                검색
              </button>
              </form>
              {isBrandSuggestionsOpen && brandSuggestionStatus !== 'idle' ? (
                <div className={styles.brandSuggestionPanel} ref={brandSuggestionPanelRef}>
                  {brandSuggestionStatus === 'loading' ? (
                    <p className={styles.brandSuggestionStatus} role="status">브랜드를 찾고 있어요…</p>
                  ) : brandSuggestionStatus === 'error' ? (
                    <p className={styles.brandSuggestionStatus} role="status">
                      추천을 불러오지 못했어요. 검색 버튼으로 다시 찾아보세요.
                    </p>
                  ) : brandSuggestions.length === 0 ? (
                    <p className={styles.brandSuggestionStatus} role="status">일치하는 브랜드가 없어요.</p>
                  ) : null}
                  {brandSuggestions.length > 0 ? <ul
                    id="benefits-brand-suggestions"
                    role="listbox"
                    aria-label="브랜드 추천"
                    className={styles.brandSuggestionList}
                  >
                    {brandSuggestions.map((partner, index) => (
                      <li key={partner.partnerId} role="presentation" className={styles.brandSuggestionItem}>
                        <button
                          id={`benefit-brand-option-${index}`}
                          type="button"
                          role="option"
                          aria-selected={activeBrandSuggestion === index}
                          tabIndex={-1}
                          className={styles.brandSuggestionOption}
                          onClick={() => selectBrandSuggestion(partner)}
                        >
                          <span className={styles.brandSuggestionLogo} aria-hidden="true">
                            <SafeImage
                              src={partner.image}
                              alt=""
                              width={34}
                              height={34}
                              fallbackLabel={partner.partnerName}
                              loading="lazy"
                              className={styles.brandSuggestionImage}
                              fallbackClassName={styles.brandSuggestionImageFallback}
                            />
                          </span>
                          <span className={styles.brandSuggestionName}>{partner.partnerName}</span>
                        </button>
                      </li>
                    ))}
                  </ul> : null}
                </div>
              ) : null}
            </div>
            <div className={styles.selectFilters}>
              <BenefitFilterSelect
                label="통신사"
                ariaLabel="통신사 필터"
                value={effectiveCarrier ?? ''}
                options={[
                  { value: '', label: '전체 통신사' },
                  ...CARRIER_OPTIONS.map((carrier) => ({ value: carrier.code, label: carrier.label })),
                ]}
                onChange={(value) =>
                  updateQuery({
                    carrier: value || null,
                    grade: null,
                    membership: null,
                    page: null,
                  })
                }
              />
              <BenefitFilterSelect
                label="등급"
                ariaLabel="멤버십 등급 필터"
                value={effectiveGrade ?? ''}
                disabled={!effectiveCarrier}
                options={[
                  { value: '', label: '모든 등급' },
                  ...(effectiveCarrier
                    ? getBenefitMembershipGradeOptions(effectiveCarrier, referenceData).map((grade) => ({
                        value: grade.code,
                        label: grade.label,
                      }))
                    : []),
                ]}
                onChange={(value) =>
                  updateQuery({
                    ...(membershipOnly ? { carrier: effectiveCarrier ?? null } : {}),
                    grade: value || null,
                    membership: null,
                    page: null,
                  })
                }
              />
              <BenefitFilterSelect
                label="카테고리"
                ariaLabel="혜택 카테고리 필터"
                value={selectedCategory === '전체' ? '' : selectedCategory}
                options={[
                  { value: '', label: '전체' },
                  ...toCategoryOptions(referenceData)
                    .filter((category) => category.id !== '전체')
                    .map((category) => ({ value: category.id, label: category.name })),
                ]}
                onChange={(value) => updateQuery({ category: value || null, page: null })}
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="benefit-results-title" className={styles.resultsSection}>
          <div className={styles.resultsHeading}>
            <h2 id="benefit-results-title" className="sr-only">
              {membershipOnly
                ? '내 조건에 맞는 혜택'
                : effectiveGrade
                  ? `${getMembershipGradeLabel(effectiveGrade, referenceData)} 조건의 혜택`
                  : keyword
                    ? `“${keyword}” 검색 결과`
                    : '혜택 제휴처'}
            </h2>
            <div className={styles.resultSummary}>
              <p role={queryStatus === 'error' && result.data ? 'alert' : 'status'} aria-live={queryStatus === 'error' && result.data ? 'assertive' : 'polite'}>
                {waitingForMembership
                  ? '내 멤버십 확인 중…'
                  : isLoading
                    ? isRefreshing
                      ? refreshMessage
                      : '혜택을 처음 불러오는 중이에요.'
                    : queryStatus === 'error' && result.data
                      ? `새 조건의 혜택을 불러오지 못했어요. 이전 조건 결과 ${numberFormatter.format(result.data.totalElements)}개를 보여드려요.`
                      : queryStatus === 'error'
                      ? '목록을 불러오지 못했어요.'
                      : `${numberFormatter.format(totalElements)}개 브랜드 · 현재 ${partners.length}개 제휴처`}
              </p>
              {queryStatus === 'error' && result.data && !dataIsForCurrentQuery ? (
                <button className={styles.refreshRetry} type="button" onClick={retryLoad}>다시 시도</button>
              ) : null}
              <div className={styles.activeFilters} role="group" aria-label="적용 중인 필터">
                {effectiveCarrier ? <span>{getCarrierLabel(effectiveCarrier)}</span> : null}
                {effectiveGrade ? <span>{getMembershipGradeLabel(effectiveGrade, referenceData)}</span> : null}
                {selectedCategory !== '전체' ? (
                  <span>{toCategoryOptions(referenceData).find(({ id }) => id === selectedCategory)?.name}</span>
                ) : null}
                {membershipOnly ? <span>내 멤버십</span> : null}
                {hasFilters ? (
                  <Link
                    to={hrefFor(resetChanges)}
                    prefetch={false}
                    onClick={(event) => followFilter(event, resetChanges)}
                    className={styles.resetLink}
                  >
                    초기화
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
          {favoriteStatus === 'error' ? (
            <p role="status" className={styles.favoriteStatusMessage}>
              관심 혜택 정보를 불러오지 못해 추가 기능을 잠시 사용할 수 없어요. 페이지를 새로고침해
              주세요.
            </p>
          ) : null}
          <div className={styles.explorer}>
            <div className={styles.listColumn}>
              {isFirstLoad ? (
                <div
                  aria-busy="true"
                  aria-label="혜택 목록 불러오는 중"
                  id="benefit-card-scroll"
                  className={styles.cardGrid}
                >
                  {Array.from({ length: 6 }, (_, index) => (
                    <div key={index} aria-hidden="true" className={styles.skeletonCard} />
                  ))}
                </div>
              ) : queryStatus === 'error' && !result.data ? (
                <div className={styles.emptyState}>
                  <h3>혜택을 불러오지 못했어요</h3>
                  <p>연결 상태를 확인하고 다시 시도해 주세요.</p>
                  <button type="button" onClick={retryLoad}>
                    다시 시도
                  </button>
                </div>
              ) : partners.length > 0 ? (
                <div
                  id="benefit-card-scroll"
                  className={`${styles.cardGrid} ${hasStaleResults ? styles.staleResults : ''}`}
                  aria-busy={isRefreshing}
                  aria-label={hasStaleResults ? '이전 조건 결과' : undefined}
                  inert={resultsLocked}
                >
                  {partners.map((partner) => {
                    const href = getPartnerBenefitPath(partner.partnerId);
                    const previews = partner.previews ?? [];
                    const candidates = displayCarrier
                      ? previews.filter((preview) => preview.carrier === displayCarrier)
                      : previews;
                    const gradeCandidates = displayGrade
                      ? candidates.filter((preview) =>
                          isPreviewSummaryEligible(preview, displayGrade, referenceData)
                        )
                      : candidates;
                    const favoriteBenefitId =
                      gradeCandidates[0]?.benefitId ??
                      candidates[0]?.benefitId ??
                      (displayCarrier ? undefined : previews[0]?.benefitId);
                    return (
                      <BenefitExplorerCard
                        key={partner.partnerId}
                        partner={partner}
                        href={href}
                        carrier={displayCarrier}
                        grade={displayGrade}
                        isFavorite={favoriteBenefitId ? favoriteIds.has(favoriteBenefitId) : false}
                        favoritePending={favoriteBenefitId !== undefined && pendingFavoriteIds.has(favoriteBenefitId)}
                        favoriteBusy={
                          favoriteStatus !== 'ready' ||
                          (favoriteBenefitId !== undefined &&
                            pendingFavoriteIds.has(favoriteBenefitId))
                        }
                        onToggleFavorite={
                          favoriteBenefitId
                            ? (event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                void toggleFavorite(favoriteBenefitId);
                              }
                            : undefined
                        }
                        onPreview={(event) => {
                          if (
                            event.button !== 0 ||
                            event.metaKey ||
                            event.ctrlKey ||
                            event.shiftKey ||
                            event.altKey
                          )
                            return;
                          event.preventDefault();
                          openPreview(partner, event.currentTarget);
                        }}
                      />
                    );
                  })}
                </div>
              ) : result.data && (isRefreshing || queryStatus === 'error') ? (
                <div className={styles.emptyState}>
                  <h3>{isRefreshing ? '이전 조건에는 표시할 혜택이 없어요' : '새 조건 결과를 불러오지 못했어요'}</h3>
                  <p>이전 조건의 상태를 유지하고 있어요.</p>
                </div>
              ) : (
                <div className={styles.emptyState}>
                  <h3>
                    {currentPage > 1 && totalElements > 0
                      ? '이 페이지에는 표시할 혜택이 없어요'
                      : membershipOnly
                        ? '내 조건에 맞는 혜택이 없어요'
                        : '일치하는 혜택을 찾지 못했어요'}
                  </h3>
                  <p>검색어나 통신사, 카테고리를 바꿔서 확인해 보세요.</p>
                  <Link
                    to={hrefFor(resetChanges)}
                    prefetch={false}
                    onClick={(event) => followFilter(event, resetChanges)}
                  >
                    전체 혜택 보기
                  </Link>
                </div>
              )}
              {!resultsLocked && !isLoading && queryStatus === 'ready' && totalPages > 1 ? (
                <nav aria-label="혜택 목록 페이지" className={styles.pagination}>
                  {pageLink(currentPage - 1, '이전', currentPage <= 1)}
                  {visiblePages.map((page) => (
                    <span key={page}>{pageLink(page, String(page))}</span>
                  ))}
                  {pageLink(currentPage + 1, '다음', currentPage >= totalPages)}
                </nav>
              ) : null}
            </div>
          </div>
        </section>
        {dataIsForCurrentQuery &&
        queryStatus === 'ready' &&
        partners.length > 0 &&
        !membershipOnly ? (
          <GoogleAdsense />
        ) : null}
      </div>
      <MembershipSelectionDialog
        isOpen={isMembershipDialogOpen}
        carrier={dialogCarrier}
        grade={dialogGrade}
        onClose={() => setIsMembershipDialogOpen(false)}
        onApply={(carrier, grade) => updateQuery({ carrier, grade, membership: null, page: null })}
      />
      {loginConfirmationDialog}
      <dialog
        ref={previewDialogRef}
        className={styles.previewDialog}
        open={initialDialogOpen}
        aria-label={previewPartner ? `${previewPartner.partnerName} 혜택 미리보기` : undefined}
        onCancel={(event) => {
          event.preventDefault();
          closePreview();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closePreview();
        }}
      >
        {previewPartner ? (
          <>
            <BenefitExplorerDetail
              key={`${previewPartner.partnerId}|${effectiveCarrier ?? ''}|${effectiveGrade ?? ''}`}
              partner={previewPartner}
              carrier={effectiveCarrier}
              grade={effectiveGrade}
              onFavoriteChange={setFavoriteState}
              onRequestLogin={(href) => requestLogin(href, (target) => navigate(target))}
              onClose={closePreview}
              initialDetail={previewDetail?.partnerId === previewPartner.partnerId ? previewDetail : null}
              initialRelatedStores={previewDetail?.partnerId === previewPartner.partnerId ? previewStores : []}
            />
          </>
        ) : null}
      </dialog>
    </div>
  );
}
