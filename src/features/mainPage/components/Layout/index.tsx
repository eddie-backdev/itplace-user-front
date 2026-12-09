import React, {
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
  useSyncExternalStore,
} from 'react';
import SidebarSection from '../SidebarSection';
import MapSection from '../MapSection';
import SearchSection from '../SidebarSection/SearchSection';
import { Platform, PlatformBenefit, MapLocation, MapBounds, MapCluster, MapViewportChangeReason } from '../../types';
import { toCategoryOptions } from '@/utils/referenceData';
import { getCarrierLabel, getMembershipGradeLabel } from '@/utils/membership';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import { useStoreData } from '../../hooks/useStoreData';
import { useMapPreviewTiers } from '../../hooks/useMapPreviewTiers';
import { getViewportChangeActions } from '../../utils/mapUtils';
import { TbChevronDown, TbChevronLeft, TbChevronUp, TbMapPin, TbTicket } from 'react-icons/tb';
import styles from './Layout.module.css';
import { useLocation, useSearchParams } from '@/lib/navigation';
import { useLayoutEffect } from 'react';
import { useResponsive } from '../../../../hooks/useResponsive';
import { getStoreRegion } from '@/data/storeRegions';
import SafeImage from '@/components/SafeImage';
import { formatDistance } from '@/utils/formatDistance';
import { disableScroll, enableScroll } from '../../../../utils/scrollLock';
import {
  getKakaoMapSdkStatus,
  KAKAO_MAP_ERROR_EVENT,
  KAKAO_MAP_READY_EVENT,
} from '@/constants/kakaoMapSdk';

const MOBILE_MAP_COLLAPSED_SHEET_HEIGHT = 76;
const MOBILE_APP_TAB_BAR_HEIGHT = 60;
const MOBILE_MAP_RESERVED_TOP_HEIGHT = 154;
const MOBILE_MAP_SHEET_TOP_GAP = 10;
const MOBILE_MAP_CONTROLS_GAP = 12;
const MOBILE_MAP_VIEW_STORAGE_KEY = 'itplace:mobile-map-viewport';
const getSavedMobileMapViewport = (): { center: { lat: number; lng: number }; level: number } | null => {
  if (typeof window === 'undefined' || window.innerWidth > 767) return null;
  try {
    const saved = window.sessionStorage.getItem(MOBILE_MAP_VIEW_STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    if (Number.isFinite(parsed?.center?.lat) && Number.isFinite(parsed?.center?.lng) && Number.isFinite(parsed?.level)) {
      return { center: parsed.center, level: parsed.level };
    }
  } catch {
    // A blocked or malformed session entry should leave the map on its normal initial view.
  }
  return null;
};
const getSidebarMotionDuration = () => {
  const duration =
    getComputedStyle(document.documentElement)
      .getPropertyValue('--itplace-sidebar-motion-duration')
      .trim() || '300ms';
  const value = Number.parseFloat(duration);
  return duration.endsWith('ms') ? value : duration.endsWith('s') ? value * 1000 : 300;
};
const EMPTY_MAP_CLUSTERS: MapCluster[] = [];
const WIDE_DETAIL_MEDIA_QUERY = '(min-width: 1920px)';
const subscribeWideDetail = (onChange: () => void) => {
  if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
  const media = window.matchMedia(WIDE_DETAIL_MEDIA_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};
const getWideDetailSnapshot = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.(WIDE_DETAIL_MEDIA_QUERY).matches);
const getWideDetailServerSnapshot = () => false;
const getBottomSheetPreviewHeight = (maxHeight: number) =>
  Math.min(maxHeight, Math.max(MOBILE_MAP_COLLAPSED_SHEET_HEIGHT, Math.max(152, Math.min(maxHeight * 0.52, 340))));
const getBottomSheetMaxHeight = (viewportHeight: number) => {
  const availableHeight = Math.max(
    MOBILE_MAP_COLLAPSED_SHEET_HEIGHT,
    viewportHeight - MOBILE_APP_TAB_BAR_HEIGHT - MOBILE_MAP_RESERVED_TOP_HEIGHT - MOBILE_MAP_SHEET_TOP_GAP
  );
  return Math.max(MOBILE_MAP_COLLAPSED_SHEET_HEIGHT, Math.min(availableHeight, viewportHeight * 0.78));
};
const getBottomSheetSnapPoints = (previewHeight: number, maxHeight: number) =>
  [...new Set([MOBILE_MAP_COLLAPSED_SHEET_HEIGHT, previewHeight, maxHeight])].sort((a, b) => a - b);

/**
 * 메인페이지 레이아웃 컴포넌트
 * 사이드바와 지도 영역을 관리하고 두 영역 간의 데이터 연동 처리
 */

const MainPageLayout: React.FC = () => {
  const [routeSearchParams] = useSearchParams();
  const regionSlug = routeSearchParams.get('region');
  const requestedCategory = routeSearchParams.get('category');
  const region = getStoreRegion(regionSlug ?? '');
  const { data: referenceData } = useReferenceData();
  const categories = toCategoryOptions(referenceData);
  const [isMapUnavailable, setIsMapUnavailable] = useState(
    () => getKakaoMapSdkStatus() === 'error'
  );

  useEffect(() => {
    const handleMapError = () => setIsMapUnavailable(true);
    const handleMapReady = () => setIsMapUnavailable(false);
    window.addEventListener(KAKAO_MAP_ERROR_EVENT, handleMapError);
    window.addEventListener(KAKAO_MAP_READY_EVENT, handleMapReady);

    return () => {
      window.removeEventListener(KAKAO_MAP_ERROR_EVENT, handleMapError);
      window.removeEventListener(KAKAO_MAP_READY_EVENT, handleMapReady);
    };
  }, []);

  // UI 상태 관리
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null); // 선택된 가맹점
  const [previewPlatform, setPreviewPlatform] = useState<Platform | null>(null);
  const [platformGroup, setPlatformGroup] = useState<Platform[] | null>(null);
  const [isRoadviewOpen, setIsRoadviewOpen] = useState(false);
  const [filteredPlatforms, setFilteredPlatforms] = useState<Platform[]>([]); // 검색 결과 가맹점 목록
  const [activeTab, setActiveTab] = useState<string>('nearby'); // 사이드바 활성 탭 ('주변 혜택', '관심 혜택', '맞춤 AI 추천')
  const [searchQuery, setSearchQuery] = useState<string>(''); // 검색어 상태
  const hasEditedSearchQueryRef = useRef(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false); // 사이드바 접힘 상태

  // 바텀시트 상태 관리
  const [bottomSheetPreviewHeight, setBottomSheetPreviewHeight] = useState(() =>
    typeof window === 'undefined'
      ? 300
      : getBottomSheetPreviewHeight(getBottomSheetMaxHeight(window.innerHeight))
  );
  const [bottomSheetHeight, setBottomSheetHeight] = useState<number>(MOBILE_MAP_COLLAPSED_SHEET_HEIGHT);
  const bottomSheetHeightRef = useRef(bottomSheetHeight);
  bottomSheetHeightRef.current = bottomSheetHeight;
  const [maxBottomSheetHeight, setMaxBottomSheetHeight] = useState<number>(() =>
    typeof window === 'undefined'
      ? 430
      : getBottomSheetMaxHeight(window.innerHeight)
  );
  const [mobileViewportHeight, setMobileViewportHeight] = useState(() =>
    typeof window === 'undefined' ? 568 : window.innerHeight
  );
  const [isDragging, setIsDragging] = useState<boolean>(false); // 드래그 상태
  const [startY, setStartY] = useState<number>(0); // 드래그 시작 Y 좌표
  const [startHeight, setStartHeight] = useState<number>(0); // 드래그 시작 시 높이
  const [isAnimating, setIsAnimating] = useState(false);
  const sheetAnimationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bottomSheetRef = useRef<HTMLDivElement>(null);
  const didDragSheetHandleRef = useRef(false);
  const isMapZoomingRef = useRef(false);
  const mapViewportSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastViewportSearchKeyRef = useRef<string>('');
  const { isMobile } = useResponsive();
  const previewSheetManuallyAdjustedRef = useRef(false);
  const isWideDetail = useSyncExternalStore(
    subscribeWideDetail,
    getWideDetailSnapshot,
    getWideDetailServerSnapshot
  );
  const [detailContainer, setDetailContainer] = useState<HTMLDivElement | null>(null);

  const location = useLocation();
  const recoverySearchQuery =
    searchQuery.trim() ||
    (!hasEditedSearchQueryRef.current ? routeSearchParams.get('search')?.trim() : '') ||
    '';

  const handleSearchChange = useCallback((query: string) => {
    hasEditedSearchQueryRef.current = true;
    setSearchQuery(query);
  }, []);

  const getMaxHeight = useCallback(() => maxBottomSheetHeight, [maxBottomSheetHeight]);

  const clearSheetAnimationTimer = useCallback(() => {
    if (sheetAnimationTimerRef.current) clearTimeout(sheetAnimationTimerRef.current);
    sheetAnimationTimerRef.current = null;
  }, []);

  useEffect(() => clearSheetAnimationTimer, [clearSheetAnimationTimer]);

  const clampBottomSheetHeight = useCallback(
    (height: number) =>
      Math.max(MOBILE_MAP_COLLAPSED_SHEET_HEIGHT, Math.min(maxBottomSheetHeight, height)),
    [maxBottomSheetHeight]
  );

  // 스냅 포인트로 이동할 때 부드럽게 애니메이션
  const animateTo = useCallback(
    (target: number) => {
      const clampedTarget = clampBottomSheetHeight(target);
      clearSheetAnimationTimer();
      const duration = getSidebarMotionDuration();
      setIsAnimating(duration > 0);
      setBottomSheetHeight(clampedTarget);
      if (duration <= 0) return;
      sheetAnimationTimerRef.current = setTimeout(() => {
        setIsAnimating(false);
        sheetAnimationTimerRef.current = null;
      }, duration);
    },
    [clearSheetAnimationTimer, clampBottomSheetHeight]
  );

  // 바텀시트를 초기 상태로 리셋하는 함수
  const resetBottomSheet = useCallback(() => {
    animateTo(bottomSheetPreviewHeight);
  }, [animateTo, bottomSheetPreviewHeight]);

  // 혜택 상세 카드 상태
  const [benefitDetailCard, setBenefitDetailCard] = useState<{
    isVisible: boolean;
    benefitIds: number[];
  }>({
    isVisible: false,
    benefitIds: [],
  });
  const hasDetail = Boolean(selectedPlatform || benefitDetailCard.isVisible);

  // 지도 관련 상태
  const [savedMobileMapViewport] = useState(getSavedMobileMapViewport);
  const [currentMapLevel, setCurrentMapLevel] = useState<number>(savedMobileMapViewport?.level ?? 4); // 지도 확대/축소 레벨
  const [currentMapCenter, setCurrentMapCenter] = useState<{ lat: number; lng: number } | null>(
    region ? { lat: region.latitude, lng: region.longitude } : savedMobileMapViewport?.center ?? null
  ); // 현재 지도 중심 좌표
  const hasInitializedMapViewportRef = useRef(Boolean(savedMobileMapViewport));
  const [mapMoveTarget, setMapMoveTarget] = useState<{ lat: number; lng: number } | null>(null);
  const previousRegionSlugRef = useRef(regionSlug);
  const mapMoveCenterLocation = useMemo(
    () => (mapMoveTarget ? { latitude: mapMoveTarget.lat, longitude: mapMoveTarget.lng } : null),
    [mapMoveTarget]
  );

  // 가맹점 데이터 및 API 상태 관리
  const {
    platforms: apiPlatforms, // API에서 가져온 가맹점 목록
    mapClusters, // 서버에서 집계한 지도 클러스터
    isMapClusterSnapshotReady, // 최신 서버 클러스터 스냅샷 준비 여부
    currentLocation, // 현재 위치 주소 텍스트
    initialLocationStatus,
    isLoading, // 로딩 상태
    error, // 에러 상태
    selectedCategory, // 선택된 카테고리 (useStoreData에서 관리)
    updateLocationFromMap, // 지도에서 위치 이동 시 주소 업데이트
    filterByCategory, // 카테고리 필터링
    searchInCurrentMap, // 현재 지도 영역에서 검색
    searchInMapBounds, // 현재 지도 화면 영역에서 검색
    searchByKeyword, // 키워드 검색
    updateToCurrentLocation, // 현재 위치 업데이트
    userCoords, // 사용자 초기 위치
    cancelMapViewportRequest, // 줌 전환 전에 이전 viewport 요청 무효화
    clearPlatforms, // 플랫폼 데이터 즉시 초기화
  } = useStoreData(currentMapCenter);
  useEffect(() => {
    if (previousRegionSlugRef.current === regionSlug) return;
    previousRegionSlugRef.current = regionSlug;
    const center = region
      ? { lat: region.latitude, lng: region.longitude }
      : userCoords;
    setCurrentMapCenter(center);
    setMapMoveTarget(center);
  }, [region, regionSlug, userCoords]);

  const initialMapCenterLocation = useMemo(() => {
    const center = currentMapCenter ?? userCoords;
    return center ? { latitude: center.lat, longitude: center.lng } : null;
  }, [currentMapCenter, userCoords]);

  // 추천 매장 조회 결과 상태 (SidebarSection에서 올려받음)
  const [recommendationStoreResults, setRecommendationStoreResults] = useState<Platform[]>([]);
  const [isShowingRecommendationStoreResults, setIsShowingRecommendationStoreResults] =
    useState(false);
  const [isCategoryChanging, setIsCategoryChanging] = useState(false);
  const appliedRouteCategoryRef = useRef<string | null>(null);

  /**
   * 카테고리 선택 처리
   * 카테고리 변경 시 선택된 가맹점 및 검색 결과 초기화
   */
  const handleCategorySelect = useCallback(
    (categoryId: string) => {
      setIsCategoryChanging(true); // 카테고리 변경 중 플래그
      setSelectedPlatform(null); // 선택된 가맹점 초기화
      setPreviewPlatform(null);
      setBenefitDetailCard({ isVisible: false, benefitIds: [] });
      setFilteredPlatforms([]); // 검색 결과 초기화
      setSearchQuery(''); // 검색어 초기화
      setIsShowingRecommendationStoreResults(false); // 추천 매장 결과 숨기기
      setRecommendationStoreResults([]); // 추천 매장 결과 초기화

      // 상세 핀 모드에서는 즉시 비우고, 서버 클러스터 모드에서는 이전 스냅샷을
      // 유지해 최신 카테고리 응답과 원자적으로 교체한다.
      if (currentMapLevel < 5) {
        clearPlatforms?.();
      }

      // API 기반 카테고리 필터링 ('전체' -> null 변환)
      const categoryValue = categoryId === '전체' ? null : categoryId;

      // 실제 API 호출은 useStoreData에서 처리됨
      filterByCategory(categoryValue, currentMapLevel);
    },
    [filterByCategory, currentMapLevel, clearPlatforms]
  );

  useEffect(() => {
    if (!requestedCategory || appliedRouteCategoryRef.current === requestedCategory) return;
    if (!categories.some(({ id }) => id === requestedCategory)) return;
    appliedRouteCategoryRef.current = requestedCategory;
    handleCategorySelect(requestedCategory);
  }, [categories, handleCategorySelect, requestedCategory]);

  // 플랫폼 선택 핸들러
  const handlePlatformSelect = useCallback(
    (platform: Platform | null) => {
      if (
        window.innerWidth < 768 &&
        platform &&
        previewPlatform &&
        (platform.id || `${platform.partnerId}:${platform.storeId}`) ===
          (previewPlatform.id || `${previewPlatform.partnerId}:${previewPlatform.storeId}`)
      ) {
        return;
      }
      setPlatformGroup(null);
      if (window.innerWidth < 768 && platform) {
        setSelectedPlatform(null);
        previewSheetManuallyAdjustedRef.current = false;
        setBottomSheetPreviewHeight(getBottomSheetPreviewHeight(maxBottomSheetHeight));
        setPreviewPlatform(platform);
        setBenefitDetailCard({ isVisible: false, benefitIds: [] });
        animateTo(MOBILE_MAP_COLLAPSED_SHEET_HEIGHT);
        return;
      }
      setPreviewPlatform(null);
      setSelectedPlatform(platform);
      setBenefitDetailCard({ isVisible: false, benefitIds: [] });

      if (!platform) {
        return;
      }

      // 데스크톱에서는 접힌 검색 결과 패널을 펼친 뒤 매장 상세를 표시한다.
      if (isSidebarCollapsed) {
        setIsSidebarCollapsed(false);
        setTimeout(() => {
          window.dispatchEvent(new Event('resize'));
        }, 300);
      }
    },
    [animateTo, isSidebarCollapsed, maxBottomSheetHeight, previewPlatform]
  );

  const handlePlatformGroupSelect = useCallback((platforms: Platform[]) => {
    if (window.innerWidth >= 768 || platforms.length < 2) return;
    setSelectedPlatform(null);
    setPreviewPlatform(null);
    setPlatformGroup(platforms);
    setBenefitDetailCard({ isVisible: false, benefitIds: [] });
    const peekHeight = getBottomSheetPreviewHeight(maxBottomSheetHeight);
    setBottomSheetPreviewHeight(peekHeight);
    animateTo(peekHeight);
  }, [animateTo, maxBottomSheetHeight]);

  const openPreviewDetails = useCallback(() => {
    if (!previewPlatform) return;
    setSelectedPlatform(previewPlatform);
    setPreviewPlatform(null);
    animateTo(maxBottomSheetHeight);
  }, [animateTo, maxBottomSheetHeight, previewPlatform]);

  const handlePreviewContentHeight = useCallback((contentHeight: number) => {
    if (previewSheetManuallyAdjustedRef.current) return;
    const targetHeight = clampBottomSheetHeight(contentHeight + 28);
    setBottomSheetPreviewHeight(targetHeight);
    if (Math.abs(targetHeight - bottomSheetHeightRef.current) < 1) return;
    animateTo(targetHeight);
  }, [animateTo, clampBottomSheetHeight]);

  // 지도 중심 변경 핸들러 (지도 드래그 시)
  const handleMapCenterChange = useCallback(
    (location: MapLocation) => {
      setMapMoveTarget(null);
      setCurrentMapCenter({ lat: location.latitude, lng: location.longitude });

      if (activeTab !== 'nearby' || searchQuery.trim()) {
        updateLocationFromMap(location.latitude, location.longitude);
      }
    },
    [activeTab, searchQuery, updateLocationFromMap]
  );

  // 현재 위치로 이동 핸들러 (현재 위치 버튼 클릭 시)
  const handleLocationMove = useCallback(
    (latitude: number, longitude: number) => {
      if (mapViewportSearchTimerRef.current) {
        clearTimeout(mapViewportSearchTimerRef.current);
        mapViewportSearchTimerRef.current = null;
      }
      lastViewportSearchKeyRef.current = '';
      setSelectedPlatform(null);
      setPreviewPlatform(null);
      setBenefitDetailCard({ isVisible: false, benefitIds: [] });
      setFilteredPlatforms([]);
      setSearchQuery('');
      hasEditedSearchQueryRef.current = true;
      lastSearchedKeywordRef.current = '';
      setActiveTab('nearby');
      setRecommendationStoreResults([]);
      setIsShowingRecommendationStoreResults(false);
      // 사용자 위치 업데이트 및 데이터 재로드
      updateToCurrentLocation(latitude, longitude, currentMapLevel);
      // 지도 중심도 해당 위치로 이동
      setCurrentMapCenter({ lat: latitude, lng: longitude });
      setMapMoveTarget({ lat: latitude, lng: longitude });
    },
    [updateToCurrentLocation, currentMapLevel]
  );

  // 현 지도에서 검색 핸들러
  const handleSearchInMap = useCallback(() => {
    if (currentMapCenter && searchInCurrentMap) {
      if (searchQuery.trim()) {
        searchByKeyword(searchQuery, currentMapLevel, currentMapCenter.lat, currentMapCenter.lng);
      } else {
        searchInCurrentMap(currentMapCenter.lat, currentMapCenter.lng, currentMapLevel);
      }
    }
  }, [currentMapCenter, currentMapLevel, searchInCurrentMap, searchByKeyword, searchQuery]);

  // 맵 레벨 변경 핸들러
  const handleMapLevelChange = useCallback((mapLevel: number) => {
    setCurrentMapLevel(mapLevel);
  }, []);

  const handleMapZoomStart = useCallback(() => {
    if (mapViewportSearchTimerRef.current) {
      clearTimeout(mapViewportSearchTimerRef.current);
      mapViewportSearchTimerRef.current = null;
    }

    lastViewportSearchKeyRef.current = '';
    cancelMapViewportRequest();
  }, [cancelMapViewportRequest]);

  // 지도 이동/줌 완료 후 현재 화면 기준 혜택 자동 재조회
  const handleMapViewportChange = useCallback(
    (
      bounds: MapBounds,
      center: MapLocation,
      mapLevel: number,
      reason: MapViewportChangeReason = 'interaction'
    ) => {
      hasInitializedMapViewportRef.current = true;
      setMapMoveTarget(null);
      setCurrentMapCenter({ lat: center.latitude, lng: center.longitude });
      setCurrentMapLevel(mapLevel);
      if (typeof window !== 'undefined' && window.innerWidth <= 767) {
        try {
          window.sessionStorage.setItem(
            MOBILE_MAP_VIEW_STORAGE_KEY,
            JSON.stringify({ center: { lat: center.latitude, lng: center.longitude }, level: mapLevel })
          );
        } catch {
          // Map interactions continue normally when session storage is unavailable.
        }
      }

      const viewportActions = getViewportChangeActions(reason, activeTab, searchQuery);
      if (!viewportActions.clearPendingSearch) return;

      if (mapViewportSearchTimerRef.current) {
        clearTimeout(mapViewportSearchTimerRef.current);
      }

      if (!viewportActions.searchBounds) return;

      const viewportSearchKey = [
        mapLevel,
        bounds.minLat.toFixed(5),
        bounds.minLng.toFixed(5),
        bounds.maxLat.toFixed(5),
        bounds.maxLng.toFixed(5),
        selectedCategory || '전체',
      ].join(':');

      if (viewportSearchKey === lastViewportSearchKeyRef.current) {
        return;
      }

      lastViewportSearchKeyRef.current = viewportSearchKey;

      const requestViewportSnapshot = async () => {
        const didCommit = await searchInMapBounds(
          bounds,
          center.latitude,
          center.longitude,
          mapLevel
        );

        if (!didCommit && lastViewportSearchKeyRef.current === viewportSearchKey) {
          lastViewportSearchKeyRef.current = '';
        }
      };

      if (mapLevel >= 5) {
        void requestViewportSnapshot();
        return;
      }

      mapViewportSearchTimerRef.current = setTimeout(() => {
        void requestViewportSnapshot();
      }, 350);
    },
    [activeTab, searchInMapBounds, searchQuery, selectedCategory]
  );

  useEffect(() => {
    return () => {
      if (mapViewportSearchTimerRef.current) {
        clearTimeout(mapViewportSearchTimerRef.current);
      }
    };
  }, []);

  // 마지막 검색어 추적 (중복 검색 방지용)
  const lastSearchedKeywordRef = useRef<string>('');

  const handleActiveTabChange = useCallback(
    (tab: string) => {
      if (tab !== activeTab) {
        setSelectedPlatform(null);
        setPreviewPlatform(null);
        setBenefitDetailCard({ isVisible: false, benefitIds: [] });
      }
      setActiveTab(tab);
    },
    [activeTab]
  );

  // 키워드 검색 핸들러
  const handleKeywordSearch = useCallback(
    (keyword: string) => {
      // 동일한 검색어로 중복 검색 방지
      if (keyword === lastSearchedKeywordRef.current) {
        return;
      }

      lastSearchedKeywordRef.current = keyword;
      setSelectedPlatform(null); // 선택된 가맹점 초기화
      setPreviewPlatform(null);
      setBenefitDetailCard({ isVisible: false, benefitIds: [] });
      setFilteredPlatforms([]); // 검색 결과 초기화
      setSearchQuery(keyword); // 검색어 저장 (빈 문자열도 포함)
      setActiveTab('nearby'); // 주변 혜택 탭으로 전환

      // 현재 지도 중심이 있으면 사용, 없으면 사용자 초기 위치 사용
      if (currentMapCenter) {
        searchByKeyword(keyword, currentMapLevel, currentMapCenter.lat, currentMapCenter.lng);
      } else if (userCoords) {
        searchByKeyword(keyword, currentMapLevel, userCoords.lat, userCoords.lng);
      }
    },
    [searchByKeyword, currentMapLevel, currentMapCenter, userCoords]
  );

  // URL 쿼리 파라미터에서 검색어를 처리하는 useEffect
  useEffect(() => {
    const searchKeyword = routeSearchParams.get('search');

    if (searchKeyword && searchKeyword !== lastSearchedKeywordRef.current && userCoords) {
      // 검색어를 먼저 설정 (검색창에 표시)
      setSearchQuery(searchKeyword);

      // URL에서 검색어가 있고 사용자 위치가 준비되면 검색 실행
      handleKeywordSearch(searchKeyword);

      // URL에서 쿼리 파라미터 제거 (중복 검색 방지)
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete('search');
      window.history.replaceState(
        window.history.state,
        '',
        `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`
      );
    }
  }, [handleKeywordSearch, routeSearchParams, userCoords]);

  // 혜택 상세 카드 핸들러
  const handleBenefitDetailRequest = useCallback(
    (benefitIds: number[]) => {
      setSelectedPlatform(null);
      setPreviewPlatform(null);
      setBenefitDetailCard({
        isVisible: true,
        benefitIds,
      });
      if (isSidebarCollapsed) {
        setIsSidebarCollapsed(false);
        setTimeout(() => window.dispatchEvent(new Event('resize')), 300);
      }
    },
    [isSidebarCollapsed]
  );

  const handleBenefitDetailCardClose = useCallback(() => {
    setBenefitDetailCard({
      isVisible: false,
      benefitIds: [],
    });
  }, []);

  // 사이드바 토글 핸들러
  const handleSidebarToggle = useCallback(() => {
    setIsSidebarCollapsed((prev) => !prev);

    // 지도 리사이즈를 위한 지연 처리
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 300); // 애니메이션 완료 후
  }, []);

  // 바텀시트 드래그 핸들러

  // 바텀시트가 항상 탭바까지만 보이게
  // 🔥 useLayoutEffect에서 무조건 스크롤 + 바텀시트 초기화
  useLayoutEffect(() => {
    const isMobile = window.innerWidth < 768;
    if (!isMobile) return;

    // 1. 즉시 overflow 설정하여 스크롤 차단
    disableScroll();

    // 2. 스크롤 위치 강제 초기화 (브라우저 스크롤 복원 비활성화로 이제 확실히 작동)
    const resetScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;

      if (document.scrollingElement) {
        document.scrollingElement.scrollTop = 0;
      }
    };

    // 3. 즉시 실행
    resetScroll();

    // 4. DOM 업데이트 후 재실행 및 바텀시트 초기화
    const timeoutId = requestAnimationFrame(() => {
      resetScroll();
      setBottomSheetHeight(MOBILE_MAP_COLLAPSED_SHEET_HEIGHT);
    });

    return () => {
      cancelAnimationFrame(timeoutId);
      enableScroll();
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!isMobile) return;

    const updateSheetBounds = () => {
      if (isMapZoomingRef.current) {
        return;
      }

      const viewportHeight = window.innerHeight;
      setMobileViewportHeight(viewportHeight);
      const nextMaxHeight = getBottomSheetMaxHeight(viewportHeight);
      const nextPreviewHeight = getBottomSheetPreviewHeight(nextMaxHeight);
      setBottomSheetPreviewHeight(nextPreviewHeight);
      setMaxBottomSheetHeight(nextMaxHeight);
      setBottomSheetHeight((height) =>
        Math.max(MOBILE_MAP_COLLAPSED_SHEET_HEIGHT, Math.min(nextMaxHeight, height))
      );
    };

    updateSheetBounds();
    window.addEventListener('resize', updateSheetBounds);
    window.addEventListener('orientationchange', updateSheetBounds);

    const handleMapZoomState = (event: Event) => {
      const customEvent = event as CustomEvent<{ isZooming?: boolean }>;
      isMapZoomingRef.current = Boolean(customEvent.detail?.isZooming);
    };

    window.addEventListener('itplace:map-zoom-state', handleMapZoomState);

    return () => {
      window.removeEventListener('resize', updateSheetBounds);
      window.removeEventListener('orientationchange', updateSheetBounds);
      window.removeEventListener('itplace:map-zoom-state', handleMapZoomState);
    };
  }, [isMobile]);

  const startSheetGesture = (clientY: number) => {
    if (previewPlatform) previewSheetManuallyAdjustedRef.current = true;
    clearSheetAnimationTimer();
    setIsAnimating(false);
    const visibleHeight = bottomSheetRef.current?.getBoundingClientRect().height ?? bottomSheetHeight;
    didDragSheetHandleRef.current = false;
    setIsDragging(true);
    setStartY(clientY);
    setStartHeight(visibleHeight);
    setBottomSheetHeight(visibleHeight);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    startSheetGesture(e.touches[0].clientY);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const currentY = e.touches[0].clientY;
    const deltaY = startY - currentY;
    if (Math.abs(deltaY) > 4) didDragSheetHandleRef.current = true;
    setBottomSheetHeight(clampBottomSheetHeight(startHeight + deltaY));
  };

  const handleTouchEnd = (forceSnap = false) => {
    setIsDragging(false);
    if (!didDragSheetHandleRef.current && !forceSnap) return;
    const snapPoints = getBottomSheetSnapPoints(bottomSheetPreviewHeight, getMaxHeight());
    const closest = snapPoints.reduce((a, b) =>
      Math.abs(b - bottomSheetHeight) < Math.abs(a - bottomSheetHeight) ? b : a
    );
    animateTo(closest);
  };

  const handleMouseDown = (e: React.MouseEvent) => startSheetGesture(e.clientY);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging) return;

      const currentY = e.clientY;
      const deltaY = startY - currentY;
      if (Math.abs(deltaY) > 4) didDragSheetHandleRef.current = true;
      setBottomSheetHeight(clampBottomSheetHeight(startHeight + deltaY));
    },
    [isDragging, startY, startHeight, clampBottomSheetHeight]
  );

  const handleMouseUp = useCallback((forceSnap = false) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (!didDragSheetHandleRef.current && !forceSnap) return;

    const snapPoints = getBottomSheetSnapPoints(bottomSheetPreviewHeight, getMaxHeight());

    const closestSnapPoint = snapPoints.reduce((prev, curr) =>
      Math.abs(curr - bottomSheetHeight) < Math.abs(prev - bottomSheetHeight) ? curr : prev
    );

    animateTo(closestSnapPoint);
  }, [bottomSheetHeight, animateTo, getMaxHeight, bottomSheetPreviewHeight, isDragging]);

  const isBottomSheetFull = bottomSheetHeight >= getMaxHeight() - 1;
  const sheetSubjectLabel = previewPlatform
    ? `${previewPlatform.name} 미리보기`
    : platformGroup
      ? `${currentLocation} 같은 건물 매장 목록`
      : `${currentLocation} 주변 혜택 목록`;
  const sheetActionText = bottomSheetHeight <= MOBILE_MAP_COLLAPSED_SHEET_HEIGHT
    ? '목록'
    : isBottomSheetFull
      ? '지도'
      : '더 보기';

  const handleSheetAction = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    const didDrag = didDragSheetHandleRef.current;
    didDragSheetHandleRef.current = false;
    if (event.detail > 0 && didDrag) return;
    if (previewPlatform) previewSheetManuallyAdjustedRef.current = true;

    if (bottomSheetHeight <= MOBILE_MAP_COLLAPSED_SHEET_HEIGHT) {
      animateTo(Math.min(bottomSheetPreviewHeight, getMaxHeight()));
      return;
    }
    if (!isBottomSheetFull) {
      animateTo(getMaxHeight());
      return;
    }

    setPlatformGroup(null);
    setPreviewPlatform(null);
    setSelectedPlatform(null);
    setBenefitDetailCard({ isVisible: false, benefitIds: [] });
    animateTo(MOBILE_MAP_COLLAPSED_SHEET_HEIGHT);
  }, [animateTo, bottomSheetHeight, bottomSheetPreviewHeight, getMaxHeight, isBottomSheetFull, previewPlatform]);

  const handleSheetHeaderKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const snapPoints = getBottomSheetSnapPoints(bottomSheetPreviewHeight, getMaxHeight());
    const currentIndex = snapPoints.reduce(
      (nearestIndex, point, index) =>
        Math.abs(point - bottomSheetHeight) < Math.abs(snapPoints[nearestIndex] - bottomSheetHeight)
          ? index
          : nearestIndex,
      0
    );
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowUp':
      case 'PageUp':
        nextIndex = Math.min(snapPoints.length - 1, currentIndex + 1);
        break;
      case 'ArrowDown':
      case 'PageDown':
        nextIndex = Math.max(0, currentIndex - 1);
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = snapPoints.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (previewPlatform) previewSheetManuallyAdjustedRef.current = true;
    animateTo(snapPoints[nextIndex]);
  };

  // 추천 매장 조회 결과 핸들러
  const handleRecommendationStoreResults = useCallback(
    (results: Platform[], isShowing: boolean) => {
      setRecommendationStoreResults(results);
      setIsShowingRecommendationStoreResults(isShowing);
    },
    []
  );

  // apiPlatforms가 업데이트되면 카테고리 변경 완료
  useEffect(() => {
    if (isCategoryChanging && !isLoading) {
      setIsCategoryChanging(false);
    }
  }, [apiPlatforms, isLoading, isCategoryChanging]);

  // platforms 배열 안정화 (추천 매장 조회 결과 우선 표시)
  const stablePlatforms = useMemo(() => {
    if (isShowingRecommendationStoreResults && recommendationStoreResults.length > 0) {
      return recommendationStoreResults;
    }
    // 카테고리 변경 중이면 빈 배열 반환 (이전 마커 제거)
    if (isCategoryChanging) {
      return [];
    }

    // 검색 결과가 있으면 검색 결과 사용
    if (filteredPlatforms.length > 0) {
      return filteredPlatforms;
    }

    // API 결과 반환 (빈 배열이어도 그대로 반환)
    return apiPlatforms;
  }, [
    filteredPlatforms,
    apiPlatforms,
    recommendationStoreResults,
    isShowingRecommendationStoreResults,
    isCategoryChanging,
  ]);

  const isServerClusterContext =
    activeTab === 'nearby' && !isShowingRecommendationStoreResults && !searchQuery.trim();

  // 4→5 진입 시에는 응답을 기다리지 않고 즉시 client cluster를 차단한다.
  // 5→4 전환 중에는 상세 핀 커밋이 readiness를 해제할 때까지 기존 서버 스냅샷을 유지한다.
  const shouldUseServerClusterMode =
    isServerClusterContext && (currentMapLevel >= 5 || isMapClusterSnapshotReady);

  // 모바일에서 body 스크롤 방지
  useEffect(() => {
    if (isMobile) {
      disableScroll();
    }

    return () => {
      if (isMobile) {
        enableScroll();
      }
    };
  }, [isMobile]);

  return (
    <>
      {!isMobile && (
        <>
          <section className={styles.desktopPage} aria-label="내 주변 혜택">
            <div className={styles.desktopFrame}>
              {/* 지도는 남는 폭을 사용해 오른쪽 패널을 열고 닫아도 중심이 유지된다. */}
              <div className={styles.mapViewport}>
                {initialLocationStatus === 'locating' ? (
                  <div className="flex h-full items-center justify-center" role="status">
                    <span className="text-[var(--itplace-color-text-secondary)]">
                      현재 위치를 확인하고 있어요…
                    </span>
                  </div>
                ) : (
                  <MapSection
                    platforms={stablePlatforms}
                    clusters={isServerClusterContext ? mapClusters : EMPTY_MAP_CLUSTERS}
                    useServerClusters={shouldUseServerClusterMode}
                    selectedPlatform={selectedPlatform}
                    onPlatformSelect={handlePlatformSelect}
                    onPlatformGroupSelect={handlePlatformGroupSelect}
                    onMapCenterChange={handleMapCenterChange}
                    onLocationMove={handleLocationMove}
                    categories={categories}
                    selectedCategory={selectedCategory || '전체'}
                    onCategorySelect={handleCategorySelect}
                    hideCategoryTabs
                    onSearchInMap={handleSearchInMap}
                    centerLocation={mapMoveCenterLocation}
                    initialCenterLocation={initialMapCenterLocation}
                    initialMapLevel={
                      hasInitializedMapViewportRef.current ? currentMapLevel : undefined
                    }
                    onZoomStart={handleMapZoomStart}
                    onMapLevelChange={handleMapLevelChange}
                    onViewportChange={handleMapViewportChange}
                    activeTab={activeTab}
                    searchQuery={recoverySearchQuery}
                    onRoadviewVisibilityChange={setIsRoadviewOpen}
                  />
                )}
                {initialLocationStatus === 'unavailable' && (
                  <p
                    role="status"
                    className="absolute left-1/2 top-4 z-20 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg border border-[var(--itplace-color-border)] bg-[var(--itplace-color-surface)] px-3 py-2 text-sm text-[var(--itplace-color-text)] shadow"
                  >
                    현재 위치를 확인하지 못했어요. 브라우저와 기기의 위치 설정을 확인한 뒤 현재 위치
                    버튼을 눌러 주세요.
                  </p>
                )}
              </div>

              {/* 검색 결과는 왼쪽에 유지하고, 넓은 화면의 상세는 지도 오른쪽에 둔다. */}
              <div
                id="map-search-panel"
                aria-hidden={isSidebarCollapsed}
                inert={isSidebarCollapsed}
                className={`${styles.searchPanel} ${isSidebarCollapsed ? styles.searchPanelCollapsed : ''}`}
              >
                <div className={styles.searchPanelInner}>
                  <SidebarSection
                    platforms={stablePlatforms}
                    isClusterView={shouldUseServerClusterMode}
                    selectedPlatform={selectedPlatform}
                    onPlatformSelect={handlePlatformSelect}
                    currentLocation={currentLocation}
                    mapSelectedCategory={selectedCategory || '전체'}
                    onMapCategorySelect={handleCategorySelect}
                    isLoading={isLoading}
                    error={error}
                    activeTab={activeTab}
                    mapUnavailable={isMapUnavailable}
                    recoverySearchQuery={recoverySearchQuery}
                    onSearchChange={handleSearchChange}
                    onActiveTabChange={handleActiveTabChange}
                    onKeywordSearch={handleKeywordSearch}
                    searchQuery={searchQuery}
                    onBenefitDetailRequest={handleBenefitDetailRequest}
                    benefitDetailIds={
                      benefitDetailCard.isVisible ? benefitDetailCard.benefitIds : null
                    }
                    onBenefitDetailClose={handleBenefitDetailCardClose}
                    userCoords={userCoords}
                    onRecommendationStoreResults={handleRecommendationStoreResults}
                    onSearchPartner={handleKeywordSearch}
                    onBottomSheetReset={resetBottomSheet}
                    detailContainer={detailContainer}
                    externalDetail={isWideDetail && hasDetail}
                  />
                </div>
              </div>

              {isWideDetail && hasDetail && (
                <aside className={styles.detailPanel} aria-label="선택한 혜택 상세">
                  <div ref={setDetailContainer} className={styles.detailPanelInner} />
                </aside>
              )}

              <button
                type="button"
                onClick={handleSidebarToggle}
                aria-expanded={!isSidebarCollapsed}
                aria-controls="map-search-panel"
                aria-label={isSidebarCollapsed ? '검색 패널 열기' : '검색 패널 접기'}
                className={`${styles.panelToggle} ${isSidebarCollapsed ? styles.panelToggleCollapsed : ''}`}
              >
                <TbChevronLeft
                  size={16}
                  strokeWidth={2.2}
                  aria-hidden="true"
                  className={`${styles.panelToggleIcon} ${isSidebarCollapsed ? '' : styles.panelToggleIconOpen}`}
                />
              </button>
            </div>
          </section>
        </>
      )}

      {isMobile && (
        <>
          {/* 모바일 레이아웃 */}
          <div className="flex h-dvh flex-col overflow-hidden bg-warmCanvas md:hidden">
            {/* 토스트 컨테이너 z-index 조정 */}
            <style>
              {`
            .Toastify__toast-container {
              z-index: var(--itplace-layer-toast) !important;
            }
          `}
            </style>

            {/* 지도 탐색의 첫 행동인 검색을 상단에 고정한다. */}
            <div
              aria-hidden={isRoadviewOpen}
              inert={isRoadviewOpen}
              className={`absolute left-[calc(env(safe-area-inset-left)_+_16px)] right-[calc(env(safe-area-inset-right)_+_16px)] top-[calc(env(safe-area-inset-top)_+_16px)] z-[10000] rounded-xl shadow-[0_5px_18px_rgba(36,35,33,0.10)] ${isRoadviewOpen ? 'invisible' : ''}`}
            >
              <SearchSection
                onSearchChange={handleSearchChange}
                onKeywordSearch={handleKeywordSearch}
                defaultValue={searchQuery}
              />
            </div>

            {/* 지도 - 전체 화면 */}
            <div className="absolute inset-0">
              {initialLocationStatus === 'locating' ? (
                <div className="flex h-full items-center justify-center" role="status">
                  <span className="text-[var(--itplace-color-text-secondary)]">
                    현재 위치를 확인하고 있어요…
                  </span>
                </div>
              ) : (
                <MapSection
                  platforms={stablePlatforms}
                  clusters={isServerClusterContext ? mapClusters : EMPTY_MAP_CLUSTERS}
                  useServerClusters={shouldUseServerClusterMode}
                  selectedPlatform={previewPlatform ?? selectedPlatform}
                  onPlatformSelect={handlePlatformSelect}
                  onPlatformGroupSelect={handlePlatformGroupSelect}
                  onMapCenterChange={handleMapCenterChange}
                  onLocationMove={handleLocationMove}
                  categories={categories}
                  selectedCategory={selectedCategory || '전체'}
                  onCategorySelect={handleCategorySelect}
                  onSearchInMap={handleSearchInMap}
                  centerLocation={mapMoveCenterLocation}
                  initialCenterLocation={initialMapCenterLocation}
                  initialMapLevel={
                    hasInitializedMapViewportRef.current ? currentMapLevel : undefined
                  }
                  onZoomStart={handleMapZoomStart}
                  onMapLevelChange={handleMapLevelChange}
                  onViewportChange={handleMapViewportChange}
                  activeTab={activeTab}
                  searchQuery={recoverySearchQuery}
                  mobileControlsBottomOffset={`calc(var(--itplace-mobile-tab-bar-offset, ${MOBILE_APP_TAB_BAR_HEIGHT}px) + ${
                    bottomSheetHeight + MOBILE_MAP_CONTROLS_GAP
                  }px)`}
                  mobileControlsTransitionEnabled={isAnimating}
                  mobileSheetBottomInset={MOBILE_APP_TAB_BAR_HEIGHT + bottomSheetHeight}
                  hideMobileCategory={
                    isMobile &&
                    mobileViewportHeight - MOBILE_APP_TAB_BAR_HEIGHT - bottomSheetHeight < 122
                  }
                  hideMobileControls={
                    isMobile &&
                    mobileViewportHeight - MOBILE_APP_TAB_BAR_HEIGHT - bottomSheetHeight < 176
                  }
                  onRoadviewVisibilityChange={setIsRoadviewOpen}
                />
              )}
              {initialLocationStatus === 'unavailable' && (
                <p
                  role="status"
                  className="absolute left-1/2 top-[116px] z-[9996] w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg border border-[var(--itplace-color-border)] bg-[var(--itplace-color-surface)] px-3 py-2 text-sm text-[var(--itplace-color-text)] shadow"
                >
                  현재 위치를 확인하지 못했어요. 브라우저와 기기의 위치 설정을 확인한 뒤 현재 위치
                  버튼을 눌러 주세요.
                </p>
              )}

              {/* 바텀시트 */}
              <div
                ref={bottomSheetRef}
                aria-hidden={isRoadviewOpen}
                inert={isRoadviewOpen}
                className={`${isRoadviewOpen ? 'hidden' : 'fixed left-0 right-0 z-[9998] flex flex-col rounded-t-[24px] border-t border-warmBorder bg-warmSurface shadow-[0_-10px_30px_rgba(36,35,33,0.10)]'} ${
                  isAnimating ? styles.mobileSheetAnimating : ''
                }`}
                style={{
                  height: `${bottomSheetHeight}px`,
                  bottom: `var(--itplace-mobile-tab-bar-offset, ${MOBILE_APP_TAB_BAR_HEIGHT}px)`,
                  minHeight: `${MOBILE_MAP_COLLAPSED_SHEET_HEIGHT}px`,
                  maxHeight: `${getMaxHeight()}px`,
                  overflow: 'hidden',
                }}
                onMouseMove={handleMouseMove}
                onMouseUp={() => handleMouseUp()}
                onMouseLeave={() => handleMouseUp(true)}
              >
                {/* 드래그 핸들 */}
                <button
                  type="button"
                  aria-label={previewPlatform
                    ? `${previewPlatform.name} 매장 미리보기 높이 조절`
                    : `${sheetSubjectLabel}, ${sheetActionText}`}
                  aria-expanded={bottomSheetHeight > MOBILE_MAP_COLLAPSED_SHEET_HEIGHT}
                  aria-controls="map-store-sheet-content"
                  aria-keyshortcuts="ArrowUp ArrowDown PageUp PageDown Home End"
                  onClick={handleSheetAction}
                  onKeyDown={handleSheetHeaderKeyDown}
                  className={`relative flex w-full shrink-0 select-none touch-none cursor-grab flex-col items-center justify-start active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--itplace-color-accent)] active:bg-warmCanvas ${bottomSheetHeight <= MOBILE_MAP_COLLAPSED_SHEET_HEIGHT ? 'h-[72px]' : previewPlatform ? 'h-7' : 'h-[68px]'}`}
                  onTouchStart={handleTouchStart}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={() => handleTouchEnd()}
                  onTouchCancel={() => handleTouchEnd(true)}
                  onMouseDown={handleMouseDown}
                >
                  <span aria-hidden="true" className={`flex w-full shrink-0 items-center justify-center ${bottomSheetHeight <= MOBILE_MAP_COLLAPSED_SHEET_HEIGHT ? 'h-6' : previewPlatform ? 'h-7' : 'h-4'}`}>
                    <span className="h-1 w-[42px] rounded-full bg-grey03" />
                  </span>
                  {!previewPlatform ? (
                    <span className="flex min-h-12 w-full items-center justify-between gap-2 px-4 text-left">
                      <span className="flex min-w-0 flex-1 items-center gap-[7px] truncate text-[17px] font-semibold leading-[23px] text-[var(--itplace-color-text)]">
                        <TbMapPin size={14} aria-hidden="true" className="shrink-0 text-[var(--itplace-color-text-secondary)]" />
                        <span className="truncate">{currentLocation}</span>
                      </span>
                      <span className="flex min-h-10 shrink-0 items-center justify-center gap-[3px] rounded-full border border-[var(--itplace-color-border)] px-[9px] text-[13px] font-semibold text-[var(--itplace-color-text-secondary)]">
                        {sheetActionText}{isBottomSheetFull ? <TbChevronDown size={18} aria-hidden="true" /> : <TbChevronUp size={18} aria-hidden="true" />}
                      </span>
                    </span>
                  ) : null}
                </button>

                {/* 사이드바 콘텐츠 */}
                <div
                  id="map-store-sheet-content"
                  aria-hidden={bottomSheetHeight <= MOBILE_MAP_COLLAPSED_SHEET_HEIGHT}
                  inert={bottomSheetHeight <= MOBILE_MAP_COLLAPSED_SHEET_HEIGHT}
                  className="flex-1 min-h-0 max-h-full"
                  style={{
                    visibility:
                      bottomSheetHeight <= MOBILE_MAP_COLLAPSED_SHEET_HEIGHT ? 'hidden' : 'visible',
                    overflowY:
                      bottomSheetHeight > MOBILE_MAP_COLLAPSED_SHEET_HEIGHT && !previewPlatform
                        ? 'auto'
                        : 'hidden',
                  }}
                >
                  {platformGroup ? (
                    <MapStoreGroupChooser platforms={platformGroup} onSelect={handlePlatformSelect} />
                  ) : previewPlatform ? (
                    <MapStorePreview
                      key={previewPlatform.id || `${previewPlatform.partnerId}:${previewPlatform.storeId}`}
                      platform={previewPlatform}
                      nearbyPlatforms={stablePlatforms}
                      onContentHeight={handlePreviewContentHeight}
                      onSelectNearby={handlePlatformSelect}
                      onOpenDetails={openPreviewDetails}
                    />
                  ) : (
                    <SidebarSection
                      platforms={stablePlatforms}
                      isClusterView={shouldUseServerClusterMode}
                      selectedPlatform={selectedPlatform}
                      onPlatformSelect={handlePlatformSelect}
                      currentLocation={currentLocation}
                      mapSelectedCategory={selectedCategory || '전체'}
                      onMapCategorySelect={handleCategorySelect}
                      isLoading={isLoading}
                      error={error}
                      activeTab={activeTab}
                      mapUnavailable={isMapUnavailable}
                      recoverySearchQuery={recoverySearchQuery}
                      onActiveTabChange={handleActiveTabChange}
                      onKeywordSearch={handleKeywordSearch}
                      searchQuery={searchQuery}
                      onBenefitDetailRequest={handleBenefitDetailRequest}
                      benefitDetailIds={
                        benefitDetailCard.isVisible ? benefitDetailCard.benefitIds : null
                      }
                      onBenefitDetailClose={handleBenefitDetailCardClose}
                      userCoords={userCoords}
                      onRecommendationStoreResults={handleRecommendationStoreResults}
                      onSearchPartner={handleKeywordSearch}
                      onBottomSheetReset={resetBottomSheet}
                      onTouchStart={handleTouchStart}
                      onTouchMove={handleTouchMove}
                      onTouchEnd={handleTouchEnd}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
};

function MapStorePreview({
  platform,
  nearbyPlatforms,
  onContentHeight,
  onSelectNearby,
  onOpenDetails,
}: {
  platform: Platform;
  nearbyPlatforms: Platform[];
  onContentHeight: (height: number) => void;
  onSelectNearby: (platform: Platform) => void;
  onOpenDetails: () => void;
}) {
  const { data: referenceData } = useReferenceData();
  const previewContentRef = useRef<HTMLDivElement>(null);
  const previewFooterRef = useRef<HTMLDivElement>(null);
  const lastMeasuredHeightRef = useRef(0);
  useLayoutEffect(() => {
    const content = previewContentRef.current;
    const footer = previewFooterRef.current;
    if (!content || !footer) return;

    const measure = () => {
      const height = content.offsetHeight + footer.offsetHeight;
      if (height === lastMeasuredHeightRef.current) return;
      lastMeasuredHeightRef.current = height;
      onContentHeight(height);
    };
    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(content);
    resizeObserver.observe(footer);
    const mutationObserver = new MutationObserver(measure);
    mutationObserver.observe(content, { childList: true, subtree: true, characterData: true });
    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [onContentHeight]);
  const details = useMapPreviewTiers(platform).filter(({ context }) => Boolean(context?.trim()));
  const carriers = orderedCarriers(details, platform.carrier);
  const [selectedCarrier, setSelectedCarrier] = useState<string | null>(null);
  const activeCarrier = selectedCarrier && carriers.includes(selectedCarrier)
    ? selectedCarrier
    : carriers[0] || platform.carrier || null;
  const offerGroups = groupPlatformOffers(details, activeCarrier ?? undefined, platform.carrier, referenceData);
  const [showMoreBenefits, setShowMoreBenefits] = useState(false);
  const address = platform.roadAddress || platform.address || [platform.city, platform.town, platform.legalDong].filter(Boolean).join(' ') || '주소 정보 없음';
  const directionsUrl = `https://map.kakao.com/link/to/${encodeURIComponent(platform.name)},${platform.latitude},${platform.longitude}`;
  const nearby = nearbyPlatforms
    .filter((item) => item.id !== platform.id || item.partnerId !== platform.partnerId)
    .filter((item) => item.benefitDetails?.some(({ context }) => Boolean(context?.trim())) || item.benefits.length > 0)
    .map((item) => ({ item, distance: distanceBetweenPlatforms(platform, item) }))
    .filter((entry): entry is { item: Platform; distance: number } => entry.distance !== null && entry.distance <= 100)
    .sort((first, second) => first.distance - second.distance);
  const visibleGroups = showMoreBenefits ? offerGroups : offerGroups.slice(0, 2);
  const isEmptyPreview = offerGroups.length === 0 && nearby.length === 0;

  return (
    <section aria-label={`${platform.name} 매장 미리보기`} className="flex h-full min-h-0 flex-col bg-[var(--itplace-color-surface)]">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div ref={previewContentRef} className={`grid ${isEmptyPreview ? 'gap-2 px-4 pb-2 pt-0' : 'gap-4 px-5 pb-4 pt-2'}`}>
          <div className={`flex min-w-0 ${isEmptyPreview ? 'items-center gap-2' : 'items-start gap-3'}`}>
            <SafeImage src={platform.imageUrl} alt={`${platform.partnerName || platform.name} 로고`} className={`${isEmptyPreview ? 'h-10 w-10' : 'h-12 w-12'} shrink-0 rounded-[11px] border border-[#B2B6C2] bg-white object-contain p-0.5`} fallbackLabel={platform.partnerName || platform.name} fallbackClassName="rounded-[11px] bg-white text-[22px] font-bold text-[var(--itplace-color-text-secondary)]" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[19px] font-extrabold leading-[25px] text-[var(--itplace-color-text)]">{platform.name}</h2>
              {isEmptyPreview ? (
                <p className="truncate text-[12px] leading-4 text-[var(--itplace-color-text-secondary)]">{formatDistance(platform.distance)} · {address}</p>
              ) : (
                <>
                  <p className="mt-[3px] text-[13px] leading-[18px] text-[var(--itplace-color-text-secondary)]">{formatDistance(platform.distance)}</p>
                  <p className="mt-[3px] text-[13px] leading-[19px] text-[var(--itplace-color-text-secondary)]">{address}</p>
                </>
              )}
            </div>
          </div>
          {isEmptyPreview ? (
            <p className="border-t border-[var(--itplace-color-border)] pt-2 text-[13px] leading-[19px] text-[var(--itplace-color-text-secondary)]">선택한 통신사의 혜택 정보를 확인할 수 없어요.</p>
          ) : <div className="grid gap-2 border-t border-[var(--itplace-color-border)] pt-3">
              <div className="flex min-h-12 items-center justify-between gap-2">
                <h3 className="shrink-0 text-[17px] font-extrabold leading-6 text-[var(--itplace-color-text)]">이 매장의 혜택</h3>
                {carriers.length > 1 ? (
                  <div className="flex min-w-0 items-center gap-1 overflow-x-auto" role="group" aria-label="통신사별 혜택 선택">
                    {carriers.map((carrier) => {
                      const selected = carrier === activeCarrier;
                      return (
                        <button key={carrier} type="button" aria-label={`${getCarrierLabel(carrier)} 혜택`} aria-pressed={selected} onClick={() => { setSelectedCarrier(carrier); setShowMoreBenefits(false); }} className="grid h-12 min-w-12 shrink-0 place-items-center rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--itplace-color-accent)]">
                          <span className={`grid min-h-7 place-items-center rounded-lg border px-2 text-[13px] font-semibold ${selected ? 'border-[rgb(var(--itplace-rgb-brand-border))] bg-[var(--itplace-color-brand-subtle)] font-bold text-[var(--itplace-color-accent)]' : 'border-[var(--itplace-color-border)] bg-[var(--itplace-color-surface)] text-[var(--itplace-color-text-secondary)]'}`}>{getCarrierLabel(carrier)}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            {visibleGroups.length ? visibleGroups.map((group, index) => (
              <div key={`${group.key}:${index}`} className="grid gap-[5px] rounded-xl bg-[var(--itplace-color-brand-subtle)] p-3">
                <p className="text-[20px] font-extrabold leading-[29px] text-[var(--itplace-color-text)]">{group.context}</p>
                {group.audience ? <p className="text-[13px] font-bold leading-[19px] text-[var(--itplace-color-text-secondary)]">{group.audience}</p> : null}
              </div>
            )) : (
              <p className="text-[13px] font-bold leading-[19px] text-[var(--itplace-color-text-secondary)]">선택한 통신사의 혜택 정보를 확인할 수 없어요.</p>
            )}
            {offerGroups.length > 2 ? (
              <button type="button" aria-expanded={showMoreBenefits} onClick={() => setShowMoreBenefits((value) => !value)} className="min-h-11 justify-self-start px-1 text-[13px] font-bold text-[var(--itplace-color-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--itplace-color-accent)]">
                {showMoreBenefits ? '추가 혜택 접기' : `다른 혜택 ${offerGroups.length - 2}개 보기`}
              </button>
            ) : null}
            </div>}
          {nearby.length ? (
            <div className="grid gap-1 border-t border-[var(--itplace-color-border)] pt-3">
              <h3 className="text-sm font-extrabold leading-5 text-[var(--itplace-color-text)]">주변 100m 혜택</h3>
              {nearby.map(({ item }) => (
                <button key={`${item.id}:${item.partnerId}`} type="button" aria-label={item.name} onClick={() => onSelectNearby(item)} className="flex min-h-12 items-center gap-[9px] px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--itplace-color-accent)]">
                  <SafeImage src={item.imageUrl} alt="" className="h-[42px] w-[42px] shrink-0 rounded-[11px] border border-[#B2B6C2] bg-white object-contain p-0.5" fallbackLabel={item.partnerName || item.name} fallbackClassName="rounded-[11px] bg-white text-base font-bold text-[var(--itplace-color-text-secondary)]" />
                  <span className="min-w-0 truncate text-sm font-bold text-[var(--itplace-color-text)]">{item.name}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <div ref={previewFooterRef} className="grid shrink-0 grid-cols-2 gap-[10px] bg-[var(--itplace-color-surface)] px-5 py-4">
        <a href={directionsUrl} target="_blank" rel="noreferrer" className="flex min-h-[50px] items-center justify-center rounded-xl border border-[#B2B6C2] bg-[var(--itplace-color-surface)] px-3 py-2 text-center text-base font-bold text-[var(--itplace-color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--itplace-color-accent)]">길찾기</a>
        <button type="button" onClick={onOpenDetails} className="min-h-[50px] rounded-xl border border-[var(--itplace-color-brand)] bg-[var(--itplace-color-brand)] px-3 py-2 text-center text-base font-bold text-[var(--itplace-color-on-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--itplace-color-accent)]">혜택 상세</button>
      </div>
    </section>
  );
}

function distanceBetweenPlatforms(first: Platform, second: Platform): number | null {
  const values = [first.latitude, first.longitude, second.latitude, second.longitude];
  if (!values.every(Number.isFinite)) return null;
  const radians = Math.PI / 180;
  const latitudeDelta = (second.latitude - first.latitude) * radians;
  const longitudeDelta = (second.longitude - first.longitude) * radians;
  const firstLatitude = first.latitude * radians;
  const secondLatitude = second.latitude * radians;
  const haversine = Math.sin(latitudeDelta / 2) ** 2 + Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return Math.round(6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine)));
}

function orderedCarriers(details: PlatformBenefit[], storeCarrier?: string | null): string[] {
  const hasTierCarrier = details.some(({ carrier, context }) => Boolean(carrier?.trim() && context?.trim()));
  const fallbackCarrier = hasTierCarrier ? null : storeCarrier;
  const available = new Set(details.filter(({ context }) => Boolean(context?.trim())).map(({ carrier }) => carrier?.trim() || fallbackCarrier).filter((carrier): carrier is string => Boolean(carrier)));
  return ['SKT', 'KT', 'LGU'].filter((carrier) => available.has(carrier));
}

function groupPlatformOffers(details: PlatformBenefit[], selectedCarrier: string | undefined, storeCarrier: string | null | undefined, referenceData: ReturnType<typeof useReferenceData>['data']) {
  const hasTierCarrier = details.some(({ carrier }) => Boolean(carrier?.trim()));
  const fallbackCarrier = hasTierCarrier ? undefined : storeCarrier;
  const groups = new Map<string, { key: string; carrier?: string; context: string; grades: string[]; isAll: boolean; usageType: string }>();
  for (const item of details) {
    const context = item.context?.trim();
    if (!context) continue;
    const carrier = item.carrier?.trim() || fallbackCarrier || undefined;
    if (selectedCarrier ? carrier !== selectedCarrier : Boolean(carrier)) continue;
    const usageType = item.usageType?.trim().toUpperCase() || 'UNKNOWN';
    const key = `${carrier ?? ''}|${item.benefitId ?? ''}|${usageType}|${item.isAll === true ? 'all' : 'grade'}|${context}`;
    const group = groups.get(key) ?? { key, carrier, context, grades: [], isAll: false, usageType };
    group.isAll ||= item.isAll === true;
    if (!item.isAll && item.grade && item.grade !== 'SUMMARY' && !group.grades.includes(item.grade)) group.grades.push(item.grade);
    groups.set(key, group);
  }
  const unique = new Set<string>();
  const includeCarrier = orderedCarriers(details, storeCarrier).length <= 1;
  return [...groups.values()].filter((group) => {
    const grades = group.isAll ? 'all' : [...group.grades].sort().join(',');
    const identity = `${group.carrier ?? ''}|${group.usageType}|${grades}|${group.context}`;
    if (unique.has(identity)) return false;
    unique.add(identity);
    return true;
  }).map((group) => {
    const audience = group.isAll ? '전체 등급' : group.grades.map((grade) => getMembershipGradeLabel(grade, referenceData)).join(' · ');
    return { ...group, audience: audience ? (includeCarrier && group.carrier ? `${getCarrierLabel(group.carrier)} ${audience}` : audience) : '' };
  });
}

function getFirstPlatformBenefitText(platform: Platform, referenceData: ReturnType<typeof useReferenceData>['data']): string {
  const details = (platform.benefitDetails ?? []).filter(({ context }) => Boolean(context?.trim()));
  const carriers = orderedCarriers(details, platform.carrier);
  if (carriers.length > 1) return '통신사별 혜택 보기';
  const groups = groupPlatformOffers(details, carriers[0], platform.carrier, referenceData);
  if (!groups.length) return platform.benefits?.[0] || '혜택 정보를 상세에서 확인해 주세요.';
  if (groups.length > 1) return carriers[0] ? `${getCarrierLabel(carriers[0])} 등급별 혜택 보기` : '등급별 혜택 보기';
  return `${groups[0].audience}${groups[0].audience ? ' · ' : ''}${groups[0].context}`;
}

function MapStoreGroupChooser({ platforms, onSelect }: { platforms: Platform[]; onSelect: (platform: Platform) => void }) {
  const sortedPlatforms = [...platforms].sort((first, second) => first.distance - second.distance);
  const { data: referenceData } = useReferenceData();
  return (
    <section aria-label="같은 건물의 매장 선택" className="grid gap-[10px] px-[18px] pb-4 pt-4">
      <h2 className="text-xs leading-[18px] text-[var(--itplace-color-text-secondary)]">같은 건물의 매장 {sortedPlatforms.length}곳</h2>
      <div className="grid gap-[10px]" role="group" aria-label="매장 목록">
        {sortedPlatforms.map((platform) => (
          <button
            key={`${platform.id}:${platform.partnerId}:${platform.carrier ?? 'ALL'}`}
            type="button"
            aria-label={`${platform.name} (${platform.partnerName || platform.name}), ${formatDistance(platform.distance) ?? '거리 정보 없음'}`}
            onClick={() => onSelect(platform)}
            className="grid w-full gap-[10px] rounded-2xl border border-[#B2B6C2] bg-[var(--itplace-color-canvas)] px-[14px] py-3 text-left shadow-[0_2px_6px_rgba(32,33,36,0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--itplace-color-accent)]"
          >
            <span className="flex min-w-0 items-center gap-[10px]">
            <SafeImage src={platform.imageUrl} alt={`${platform.partnerName || platform.name} 로고`} className="h-12 w-12 shrink-0 rounded-[11px] border border-[#B2B6C2] bg-white object-contain p-0.5" fallbackLabel={platform.partnerName || platform.name} fallbackClassName="rounded-[11px] bg-white text-[18px] font-bold text-[var(--itplace-color-text-secondary)]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold leading-[22px] text-[var(--itplace-color-text)]">{platform.name}</span>
                <span className="block truncate text-xs font-medium leading-[18px] text-[var(--itplace-color-text-secondary)]">{platform.partnerName || platform.name} · {platform.category || platform.business || '제휴처'}</span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-[var(--itplace-color-text-secondary)]">{formatDistance(platform.distance)}</span>
            </span>
            <span className="flex items-start gap-2">
              <TbTicket aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--itplace-color-accent)]" />
              <span className="line-clamp-3 text-[15px] font-semibold leading-[21px] text-[var(--itplace-color-text)]">{getFirstPlatformBenefitText(platform, referenceData)}</span>
            </span>
            {platform.roadAddress || platform.address ? <span className="mt-[-4px] text-xs leading-[17px] text-[var(--itplace-color-text-secondary)]">{platform.roadAddress || platform.address}</span> : null}
          </button>
        ))}
      </div>
    </section>
  );
}

export default MainPageLayout;
