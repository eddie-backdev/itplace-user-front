'use client';

import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useClientReady } from '../hooks/useClientReady';
import { Link, useLocation, useNavigate, useParams } from '@/lib/navigation';
import { TbExternalLink, TbMapPin } from 'react-icons/tb';
import NoResult from '../components/NoResult';
import SafeImage from '../components/SafeImage';
import GoogleAdsense from '@/components/GoogleAdsense';
import NearbyStoresButton from '../features/allBenefitsPage/components/NearbyStoresButton';
import SiteFooter from '../components/SiteFooter';
import { showToast } from '../utils/toast';
import {
  addFavorite,
  CarrierBenefitDetail,
  getPartnerBenefitDetail,
  PartnerBenefitDetailResponse,
  removeFavorite,
} from '../features/allBenefitsPage/apis/allBenefitsApi';
import {
  hasEligibleStructuredOffer,
  getApplicableTierBenefits,
  mergePartnerBenefitDetails,
} from '../features/allBenefitsPage/apis/partnerBenefitModel';
import { hasKnownStores } from '../features/allBenefitsPage/apis/benefitChannelFacts.mjs';
import { CarrierCode, getCarrierLabel } from '../utils/membership';
import { getPartnerBenefitPath } from '../utils/partnerSeo';
import { isCanonicalPartnerSlug } from '../utils/partnerSlug.mjs';
import { getLoginHref } from '../features/loginPage/utils/returnTo.mjs';
import PartnerBenefitComparison from './PartnerBenefitComparison';
import { PartnerBenefitSource, PartnerBenefitTerms } from './PartnerBenefitPresentation';
import { PartnerBenefitSummary } from './PartnerBenefitSummary';
import { PartnerMembershipPicker, PartnerBenefitActions } from './PartnerBenefitControls';
import { getPartnerOrderGuides } from '../features/allBenefitsPage/apis/partnerOrderGuide.mjs';
import styles from './PartnerBenefitPage.module.css';
import orderGuideStyles from './PapaJohnsOrderGuide.module.css';
import { useReferenceData } from '@/components/ReferenceDataProvider';

const PartnerBenefitPage = ({
  initialDetail = null,
  comparisonDetail = null,
  membership,
  membershipOnly = false,
  relatedStores = [],
}: {
  initialDetail?: PartnerBenefitDetailResponse | null;
  comparisonDetail?: PartnerBenefitDetailResponse | null;
  membership?: { carrier: CarrierCode; grade?: string };
  membershipOnly?: boolean;
  relatedStores?: Array<{ storeId: number; storeName: string; address: string; href: string }>;
}) => {
  const { data: referenceData } = useReferenceData();
  const { partnerId: partnerIdParam, partnerSlug = '' } = useParams<{
    partnerId: string;
    partnerSlug: string;
  }>();
  const navigate = useNavigate();
  const location = useLocation();
  const membershipCarrier = membership?.carrier ?? null;
  const membershipGrade = membership?.grade ?? null;
  const isClientReady = useClientReady();
  const benefitsListQuery = new URLSearchParams();
  if (membershipCarrier) benefitsListQuery.set('carrier', membershipCarrier);
  if (membershipGrade) benefitsListQuery.set('grade', membershipGrade);
  if (membershipOnly) benefitsListQuery.set('membership', 'mine');
  const benefitsListHref = benefitsListQuery.size ? `/benefits?${benefitsListQuery}` : '/benefits';
  const partnerId = Number(partnerIdParam);
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const isAuthRehydrated = useSelector((state: RootState) => state._persist.rehydrated);
  const isAuthReady = isClientReady && isAuthRehydrated;
  const [detail, setDetail] = useState<PartnerBenefitDetailResponse | null>(() =>
    mergePartnerBenefitDetails(comparisonDetail, initialDetail)
  );
  const [allCarrierDetail, setAllCarrierDetail] = useState<PartnerBenefitDetailResponse | null>(
    comparisonDetail ?? initialDetail
  );
  const [selectedCarrier, setSelectedCarrier] = useState<CarrierCode | null>(
    membershipCarrier ??
      initialDetail?.carrierGroups[0]?.carrier ??
      comparisonDetail?.carrierGroups[0]?.carrier ??
      null
  );
  const [selectedBenefitId, setSelectedBenefitId] = useState<number | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    initialDetail || comparisonDetail ? 'ready' : 'loading'
  );
  const [pendingFavoriteId, setPendingFavoriteId] = useState<number | null>(null);
  const [isMembershipDialogOpen, setIsMembershipDialogOpen] = useState(false);
  const [pickerInitialCarrier, setPickerInitialCarrier] = useState<CarrierCode | null>(null);
  const [isFavoriteStateReady, setIsFavoriteStateReady] = useState(false);
  const detailRequestIdRef = useRef(0);

  const loadDetail = useCallback(
    async (showLoading = true) => {
      const requestId = ++detailRequestIdRef.current;
      setIsFavoriteStateReady(false);
      if (!Number.isInteger(partnerId) || partnerId <= 0) {
        setStatus('error');
        return;
      }

      if (showLoading) setStatus('loading');
      try {
        const [selectedResponse, canonicalResponse] = await Promise.all([
          getPartnerBenefitDetail(
            partnerId,
            membershipCarrier
              ? { carrier: membershipCarrier, grade: membershipGrade ?? undefined }
              : undefined
          ),
          membershipCarrier
            ? getPartnerBenefitDetail(partnerId).catch(() => null)
            : Promise.resolve(null),
        ]);
        const allResponse = canonicalResponse ?? selectedResponse;
        const response =
          mergePartnerBenefitDetails(allResponse, selectedResponse) ?? selectedResponse;
        if (requestId !== detailRequestIdRef.current) return;
        const canonicalPath = getPartnerBenefitPath(response.partnerId, response.partnerName);
        if (
          String(response.partnerId) !== partnerIdParam ||
          !isCanonicalPartnerSlug(
            partnerSlug,
            canonicalPath.slice(canonicalPath.lastIndexOf('/') + 1)
          )
        ) {
          navigate(`${canonicalPath}${window.location.search}${window.location.hash}`, {
            replace: true,
          });
        }
        setDetail(response);
        setAllCarrierDetail(allResponse);
        setSelectedCarrier((currentCarrier) => {
          if (
            membershipCarrier &&
            response.carrierGroups.some((group) => group.carrier === membershipCarrier)
          ) {
            return membershipCarrier;
          }
          if (
            currentCarrier &&
            response.carrierGroups.some((group) => group.carrier === currentCarrier)
          ) {
            return currentCarrier;
          }
          return response.carrierGroups[0]?.carrier ?? null;
        });
        setStatus('ready');
        setIsFavoriteStateReady(true);
      } catch {
        if (requestId !== detailRequestIdRef.current) return;
        setIsFavoriteStateReady(false);
        if (showLoading || (!initialDetail && !comparisonDetail)) {
          setDetail(null);
          setStatus('error');
        }
      }
    },
    [
      comparisonDetail,
      initialDetail,
      navigate,
      partnerId,
      partnerIdParam,
      partnerSlug,
      membershipCarrier,
      membershipGrade,
    ]
  );

  useEffect(() => {
    if (!isAuthReady) return;
    void loadDetail(!initialDetail);
    return () => {
      detailRequestIdRef.current += 1;
    };
  }, [initialDetail, isAuthReady, isLoggedIn, loadDetail, partnerId]);

  useEffect(() => {
    if (!detail) return;
    const selectLinkedBenefit = () => {
      const id = Number(window.location.hash.match(/^#benefit-(\d+)$/)?.[1]);
      if (!id) return;
      const group = detail.carrierGroups.find(
        (candidate) =>
          (!membershipCarrier || candidate.carrier === membershipCarrier) &&
          candidate.benefits.some((benefit) => benefit.benefitId === id)
      );
      if (group) {
        setSelectedCarrier(group.carrier);
        setSelectedBenefitId(id);
      }
    };
    selectLinkedBenefit();
    window.addEventListener('hashchange', selectLinkedBenefit);
    return () => window.removeEventListener('hashchange', selectLinkedBenefit);
  }, [detail, membershipCarrier]);

  useEffect(() => {
    if (status !== 'ready' || !detail || !window.location.hash.startsWith('#benefit-')) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
        block: 'start',
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [detail, selectedCarrier, status]);

  const selectedGroup = useMemo(
    () => detail?.carrierGroups.find((group) => group.carrier === selectedCarrier) ?? null,
    [detail, selectedCarrier]
  );
  const selectedGrade = membershipCarrier === selectedGroup?.carrier ? membershipGrade : null;
  const matchingBenefits = useMemo(
    () =>
      selectedGroup?.benefits.filter((benefit) => {
        if (!selectedGrade) return true;
        if (benefit.conditions?.offerResolution === 'UNRESOLVED') return true;
        if (benefit.conditions?.offers?.length) {
          return hasEligibleStructuredOffer(
            benefit.conditions,
            selectedGroup.carrier,
            selectedGrade,
            referenceData
          );
        }
        return (
          (benefit.tierBenefits.length === 0 && !benefit.conditions?.offerResolution) ||
          getApplicableTierBenefits(benefit.tierBenefits, selectedGroup.carrier, selectedGrade)
            .length > 0
        );
      }) ?? [],
    [referenceData, selectedGrade, selectedGroup]
  );

  useEffect(() => {
    if (!selectedGroup) {
      setSelectedBenefitId(null);
      return;
    }
    const anchoredId = Number(window.location.hash.match(/^#benefit-(\d+)$/)?.[1]);
    const next = matchingBenefits.find(({ benefitId }) => benefitId === anchoredId)?.benefitId;
    setSelectedBenefitId(
      (current) =>
        next ??
        (current && matchingBenefits.some(({ benefitId }) => benefitId === current)
          ? current
          : (matchingBenefits[0]?.benefitId ?? null))
    );
  }, [matchingBenefits, location.hash, selectedGroup]);
  const selectedBenefit =
    matchingBenefits.find(({ benefitId }) => benefitId === selectedBenefitId) ??
    matchingBenefits[0] ??
    null;
  const canonicalPath = detail
    ? getPartnerBenefitPath(detail.partnerId, detail.partnerName)
    : `/benefits/partners/${partnerIdParam}/${partnerSlug}`;
  const changeMembership = (carrier: CarrierCode, grade?: string | null) => {
    const query = new URLSearchParams({ carrier });
    if (grade) query.set('grade', grade);
    const hash =
      carrier === selectedGroup?.carrier && (grade ?? null) === selectedGrade ? location.hash : '';
    navigate(`${canonicalPath}?${query}${hash}`, { replace: true });
  };
  const handlePickerOpenChange = (open: boolean) => {
    setIsMembershipDialogOpen(open);
    setPickerInitialCarrier(null);
  };
  const openComparisonPicker = (carrier: CarrierCode) => {
    setPickerInitialCarrier(carrier);
    setIsMembershipDialogOpen(true);
  };
  const selectBenefit = (benefitId: number) => {
    setSelectedBenefitId(benefitId);
    window.history.replaceState(
      window.history.state,
      '',
      `${location.pathname}${location.search}#benefit-${benefitId}`
    );
  };
  const toggleFavorite = async (benefit: CarrierBenefitDetail) => {
    if (!isAuthReady || pendingFavoriteId !== null) return;
    if (!isLoggedIn) {
      navigate(getLoginHref(`${location.pathname}${location.search}#benefit-${benefit.benefitId}`));
      return;
    }
    if (!isFavoriteStateReady) return;
    setPendingFavoriteId(benefit.benefitId);
    try {
      if (benefit.isFavorite) {
        await removeFavorite(benefit.benefitId);
        showToast('관심 혜택에서 삭제되었습니다', 'info');
      } else {
        await addFavorite(benefit.benefitId);
        showToast('관심 혜택에 추가되었습니다', 'success');
      }
      setDetail((currentDetail) =>
        currentDetail
          ? {
              ...currentDetail,
              carrierGroups: currentDetail.carrierGroups.map((group) => ({
                ...group,
                benefits: group.benefits.map((item) =>
                  item.benefitId === benefit.benefitId
                    ? {
                        ...item,
                        isFavorite: !benefit.isFavorite,
                        favoriteCount: Math.max(
                          0,
                          item.favoriteCount + (benefit.isFavorite ? -1 : 1)
                        ),
                      }
                    : item
                ),
              })),
            }
          : currentDetail
      );
    } catch {
      showToast('관심 혜택 처리 중 오류가 발생했습니다', 'error');
    } finally {
      setPendingFavoriteId(null);
    }
  };

  const papaJohnsOrderGuides =
    detail?.partnerId === 95 && !membershipCarrier && !membershipGrade
      ? getPartnerOrderGuides(detail.carrierGroups)
      : [];
  const papaJohnsSelectedGuide =
    detail?.partnerId === 95 &&
    (membershipCarrier || membershipGrade) &&
    selectedBenefit &&
    selectedGroup
      ? (getPartnerOrderGuides([
          {
            carrier: selectedGroup.carrier,
            benefits: [selectedBenefit],
          },
        ])[0] ?? null)
      : null;
  const availableCarriers = useMemo(
    () => detail?.carrierGroups.map((group) => group.carrier) ?? [],
    [detail]
  );
  const shareQuery = new URLSearchParams();
  if (selectedGrade && selectedGroup) {
    shareQuery.set('carrier', selectedGroup.carrier);
    shareQuery.set('grade', selectedGrade);
  }
  const sharePath = `${canonicalPath}${shareQuery.size ? `?${shareQuery.toString()}` : ''}${selectedBenefit ? `#benefit-${selectedBenefit.benefitId}` : ''}`;
  const presentationProps =
    selectedGroup && selectedBenefit
      ? {
          benefits: matchingBenefits,
          carrier: selectedGroup.carrier,
          grade: selectedGrade,
          selectedBenefitId: selectedBenefit.benefitId,
          onSelect: selectBenefit,
        }
      : null;

  return (
    <div className={styles.page}>
      {status === 'loading' ? (
        <div className={styles.workspace}>
          <div aria-label="제휴처 혜택 로딩 중" className={styles.loading}>
            <div />
            <div />
            <div />
          </div>
        </div>
      ) : null}
      {status === 'error' ? (
        <div className={styles.workspace}>
          <div className={styles.error}>
            <NoResult
              variant="error"
              message1="제휴처 혜택을 불러오지 못했어요"
              message2="주소를 확인하거나 잠시 후 다시 시도해 주세요."
              buttonText="다시 시도"
              onButtonClick={() => void loadDetail()}
              secondaryButtonText="전체 혜택 보기"
              onSecondaryButtonClick={() => navigate('/benefits')}
            />
          </div>
        </div>
      ) : null}
      {status === 'ready' && detail?.carrierGroups.length === 0 ? (
        <div className={styles.workspace}>
          <NoResult
            message1="선택한 등급의 혜택을 찾지 못했어요"
            message2="혜택 조건이 바뀌었을 수 있어요. 모든 등급의 조건을 확인해 주세요."
            buttonText="모든 등급 보기"
            onButtonClick={() => navigate(canonicalPath)}
          />
        </div>
      ) : null}
      {status === 'ready' && detail && selectedGroup && !selectedBenefit ? (
        <div className={styles.workspace}>
          <NoResult
            message1="선택한 등급의 혜택을 찾지 못했어요"
            message2="다른 등급이나 혜택 유형을 선택해 보세요."
            buttonText="다른 등급 선택"
            onButtonClick={() => handlePickerOpenChange(true)}
          />
          <PartnerMembershipPicker
            carrier={selectedGroup.carrier}
            grade={selectedGrade}
            carriers={availableCarriers}
            initialCarrier={pickerInitialCarrier ?? undefined}
            onApply={(carrier, grade) => changeMembership(carrier, grade)}
            open={isMembershipDialogOpen}
            onOpenChange={handlePickerOpenChange}
          />
        </div>
      ) : null}
      {status === 'ready' && detail && selectedGroup && selectedBenefit && presentationProps ? (
        <>
          <div className={styles.breadcrumbBand}>
            <nav aria-label="현재 위치" className={styles.breadcrumbs}>
              <Link to="/">발견하기</Link>
              <span aria-hidden="true">/</span>
              <Link to={benefitsListHref}>혜택찾기</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{detail.partnerName}</span>
            </nav>
          </div>
          <div className={styles.workspace}>
            <header className={styles.partnerHeader}>
              <div className={styles.partnerIdentity}>
                <div className={styles.partnerLogo}>
                  <SafeImage
                    src={detail.image}
                    alt={detail.partnerName + ' 로고'}
                    width={52}
                    height={52}
                    fallbackLabel={detail.partnerName}
                    className={styles.partnerLogoImage}
                  />
                </div>
                <h1 id="partner-name">{detail.partnerName}</h1>
                <PartnerMembershipPicker
                  carrier={selectedGroup.carrier}
                  grade={selectedGrade}
                  carriers={availableCarriers}
                  initialCarrier={pickerInitialCarrier ?? undefined}
                  onApply={(carrier, grade) => changeMembership(carrier, grade)}
                  open={isMembershipDialogOpen}
                  onOpenChange={handlePickerOpenChange}
                />
              </div>
            </header>
            <div className={styles.contentGrid}>
              <PartnerBenefitSummary {...presentationProps} />
              <PartnerBenefitTerms
                benefit={selectedBenefit}
                carrier={selectedGroup.carrier}
                grade={selectedGrade}
              />
              <PartnerBenefitComparison
                detail={allCarrierDetail}
                selectedCarrier={selectedGroup.carrier}
                selectedGrade={selectedGrade}
                selectedBenefit={selectedBenefit}
                onSelectCarrier={openComparisonPicker}
              />
            </div>
            <div className={styles.detailFooter}>
              <div className={styles.extraInfo}>
                <PartnerBenefitSource
                  benefit={selectedBenefit}
                  carrier={selectedGroup.carrier}
                  grade={selectedGrade}
                />
                {papaJohnsOrderGuides.length ? (
                  <details className={styles.extraDetails}>
                    <summary>통신사별 주문 경로</summary>
                    <section
                      className={orderGuideStyles.overview}
                      aria-labelledby="papa-order-routes"
                    >
                      <h2 id="papa-order-routes" className={orderGuideStyles.overviewHeading}>
                        통신사별 주문 경로
                      </h2>
                      <div className={orderGuideStyles.overviewGrid}>
                        {papaJohnsOrderGuides.map((guide) => (
                          <article key={guide.carrier} className={orderGuideStyles.carrierGuide}>
                            <h3 className={orderGuideStyles.carrierHeading}>
                              {getCarrierLabel(guide.carrier)}
                            </h3>
                            {guide.scope ? (
                              <p className={orderGuideStyles.scope}>원문 기준: {guide.scope}</p>
                            ) : null}
                            <p className={orderGuideStyles.routeSummary}>{guide.steps[0]}</p>
                            {guide.sourceUrl ? (
                              <a
                                className={orderGuideStyles.overviewSource}
                                href={guide.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                공식 안내 <TbExternalLink aria-hidden="true" />
                              </a>
                            ) : null}
                            {guide.steps.length > 1 ? (
                              <details className={orderGuideStyles.fullDetails}>
                                <summary>전체 주문 순서</summary>
                                <ol className={orderGuideStyles.fullSteps}>
                                  {guide.steps.map((step, index) => (
                                    <li
                                      key={`${index}-${step}`}
                                      className={orderGuideStyles.fullStep}
                                    >
                                      <span className={orderGuideStyles.number} aria-hidden="true">
                                        {index + 1}
                                      </span>
                                      {step}
                                    </li>
                                  ))}
                                </ol>
                              </details>
                            ) : null}
                          </article>
                        ))}
                      </div>
                    </section>
                  </details>
                ) : null}
                {papaJohnsSelectedGuide?.steps.length ? (
                  <details className={styles.extraDetails}>
                    <summary>주문 전 확인</summary>
                    {papaJohnsSelectedGuide.scope ? (
                      <p>원문 기준: {papaJohnsSelectedGuide.scope}</p>
                    ) : null}
                    <ol>
                      {papaJohnsSelectedGuide.steps.map((step, index) => (
                        <li key={`${index}-${step}`}>{step}</li>
                      ))}
                    </ol>
                    {papaJohnsSelectedGuide.sourceUrl ? (
                      <a href={papaJohnsSelectedGuide.sourceUrl} target="_blank" rel="noreferrer">
                        통신사 공식 안내 원문 <TbExternalLink aria-hidden="true" />
                      </a>
                    ) : null}
                  </details>
                ) : null}
                {hasKnownStores(detail.hasStores) ? (
                  <details className={styles.extraDetails}>
                    <summary>관련 매장</summary>
                    <section className={styles.relatedStores} aria-labelledby="related-stores">
                      <h2 id="related-stores">관련 매장</h2>
                      <p className={styles.relatedDescription}>
                        공개 매장 정보를 확인하고 가까운 매장을 찾아보세요.
                      </p>
                      {relatedStores.length > 0 ? (
                        <ul
                          className={styles.relatedStoreList}
                          aria-label={`${detail.partnerName} 매장 목록`}
                        >
                          {relatedStores.map((store) => (
                            <li key={store.storeId}>
                              <Link to={store.href} className={styles.relatedStoreLink}>
                                <span>{store.storeName}</span>
                                <span>{store.address}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <NearbyStoresButton
                        partner={{
                          partnerId: detail.partnerId,
                          partnerName: detail.partnerName,
                          image: detail.image,
                        }}
                        className={styles.storeButton}
                      >
                        <TbMapPin aria-hidden="true" /> 매장 찾기
                      </NearbyStoresButton>
                    </section>
                  </details>
                ) : null}
              </div>
              <PartnerBenefitActions
                favorite={selectedBenefit.isFavorite}
                favoriteDisabled={
                  !isAuthReady ||
                  (isLoggedIn && !isFavoriteStateReady) ||
                  pendingFavoriteId === selectedBenefit.benefitId
                }
                onFavorite={() => void toggleFavorite(selectedBenefit)}
                sharePath={sharePath}
              />
            </div>
          </div>
        </>
      ) : null}
      {!membershipOnly && status === 'ready' && detail && selectedGroup && selectedBenefit ? (
        <div className="workspace-container">
          <GoogleAdsense />
        </div>
      ) : null}
      <SiteFooter />
    </div>
  );
};

export default PartnerBenefitPage;
