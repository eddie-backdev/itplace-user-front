'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { TbExternalLink, TbMapPin } from 'react-icons/tb';
import SafeImage from '@/components/SafeImage';
import { Link } from '@/lib/navigation';
import NearbyStoresButton from './NearbyStoresButton';
import BenefitConditions from './BenefitConditions';
import { PartnerBenefitActions } from '@/screens/PartnerBenefitControls';
import { getPartnerTermRows } from '@/screens/partnerTermRows';
import { getPartnerOfferRows } from '@/screens/partnerOfferRows';
import type { RootState } from '@/store';
import {
  addFavorite,
  getPartnerBenefitDetail,
  getCarrierBenefitDisplayName,
  getMembershipOptionLabel,
  getSourceOptionLabel,
  removeFavorite,
  type CarrierBenefitDetail,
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

type RelatedStore = { storeId: number; storeName: string; address: string; href: string };
const EMPTY_GROUPS: PartnerBenefitDetailResponse['carrierGroups'] = [];

interface BenefitExplorerDetailProps {
  partner: PartnerBenefitItem;
  initialDetail?: PartnerBenefitDetailResponse | null;
  carrier?: CarrierCode;
  grade?: string;
  onFavoriteChange?: (benefitId: number, isFavorite: boolean) => void;
  onClose?: () => void;
  initialRelatedStores?: RelatedStore[];
}

const validHttpUrl = (value?: string | null) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

const getBenefitIdFromHash = () => {
  if (typeof window === 'undefined') return null;
  const match = window.location.hash.match(/^#benefit-(\d+)$/);
  return match ? Number(match[1]) : null;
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
  onClose,
  initialRelatedStores = [],
}: BenefitExplorerDetailProps) {
  const { data: referenceData } = useReferenceData();
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const isAuthRehydrated = useSelector((state: RootState) => state._persist.rehydrated);
  const validInitialDetail = initialDetail?.partnerId === partner.partnerId ? initialDetail : null;
  const [detail, setDetail] = useState<PartnerBenefitDetailResponse | null>(validInitialDetail);
  const [selectedCarrier, setSelectedCarrier] = useState<CarrierCode | null>(
    validInitialDetail?.carrierGroups.some((group) => group.carrier === carrier)
      ? carrier ?? null
      : (validInitialDetail?.carrierGroups[0]?.carrier ?? carrier ?? null)
  );
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    validInitialDetail ? 'ready' : 'loading'
  );
  const [retryCount, setRetryCount] = useState(0);
  const [pendingFavoriteId, setPendingFavoriteId] = useState<number | null>(null);
  const [favoriteErrorId, setFavoriteErrorId] = useState<number | null>(null);
  const [favoriteStateReady, setFavoriteStateReady] = useState(false);
  const [selectedBenefitId, setSelectedBenefitId] = useState<number | null>(null);
  const requestId = useRef(0);
  const favoriteRequestId = useRef(0);
  const personalizationLoaded = useRef(false);
  const optionButtonRef = useRef<HTMLButtonElement | null>(null);
  const focusBenefitId = useRef<number | null>(null);

  const retry = useCallback(() => setRetryCount((count) => count + 1), []);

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
    return [...selectedGroup.benefits].sort(
      (a, b) => (rank.get(a.benefitId) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.benefitId) ?? Number.MAX_SAFE_INTEGER)
    );
  }, [preferredBenefitIds, selectedGroup]);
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
  const optionNames = optionLabels.map((label, index) => {
    if (optionLabels.indexOf(label) === optionLabels.lastIndexOf(label)) return label;
    const name = orderedBenefits[index].sourceBenefitName?.trim();
    if (name && orderedBenefits.filter((item) => item.sourceBenefitName?.trim() === name).length === 1) {
      return name.includes(label) ? name : `${label} · ${name}`;
    }
    return `${label} ${index + 1}`;
  });

  const selectLinkedBenefit = useCallback(() => {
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
    setSelectedBenefitId(id);
    if (linkedId !== null) rememberBenefit(partner.partnerId, id, true);
  }, [detail, partner.partnerId]);

  useEffect(() => {
    selectLinkedBenefit();
    window.addEventListener('hashchange', selectLinkedBenefit);
    window.addEventListener('popstate', selectLinkedBenefit);
    return () => {
      window.removeEventListener('hashchange', selectLinkedBenefit);
      window.removeEventListener('popstate', selectLinkedBenefit);
    };
  }, [selectLinkedBenefit]);

  const toggleFavorite = async (benefit: CarrierBenefitDetail) => {
    if (pendingFavoriteId !== null) return;
    if (!isAuthRehydrated || !isLoggedIn) {
      const returnTo = `${getPartnerBenefitPath(partner.partnerId)}#benefit-${benefit.benefitId}`;
      window.location.assign(getLoginHref(returnTo));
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
    const nextBenefits = allGroups.find((group) => group.carrier === nextCarrier)?.benefits ?? [];
    const nextBenefitId = nextBenefits[0]?.benefitId ?? null;
    setSelectedBenefitId(nextBenefitId);
    rememberBenefit(partner.partnerId, nextBenefitId);
  };

  const selectBenefit = (benefit: CarrierBenefitDetail) => {
    focusBenefitId.current = benefit.benefitId === selectedBenefit?.benefitId ? null : benefit.benefitId;
    setSelectedBenefitId(benefit.benefitId);
    rememberBenefit(partner.partnerId, benefit.benefitId);
  };

  const renderBenefit = (benefit: CarrierBenefitDetail, benefitCarrier: CarrierCode, hasOptions: boolean) => {
    const officialUrl = validHttpUrl(benefit.sourceUrl) ?? validHttpUrl(benefit.url);
    const offerRows = getPartnerOfferRows(benefit, benefitCarrier, referenceData);
    const termRows = getPartnerTermRows(benefit, benefitCarrier, referenceData, offerRows);
    const rawLimit = benefit.benefitLimit?.trim() ?? '';
    const legacyLimit = rawLimit
      && !['제한없음', '이용 방법에서 횟수·한도 확인', '횟수·제외 조건은 상세 확인'].includes(rawLimit)
      && !termRows.some((row) => row.value.includes(rawLimit)) ? rawLimit : '';
    const termGroups = new Map<string, typeof termRows>();
    const supplementaryTermRows = termRows.filter((row) => row.supplementary);
    for (const row of termRows) {
      if (row.supplementary) continue;
      const group = termGroups.get(row.scope);
      if (group) group.push(row);
      else termGroups.set(row.scope, [row]);
    }
    const hasStructuredTerms = Boolean(benefit.conditions?.offerResolution !== 'UNRESOLVED' && termGroups.size);
    const showLimitInSource = hasStructuredTerms && (legacyLimit.includes('\n') || legacyLimit.length > 100);
    if (showLimitInSource) {
      supplementaryTermRows.unshift({ label: '이용 한도·예외', value: legacyLimit, scope: '' });
    }
    const firstBasis = offerRows[0]?.basis;
    const sharedBasis = firstBasis && offerRows.every((row) => row.basis === firstBasis) ? firstBasis : '';
    const name = getCarrierBenefitDisplayName(benefit);
    const optionLabel = getMembershipOptionLabel(benefit);
    const partnerName = activeDetail?.partnerName ?? partner.partnerName;
    const compactName = name.replace(/\s+/g, '');
    const compactPartner = partnerName.replace(/\s+/g, '');
    const repeatsOption = optionLabel && compactName.replace(/[·•]/g, '') === compactPartner + optionLabel;
    const membershipName = compactName.replace(/멤버십혜택$/, '멤버십');
    const repeatsCarrier = [benefitCarrier, getCarrierLabel(benefitCarrier).replace(/\s+/g, '')]
      .some((label) => membershipName === `${compactPartner}${label}멤버십`);
    const articleId = `benefit-${benefit.benefitId}`;

    return (
      <article
        className={styles.benefit}
        id={articleId}
        key={benefit.benefitId}
        aria-label={name}
        hidden={benefitCarrier !== selectedCarrier || benefit.benefitId !== selectedBenefit?.benefitId}
      >
        <header className={styles.benefitHeader}>
          <div className={styles.titleBlock}>
            <h3 className={repeatsOption || repeatsCarrier ? styles.redundantHeading : undefined}>{name}</h3>
            {optionLabel && !hasOptions ? <span className={styles.optionLabel}>{optionLabel}</span> : null}
            {optionLabel && hasOptions && !name.includes(optionLabel) ? <noscript> {optionLabel}</noscript> : null}
            {getSourceOptionLabel(benefit) ? (
              <p className={styles.sourceOptionLabel}>원본 선택명: {getSourceOptionLabel(benefit)}</p>
            ) : null}
          </div>
        </header>

        {benefit.description?.trim() ? <p className={styles.description}>{benefit.description}</p> : null}

        <section className={styles.offerSection} aria-label={`${name} 제공 내용`}>
          <div className={styles.offerHeader}>
            <h4 className={styles.offerHeading}>혜택</h4>
            {hasOptions && benefit.benefitId === selectedBenefit?.benefitId ? (
              <nav className={styles.optionPicker} aria-label="혜택 유형 선택">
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
            ) : null}
          </div>
          <div className={styles.offerCard}>
            {sharedBasis ? <p className={styles.offerBasis}>{sharedBasis}</p> : null}
            <ul className={styles.offerList}>
              {offerRows.map((row) => {
                const showLabel = row.campaign || (row.label !== name && row.label !== optionLabel);
                const scope = [...row.grades, !sharedBasis && row.basis].filter(Boolean).join(' · ');
                return (
                  <li className={styles.offerRow} key={row.key}>
                    <div className={styles.offerText}>
                      {showLabel ? <span className={styles.offerLabel}>{row.label}</span> : null}
                      {scope ? <span className={styles.offerScope}>{scope}</span> : null}
                      {!row.campaign && row.detailNote ? (
                        <span className={styles.offerQualifier}>{row.detailNote}</span>
                      ) : null}
                    </div>
                    {row.kind === 'other' ? (
                      <span className={styles.offerNote}>{row.value}</span>
                    ) : (
                      <strong className={styles.offerValue}>{row.value} <small>{row.verb}</small></strong>
                    )}
                    {row.campaign && row.detailNote ? <span className={styles.offerNote}>{row.detailNote}</span> : null}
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
          {[...termGroups].map(([scope, rows]) => (
            <div className={styles.termGroup} key={scope || 'common'}>
              {(scope || termGroups.size > 1) ? <h5 className={styles.termScope}>{scope || '공통 조건'}</h5> : null}
              <dl className={styles.factList}>
                {rows.map((row, index) => (
                  <div className={styles.factRow} key={`${row.label}|${row.value}|${index}`}>
                    <dt>{row.label}</dt><dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
          {legacyLimit && !showLimitInSource ? (
            <dl className={styles.factList}>
              <div className={styles.factRow}><dt>이용 한도·예외</dt><dd>{legacyLimit}</dd></div>
            </dl>
          ) : null}
        </section>

        <BenefitConditions
          conditions={benefit.conditions}
          sourceUrl={benefit.sourceUrl ?? benefit.url}
          sourceCapturedAt={benefit.sourceCapturedAt}
          manual={benefit.manual}
          usageType={benefit.usageType}
          showAllOffers
          singleSourceDetails
          supplementaryDetails={supplementaryTermRows}
          className={styles.conditionFacts}
        />

        {favoriteErrorId === benefit.benefitId ? (
          <p className={styles.errorMessage} role="alert">관심 혜택을 변경하지 못했습니다. 다시 시도해 주세요.</p>
        ) : null}

        <div className={styles.actions}>
          {hasKnownStores(activeDetail?.hasStores) ? (
            <NearbyStoresButton
              partner={{ partnerId: partner.partnerId, partnerName: activeDetail?.partnerName ?? partner.partnerName, image: activeDetail?.image ?? partner.image }}
              className={styles.primaryAction}
            >
              <TbMapPin aria-hidden="true" /> 주변 매장 찾기
            </NearbyStoresButton>
          ) : officialUrl ? (
            <a className={styles.primaryAction} href={officialUrl} target="_blank" rel="noreferrer">
              공식 혜택 안내 <TbExternalLink aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </article>
    );
  };

  const sharePath = selectedBenefit ? `${getPartnerBenefitPath(partner.partnerId)}#benefit-${selectedBenefit.benefitId}` : getPartnerBenefitPath(partner.partnerId);

  return (
    <aside className={styles.panel} aria-labelledby="benefit-explorer-heading">
      <header className={styles.panelHeader}>
        <div className={styles.headerIdentity}>
          <SafeImage
            src={activeDetail?.image ?? partner.image}
            alt=""
            fallbackLabel={activeDetail?.partnerName ?? partner.partnerName}
            width={44} height={44} className={styles.headerLogo} fallbackClassName={styles.headerLogoFallback}
          />
          <div className={styles.headerText}>
            <h1 id="benefit-explorer-heading">{activeDetail?.partnerName ?? partner.partnerName}</h1>
            {(activeDetail?.category ?? partner.category) ? <p>{getCategoryLabel(activeDetail?.category ?? partner.category, referenceData)}</p> : null}
          </div>
        </div>
        {onClose ? <button type="button" className={styles.closeButton} onClick={onClose}>닫기</button> : null}
      </header>

      {status === 'loading' && !activeDetail ? (
        <p className={styles.message} role="status">혜택 정보를 불러오는 중입니다.</p>
      ) : status === 'error' && !activeDetail ? (
        <div className={styles.messageBlock} role="alert">
          <p>혜택 정보를 불러오지 못했습니다.</p>
          <button className={styles.textButton} type="button" onClick={retry}>다시 시도</button>
        </div>
      ) : activeDetail && allGroups.length === 0 ? (
        <div className={styles.messageBlock}><p>현재 이용할 수 있는 혜택이 없습니다.</p></div>
      ) : activeDetail ? (
        <>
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

          {status === 'error' ? (
            <div className={styles.staleMessage} role="status">
              <span>최신 관심 상태를 불러오지 못해 이전 내용을 표시하고 있습니다.</span>
              <button type="button" className={styles.textButton} onClick={retry}>다시 시도</button>
            </div>
          ) : null}

          {orderGuides.length ? (
            <details className={styles.orderGuides}>
              <summary>파파존스 주문 경로 안내</summary>
              <div className={styles.guideList}>
                {orderGuides.map((guide) => (
                  <section className={styles.guide} key={guide.carrier}>
                    <h3>{getCarrierLabel(guide.carrier)} 주문 방법</h3>
                    {guide.scope ? <p className={styles.guideScope}>{guide.scope}</p> : null}
                    <ol>{guide.steps.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}</ol>
                    {validHttpUrl(guide.sourceUrl) ? <a href={validHttpUrl(guide.sourceUrl)!} target="_blank" rel="noreferrer">통신사 공식 안내 <TbExternalLink aria-hidden="true" /></a> : null}
                  </section>
                ))}
              </div>
            </details>
          ) : null}

          {allGroups.map((group) => (
            <section
              key={group.carrier}
              className={styles.carrierContent}
              hidden={group.carrier !== selectedCarrier}
              aria-label={getCarrierLabel(group.carrier)}
            >
              <noscript><h2 className={styles.groupTitle}>{getCarrierLabel(group.carrier)}</h2></noscript>
              <div className={styles.benefits}>
                {group.benefits.length ? group.benefits.map((benefit) =>
                  renderBenefit(benefit, group.carrier, group.benefits.length > 1)
                ) : (
                  <p className={styles.message}>이 통신사에서 제공하는 혜택이 없습니다.</p>
                )}
              </div>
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
                favorite={selectedBenefit.isFavorite}
                favoriteDisabled={!isAuthRehydrated || !favoriteStateReady || pendingFavoriteId !== null}
                onFavorite={() => void toggleFavorite(selectedBenefit)}
                sharePath={sharePath}
              />
            </footer>
          ) : null}
        </>
      ) : null}
    </aside>
  );
}
