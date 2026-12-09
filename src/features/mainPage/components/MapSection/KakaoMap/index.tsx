import React, { useEffect, useLayoutEffect, useRef, useState, useCallback, useMemo } from 'react';
import { renderToString } from 'react-dom/server';
import {
  MapBounds,
  Platform,
  MapLocation,
  MapCluster,
  MapViewportChangeReason,
} from '../../../types';
import {
  KakaoMap as KakaoMapType,
  KakaoCustomOverlay,
  KakaoMouseEvent,
} from '../../../types/kakao';
import CustomMarker from './CustomMarker';
import { installCustomMarkerImageFallback } from './customMarkerFallback';
import { CUSTOM_MARKER_METRICS, type CustomMarkerMode } from './markerMetrics';
import { getBuildingAddressKey, getMarkerChoicePlacement, groupPlatformsByScreenOverlap } from './markerGroups';
import {
  getKakaoMapSdkStatus,
  KAKAO_MAP_ERROR_EVENT,
  KAKAO_MAP_RETRY_EVENT,
  KAKAO_MAP_READY_EVENT,
} from '@/constants/kakaoMapSdk';

interface KakaoMapProps {
  platforms: Platform[];
  clusters?: MapCluster[];
  useServerClusters?: boolean;
  selectedPlatform?: Platform | null;
  onPlatformSelect: (platform: Platform | null) => void;
  onPlatformGroupSelect?: (platforms: Platform[]) => void;
  onLocationChange?: (location: MapLocation) => void;
  onMapCenterChange?: (location: MapLocation, options?: { showSearchButton?: boolean }) => void;
  mobileSheetBottomInset?: number;
  centerLocation?: { latitude: number; longitude: number } | null;
  initialCenterLocation?: { latitude: number; longitude: number } | null;
  autoLocate?: boolean;
  initialMapLevel?: number;
  onZoomStart?: () => void;
  onMapLevelChange?: (mapLevel: number) => void;
  onViewportChange?: (
    bounds: MapBounds,
    center: MapLocation,
    mapLevel: number,
    reason?: MapViewportChangeReason
  ) => void;
  isRoadviewMode?: boolean;
  onMapClick?: (lat: number, lng: number) => void;
  searchQuery?: string;
  categoryLabels?: Record<string, string>;
}

interface MarkerDisplayPosition {
  latitude: number;
  longitude: number;
  offsetX: number;
  offsetY: number;
  groupKey: string;
}

interface CustomMarkerRegistryEntry {
  overlay: KakaoCustomOverlay;
  element: HTMLDivElement;
  platform: Platform;
  platforms: Platform[];
  positionKey: string;
  contentKey: string;
  clickHandler: (event: MouseEvent) => void;
  keydownHandler: (event: KeyboardEvent) => void;
  isSelected: boolean;
  isChoiceOpen: boolean;
  isAttached: boolean;
}

interface ServerClusterRegistryEntry {
  overlay: KakaoCustomOverlay;
  element: HTMLButtonElement;
  cluster: MapCluster;
  positionKey: string;
  contentKey: string;
  clickHandler: () => void;
}

interface ReconcileMetrics {
  added: number;
  updated: number;
  removed: number;
  count: number;
  durationMs: number;
}

const DEFAULT_MAP_LEVEL = 4;
const DEFAULT_MAP_LOCATION = { latitude: 37.5665, longitude: 126.978 };
const CLUSTER_TAIL_HEIGHT = 9;
const MOBILE_MAP_TOP_OCCLUSION = 120;
const MOBILE_MAP_CONTROLS_RIGHT_INSET = 120;
const MOBILE_MAP_EDGE_CLEARANCE = 8;
const SERVER_CLUSTER_STYLE_VERSION = 'light-map-cluster-v19';
// The Kakao basemap stays light in both app themes, so marker colors stay fixed too.
const LIGHT_MAP_CLUSTER_PALETTE = {
  surface: '#F0EDFC',
  accent: '#6154D9',
  text: '#202124',
  outline: '#686B73',
  count: '#FFFFFF',
} as const;
const CLUSTER_DENSITY_COLORS = {
  low: '#626c7a',
  medium: '#566170',
  high: '#485362',
  extreme: '#3a4554',
} as const;

const createClusterPinArtwork = (size: number, color: string, filled = true) => {
  const height = size + CLUSTER_TAIL_HEIGHT;
  const center = size / 2;
  const radius = center - 2;
  const tailStartY = size - Math.max(8, Math.round(size * 0.2));
  const tailHalfWidth = Math.max(5, Math.round(size * 0.14));
  const fillColor = filled ? color : LIGHT_MAP_CLUSTER_PALETTE.count;
  const strokeColor = filled ? LIGHT_MAP_CLUSTER_PALETTE.count : LIGHT_MAP_CLUSTER_PALETTE.outline;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${size} ${height}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:visible';
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute(
    'd',
    `M${center - tailHalfWidth} ${tailStartY} Q${center - tailHalfWidth * 0.55} ${size + 1} ${center} ${height - 1} Q${center + tailHalfWidth * 0.55} ${size + 1} ${center + tailHalfWidth} ${tailStartY} Z`
  );
  path.setAttribute('fill', fillColor);
  path.setAttribute('stroke', strokeColor);
  path.setAttribute('stroke-width', '3');
  path.setAttribute('stroke-linejoin', 'round');
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx', String(center));
  circle.setAttribute('cy', String(center));
  circle.setAttribute('r', String(radius));
  circle.setAttribute('fill', fillColor);
  circle.setAttribute('stroke', strokeColor);
  circle.setAttribute('stroke-width', '3');
  svg.append(path, circle);
  return svg;
};

const createAdministrativeClusterArtwork = (width: number) => {
  const bodyHeight = 40;
  const height = 49;
  const center = width / 2;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:visible';
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute(
    'd',
    `M14 1 H${width - 14} Q${width - 1} 1 ${width - 1} 14 V${bodyHeight - 13} Q${width - 1} ${bodyHeight - 1} ${width - 14} ${bodyHeight - 1} H${center + 8} L${center} ${height - 1} L${center - 8} ${bodyHeight - 1} H14 Q1 ${bodyHeight - 1} 1 ${bodyHeight - 13} V14 Q1 1 14 1 Z`
  );
  path.setAttribute('fill', LIGHT_MAP_CLUSTER_PALETTE.surface);
  path.setAttribute('stroke', LIGHT_MAP_CLUSTER_PALETTE.accent);
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
};

const markerRegistryKey = (platform: Platform): string =>
  `${platform.id}:${platform.partnerId}:${platform.carrier ?? 'ALL'}`;

const getCategoryPinColor = () => {
  return LIGHT_MAP_CLUSTER_PALETTE.outline;
};

const getClusterDensityColor = (count: number) => {
  if (count < 10) return CLUSTER_DENSITY_COLORS.low;
  if (count < 100) return CLUSTER_DENSITY_COLORS.medium;
  if (count < 1000) return CLUSTER_DENSITY_COLORS.high;
  return CLUSTER_DENSITY_COLORS.extreme;
};

const getClusterDensityShadows = (count: number) => {
  if (count < 10) {
    return { resting: 'rgba(60,68,82,0.18)', active: 'rgba(60,68,82,0.28)' };
  }
  if (count < 100) {
    return { resting: 'rgba(60,68,82,0.21)', active: 'rgba(60,68,82,0.31)' };
  }
  if (count < 1000) {
    return { resting: 'rgba(32,33,32,0.24)', active: 'rgba(32,33,32,0.34)' };
  }
  return { resting: 'rgba(32,33,32,0.27)', active: 'rgba(32,33,32,0.37)' };
};

const updateAdministrativeClusterElement = (
  element: HTMLButtonElement,
  cluster: MapCluster,
  administrativeUnitName: string
) => {
  const accentColor = LIGHT_MAP_CLUSTER_PALETTE.accent;
  const countLabel = String(cluster.count);
  const labelLength = Array.from(administrativeUnitName).length;
  const visualWidth = Math.min(156, Math.max(86, labelLength * 13 + countLabel.length * 7 + 42));
  const shadows = {
    resting: 'rgba(60, 68, 82, 0.18)',
    active: 'rgba(60, 68, 82, 0.28)',
  };
  const ariaLabel = `${administrativeUnitName} 혜택 ${countLabel}곳`;

  element.setAttribute('aria-label', ariaLabel);
  element.setAttribute('title', ariaLabel);
  element.setAttribute('data-itplace-cluster-marker', 'true');
  element.setAttribute('data-cluster-size', String(visualWidth));
  element.dataset.clusterShadow = shadows.resting;
  element.dataset.clusterShadowActive = shadows.active;
  element.style.cssText = [
    'position:relative',
    `width:${visualWidth}px`,
    'height:49px',
    'padding:0',
    'border:0',
    'background:transparent',
    'display:block',
    'cursor:pointer',
    'overflow:visible',
    'font-family:inherit',
    'transform-origin:center bottom',
    'transition:transform 160ms ease,filter 160ms ease',
    `filter:drop-shadow(0 5px 8px ${shadows.resting})`,
  ].join(';');

  const existingContent = element.querySelector<HTMLSpanElement>(
    '[data-administrative-cluster-content="true"]'
  );
  let artwork = element.querySelector<SVGSVGElement>(
    '[data-administrative-cluster-artwork="true"]'
  );
  if (!artwork || artwork.getAttribute('width') !== String(visualWidth)) {
    artwork = createAdministrativeClusterArtwork(visualWidth);
    artwork.dataset.administrativeClusterArtwork = 'true';
  }
  if (existingContent) {
    const existingName = existingContent.querySelector<HTMLSpanElement>(
      '[data-administrative-cluster-name="true"]'
    );
    const existingCount = existingContent.querySelector<HTMLSpanElement>(
      '[data-administrative-cluster-count="true"]'
    );
    if (existingName && existingCount) {
      existingName.textContent = administrativeUnitName;
      existingCount.textContent = countLabel;
      existingCount.style.background = accentColor;
      element.replaceChildren(artwork, existingContent);
      return;
    }
  }

  const content = document.createElement('span');
  content.dataset.administrativeClusterContent = 'true';
  content.style.cssText = [
    'position:absolute',
    'inset:0 0 auto 0',
    'height:40px',
    'padding:0 9px',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'gap:6px',
    'box-sizing:border-box',
  ].join(';');

  const name = document.createElement('span');
  name.dataset.administrativeClusterName = 'true';
  name.textContent = administrativeUnitName;
  name.style.cssText = [
    'min-width:0',
    'overflow:hidden',
    'text-overflow:ellipsis',
    'white-space:nowrap',
    `color:${LIGHT_MAP_CLUSTER_PALETTE.text}`,
    'font-size:13px',
    'font-weight:800',
    'line-height:1',
    'letter-spacing:-0.02em',
  ].join(';');

  const count = document.createElement('span');
  count.dataset.administrativeClusterCount = 'true';
  count.textContent = countLabel;
  count.style.cssText = [
    'flex:0 0 auto',
    'min-width:22px',
    'height:22px',
    'padding:0 6px',
    'border-radius:999px',
    `background:${accentColor}`,
    'display:inline-flex',
    'align-items:center',
    'justify-content:center',
    'box-sizing:border-box',
    `color:${LIGHT_MAP_CLUSTER_PALETTE.count}`,
    'font-size:11px',
    'font-weight:900',
    'line-height:1',
  ].join(';');

  content.replaceChildren(name, count);
  element.replaceChildren(artwork, content);
};

const updateServerClusterElement = (
  element: HTMLButtonElement,
  cluster: MapCluster,
  categoryLabels: Record<string, string>
) => {
  const administrativeUnitName = cluster.administrativeUnitName?.trim();
  if (administrativeUnitName) {
    updateAdministrativeClusterElement(element, cluster, administrativeUnitName);
    return;
  }

  const isSingleLocation = cluster.count <= 1;
  const categoryLabel =
    cluster.category && cluster.category !== '전체'
      ? (categoryLabels[cluster.category] ?? cluster.category)
      : '혜택';
  const accentColor = isSingleLocation
    ? getCategoryPinColor()
    : getClusterDensityColor(cluster.count);
  const badgeSize =
    cluster.count < 10 ? 38 : cluster.count < 100 ? 44 : cluster.count < 1000 ? 50 : 56;
  const visualSize = isSingleLocation ? 38 : badgeSize;
  const height = visualSize + CLUSTER_TAIL_HEIGHT;
  const shadows = isSingleLocation
    ? { resting: 'rgba(45,55,72,0.22)', active: 'rgba(45,55,72,0.31)' }
    : getClusterDensityShadows(cluster.count);
  const ariaLabel = isSingleLocation
    ? `${categoryLabel} 혜택 위치`
    : `${categoryLabel} 혜택 ${cluster.count}곳`;

  element.setAttribute('aria-label', ariaLabel);
  element.setAttribute('title', ariaLabel);
  element.setAttribute('data-itplace-cluster-marker', 'true');
  element.setAttribute('data-cluster-size', String(visualSize));
  element.dataset.clusterShadow = shadows.resting;
  element.dataset.clusterShadowActive = shadows.active;
  element.style.cssText = [
    'position:relative',
    `width:${visualSize}px`,
    `height:${height}px`,
    'padding:0',
    'border:0',
    'background:transparent',
    'display:block',
    'cursor:pointer',
    'line-height:1',
    'overflow:visible',
    'font-family:inherit',
    'transform-origin:center bottom',
    'transition:transform 160ms ease,filter 160ms ease',
    `filter:drop-shadow(0 5px 8px ${shadows.resting})`,
  ].join(';');

  const artwork = createClusterPinArtwork(visualSize, accentColor, !isSingleLocation);
  artwork.dataset.clusterPinArtwork = 'true';
  const badge = document.createElement('span');
  badge.style.cssText = [
    'position:relative',
    'z-index:2',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'gap:1px',
    `width:${visualSize}px`,
    `height:${visualSize - 4}px`,
    'margin:0 auto',
    'box-sizing:border-box',
    'border:0',
    'background:transparent',
    `color:${isSingleLocation ? accentColor : '#FFFFFF'}`,
    `font-size:${isSingleLocation ? 10 : cluster.count < 10 ? 15 : cluster.count < 100 ? 16 : 17}px`,
    'font-weight:900',
    'line-height:1',
    'text-align:center',
    'white-space:nowrap',
  ].join(';');
  if (isSingleLocation) {
    badge.textContent = categoryLabel.slice(0, 2);
  } else {
    badge.textContent = String(cluster.count);
  }

  element.replaceChildren(artwork, badge);
};

const createServerClusterElement = (
  cluster: MapCluster,
  categoryLabels: Record<string, string>
) => {
  const element = document.createElement('button');
  element.type = 'button';
  updateServerClusterElement(element, cluster, categoryLabels);
  const setEmphasis = (active: boolean) => {
    element.style.transform = active ? 'translateY(-2px) scale(1.04)' : '';
    element.style.filter = active
      ? `drop-shadow(0 8px 12px ${element.dataset.clusterShadowActive})`
      : `drop-shadow(0 5px 8px ${element.dataset.clusterShadow})`;
  };
  element.addEventListener('mouseenter', () => setEmphasis(true));
  element.addEventListener('mouseleave', () => setEmphasis(false));
  element.addEventListener('focus', () => setEmphasis(true));
  element.addEventListener('blur', () => setEmphasis(false));
  return element;
};

const logReconcileMetrics = (mode: 'custom' | 'server', metrics: ReconcileMetrics) => {
  if (process.env.NODE_ENV !== 'development') return;

  console.debug(`[KakaoMap] ${mode} marker reconcile`, metrics);
};

const getReconcileDuration = (startedAt: number) =>
  process.env.NODE_ENV === 'development' ? performance.now() - startedAt : 0;

const toDisplayPositionMap = (
  platforms: Platform[],
  map: KakaoMapType | null,
  markerMode: CustomMarkerMode
): Map<string, MarkerDisplayPosition> => {
  const displayPositions = new Map<string, MarkerDisplayPosition>();
  const metric = CUSTOM_MARKER_METRICS[markerMode];
  const validPlatforms = platforms
    .filter((platform) => platform.latitude && platform.longitude)
    .sort((first, second) => markerRegistryKey(first).localeCompare(markerRegistryKey(second)));
  const projection = map?.getProjection();
  const groups = typeof window !== 'undefined' && window.innerWidth <= 767
    ? (() => {
        const groupsByAddress = new Map<string, Platform[]>();
        const groups: Platform[][] = [];
        validPlatforms.forEach((platform) => {
          const addressKey = getBuildingAddressKey(platform);
          if (!addressKey) {
            groups.push([platform]);
            return;
          }
          const group = groupsByAddress.get(addressKey);
          if (group) group.push(platform);
          else {
            const nextGroup = [platform];
            groupsByAddress.set(addressKey, nextGroup);
            groups.push(nextGroup);
          }
        });
        return groups;
      })()
    : projection
      ? groupPlatformsByScreenOverlap(
        validPlatforms,
        (platform) => {
          const point = projection.containerPointFromCoords(
            new window.kakao.maps.LatLng(platform.latitude, platform.longitude)
          );
          return { x: point.x, y: point.y - metric.height / 2 };
        },
        metric.width,
        metric.height
      )
      : validPlatforms.map((platform) => [platform]);

  groups.forEach((group) => {
    const groupKey = markerRegistryKey(group[0]);
    group.forEach((platform) => {
      displayPositions.set(markerRegistryKey(platform), {
        latitude: platform.latitude,
        longitude: platform.longitude,
        offsetX: 0,
        offsetY: 0,
        groupKey,
      });
    });
  });

  return displayPositions;
};

const KakaoMap: React.FC<KakaoMapProps> = ({
  platforms,
  clusters = [],
  useServerClusters = false,
  selectedPlatform,
  onPlatformSelect,
  onPlatformGroupSelect,
  onLocationChange,
  onMapCenterChange,
  mobileSheetBottomInset,
  centerLocation,
  initialCenterLocation,
  autoLocate = true,
  initialMapLevel,
  onZoomStart,
  onMapLevelChange,
  onViewportChange,
  isRoadviewMode = false,
  onMapClick,
  searchQuery = '',
  categoryLabels = {},
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<KakaoMapType | null>(null);
  const customMarkerRegistryRef = useRef(new Map<string, CustomMarkerRegistryEntry>());
  const selectedPlatformOverlayRef = useRef<{
    overlay: KakaoCustomOverlay;
    element: HTMLDivElement;
  } | null>(null);
  const serverClusterRegistryRef = useRef(new Map<string, ServerClusterRegistryEntry>());
  const isAnimatingRef = useRef<boolean>(false);
  const isZoomingRef = useRef<boolean>(false);
  const hasPendingZoomViewportChangeRef = useRef<boolean>(false);
  const areMarkersHiddenRef = useRef<boolean>(false);
  const markerRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zoomSettledTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const centerMoveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressDragEndUntilRef = useRef<number>(0);
  const platformsRef = useRef(platforms);
  const selectedPlatformRef = useRef(selectedPlatform);
  const onPlatformSelectRef = useRef(onPlatformSelect);
  const onPlatformGroupSelectRef = useRef(onPlatformGroupSelect);
  const isRoadviewModeRef = useRef(isRoadviewMode);
  const onMapClickRef = useRef(onMapClick);
  const onLocationChangeRef = useRef(onLocationChange);
  const onMapCenterChangeRef = useRef(onMapCenterChange);
  const mobileSheetBottomInsetRef = useRef(mobileSheetBottomInset);
  const onZoomStartRef = useRef(onZoomStart);
  const onMapLevelChangeRef = useRef(onMapLevelChange);
  const onViewportChangeRef = useRef(onViewportChange);
  const initialCenterLocationRef = useRef(initialCenterLocation);
  const initialMapLevelRef = useRef(initialMapLevel);
  const useServerClustersRef = useRef(useServerClusters);
  const stableMapCenterRef = useRef(initialCenterLocation ?? DEFAULT_MAP_LOCATION);
  platformsRef.current = platforms;
  selectedPlatformRef.current = selectedPlatform;
  onPlatformSelectRef.current = onPlatformSelect;
  onPlatformGroupSelectRef.current = onPlatformGroupSelect;
  isRoadviewModeRef.current = isRoadviewMode;
  onMapClickRef.current = onMapClick;
  onLocationChangeRef.current = onLocationChange;
  onMapCenterChangeRef.current = onMapCenterChange;
  mobileSheetBottomInsetRef.current = mobileSheetBottomInset;
  onZoomStartRef.current = onZoomStart;
  onMapLevelChangeRef.current = onMapLevelChange;
  onViewportChangeRef.current = onViewportChange;
  initialCenterLocationRef.current = initialCenterLocation;
  initialMapLevelRef.current = initialMapLevel;
  useServerClustersRef.current = useServerClusters;
  const userLocationRef = useRef<MapLocation>(initialCenterLocation ?? DEFAULT_MAP_LOCATION);
  const [mapInitializationVersion, setMapInitializationVersion] = useState(0);
  const [markerLayoutVersion, setMarkerLayoutVersion] = useState(0);
  const [currentMapLevel, setCurrentMapLevel] = useState(initialMapLevel ?? DEFAULT_MAP_LEVEL);
  const [visiblePlatforms, setVisiblePlatforms] = useState<Platform[] | null>(null);
  const [sdkLoadError, setSdkLoadError] = useState(false);
  const markerMode: CustomMarkerMode = currentMapLevel >= 4 ? 'compact' : 'full';
  // mapRef is mutable; these versions explicitly invalidate projected screen coordinates.
  const displayPositionByMarkerKey = useMemo(
    () => toDisplayPositionMap(platforms, mapRef.current, markerMode),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mutable map projection is invalidated by viewport events.
    [markerLayoutVersion, markerMode, mapInitializationVersion, platforms]
  );

  const setCustomMarkersVisibility = useCallback((visibility: 'visible' | 'hidden') => {
    areMarkersHiddenRef.current = visibility === 'hidden';

    customMarkerRegistryRef.current.forEach((entry) => {
      const { overlay } = entry;
      const content = overlay.getContent();
      const markerElement =
        content.querySelector<HTMLElement>('[data-itplace-map-marker="true"]') ?? content;

      markerElement.style.visibility = visibility;
      markerElement.style.pointerEvents = visibility === 'hidden' ? 'none' : '';
      if (visibility === 'hidden') {
        entry.isChoiceOpen = false;
        overlay.setZIndex(entry.isSelected ? 1000 : 1);
        const list = overlay
          .getContent()
          .querySelector<HTMLElement>('[data-marker-choice-list="true"]');
        if (list) {
          list.hidden = true;
          overlay
            .getContent()
            .querySelector<HTMLButtonElement>('[data-itplace-map-marker="true"]')
            ?.setAttribute('aria-expanded', 'false');
        }
      }
    });
  }, []);

  const closeMarkerChoiceLists = useCallback(() => {
    customMarkerRegistryRef.current.forEach((entry) => {
      const { element } = entry;
      entry.isChoiceOpen = false;
      entry.overlay.setZIndex(entry.isSelected ? 1000 : 1);
      const list = element.querySelector<HTMLElement>('[data-marker-choice-list="true"]');
      if (list) {
        list.hidden = true;
        element
          .querySelector<HTMLButtonElement>('[data-itplace-map-marker="true"]')
          ?.setAttribute('aria-expanded', 'false');
      }
    });
  }, []);

  const setSelectedPlatformOverlayVisibility = useCallback((visibility: 'visible' | 'hidden') => {
    const marker = selectedPlatformOverlayRef.current?.element.querySelector<HTMLElement>(
      '[data-itplace-map-marker="true"]'
    );
    if (!marker) return;
    marker.style.visibility = visibility;
    marker.style.pointerEvents = visibility === 'hidden' ? 'none' : '';
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!useServerClusters || !selectedPlatform || !map) return;

    const element = document.createElement('div');
    element.innerHTML = renderToString(
      <CustomMarker
        imageUrl={selectedPlatform.imageUrl}
        name={selectedPlatform.name}
        isSelected
        mode={markerMode}
        offsetX={0}
        offsetY={0}
      />
    );
    installCustomMarkerImageFallback(element);
    element.setAttribute('aria-hidden', 'true');
    element.setAttribute('inert', '');
    const markerElement = element.querySelector<HTMLElement>('[data-itplace-map-marker="true"]');
    if (markerElement) {
      const isZooming = isZoomingRef.current || hasPendingZoomViewportChangeRef.current;
      markerElement.style.visibility = isZooming ? 'hidden' : 'visible';
      markerElement.style.pointerEvents = isZooming ? 'none' : '';
    }

    const overlay = new window.kakao.maps.CustomOverlay({
      position: new window.kakao.maps.LatLng(selectedPlatform.latitude, selectedPlatform.longitude),
      content: element,
      clickable: false,
      xAnchor: 0.5,
      yAnchor: 1,
      zIndex: 1000,
    });
    const entry = { overlay, element };
    selectedPlatformOverlayRef.current = entry;
    overlay.setMap(map);

    return () => {
      overlay.setMap(null);
      if (selectedPlatformOverlayRef.current === entry) {
        selectedPlatformOverlayRef.current = null;
      }
    };
  }, [mapInitializationVersion, markerMode, selectedPlatform, useServerClusters]);

  const setServerClustersVisibility = useCallback((visibility: 'visible' | 'hidden') => {
    const isVisible = visibility === 'visible';

    serverClusterRegistryRef.current.forEach(({ overlay, element }) => {
      overlay.setVisible(isVisible);
      element.style.visibility = visibility;
      element.style.pointerEvents = visibility === 'hidden' ? 'none' : '';
    });
  }, []);

  const clearServerClusterRegistry = useCallback(() => {
    const registry = serverClusterRegistryRef.current;
    const removedCount = registry.size;

    setServerClustersVisibility('hidden');
    registry.forEach(({ overlay, element, clickHandler }) => {
      element.removeEventListener('click', clickHandler);
      overlay.setMap(null);
    });
    registry.clear();

    return removedCount;
  }, [setServerClustersVisibility]);

  const revealCustomMarkersAfterZoom = useCallback(() => {
    if (markerRevealTimerRef.current) {
      clearTimeout(markerRevealTimerRef.current);
    }

    markerRevealTimerRef.current = setTimeout(() => {
      markerRevealTimerRef.current = null;
      if (isZoomingRef.current || hasPendingZoomViewportChangeRef.current) return;
      if (useServerClustersRef.current) {
        setSelectedPlatformOverlayVisibility('visible');
        return;
      }
      setCustomMarkersVisibility('visible');
    }, 120);
  }, [setCustomMarkersVisibility, setSelectedPlatformOverlayVisibility]);

  const notifyMapZoomState = useCallback((isZooming: boolean) => {
    window.dispatchEvent(new CustomEvent('itplace:map-zoom-state', { detail: { isZooming } }));
  }, []);

  const notifyViewportChange = useCallback((reason: MapViewportChangeReason = 'interaction') => {
    if (!mapRef.current || !onViewportChangeRef.current) {
      return;
    }

    const map = mapRef.current;
    const bounds = map.getBounds();
    const southWest = bounds.getSouthWest();
    const northEast = bounds.getNorthEast();
    const center = map.getCenter();

    onViewportChangeRef.current(
      {
        minLat: southWest.getLat(),
        minLng: southWest.getLng(),
        maxLat: northEast.getLat(),
        maxLng: northEast.getLng(),
      },
      {
        latitude: center.getLat(),
        longitude: center.getLng(),
      },
      map.getLevel(),
      reason
    );
  }, []);

  const settleZoomStateAfterDelay = useCallback(() => {
    if (zoomSettledTimerRef.current) {
      clearTimeout(zoomSettledTimerRef.current);
    }

    zoomSettledTimerRef.current = setTimeout(() => {
      zoomSettledTimerRef.current = null;
      if (!hasPendingZoomViewportChangeRef.current) return;

      hasPendingZoomViewportChangeRef.current = false;
      isZoomingRef.current = false;
      notifyViewportChange();
      notifyMapZoomState(false);
      revealCustomMarkersAfterZoom();
    }, 300);
  }, [notifyMapZoomState, notifyViewportChange, revealCustomMarkersAfterZoom]);

  useEffect(() => {
    const customMarkerRegistry = customMarkerRegistryRef.current;
    const serverClusterRegistry = serverClusterRegistryRef.current;

    return () => {
      if (markerRevealTimerRef.current) {
        clearTimeout(markerRevealTimerRef.current);
      }
      if (zoomSettledTimerRef.current) {
        clearTimeout(zoomSettledTimerRef.current);
      }
      customMarkerRegistry.forEach(({ overlay, element, clickHandler, keydownHandler }) => {
        element.removeEventListener('click', clickHandler);
        element.removeEventListener('keydown', keydownHandler);
        overlay.setMap(null);
      });
      customMarkerRegistry.clear();
      serverClusterRegistry.forEach(({ overlay, element, clickHandler }) => {
        element.removeEventListener('click', clickHandler);
        overlay.setMap(null);
      });
      serverClusterRegistry.clear();
    };
  }, []);

  // Viewport 내 플랫폼 필터링 함수
  const updateVisiblePlatforms = useCallback(() => {
    // 애니메이션 중이면 업데이트 중단
    if (isAnimatingRef.current || !mapRef.current) {
      return;
    }

    const latestPlatforms = platformsRef.current;

    // platforms가 빈 배열이면 visiblePlatforms도 빈 배열로 설정
    if (!latestPlatforms.length) {
      setVisiblePlatforms((current) => (current?.length === 0 ? current : []));
      return;
    }

    const bounds = mapRef.current.getBounds();
    const southWest = bounds.getSouthWest();
    const northEast = bounds.getNorthEast();
    const minLat = southWest.getLat();
    const minLng = southWest.getLng();
    const maxLat = northEast.getLat();
    const maxLng = northEast.getLng();

    const filtered = latestPlatforms.filter((platform) => {
      // 좌표가 없는 플랫폼은 제외
      if (
        !platform.latitude ||
        !platform.longitude ||
        platform.latitude === 0 ||
        platform.longitude === 0
      ) {
        return false;
      }

      return (
        platform.latitude >= minLat &&
        platform.latitude <= maxLat &&
        platform.longitude >= minLng &&
        platform.longitude <= maxLng
      );
    });

    setVisiblePlatforms((current) =>
      current?.length === filtered.length &&
      filtered.every((platform, index) => platform === current[index])
        ? current
        : filtered
    );
  }, []);

  // 사용자 현재 위치 가져오기
  useEffect(() => {
    if (!autoLocate) return;

    let isCanceled = false;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (isCanceled) return;

          const location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          userLocationRef.current = location;
          onLocationChangeRef.current?.(location);
        },
        () => {
          if (isCanceled) return;

          // 기본 위치 (서울시청)
          userLocationRef.current = DEFAULT_MAP_LOCATION;
          onLocationChangeRef.current?.(DEFAULT_MAP_LOCATION);
        }
      );
    }

    return () => {
      isCanceled = true;
    };
  }, [autoLocate]);

  // 카카오맵 초기화
  useEffect(() => {
    const mapContainerElement = mapContainer.current;
    if (!mapContainerElement || mapRef.current) return;

    let isDisposed = false;
    let initializeRetryTimer: ReturnType<typeof setTimeout> | null = null;
    let initialViewportTimer: ReturnType<typeof setTimeout> | null = null;
    let containerResizeObserver: ResizeObserver | null = null;
    let containerResizeFallback: (() => void) | null = null;
    let containerResizeFrame: number | null = null;
    let containerResizeTimer: ReturnType<typeof setTimeout> | null = null;
    let isContainerResizePending = false;
    let initializedMap: KakaoMapType | null = null;
    const mapEventListeners: Array<{
      type: string;
      handler: (...args: unknown[]) => void;
    }> = [];

    const addMapEventListener = (
      map: KakaoMapType,
      type: string,
      handler: (...args: unknown[]) => void
    ) => {
      window.kakao.maps.event.addListener(map, type, handler);
      mapEventListeners.push({ type, handler });
    };

    const initializeMap = () => {
      if (
        isDisposed ||
        mapRef.current ||
        typeof window.kakao?.maps?.Map !== 'function' ||
        typeof window.kakao?.maps?.LatLng !== 'function'
      ) {
        return;
      }

      setSdkLoadError(false);

      // 컨테이너 크기가 확정될 때까지 대기
      const containerWidth = mapContainerElement.offsetWidth;
      const containerHeight = mapContainerElement.offsetHeight;

      if (!containerWidth || !containerHeight) {
        if (initializeRetryTimer) {
          clearTimeout(initializeRetryTimer);
        }
        initializeRetryTimer = setTimeout(initializeMap, 100);
        return;
      }

      const initialCenter = initialCenterLocationRef.current ?? userLocationRef.current;
      const options = {
        center: new window.kakao.maps.LatLng(initialCenter.latitude, initialCenter.longitude),
        level: initialMapLevelRef.current ?? DEFAULT_MAP_LEVEL,
      };

      mapContainerElement.replaceChildren();
      const map = new window.kakao.maps.Map(mapContainerElement, options);
      initializedMap = map;
      mapRef.current = map;
      stableMapCenterRef.current = {
        latitude: initialCenter.latitude,
        longitude: initialCenter.longitude,
      };
      setCurrentMapLevel(map.getLevel());
      setMapInitializationVersion((version) => version + 1);

      const rememberMapCenter = () => {
        const center = map.getCenter();
        stableMapCenterRef.current = {
          latitude: center.getLat(),
          longitude: center.getLng(),
        };
      };

      let previousWidth = containerWidth;
      let previousHeight = containerHeight;
      const relayoutForCurrentSize = () => {
        if (isDisposed || mapRef.current !== map) return;

        const center = stableMapCenterRef.current;
        map.relayout();
        if (!isAnimatingRef.current && !isZoomingRef.current) {
          map.setCenter(new window.kakao.maps.LatLng(center.latitude, center.longitude));
        }
      };
      const relayoutForContainerSize = (width: number, height: number) => {
        const nextWidth = Math.round(width);
        const nextHeight = Math.round(height);
        if (
          isDisposed ||
          mapRef.current !== map ||
          nextWidth <= 0 ||
          nextHeight <= 0 ||
          (nextWidth === previousWidth && nextHeight === previousHeight)
        ) {
          return;
        }

        previousWidth = nextWidth;
        previousHeight = nextHeight;
        isContainerResizePending = true;
        if (containerResizeFrame === null) {
          containerResizeFrame = requestAnimationFrame(() => {
            containerResizeFrame = null;
            relayoutForCurrentSize();
          });
        }
        if (containerResizeTimer !== null) {
          clearTimeout(containerResizeTimer);
        }
        containerResizeTimer = setTimeout(() => {
          containerResizeTimer = null;
          if (isDisposed || mapRef.current !== map) {
            isContainerResizePending = false;
            return;
          }
          if (containerResizeFrame !== null) {
            cancelAnimationFrame(containerResizeFrame);
            containerResizeFrame = null;
            relayoutForCurrentSize();
          }
          isContainerResizePending = false;
          updateVisiblePlatforms();
          notifyViewportChange('resize');
          setMarkerLayoutVersion((version) => version + 1);
        }, 150);
      };

      if (typeof ResizeObserver !== 'undefined') {
        containerResizeObserver = new ResizeObserver(([entry]) => {
          if (entry) {
            relayoutForContainerSize(entry.contentRect.width, entry.contentRect.height);
          }
        });
        containerResizeObserver.observe(mapContainerElement);
      } else {
        containerResizeFallback = () =>
          relayoutForContainerSize(
            mapContainerElement.offsetWidth,
            mapContainerElement.offsetHeight
          );
        window.addEventListener('resize', containerResizeFallback);
      }

      addMapEventListener(map, 'center_changed', () => {
        if (!isContainerResizePending) rememberMapCenter();
      });

      // 줌 시작 - 애니메이션 상태 시작
      addMapEventListener(map, 'zoom_start', () => {
        if (markerRevealTimerRef.current) {
          clearTimeout(markerRevealTimerRef.current);
          markerRevealTimerRef.current = null;
        }
        if (zoomSettledTimerRef.current) {
          clearTimeout(zoomSettledTimerRef.current);
          zoomSettledTimerRef.current = null;
        }

        isAnimatingRef.current = true;
        isZoomingRef.current = true;
        hasPendingZoomViewportChangeRef.current = true;
        onZoomStartRef.current?.();
        suppressDragEndUntilRef.current = Date.now() + 700;
        notifyMapZoomState(true);
        setCustomMarkersVisibility('hidden');
        setSelectedPlatformOverlayVisibility('hidden');
        clearServerClusterRegistry();
      });

      // 줌 변경 완료 - 상세 마커 크기와 viewport 결과를 갱신한다.
      addMapEventListener(map, 'zoom_changed', () => {
        const level = map.getLevel();
        setCurrentMapLevel(level);
        onMapLevelChangeRef.current?.(level);
        setMarkerLayoutVersion((version) => version + 1);

        isAnimatingRef.current = false;
        suppressDragEndUntilRef.current = Date.now() + 700;

        requestAnimationFrame(updateVisiblePlatforms);
        revealCustomMarkersAfterZoom();
        settleZoomStateAfterDelay();
      });

      addMapEventListener(map, 'idle', () => {
        if (!hasPendingZoomViewportChangeRef.current) {
          closeMarkerChoiceLists();
          setMarkerLayoutVersion((version) => version + 1);
          return;
        }

        rememberMapCenter();

        hasPendingZoomViewportChangeRef.current = false;
        if (zoomSettledTimerRef.current) {
          clearTimeout(zoomSettledTimerRef.current);
          zoomSettledTimerRef.current = null;
        }

        isAnimatingRef.current = false;
        isZoomingRef.current = false;
        const level = map.getLevel();
        setMarkerLayoutVersion((version) => version + 1);
        setCurrentMapLevel(level);
        onMapLevelChangeRef.current?.(level);
        updateVisiblePlatforms();
        notifyViewportChange();
        notifyMapZoomState(false);
        revealCustomMarkersAfterZoom();
      });

      // 드래그 시작 - 애니메이션 상태 시작
      addMapEventListener(map, 'dragstart', () => {
        isAnimatingRef.current = true;
        closeMarkerChoiceLists();
      });

      // 드래그 종료 - 애니메이션 완료 후 업데이트
      addMapEventListener(map, 'dragend', () => {
        isAnimatingRef.current = false;

        const isDragEndFromZoom =
          isZoomingRef.current || Date.now() < suppressDragEndUntilRef.current;

        // 줌으로 인한 dragend가 아닌 실제 드래그일 때만 onMapCenterChange 호출
        if (!isDragEndFromZoom && onMapCenterChangeRef.current) {
          const center = map.getCenter();
          const centerLocation: MapLocation = {
            latitude: center.getLat(),
            longitude: center.getLng(),
          };
          stableMapCenterRef.current = centerLocation;
          onMapCenterChangeRef.current(centerLocation);
        } else if (!isDragEndFromZoom) {
          rememberMapCenter();
        }
        if (!isDragEndFromZoom) {
          updateVisiblePlatforms();
          notifyViewportChange();
          setMarkerLayoutVersion((version) => version + 1);
        }
      });

      // 초기화 후 크기 재조정
      initialViewportTimer = setTimeout(() => {
        if (isDisposed) return;

        if (map && map.relayout) {
          map.relayout();
        }
        updateVisiblePlatforms();
        notifyViewportChange();
      }, 100);
    };

    const handleSdkReady = () => initializeMap();
    const handleSdkError = () => {
      if (!mapRef.current) setSdkLoadError(true);
    };

    window.addEventListener(KAKAO_MAP_READY_EVENT, handleSdkReady);
    window.addEventListener(KAKAO_MAP_ERROR_EVENT, handleSdkError);

    if (getKakaoMapSdkStatus() === 'ready') {
      initializeMap();
    } else if (getKakaoMapSdkStatus() === 'error') {
      handleSdkError();
    }

    return () => {
      isDisposed = true;

      if (initializeRetryTimer) {
        clearTimeout(initializeRetryTimer);
      }
      if (initialViewportTimer) {
        clearTimeout(initialViewportTimer);
      }
      containerResizeObserver?.disconnect();
      isContainerResizePending = false;
      if (containerResizeFrame !== null) {
        cancelAnimationFrame(containerResizeFrame);
      }
      if (containerResizeFallback) {
        window.removeEventListener('resize', containerResizeFallback);
      }
      if (containerResizeTimer !== null) {
        clearTimeout(containerResizeTimer);
      }
      window.removeEventListener(KAKAO_MAP_READY_EVENT, handleSdkReady);
      window.removeEventListener(KAKAO_MAP_ERROR_EVENT, handleSdkError);

      if (initializedMap && window.kakao?.maps?.event.removeListener) {
        mapEventListeners.forEach(({ type, handler }) => {
          window.kakao.maps.event.removeListener?.(initializedMap!, type, handler);
        });
      }

      if (initializedMap && mapRef.current === initializedMap) {
        mapContainerElement.replaceChildren();
        mapRef.current = null;
      }
    };
  }, [
    clearServerClusterRegistry,
    notifyViewportChange,
    notifyMapZoomState,
    setSelectedPlatformOverlayVisibility,
    closeMarkerChoiceLists,
    revealCustomMarkersAfterZoom,
    setCustomMarkersVisibility,
    setServerClustersVisibility,
    settleZoomStateAfterDelay,
    updateVisiblePlatforms,
  ]);

  // platforms 데이터가 변경되면 visiblePlatforms 업데이트 (지연 처리)
  useEffect(() => {
    let updateTimer: ReturnType<typeof setTimeout> | null = null;

    // 애니메이션 중이거나 줌 중이면 잠시 후 업데이트
    if (isAnimatingRef.current || isZoomingRef.current) {
      updateTimer = setTimeout(() => {
        updateVisiblePlatforms();
      }, 250); // 지도 이동 완료 대기
    } else {
      updateVisiblePlatforms();
    }

    return () => {
      if (updateTimer) {
        clearTimeout(updateTimer);
      }
    };
  }, [platforms, updateVisiblePlatforms]);

  // 로드뷰 모드 클릭 이벤트 관리
  useEffect(() => {
    if (!mapRef.current || !onMapClick) return;

    const map = mapRef.current;
    let clickListener: ((mouseEvent?: KakaoMouseEvent) => void) | null = null;

    if (isRoadviewMode) {
      clickListener = (mouseEvent?: KakaoMouseEvent) => {
        if (mouseEvent && mouseEvent.latLng) {
          const clickedLatLng = mouseEvent.latLng;
          const lat = clickedLatLng.getLat();
          const lng = clickedLatLng.getLng();
          onMapClick(lat, lng);
        }
      };

      window.kakao.maps.event.addListener(
        map,
        'click',
        clickListener as (...args: unknown[]) => void
      );
    }

    return () => {
      if (clickListener && window.kakao.maps.event.removeListener) {
        window.kakao.maps.event.removeListener(
          map,
          'click',
          clickListener as (...args: unknown[]) => void
        );
      }
    };
  }, [isRoadviewMode, onMapClick]);

  useLayoutEffect(() => {
    if (!mapRef.current) return;

    const startedAt = process.env.NODE_ENV === 'development' ? performance.now() : 0;
    let added = 0;
    let updated = 0;
    let removed = 0;
    const registry = serverClusterRegistryRef.current;

    // Kakao SDK가 이전 overlay DOM을 정리하기 전에 새 overlay를 붙여도
    // 서로 다른 클러스터 세대가 동시에 그려지지 않도록 먼저 감춘다.
    setServerClustersVisibility('hidden');

    if (!useServerClusters) {
      removed += clearServerClusterRegistry();

      // 5→4 전환에서 서버 클러스터가 해제된 뒤 새 상세 마커가 hidden 상태를
      // 상속하지 않도록 visibility 기준을 먼저 복구한다.
      setCustomMarkersVisibility('visible');

      if (removed > 0) {
        logReconcileMetrics('server', {
          added,
          updated,
          removed,
          count: 0,
          durationMs: getReconcileDuration(startedAt),
        });
      }
      return;
    }

    const map = mapRef.current;
    customMarkerRegistryRef.current.forEach((entry) => {
      if (entry.isAttached) {
        entry.overlay.setMap(null);
        entry.isAttached = false;
      }
    });

    const desiredClusters = new Map(clusters.map((cluster) => [cluster.clusterId, cluster]));

    registry.forEach((entry, clusterId) => {
      if (desiredClusters.has(clusterId)) return;

      entry.element.removeEventListener('click', entry.clickHandler);
      entry.overlay.setMap(null);
      registry.delete(clusterId);
      removed += 1;
    });

    desiredClusters.forEach((cluster, clusterId) => {
      const positionKey = `${cluster.latitude}:${cluster.longitude}`;
      const contentKey = JSON.stringify([
        SERVER_CLUSTER_STYLE_VERSION,
        cluster.category,
        cluster.count,
        cluster.administrativeUnitType,
        cluster.administrativeUnitName,
        cluster.targetMapLevel,
      ]);
      const existingEntry = registry.get(clusterId);

      if (existingEntry) {
        let didUpdate = false;
        existingEntry.cluster = cluster;

        if (existingEntry.positionKey !== positionKey) {
          existingEntry.overlay.setPosition(
            new window.kakao.maps.LatLng(cluster.latitude, cluster.longitude)
          );
          existingEntry.positionKey = positionKey;
          didUpdate = true;
        }
        if (existingEntry.contentKey !== contentKey) {
          updateServerClusterElement(existingEntry.element, cluster, categoryLabels);
          existingEntry.contentKey = contentKey;
          didUpdate = true;
        }

        if (didUpdate) updated += 1;
        return;
      }

      const element = createServerClusterElement(cluster, categoryLabels);
      const clickHandler = () => {
        const latestCluster = serverClusterRegistryRef.current.get(clusterId)?.cluster;
        const currentMap = mapRef.current;
        if (!latestCluster || !currentMap) return;

        if (isRoadviewModeRef.current) {
          onMapClickRef.current?.(latestCluster.latitude, latestCluster.longitude);
          return;
        }

        const currentLevel = currentMap.getLevel();
        const requestedTargetLevel = latestCluster.targetMapLevel;
        const nextLevel =
          typeof requestedTargetLevel === 'number' && requestedTargetLevel < currentLevel
            ? Math.max(1, requestedTargetLevel)
            : Math.max(1, currentLevel - 1);
        currentMap.setLevel(nextLevel, {
          anchor: new window.kakao.maps.LatLng(latestCluster.latitude, latestCluster.longitude),
        });
      };
      element.addEventListener('click', clickHandler);

      const overlay = new window.kakao.maps.CustomOverlay({
        position: new window.kakao.maps.LatLng(cluster.latitude, cluster.longitude),
        content: element,
        clickable: true,
        xAnchor: 0.5,
        yAnchor: 1,
        zIndex: 20,
      });
      overlay.setMap(map);
      registry.set(clusterId, {
        overlay,
        element,
        cluster,
        positionKey,
        contentKey,
        clickHandler,
      });
      added += 1;
    });

    // 줌 중에는 이전 행정구역 스냅샷과 새 스냅샷이 한 프레임이라도
    // 함께 노출되지 않도록 숨긴 상태를 유지한다. 줌이 끝난 뒤 도착한
    // 최신 클러스터 스냅샷을 reconcile할 때만 다시 표시한다.
    setServerClustersVisibility(
      isZoomingRef.current || hasPendingZoomViewportChangeRef.current ? 'hidden' : 'visible'
    );

    logReconcileMetrics('server', {
      added,
      updated,
      removed,
      count: registry.size,
      durationMs: getReconcileDuration(startedAt),
    });
  }, [
    clusters,
    clearServerClusterRegistry,
    mapInitializationVersion,
    setCustomMarkersVisibility,
    setServerClustersVisibility,
    useServerClusters,
    categoryLabels,
  ]);

  // 마커 업데이트 useEffect
  useEffect(() => {
    if (!mapRef.current || isAnimatingRef.current) return;

    const startedAt = process.env.NODE_ENV === 'development' ? performance.now() : 0;
    const map = mapRef.current;
    const customRegistry = customMarkerRegistryRef.current;
    let added = 0;
    let updated = 0;
    let removed = 0;

    // viewport 계산 전에는 전체 결과를 사용하고, 계산 후에는 빈 viewport도 그대로 반영한다.
    const renderCandidates = visiblePlatforms ?? platforms;
    const platformsToRender = (
      selectedPlatform && !useServerClusters
        ? [...renderCandidates, selectedPlatform]
        : renderCandidates
    ).filter((platform) =>
      Boolean(
        platform.latitude &&
          platform.longitude &&
          platform.latitude !== 0 &&
          platform.longitude !== 0
      )
    );
    const groupedPlatforms = new Map<string, Platform[]>();
    platformsToRender.forEach((platform) => {
      const groupKey =
        displayPositionByMarkerKey.get(markerRegistryKey(platform))?.groupKey ??
        markerRegistryKey(platform);
      const group = groupedPlatforms.get(groupKey);
      if (group) group.push(platform);
      else groupedPlatforms.set(groupKey, [platform]);
    });
    const platformsByMarkerKey = new Map<string, Platform[]>();
    const desiredPlatforms = new Map<string, Platform>();
    groupedPlatforms.forEach((group, groupKey) => {
      const orderedGroup = [...group].sort((first, second) => {
        const storeOrder = first.storeId - second.storeId;
        return storeOrder !== 0
          ? storeOrder
          : markerRegistryKey(first).localeCompare(markerRegistryKey(second));
      });
      const representative =
        group.find((platform) => markerRegistryKey(platform) === groupKey) ?? group[0];
      desiredPlatforms.set(groupKey, representative);
      platformsByMarkerKey.set(groupKey, orderedGroup);
    });
    const selectedMarkerKey = (() => {
      if (!selectedPlatform) return null;

      return (
        [...platformsByMarkerKey.entries()].find(([, group]) =>
          group.some(
            (platform) =>
              platform.id === selectedPlatform.id &&
              platform.partnerId === selectedPlatform.partnerId
          )
        )?.[0] ?? null
      );
    })();

    if (!useServerClusters) {
      customRegistry.forEach((entry, platformId) => {
        if (desiredPlatforms.has(platformId)) return;

        entry.element.removeEventListener('click', entry.clickHandler);
        entry.element.removeEventListener('keydown', entry.keydownHandler);
        entry.overlay.setMap(null);
        customRegistry.delete(platformId);
        removed += 1;
      });

      desiredPlatforms.forEach((platform, platformId) => {
        const displayPosition = displayPositionByMarkerKey.get(platformId) ?? {
          latitude: platform.latitude,
          longitude: platform.longitude,
          offsetX: 0,
          offsetY: 0,
          groupKey: platformId,
        };
        const overlapPlatforms = platformsByMarkerKey.get(platformId) ?? [platform];
        const positionKey = `${displayPosition.latitude}:${displayPosition.longitude}`;
        const isSelected = selectedMarkerKey === platformId;
        const contentKey = JSON.stringify([
          markerMode,
          displayPosition.offsetX,
          displayPosition.offsetY,
          platform.imageUrl ?? '',
          platform.name,
          overlapPlatforms.map((item) => `${markerRegistryKey(item)}:${item.distance}`).join('|'),
          isSelected,
        ]);
        const existingEntry = customRegistry.get(platformId);

        if (existingEntry) {
          let didUpdate = false;
          existingEntry.platform = platform;
          existingEntry.platforms = overlapPlatforms;
          existingEntry.isSelected = isSelected;

          if (existingEntry.positionKey !== positionKey) {
            existingEntry.overlay.setPosition(
              new window.kakao.maps.LatLng(displayPosition.latitude, displayPosition.longitude)
            );
            existingEntry.positionKey = positionKey;
            didUpdate = true;
          }

          if (existingEntry.contentKey !== contentKey) {
            existingEntry.element.innerHTML = renderToString(
              <CustomMarker
                imageUrl={platform.imageUrl}
                name={platform.name}
                isSelected={isSelected}
                mode={markerMode}
                offsetX={displayPosition.offsetX}
                offsetY={displayPosition.offsetY}
                overlapPlatforms={overlapPlatforms}
              />
            );
            installCustomMarkerImageFallback(existingEntry.element);
            const markerElement =
              existingEntry.element.querySelector<HTMLElement>(
                '[data-itplace-map-marker="true"]'
              ) ?? existingEntry.element;
            markerElement.style.visibility = areMarkersHiddenRef.current ? 'hidden' : 'visible';
            markerElement.style.pointerEvents = areMarkersHiddenRef.current ? 'none' : '';
            if (!existingEntry.isChoiceOpen) existingEntry.overlay.setZIndex(isSelected ? 1000 : 1);
            existingEntry.contentKey = contentKey;
            didUpdate = true;
          }

          if (!existingEntry.isAttached) {
            existingEntry.overlay.setMap(map);
            existingEntry.isAttached = true;
            didUpdate = true;
          }

          if (didUpdate) updated += 1;
          return;
        }

        const markerElement = document.createElement('div');
        markerElement.innerHTML = renderToString(
          <CustomMarker
            imageUrl={platform.imageUrl}
            name={platform.name}
            isSelected={isSelected}
            mode={markerMode}
            offsetX={displayPosition.offsetX}
            offsetY={displayPosition.offsetY}
            overlapPlatforms={overlapPlatforms}
          />
        );
        installCustomMarkerImageFallback(markerElement);
        const markerVisualElement =
          markerElement.querySelector<HTMLElement>('[data-itplace-map-marker="true"]') ??
          markerElement;
        markerVisualElement.style.visibility = areMarkersHiddenRef.current ? 'hidden' : 'visible';
        markerVisualElement.style.pointerEvents = areMarkersHiddenRef.current ? 'none' : '';

        const clickHandler = (event: MouseEvent) => {
          const entry = customMarkerRegistryRef.current.get(platformId);
          if (!entry) return;
          const target = event.target as HTMLElement;
          const choice = target.closest<HTMLElement>('[data-marker-choice-key]');
          if (choice) {
            const selected = entry.platforms.find(
              (item) => markerRegistryKey(item) === choice.dataset.markerChoiceKey
            );
            if (selected) {
              const list = entry.element.querySelector<HTMLElement>(
                '[data-marker-choice-list="true"]'
              );
              if (list) list.hidden = true;
              entry.isChoiceOpen = false;
              entry.overlay.setZIndex(entry.isSelected ? 1000 : 1);
              entry.element
                .querySelector<HTMLButtonElement>('[data-itplace-map-marker="true"]')
                ?.setAttribute('aria-expanded', 'false');
              if (isRoadviewModeRef.current)
                onMapClickRef.current?.(selected.latitude, selected.longitude);
              else onPlatformSelectRef.current(selected);
            }
            return;
          }
          const markerButton = target.closest<HTMLButtonElement>(
            '[data-itplace-map-marker="true"]'
          );
          if (!markerButton) return;
          if (entry.platforms.length > 1) {
            if (window.innerWidth <= 767 && onPlatformGroupSelectRef.current) {
              onPlatformGroupSelectRef.current(entry.platforms);
              return;
            }
            const list = entry.element.querySelector<HTMLElement>(
              '[data-marker-choice-list="true"]'
            );
            if (!list) return;
            list.hidden = !list.hidden;
            entry.isChoiceOpen = !list.hidden;
            entry.overlay.setZIndex(entry.isChoiceOpen ? 10000 : entry.isSelected ? 1000 : 1);
            markerButton.setAttribute('aria-expanded', String(!list.hidden));
            if (!list.hidden) {
              const groupElement = entry.element.querySelector<HTMLElement>(
                '[data-marker-group="true"]'
              );
              const groupRect = groupElement?.getBoundingClientRect();
              const mapRect = mapContainer.current?.getBoundingClientRect();
              const anchorRect = markerButton.getBoundingClientRect();
              if (groupRect && mapRect) {
                const placement = getMarkerChoicePlacement(
                  anchorRect,
                  mapRect,
                  window.innerWidth,
                  window.innerHeight,
                  mobileSheetBottomInsetRef.current ?? 0,
                  list.offsetWidth,
                  list.scrollHeight
                );
                list.style.left = `${placement.left - groupRect.left}px`;
                list.style.top = `${placement.top - groupRect.top}px`;
                list.style.right = 'auto';
                list.style.bottom = 'auto';
                list.style.width = `${placement.width}px`;
                list.style.maxHeight = `${placement.height}px`;
                list.style.transform = 'none';
              }
              list.querySelector<HTMLButtonElement>('button')?.focus();
            }
            return;
          }
          const latestPlatform = entry.platform;
          if (!latestPlatform) return;

          if (isRoadviewModeRef.current) {
            onMapClickRef.current?.(latestPlatform.latitude, latestPlatform.longitude);
            return;
          }

          onPlatformSelectRef.current(latestPlatform);
        };
        const keydownHandler = (event: KeyboardEvent) => {
          if (event.key !== 'Escape') return;
          const list = markerElement.querySelector<HTMLElement>('[data-marker-choice-list="true"]');
          if (!list || list.hidden) return;
          list.hidden = true;
          const entry = customMarkerRegistryRef.current.get(platformId);
          if (entry) {
            entry.isChoiceOpen = false;
            entry.overlay.setZIndex(entry.isSelected ? 1000 : 1);
          }
          markerElement
            .querySelector<HTMLButtonElement>('[data-itplace-map-marker="true"]')
            ?.focus();
        };
        markerElement.addEventListener('click', clickHandler);
        markerElement.addEventListener('keydown', keydownHandler);

        const overlay = new window.kakao.maps.CustomOverlay({
          position: new window.kakao.maps.LatLng(
            displayPosition.latitude,
            displayPosition.longitude
          ),
          content: markerElement,
          clickable: true,
          xAnchor: 0.5,
          yAnchor: 1,
          zIndex: isSelected ? 1000 : 1,
        });
        overlay.setMap(map);
        customRegistry.set(platformId, {
          overlay,
          element: markerElement,
          platform,
          platforms: overlapPlatforms,
          positionKey,
          contentKey,
          clickHandler,
          keydownHandler,
          isSelected,
          isChoiceOpen: false,
          isAttached: true,
        });
        added += 1;
      });

      logReconcileMetrics('custom', {
        added,
        updated,
        removed,
        count: customRegistry.size,
        durationMs: getReconcileDuration(startedAt),
      });
    }
  }, [
    visiblePlatforms,
    platforms,
    selectedPlatform,
    markerMode,
    displayPositionByMarkerKey,
    mapInitializationVersion,
    useServerClusters,
  ]);

  useEffect(() => {
    const selected = selectedPlatformRef.current;
    if (!selected || !mobileSheetBottomInset || typeof window === 'undefined') return;

    let didPan = false;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const panTimer = setTimeout(() => {
      const map = mapRef.current;
      if (!map || isAnimatingRef.current || isZoomingRef.current) return;

      const selectedKey = markerRegistryKey(selected);
      const selectedEntry =
        customMarkerRegistryRef.current.get(selectedKey) ??
        [...customMarkerRegistryRef.current.values()].find(
          ({ platform }) => platform.id === selected.id && platform.partnerId === selected.partnerId
        );
      const markerElement =
        selectedEntry?.element.querySelector<HTMLElement>('[data-itplace-map-marker="true"]') ??
        selectedPlatformOverlayRef.current?.element.querySelector<HTMLElement>(
          '[data-itplace-map-marker="true"]'
        );
      if (!markerElement) return;

      const sheetBottomInset = mobileSheetBottomInsetRef.current;
      if (sheetBottomInset == null) return;
      const mapRect = mapContainer.current?.getBoundingClientRect();
      if (!mapRect) return;

      const markerRect = markerElement.getBoundingClientRect();
      const exposedMapHeight = window.innerHeight - sheetBottomInset;
      const safeTop = mapRect.top + (exposedMapHeight < 122 ? 64 : MOBILE_MAP_TOP_OCCLUSION);
      const safeLeft = mapRect.left + MOBILE_MAP_EDGE_CLEARANCE;
      const controlsRightInset =
        exposedMapHeight < 176 ? MOBILE_MAP_EDGE_CLEARANCE : MOBILE_MAP_CONTROLS_RIGHT_INSET;
      const safeRight = Math.min(
        mapRect.right - MOBILE_MAP_EDGE_CLEARANCE,
        window.innerWidth - controlsRightInset
      );
      const safeBottom = Math.min(
        mapRect.bottom,
        window.innerHeight - sheetBottomInset - MOBILE_MAP_EDGE_CLEARANCE
      );
      const getShift = (start: number, end: number, min: number, max: number) => {
        if (end - start > max - min) return max - end;
        if (start < min) return min - start;
        if (end > max) return max - end;
        return 0;
      };
      const shiftX = getShift(markerRect.left, markerRect.right, safeLeft, safeRight);
      const shiftY =
        safeBottom - safeTop >= markerRect.height
          ? getShift(markerRect.top, markerRect.bottom, safeTop, safeBottom)
          : 0;
      if (shiftX === 0 && shiftY === 0) return;

      isAnimatingRef.current = true;
      suppressDragEndUntilRef.current = Date.now() + 700;
      didPan = true;
      map.panBy(-shiftX, -shiftY);

      settleTimer = setTimeout(() => {
        if (isZoomingRef.current) return;
        isAnimatingRef.current = false;
        if (mapRef.current !== map || !mapContainer.current?.isConnected) return;

        const center = map.getCenter();
        const location = { latitude: center.getLat(), longitude: center.getLng() };
        stableMapCenterRef.current = location;
        onMapCenterChangeRef.current?.(location, { showSearchButton: false });
        updateVisiblePlatforms();
      }, 350);
    }, 350);

    return () => {
      clearTimeout(panTimer);
      if (settleTimer && !didPan) clearTimeout(settleTimer);
    };
  }, [
    selectedPlatform?.id,
    selectedPlatform?.partnerId,
    selectedPlatform?.latitude,
    selectedPlatform?.longitude,
    mobileSheetBottomInset,
    updateVisiblePlatforms,
  ]);

  // Keep a selected desktop marker in view when the map loses width to the detail column.
  useEffect(() => {
    const selected = selectedPlatformRef.current;
    if (
      !selected ||
      mobileSheetBottomInset ||
      typeof window === 'undefined' ||
      window.innerWidth < 768
    ) {
      return;
    }

    const panTimer = setTimeout(() => {
      const map = mapRef.current;
      if (!map || isAnimatingRef.current || isZoomingRef.current) return;

      const currentCenter = map.getCenter();
      if (
        Math.abs(currentCenter.getLat() - selected.latitude) < 0.000001 &&
        Math.abs(currentCenter.getLng() - selected.longitude) < 0.000001
      ) {
        return;
      }

      map.setCenter(new window.kakao.maps.LatLng(selected.latitude, selected.longitude));
      const location = { latitude: selected.latitude, longitude: selected.longitude };
      stableMapCenterRef.current = location;
      onMapCenterChangeRef.current?.(location, { showSearchButton: false });
      updateVisiblePlatforms();
    }, 350);

    return () => {
      clearTimeout(panTimer);
    };
  }, [
    selectedPlatform?.id,
    selectedPlatform?.partnerId,
    selectedPlatform?.latitude,
    selectedPlatform?.longitude,
    mobileSheetBottomInset,
    updateVisiblePlatforms,
  ]);

  // centerLocation prop이 변경되면 지도 중심 이동
  useEffect(() => {
    if (!mapRef.current || !centerLocation) {
      return;
    }

    const currentCenter = mapRef.current.getCenter();
    const isAlreadyCentered =
      Math.abs(currentCenter.getLat() - centerLocation.latitude) < 0.000001 &&
      Math.abs(currentCenter.getLng() - centerLocation.longitude) < 0.000001;

    if (isAlreadyCentered) {
      updateVisiblePlatforms();
      notifyViewportChange();
      return;
    }

    // 애니메이션 시작 표시
    isAnimatingRef.current = true;

    const moveLatLon = new window.kakao.maps.LatLng(
      centerLocation.latitude,
      centerLocation.longitude
    );
    stableMapCenterRef.current = {
      latitude: centerLocation.latitude,
      longitude: centerLocation.longitude,
    };
    if (centerMoveTimerRef.current) clearTimeout(centerMoveTimerRef.current);
    mapRef.current.setCenter(moveLatLon);

    // 이동 완료 후 애니메이션 상태 해제 및 viewport 업데이트
    centerMoveTimerRef.current = setTimeout(() => {
      centerMoveTimerRef.current = null;
      isAnimatingRef.current = false;
      updateVisiblePlatforms();
      notifyViewportChange();
    }, 200);
    return () => {
      if (centerMoveTimerRef.current) {
        clearTimeout(centerMoveTimerRef.current);
        centerMoveTimerRef.current = null;
        if (!isZoomingRef.current) isAnimatingRef.current = false;
      }
    };
  }, [centerLocation, mapInitializationVersion, notifyViewportChange, updateVisiblePlatforms]);

  return (
    <div className="relative h-full w-full">
      <div
        ref={mapContainer}
        className="w-full h-full rounded-[18px] max-md:rounded-none"
        style={{}}
      />
      {sdkLoadError ? (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center bg-warmCanvas/95 px-6 text-center"
        >
          <div className="max-w-sm rounded-2xl border border-warmBorder bg-warmSurface p-6 shadow-soft">
            <p className="font-bold text-ink">지도를 열지 못했어요</p>
            <p className="mt-2 text-sm leading-6 text-inkMuted">
              지도를 표시할 수 없습니다. 전체 혜택 목록에서 계속 둘러볼 수 있어요.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <a
                href={
                  searchQuery.trim()
                    ? `/benefits?q=${encodeURIComponent(searchQuery.trim())}`
                    : '/benefits'
                }
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 font-bold text-[var(--itplace-color-on-brand)] transition-colors hover:bg-brandStrong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                전체 혜택에서 찾기
              </a>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(KAKAO_MAP_RETRY_EVENT))}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warmBorder bg-warmSurface px-4 font-bold text-grey05 transition-colors hover:bg-warmCanvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                다시 시도
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default React.memo(KakaoMap);
