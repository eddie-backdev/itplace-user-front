'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { TbChevronLeft, TbExternalLink, TbMapPin, TbX } from 'react-icons/tb';
import SafeImage from '@/components/SafeImage';
import MobileOfflineBoundary from '@/components/MobileOfflineBoundary';
import benefitDisplay from '@/content/benefit-display.json';
import { Link, useNavigate } from '@/lib/navigation';
import NearbyStoresButton from './NearbyStoresButton';
import BenefitConditions from './BenefitConditions';
import { PartnerBenefitActions, PartnerBenefitShare } from '@/screens/PartnerBenefitControls';
import { getPartnerTermRows, getProgramWindowTermRow, omitDuplicateBenefitNotice } from '@/screens/partnerTermRows';
import { getPartnerOfferRows } from '@/screens/partnerOfferRows';
import type { RootState } from '@/store';
import {
  addFavorite,
  getBenefitDetail,
  getPartnerBenefitDetail,
  getCarrierBenefitDisplayName,
  getMembershipOptionLabel,
  getSourceOptionLabel,
  removeFavorite,
  getVipPickOptionPresentation,
  partitionCarrierBenefitProgramItems,
  type CarrierBenefitDetail,
  type CarrierBenefitProgram,
  type PartnerBenefitDetailResponse,
  type PartnerBenefitItem,
} from '../apis/allBenefitsApi';
import { getPartnerOrderGuides } from '../apis/partnerOrderGuide.mjs';
import { getCarrierLabel, type CarrierCode } from '@/utils/membership';
import { getLoginHref } from '@/features/loginPage/utils/returnTo.mjs';
import { getPartnerBenefitPath } from '@/utils/partnerSeo';
import styles from './BenefitExplorerDetail.module.css';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import { getCategoryLabel } from '@/utils/referenceData';
import { hasKnownStores } from '../apis/benefitChannelFacts.mjs';
import { hasEligibleStructuredOffer, hasStructuredOffers } from '../apis/partnerBenefitModel';
import { getCanonicalBenefitOwner } from '../apis/benefitLinkResolution.mjs';
import { getOfficialBenefitPageUrl } from '../apis/officialBenefitPage.mjs';
import { useLoginConfirmation } from '@/hooks/useLoginConfirmation';

type RelatedStore = { storeId: number; storeName: string; address: string; href: string };
const EMPTY_GROUPS: PartnerBenefitDetailResponse['carrierGroups'] = [];

interface BenefitExplorerDetailProps {
  partner: PartnerBenefitItem;
  initialDetail?: PartnerBenefitDetailResponse | null;
  carrier?: CarrierCode;
  grade?: string;
  onFavoriteChange?: (benefitId: number, isFavorite: boolean) => void;
  pendingRemovalIds?: number[];
  onSetRemovalPending?: (id: number, pending: boolean) => void;
  onRequestLogin?: (href: string) => void;
  onClose?: () => void;
  initialRelatedStores?: RelatedStore[];
  initialBenefitId?: number;
  showUsageLink?: boolean;
}

const getBenefitIdFromHash = () => {
  if (typeof window === 'undefined') return null;
  const match = window.location.hash.match(/^#benefit-(\d+)$/);
  return match ? Number(match[1]) : null;
};

const isHttpUrl = (value?: string | null): value is string => {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

const rememberBenefit = (partnerId: number, benefitId: number | null, consumeLink = false) => {
  const state = { ...window.history.state, itplaceBenefitSelection: { partnerId, benefitId } };
  const url = consumeLink ? window.location.pathname + window.location.search : window.location.href;
  window.history.replaceState(state, '', url);
};

export default function BenefitExplorerDetail({
  partner,
  initialDetail = null,
  carrier,
  grade,
  onFavoriteChange,
  pendingRemovalIds = [],
  onSetRemovalPending,
  onRequestLogin,
  onClose,
  initialRelatedStores = [],
  initialBenefitId,
  showUsageLink = false,
}: BenefitExplorerDetailProps) {
  const { data: referenceData } = useReferenceData();
  const { requestLogin: requestLocalLogin, dialog: loginConfirmationDialog } = useLoginConfirmation();
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const isAuthRehydrated = useSelector((state: RootState) => state._persist.rehydrated);
  const validInitialDetail = initialDetail?.partnerId === partner.partnerId ? initialDetail : null;
  const [detail, setDetail] = useState<PartnerBenefitDetailResponse | null>(validInitialDetail);
  const [selectedCarrier, setSelectedCarrier] = useState<CarrierCode | null>(
    validInitialDetail?.carrierGroups.some((group) => group.carrier === carrier)
      ? carrier ?? null
      : (validInitialDetail?.carrierGroups[0]?.carrier ?? carrier ?? null)
  );
  const [selectedProgramCode, setSelectedProgramCode] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    validInitialDetail ? 'ready' : 'loading'
  );
  const [retryCount, setRetryCount] = useState(0);
  const [pendingFavoriteId, setPendingFavoriteId] = useState<number | null>(null);
  const [favoriteErrorId, setFavoriteErrorId] = useState<number | null>(null);
  const [favoriteStateReady, setFavoriteStateReady] = useState(false);
  const [selectedBenefitId, setSelectedBenefitId] = useState<number | null>(null);
  const requestId = useRef(0);
  const benefitDetailRequests = useRef(new Map<number, ReturnType<typeof getBenefitDetail>>());
  const currentPartnerId = useRef(partner.partnerId);
  currentPartnerId.current = partner.partnerId;
  const [hashRevision, setHashRevision] = useState(0);
  const navigate = useNavigate();
  const favoriteRequestId = useRef(0);
  const personalizationLoaded = useRef(false);
  const optionButtonRef = useRef<HTMLButtonElement | null>(null);
  const focusBenefitId = useRef<number | null>(null);
  const appliedInitialBenefitId = useRef<number | null>(null);

  const retry = useCallback(() => setRetryCount((count) => count + 1), []);

  useEffect(() => {
    if (status !== 'error') return;
    const retryWhenOnline = () => setRetryCount((count) => count + 1);
    window.addEventListener('online', retryWhenOnline);
    return () => window.removeEventListener('online', retryWhenOnline);
  }, [status]);

  useEffect(() => {
    if (!isAuthRehydrated) return;
    const hasCurrentDetail = detail?.partnerId === partner.partnerId;
    if (hasCurrentDetail && !isLoggedIn && !personalizationLoaded.current) {
      setFavoriteStateReady(true);
      setStatus('ready');
      return;
    }
    const currentRequestId = ++requestId.current;
    favoriteRequestId.current += 1;
    let cancelled = false;
    setFavoriteStateReady(false);
    setStatus(hasCurrentDetail ? 'ready' : 'loading');
    setPendingFavoriteId(null);
    setFavoriteErrorId(null);

    // Fetch every carrier group. A carrier-filtered request omits other groups and
    // makes carrier switching and cross-carrier benefit anchors incomplete.
    void getPartnerBenefitDetail(partner.partnerId).then(
      (response) => {
        if (cancelled || requestId.current !== currentRequestId) return;
        setDetail(response);
        setStatus('ready');
        setFavoriteStateReady(true);
        personalizationLoaded.current = true;
        setSelectedCarrier((selected) =>
          selected && response.carrierGroups.some((group) => group.carrier === selected)
            ? selected
            : response.carrierGroups.some((group) => group.carrier === carrier)
              ? carrier ?? null
              : (response.carrierGroups[0]?.carrier ?? null)
        );
      },
      () => {
        if (cancelled || requestId.current !== currentRequestId) return;
        setStatus('error');
      }
    );

    return () => {
      cancelled = true;
    };
    // detail intentionally omitted: the request only follows identity/auth changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carrier, isAuthRehydrated, isLoggedIn, partner.partnerId, retryCount]);

  useEffect(
    () => () => {
      requestId.current += 1;
      favoriteRequestId.current += 1;
    },
    []
  );

  const activeDetail = detail?.partnerId === partner.partnerId ? detail : null;
  const allGroups = activeDetail?.carrierGroups ?? EMPTY_GROUPS;
  const selectedGroup = allGroups.find((group) => group.carrier === selectedCarrier) ?? null;
  const selectedProgram = selectedGroup?.programs?.find((program) => program.code === selectedProgramCode)
    ?? selectedGroup?.programs?.[0]
    ?? null;
  const selectedProgramBenefitItems = selectedProgram
    ? partitionCarrierBenefitProgramItems(selectedProgram).benefitItems
    : null;
  const benefitAnchorOwners = useMemo(() => {
    const owners = new Map<number, string>();
    allGroups.forEach((group) => {
      group.benefits.forEach((benefit) => {
        const program = group.programs?.find((candidate) =>
          candidate.items.some((item) => item.benefitId === benefit.benefitId)
        );
        const owner = `${group.carrier}:${program?.code ?? (group.programs?.length ? 'unassigned' : 'legacy')}`;
        if (!owners.has(benefit.benefitId)) owners.set(benefit.benefitId, owner);
      });
    });
    return owners;
  }, [allGroups]);
  const orderGuides = useMemo(
    () => (activeDetail?.partnerId === 95 ? getPartnerOrderGuides(allGroups) : []),
    [allGroups, activeDetail?.partnerId]
  );
  const preferredBenefitIds = useMemo(() => {
    const previews = (partner.previews ?? []).filter((preview) => preview.carrier === selectedCarrier);
    const ranked = [...previews].sort((a, b) => {
      const aMatchesGrade = !grade || (hasStructuredOffers(a)
        ? hasEligibleStructuredOffer(a, selectedCarrier!, grade, referenceData)
        : a.tierBenefits.some((tier) => tier.isAll || tier.grade === grade));
      const bMatchesGrade = !grade || (hasStructuredOffers(b)
        ? hasEligibleStructuredOffer(b, selectedCarrier!, grade, referenceData)
        : b.tierBenefits.some((tier) => tier.isAll || tier.grade === grade));
      if (aMatchesGrade !== bMatchesGrade) return aMatchesGrade ? -1 : 1;
      const aHasContext = a.tierBenefits.some((tier) => tier.context?.trim());
      const bHasContext = b.tierBenefits.some((tier) => tier.context?.trim());
      return Number(bHasContext) - Number(aHasContext);
    });
    return ranked.map((preview) => preview.benefitId);
  }, [grade, partner.previews, referenceData, selectedCarrier]);
  const orderedBenefits = useMemo(() => {
    if (!selectedGroup) return [];
    const rank = new Map(preferredBenefitIds.map((id, index) => [id, index]));
    return [...selectedGroup.benefits].filter((benefit) =>
      !selectedProgramBenefitItems || selectedProgramBenefitItems.some((item) => item.benefitId === benefit.benefitId)
    ).sort(
      (a, b) => (rank.get(a.benefitId) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.benefitId) ?? Number.MAX_SAFE_INTEGER)
    );
  }, [preferredBenefitIds, selectedGroup, selectedProgramBenefitItems]);
  const selectedBenefit =
    orderedBenefits.find((benefit) => benefit.benefitId === selectedBenefitId) ??
    orderedBenefits[0] ?? null;
  useEffect(() => {
    if (focusBenefitId.current !== selectedBenefit?.benefitId) return;
    optionButtonRef.current?.focus({ preventScroll: true });
    focusBenefitId.current = null;
  }, [selectedBenefit?.benefitId]);
  const optionLabels = orderedBenefits.map((benefit) => (
    getMembershipOptionLabel(benefit) || getSourceOptionLabel(benefit) || benefit.sourceBenefitName?.trim() || '혜택'
  ));
  const vipPickPresentation = getVipPickOptionPresentation(selectedProgram?.code, orderedBenefits);
  const optionNames = vipPickPresentation?.control === 'segments'
    ? vipPickPresentation.labels
    : optionLabels.map((label, index) => {
    if (optionLabels.indexOf(label) === optionLabels.lastIndexOf(label)) return label;
    const name = orderedBenefits[index].sourceBenefitName?.trim();
    if (name && orderedBenefits.filter((item) => item.sourceBenefitName?.trim() === name).length === 1) {
      return name.includes(label) ? name : `${label} · ${name}`;
    }
    return `${label} ${index + 1}`;
  });

  const selectLinkedBenefit = useCallback(() => {
    if (showUsageLink) return;
    if (!detail || detail.partnerId !== partner.partnerId) return;
    const linkedId = getBenefitIdFromHash();
    const saved = window.history.state?.itplaceBenefitSelection;
    const id = linkedId ?? (saved?.partnerId === partner.partnerId ? saved.benefitId : null);
    if (id == null) return;
    const group = detail.carrierGroups.find((candidate) =>
      candidate.benefits.some((benefit) => benefit.benefitId === id)
    );
    if (!group) return;
    setSelectedCarrier(group.carrier);
    const linkedProgram = group.programs?.find((program) => program.items.some((item) => item.benefitId === id));
    setSelectedProgramCode(linkedProgram?.code ?? null);
    setSelectedBenefitId(id);
    if (linkedId !== null) rememberBenefit(partner.partnerId, id, true);
  }, [detail, partner.partnerId, showUsageLink]);

  useEffect(() => {
    if (initialBenefitId == null || appliedInitialBenefitId.current === initialBenefitId
        || !detail || detail.partnerId !== partner.partnerId) return;
    const matchingGroups = detail.carrierGroups.filter((candidate) =>
      candidate.benefits.some((benefit) => benefit.benefitId === initialBenefitId)
    );
    const group = matchingGroups.find((candidate) => candidate.carrier === carrier) ?? matchingGroups[0];
    if (!group) return;
    appliedInitialBenefitId.current = initialBenefitId;
    setSelectedCarrier(group.carrier);
    const program = group.programs?.find((candidate) =>
      candidate.items.some((item) => item.benefitId === initialBenefitId)
    );
    setSelectedProgramCode(program?.code ?? null);
    setSelectedBenefitId(initialBenefitId);
  }, [carrier, detail, initialBenefitId, partner.partnerId]);

  useEffect(() => {
    if (showUsageLink) return;
    const linkedId = getBenefitIdFromHash();
    if (linkedId === null || !detail || detail.partnerId !== partner.partnerId) return;
    const loadedBenefitIds = new Set(detail.carrierGroups.flatMap((group) =>
      group.benefits.map((benefit) => benefit.benefitId)
    ));
    if (loadedBenefitIds.has(linkedId)) return;
    let cancelled = false;
    let request = benefitDetailRequests.current.get(linkedId);
    if (!request) {
      request = getBenefitDetail(linkedId);
      benefitDetailRequests.current.set(linkedId, request);
    }

    void request.then((benefit) => {
      if (cancelled || currentPartnerId.current !== partner.partnerId
          || getBenefitIdFromHash() !== linkedId) return;
      const ownerId = getCanonicalBenefitOwner({
        benefitId: linkedId,
        currentPartnerId: partner.partnerId,
        loadedBenefitIds,
        detail: benefit,
      });
      if (ownerId === null) return;
      navigate(`/benefits?partner=${ownerId}#benefit-${linkedId}`, { replace: true });
    }).catch(() => {
      if (benefitDetailRequests.current.get(linkedId) === request) {
        benefitDetailRequests.current.delete(linkedId);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [detail, hashRevision, navigate, partner.partnerId, showUsageLink]);

  useEffect(() => {
    if (showUsageLink) return;
    selectLinkedBenefit();
    const handleLocationChange = () => setHashRevision((revision) => revision + 1);
    window.addEventListener('hashchange', selectLinkedBenefit);
    window.addEventListener('popstate', selectLinkedBenefit);
    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('hashchange', selectLinkedBenefit);
      window.removeEventListener('popstate', selectLinkedBenefit);
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, [selectLinkedBenefit, showUsageLink]);

  const rememberSelection = (benefitId: number | null) => {
    if (!showUsageLink) rememberBenefit(partner.partnerId, benefitId);
  };

  const toggleFavorite = async (benefit: CarrierBenefitDetail) => {
    if (pendingFavoriteId !== null) return;
    const isPendingRemoval = pendingRemovalIds.includes(benefit.benefitId);
    if (showUsageLink && onSetRemovalPending && (benefit.isFavorite || isPendingRemoval)) {
      onSetRemovalPending(benefit.benefitId, !isPendingRemoval);
      return;
    }
    if (!isAuthRehydrated || !isLoggedIn) {
      const returnTo = `${getPartnerBenefitPath(partner.partnerId)}#benefit-${benefit.benefitId}`;
      const loginHref = getLoginHref(returnTo);
      if (onRequestLogin) onRequestLogin(loginHref);
      else requestLocalLogin(loginHref, (href) => navigate(href));
      return;
    }

    const currentFavoriteRequestId = ++favoriteRequestId.current;
    setPendingFavoriteId(benefit.benefitId);
    setFavoriteErrorId(null);
    try {
      if (benefit.isFavorite) await removeFavorite(benefit.benefitId);
      else await addFavorite(benefit.benefitId);
      if (favoriteRequestId.current !== currentFavoriteRequestId) return;
      const isFavorite = !benefit.isFavorite;
      onFavoriteChange?.(benefit.benefitId, isFavorite);
      setDetail((current) => current ? {
        ...current,
        carrierGroups: current.carrierGroups.map((group) => ({
          ...group,
          benefits: group.benefits.map((item) => item.benefitId === benefit.benefitId
            ? { ...item, isFavorite, favoriteCount: Math.max(0, item.favoriteCount + (benefit.isFavorite ? -1 : 1)) }
            : item),
        })),
      } : current);
    } catch {
      if (favoriteRequestId.current === currentFavoriteRequestId) setFavoriteErrorId(benefit.benefitId);
    } finally {
      if (favoriteRequestId.current === currentFavoriteRequestId) setPendingFavoriteId(null);
    }
  };

  const changeCarrier = (nextCarrier: CarrierCode) => {
    if (nextCarrier === selectedCarrier) return;
    setSelectedCarrier(nextCarrier);
    const nextGroup = allGroups.find((group) => group.carrier === nextCarrier);
    const nextProgram = nextGroup?.programs?.[0] ?? null;
    setSelectedProgramCode(nextProgram?.code ?? null);
    const programBenefitIds = nextProgram ? new Set(nextProgram.items.map((item) => item.benefitId)) : null;
    const nextBenefits = (nextGroup?.benefits ?? []).filter((benefit) =>
      !programBenefitIds || programBenefitIds.has(benefit.benefitId)
    );
    const nextBenefitId = nextBenefits[0]?.benefitId ?? null;
    setSelectedBenefitId(nextBenefitId);
    rememberSelection(nextBenefitId);
  };

  const selectBenefit = (benefit: CarrierBenefitDetail) => {
    focusBenefitId.current = benefit.benefitId === selectedBenefit?.benefitId ? null : benefit.benefitId;
    setSelectedBenefitId(benefit.benefitId);
    rememberSelection(benefit.benefitId);
  };

  const renderBenefit = (
    benefit: CarrierBenefitDetail,
    benefitCarrier: CarrierCode,
    hasOptions: boolean,
    program: CarrierBenefitProgram | null,
    isActiveProgram: boolean,
    selectedBenefitIdForProgram: number | null,
    ownsAnchor: boolean
  ) => {
    const officialUrl = getOfficialBenefitPageUrl({
      sourceUrl: benefit.sourceUrl,
      url: benefit.url,
      carrier: benefitCarrier,
      programCode: program?.code,
    }) ?? benefitDisplay.carrierSources[benefitCarrier].url;
    const benefitPageUrl = isHttpUrl(benefit.url) && benefit.url !== officialUrl ? benefit.url : null;
    const offerKeys = program?.items.find((item) => item.benefitId === benefit.benefitId)?.offerKeys;
    const offerRows = getPartnerOfferRows(benefit, benefitCarrier, referenceData, offerKeys, grade);
    const baseTermRows = getPartnerTermRows(benefit, benefitCarrier, referenceData, offerRows, offerKeys);
    const programWindowRow = program?.code === 'SKT_T_DAY'
      ? getProgramWindowTermRow(benefit.conditions, '행사 기간')
      : program?.code === 'SKT_VIP_PICK'
        ? getProgramWindowTermRow(benefit.conditions, '프로그램 안내 기간')
        : null;
    const termRows = programWindowRow ? [programWindowRow, ...baseTermRows] : baseTermRows;
    const rawLimit = benefit.benefitLimit?.trim() ?? '';
    const scopedProgram = program?.items.find((item) => item.benefitId === benefit.benefitId);
    const isOfferScoped = Boolean(scopedProgram?.offerKeys.length);
    const name = getCarrierBenefitDisplayName(benefit);
    const displayedTermRows = omitDuplicateBenefitNotice(termRows, name);
    const legacyLimit = !isOfferScoped && rawLimit.length <= 100 && rawLimit
      && !['제한없음', '이용 방법에서 횟수·한도 확인', '횟수·제외 조건은 상세 확인'].includes(rawLimit)
      && !termRows.some((row) => row.value.includes(rawLimit)) ? rawLimit : '';
    const termGroups = new Map<string, typeof termRows>();
    for (const row of displayedTermRows) {
      if (row.supplementary) continue;
      const group = termGroups.get(row.scope);
      if (group) group.push(row);
      else termGroups.set(row.scope, [row]);
    }
    const firstBasis = offerRows[0]?.basis;
    const sharedBasis = firstBasis && offerRows.every((row) => row.basis === firstBasis) ? firstBasis : '';
    const partnerName = activeDetail?.partnerName ?? partner.partnerName;
    const repeatedProgramLabels = new Set(
      program ? [program.label, `${partnerName}${program.label}`].map((value) => value.toLocaleLowerCase().replace(/[\s·•.]/gu, '')) : []
    );
    const isProgramLabel = (value?: string | null) =>
      Boolean(value && repeatedProgramLabels.has(value.toLocaleLowerCase().replace(/[\s·•.]/gu, '')));
    const articleId = `benefit-${benefit.benefitId}`;

    return (
      <article
        className={styles.benefit}
        id={ownsAnchor ? articleId : undefined}
        key={`${benefitCarrier}-${program?.code ?? 'legacy'}-${benefit.benefitId}`}
        aria-label={name}
        hidden={benefitCarrier !== selectedCarrier || !isActiveProgram || benefit.benefitId !== selectedBenefitIdForProgram}
      >
        {benefit.description?.trim() ? <p className={styles.description}>{benefit.description}</p> : null}

        <section className={styles.offerSection} aria-label={`${name} 제공 내용`}>
          <div className={styles.offerHeader}>
            <h4 className={styles.offerHeading}>혜택</h4>
            {hasOptions && isActiveProgram && benefit.benefitId === selectedBenefitIdForProgram ? (
              vipPickPresentation?.control === 'select' ? (
                <select
                  className={styles.optionSelect}
                  aria-label={`${selectedProgram?.label ?? '캠페인'} 선택`}
                  value={selectedBenefit.benefitId}
                  onChange={(event) => {
                    const option = orderedBenefits.find((item) => item.benefitId === Number(event.currentTarget.value));
                    if (option) selectBenefit(option);
                  }}
                >
                  {orderedBenefits.map((option) => (
                    <option key={option.benefitId} value={option.benefitId}>{getCarrierBenefitDisplayName(option)}</option>
                  ))}
                </select>
              ) : (
                <nav className={`${styles.optionPicker} ${vipPickPresentation?.control === 'segments' ? styles.optionPickerEqual : ''}`} aria-label={vipPickPresentation?.control === 'segments' ? 'VIP PICK 혜택 유형 선택' : '혜택 유형 선택'}>
                {orderedBenefits.map((option, index) => (
                  <button
                    key={option.benefitId}
                    ref={option.benefitId === selectedBenefit.benefitId ? optionButtonRef : undefined}
                    type="button"
                    className={styles.optionButton}
                    aria-pressed={selectedBenefit.benefitId === option.benefitId}
                    aria-controls={`benefit-${option.benefitId}`}
                    onClick={() => selectBenefit(option)}
                  >{optionNames[index]}</button>
                ))}
              </nav>
              )
            ) : null}
          </div>
          <div className={`${styles.offerCard} ${styles.offerCardList}`}>
            {sharedBasis ? <p className={styles.offerBasis}>{sharedBasis}</p> : null}
            <ul className={styles.offerList}>
              {offerRows.map((row) => {
                const showLabel = row.campaign || row.label !== name;
                const scope = [...row.grades, !sharedBasis && row.basis].filter(Boolean).join(' · ');
                return (
                  <li className={`${styles.offerRow} ${styles.offerItem}`} key={row.key}>
                    <div className={styles.offerText}>
                      {showLabel ? <span className={styles.offerLabel}>{row.label}</span> : null}
                      {row.grades.length ? <span className={styles.gradeLabel}>적용 등급</span> : null}
                      {scope ? <span className={styles.offerScope}>{scope}</span> : null}
                      {row.grades.length ? <span className={styles.mobileGradeScope}>{row.grades.join(', ')}</span> : null}
                      {!row.campaign && row.detailNote ? (
                        <span className={styles.offerQualifier}>{row.detailNote}</span>
                      ) : null}
                    </div>
                    {row.kind === 'other' ? (
                      <span className={styles.offerNote}>{row.value}</span>
                    ) : (
                      <strong className={styles.offerValue}><span className={styles.mobileOfferBasis}>{sharedBasis || ''}</span>{row.value} <small>{row.verb}</small></strong>
                    )}
                    {row.campaign && row.detailNote ? <span className={styles.offerNote}>{row.detailNote}</span> : null}
                    {(termGroups.size || row.sourceFacts.some((fact) => fact.sourceText?.trim())) ? (
                      <details className={styles.offerDetails}>
                        <summary>상세 조건 보기</summary>
                        <div className={styles.offerDetailsBody}>
                          {[...termGroups].flatMap(([termScope, rows]) => rows
                            .filter((term) => !['혜택', '혜택 안내', '적용 등급'].includes(term.label))
                            .map((term) => <p key={`${termScope}-${term.label}-${term.value}`}><strong>{term.label}</strong>{term.value}</p>))}
                          {termRows.filter((term) => term.supplementary && !['혜택', '혜택 안내', '적용 등급'].includes(term.label)).map((term) => (
                            <p key={`supplementary-${term.scope}-${term.label}-${term.value}`}><strong>{term.label}</strong>{term.value}</p>
                          ))}
                          {legacyLimit ? <p><strong>이용 한도·예외</strong>{legacyLimit}</p> : null}
                          {[...new Set(row.sourceFacts.map((fact) => fact.sourceText?.trim()).filter(Boolean))].map((text) => (
                            <p key={text}>{text}</p>
                          ))}
                        </div>
                      </details>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section className={styles.terms} aria-label={`${name} 이용 조건`}>
          <h4>이용 조건</h4>
          {!termGroups.size && !legacyLimit ? (
            <p className={styles.description}>적용 조건은 제휴사 안내를 확인해 주세요.</p>
          ) : null}
          {[...termGroups].map(([scope, rows]) => {
            const visibleScope = scope.split(' · ').filter((label) => !isProgramLabel(label)).join(' · ');
            return (
              <div className={styles.termGroup} key={scope || 'common'}>
                {(visibleScope || termGroups.size > 1) ? <h5 className={styles.termScope}>{visibleScope || '공통 조건'}</h5> : null}
                <dl className={styles.factList}>
                  {rows.map((row, index) => (
                    <div className={styles.factRow} key={`${row.label}|${row.value}|${index}`}>
                      <dt>{row.label}</dt><dd>{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            );
          })}
          {legacyLimit ? (
            <dl className={styles.factList}>
              <div className={styles.factRow}><dt>이용 한도·예외</dt><dd>{legacyLimit}</dd></div>
            </dl>
          ) : null}
        </section>

        {benefitPageUrl ? (
          <a className={styles.benefitPageLink} href={benefitPageUrl} target="_blank" rel="noreferrer">
            혜택 페이지 <TbExternalLink aria-hidden="true" />
          </a>
        ) : null}

        <BenefitConditions
          conditions={isOfferScoped && benefit.conditions ? {
            ...benefit.conditions,
            offers: benefit.conditions.offers?.filter((offer) => scopedProgram?.offerKeys.includes(offer.key)),
          } : benefit.conditions}
          sourceUrl={officialUrl}
          sourceCapturedAt={benefit.sourceCapturedAt}
          showAllOffers
          singleSourceDetails
          hideRawDetails
          className={styles.conditionFacts}
        />

        {favoriteErrorId === benefit.benefitId ? (
          <p className={styles.errorMessage} role="alert">관심 혜택을 변경하지 못했습니다. 다시 시도해 주세요.</p>
        ) : null}

        <div className={styles.actions}>
          {hasKnownStores(activeDetail?.hasStores) ? (
            <NearbyStoresButton
              partner={{ partnerId: partner.partnerId, partnerName: activeDetail?.partnerName ?? partner.partnerName, image: activeDetail?.image ?? partner.image }}
              className={`${styles.primaryAction} ${styles.inlineNearby}`}
            >
              <TbMapPin aria-hidden="true" /> 주변 매장 찾기
            </NearbyStoresButton>
          ) : null}
        </div>
      </article>
    );
  };

  const renderProgramPanel = (
    group: PartnerBenefitDetailResponse['carrierGroups'][number],
    program: CarrierBenefitProgram | null,
    hasProgramTabs: boolean
  ) => {
    const programItems = program ? partitionCarrierBenefitProgramItems(program) : null;
    const benefitIds = programItems ? new Set(programItems.benefitItems.map((item) => item.benefitId)) : null;
    const benefits = group.benefits.filter((benefit) => !benefitIds || benefitIds.has(benefit.benefitId));
    const isActiveProgram = group.carrier === selectedCarrier && (!program || program.code === selectedProgram?.code);
    const anchorOwner = `${group.carrier}:${program?.code ?? (group.programs?.length ? 'unassigned' : 'legacy')}`;
    const panelId = hasProgramTabs ? `program-panel-${group.carrier}-${program?.code}` : undefined;
    const labelledBy = hasProgramTabs ? `program-tab-${group.carrier}-${program?.code}` : undefined;
    const activeBenefitId = isActiveProgram
      ? selectedBenefit?.benefitId ?? benefits[0]?.benefitId ?? null
      : benefits[0]?.benefitId ?? null;
    const guides = orderGuides.filter((guide) => guide.carrier === group.carrier);
    const guidanceDetails = programItems?.guidanceItems.flatMap((item) => {
      const benefit = group.benefits.find((candidate) => candidate.benefitId === item.benefitId);
      if (!benefit) return [];
      const offerRows = getPartnerOfferRows(benefit, group.carrier, referenceData, item.offerKeys, grade);
      const termRows = getPartnerTermRows(benefit, group.carrier, referenceData, offerRows, item.offerKeys)
        .filter((row) => !row.supplementary);
      const officialUrl = getOfficialBenefitPageUrl({
        sourceUrl: benefit.sourceUrl,
        url: benefit.url,
        carrier: group.carrier,
        programCode: program?.code,
      }) ?? benefitDisplay.carrierSources[group.carrier].url;
      return offerRows.length || termRows.length ? [{ offerRows, termRows, officialUrl, sourceCapturedAt: benefit.sourceCapturedAt, conditions: benefit.conditions }] : [];
    }) ?? [];

    return (
      <div
        key={`${group.carrier}-${program?.code ?? 'legacy'}`}
        className={`${styles.benefits} ${program ? styles.programPanel : ''}`}
        id={panelId}
        role={hasProgramTabs ? 'tabpanel' : undefined}
        aria-labelledby={labelledBy}
        tabIndex={hasProgramTabs ? 0 : undefined}
        hidden={hasProgramTabs && !isActiveProgram}
      >
        {program ? (
          <h3 className={styles.programHeading}>
            {program.label}{program.status === 'UPCOMING' ? ' · 예정' : ''}
          </h3>
        ) : null}
        {benefits.length ? benefits.map((benefit) =>
          renderBenefit(
            benefit,
            group.carrier,
            benefits.length > 1,
            program,
            isActiveProgram,
            activeBenefitId,
            benefitAnchorOwners.get(benefit.benefitId) === anchorOwner
          )
        ) : (
          <p className={styles.message}>이 통신사에서 제공하는 혜택이 없습니다.</p>
        )}
        {guides.length && (!group.programs?.length || program === group.programs[0]) ? (
          <details className={styles.orderGuides}>
            <summary>파파존스 주문 경로 안내</summary>
            <div className={styles.guideList}>
              {guides.map((guide) => (
                <section className={styles.guide} key={guide.carrier}>
                  <h3>{getCarrierLabel(guide.carrier)} 주문 방법</h3>
                  {guide.scope ? <p className={styles.guideScope}>{guide.scope}</p> : null}
                  <ol>{guide.steps.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}</ol>
                  <a href={getOfficialBenefitPageUrl({ sourceUrl: guide.sourceUrl, carrier: guide.carrier }) ?? benefitDisplay.carrierSources[guide.carrier].url} target="_blank" rel="noreferrer">통신사 공식 안내 <TbExternalLink aria-hidden="true" /></a>
                </section>
              ))}
            </div>
          </details>
        ) : null}
        {program && guidanceDetails.length ? (
          <section className={styles.programGuidance} aria-label={`${program.label} 이용 안내`}>
            <h3>공통 이용 안내</h3>
            {guidanceDetails.map(({ offerRows, termRows, officialUrl, sourceCapturedAt, conditions }, index) => (
              <div className={styles.programGuidanceContent} key={`${program.code}-${index}`}>
                <ul className={styles.offerList}>
                  {offerRows.map((row) => (
                    <li className={styles.offerRow} key={row.key}>
                      <div className={styles.offerText}>
                        {row.label ? <span className={styles.offerLabel}>{row.label}</span> : null}
                        {[...row.grades, row.basis].filter(Boolean).join(' · ') ? <span className={styles.offerScope}>{[...row.grades, row.basis].filter(Boolean).join(' · ')}</span> : null}
                        {row.detailNote ? <span className={styles.offerQualifier}>{row.detailNote}</span> : null}
                      </div>
                      {row.kind === 'other' ? <span className={styles.offerNote}>{row.value}</span> : <strong className={styles.offerValue}>{row.value} <small>{row.verb}</small></strong>}
                    </li>
                  ))}
                </ul>
                {termRows.length ? (
                  <dl className={styles.factList}>
                    {termRows.map((row, rowIndex) => (
                      <div className={styles.factRow} key={`${row.label}-${rowIndex}`}><dt>{row.label}</dt><dd>{row.value}</dd></div>
                    ))}
                  </dl>
                ) : null}
                <BenefitConditions
                  conditions={conditions}
                  sourceUrl={officialUrl}
                  sourceCapturedAt={sourceCapturedAt}
                  showAllOffers
                  singleSourceDetails
                  hideRawDetails
                />
              </div>
            ))}
          </section>
        ) : null}
      </div>
    );
  };

  const sharePath = selectedBenefit ? `${getPartnerBenefitPath(partner.partnerId)}#benefit-${selectedBenefit.benefitId}` : getPartnerBenefitPath(partner.partnerId);

  return (
    <div className={styles.drawerShell}>
      {!onRequestLogin ? loginConfirmationDialog : null}
      {onClose ? (
        <button type="button" className={styles.closeButton} onClick={onClose} aria-label="혜택 상세 닫기">
          <TbX className={styles.desktopCloseIcon} aria-hidden="true" />
          <TbChevronLeft className={styles.mobileBackIcon} aria-hidden="true" />
          <span className={styles.mobileDetailTitle}>혜택 상세</span>
        </button>
      ) : null}
      <MobileOfflineBoundary description="인터넷에 연결되면 혜택 정보를 다시 보여드릴게요.">
      <aside className={`${styles.panel} ${status === 'loading' && !activeDetail ? styles.initialLoading : ''}`} aria-labelledby="benefit-explorer-heading">
      <header className={styles.panelHeader}>
        <div className={styles.headerIdentity}>
          <SafeImage
            src={activeDetail?.image ?? partner.image}
            alt=""
            fallbackLabel={activeDetail?.partnerName ?? partner.partnerName}
            width={44} height={44} className={styles.headerLogo} fallbackClassName={styles.headerLogoFallback}
          />
          <div className={styles.headerText}>
            <div className={styles.partnerNameRow}>
              <h1 id="benefit-explorer-heading" tabIndex={-1}>{activeDetail?.partnerName ?? partner.partnerName}</h1>
              <PartnerBenefitShare sharePath={sharePath} />
            </div>
            {(activeDetail?.category ?? partner.category) ? <p>{getCategoryLabel(activeDetail?.category ?? partner.category, referenceData)}</p> : null}
          </div>
        </div>
        {activeDetail && allGroups.length > 1 ? (
          <nav className={styles.carrierPicker} aria-label="통신사별 혜택 선택">
            {allGroups.map((group) => (
              <button
                key={group.carrier}
                type="button"
                aria-pressed={selectedCarrier === group.carrier}
                className={`${styles.carrierButton} ${selectedCarrier === group.carrier ? styles.carrierButtonActive : ''}`}
                onClick={() => changeCarrier(group.carrier)}
              >{getCarrierLabel(group.carrier)}</button>
            ))}
          </nav>
        ) : null}
        {activeDetail && allGroups.length === 1 ? (
          <span className={styles.carrierFixed}>{getCarrierLabel(allGroups[0].carrier)}</span>
        ) : null}
      </header>

      {status === 'loading' && !activeDetail ? (
        <>
          <p className={styles.message} role="status">혜택 정보를 불러오는 중입니다.</p>
          <div className={styles.mobileLoading} role="status" aria-label="혜택 정보를 불러오는 중"><span /></div>
        </>
      ) : status === 'error' && !activeDetail ? (
        <div className={styles.messageBlock} role="alert">
          <p>혜택 정보를 불러오지 못했습니다.</p>
          <button className={styles.textButton} type="button" onClick={retry}>다시 시도</button>
        </div>
      ) : activeDetail && allGroups.length === 0 ? (
        <div className={styles.messageBlock}><p>현재 이용할 수 있는 혜택이 없습니다.</p></div>
      ) : activeDetail ? (
        <>
          {status === 'error' ? (
            <div className={styles.staleMessage} role="status">
              <span>최신 관심 상태를 불러오지 못해 이전 내용을 표시하고 있습니다.</span>
              <button type="button" className={styles.textButton} onClick={retry}>다시 시도</button>
            </div>
          ) : null}

          {allGroups.map((group) => (
            <section
              key={group.carrier}
              className={styles.carrierContent}
              hidden={group.carrier !== selectedCarrier}
              aria-label={getCarrierLabel(group.carrier)}
            >
              <noscript><h2 className={styles.groupTitle}>{getCarrierLabel(group.carrier)}</h2></noscript>
              {group.programs && group.programs.length > 1 ? (
                <div className={styles.programPicker} role="tablist" aria-label={`${getCarrierLabel(group.carrier)} 혜택 프로그램`}>
                  {group.programs.map((program) => {
                    const isSelected = selectedCarrier === group.carrier
                      ? selectedProgram?.code === program.code
                      : group.programs?.[0]?.code === program.code;
                    const tabId = `program-tab-${group.carrier}-${program.code}`;
                    const panelId = `program-panel-${group.carrier}-${program.code}`;
                    return (
                      <button
                        key={program.code}
                        id={tabId}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        aria-controls={panelId}
                        tabIndex={isSelected ? 0 : -1}
                        className={`${styles.programButton} ${isSelected ? styles.programButtonActive : ''}`}
                        onClick={() => {
                          if (selectedCarrier !== group.carrier) changeCarrier(group.carrier);
                          setSelectedProgramCode(program.code);
                          const { benefitItems } = partitionCarrierBenefitProgramItems(program);
                          const nextIds = new Set(benefitItems.map((item) => item.benefitId));
                          const nextBenefit = group.benefits.find((benefit) => nextIds.has(benefit.benefitId));
                          setSelectedBenefitId(nextBenefit?.benefitId ?? null);
                          rememberSelection(nextBenefit?.benefitId ?? null);
                        }}
                        onKeyDown={(event) => {
                          const tabs = [...(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])];
                          const index = tabs.indexOf(event.currentTarget);
                          const nextIndex = event.key === 'ArrowRight' ? (index + 1) % tabs.length
                            : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length
                              : -1;
                          if (nextIndex >= 0) {
                            event.preventDefault();
                            tabs[nextIndex].focus();
                            tabs[nextIndex].click();
                          }
                        }}
                      >
                        <span>{program.label}</span>
                        {program.status === 'UPCOMING' ? <span className={styles.programStatus}>예정</span> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
              {(group.programs?.length ? group.programs : [null]).map((program) =>
                renderProgramPanel(group, program, Boolean(group.programs && group.programs.length > 1))
              )}
            </section>
          ))}

          {initialRelatedStores.length && hasKnownStores(activeDetail.hasStores) ? (
            <section className={styles.relatedStores} aria-labelledby="benefit-related-stores-heading">
              <h3 id="benefit-related-stores-heading">주변 제휴 매장</h3>
              <ul>
                {initialRelatedStores.map((store) => (
                  <li key={store.storeId}><Link to={store.href}><strong>{store.storeName}</strong><span>{store.address}</span></Link></li>
                ))}
              </ul>
            </section>
          ) : null}

          {selectedBenefit ? (
            <footer className={styles.panelFooter}>
              <PartnerBenefitActions
                favorite={selectedBenefit.isFavorite && !pendingRemovalIds.includes(selectedBenefit.benefitId)}
                favoriteDisabled={!isAuthRehydrated || !favoriteStateReady || pendingFavoriteId !== null}
                onFavorite={() => void toggleFavorite(selectedBenefit)}
                sharePath={sharePath}
              />
              <NearbyStoresButton
                partner={{ partnerId: partner.partnerId, partnerName: activeDetail.partnerName ?? partner.partnerName, image: activeDetail.image ?? partner.image }}
                className={`${styles.primaryAction} ${styles.footerNearby} ${hasKnownStores(activeDetail.hasStores) ? '' : styles.unknownNearby}`}
              >
                <TbMapPin aria-hidden="true" /> 주변 매장 찾기
              </NearbyStoresButton>
              {showUsageLink ? <Link className={styles.textButton} to={`/mypage/activity?benefitId=${selectedBenefit.benefitId}`}>사용 기록 남기기</Link> : null}
            </footer>
          ) : null}
        </>
      ) : null}
      </aside>
      </MobileOfflineBoundary>
    </div>
  );
}
