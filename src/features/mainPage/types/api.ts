// 지점 목록 API 타입 정의
import type { BenefitConditions } from '../../allBenefitsPage/apis/benefitConditions.mjs';

export interface StoreApiResponse {
  code: string;
  status: string;
  message: string;
  data: StoreData[];
}

export interface MapStorePreviewApiResponse {
  code: string;
  status: string;
  message: string;
  data: MapStorePreviewData[];
}

export interface MapStorePreviewBatchApiResponse {
  code: string;
  status: string;
  message: string;
  data: MapStorePreviewBatchData;
}

export interface MapStorePreviewBatchData {
  stores: MapStorePreviewStoreData[];
  partners: MapStorePreviewPartnerData[];
}

export interface MapStorePreviewPageApiResponse {
  code: string;
  status: string;
  message: string;
  data: MapStorePreviewBatchData & { hasMore: boolean; nextCursor: number | null };
}

export interface MapStorePreviewStoreData {
  storeId: number;
  partnerId: number;
  storeName: string;
  latitude: number;
  longitude: number;
  address?: string | null;
  roadName?: string | null;
  roadAddress?: string | null;
  postCode?: string | null;
  hasCoupon: boolean;
  distance?: number;
  tierBenefit?: TierBenefit[];
}

export interface MapStorePreviewPartnerData {
  partnerId: number;
  partnerName: string;
  category: string;
  image?: string | null;
  tierBenefit: TierBenefit[];
}

export interface MapStoreClusterApiResponse {
  code: string;
  status: string;
  message: string;
  data: MapStoreClusterData[];
}

export interface MapStoreClusterData {
  clusterId: string;
  category: string;
  administrativeUnitType?: MapAdministrativeUnitType | null;
  administrativeUnitName?: string | null;
  targetMapLevel?: number | null;
  latitude: number;
  longitude: number;
  count: number;
}

export type MapAdministrativeUnitType = 'LEGAL_DONG' | 'TOWN' | 'CITY' | 'GRID';

export interface MapStorePreviewData {
  hasStoreTierOverride?: boolean;
  storeId: number;
  partnerId: number;
  storeName: string;
  partnerName: string;
  category: string;
  image?: string | null;
  latitude: number;
  longitude: number;
  address?: string | null;
  roadName?: string | null;
  roadAddress?: string | null;
  postCode?: string | null;
  hasCoupon: boolean;
  tierBenefit: TierBenefit[];
  distance: number;
  carrier?: string | null;
}

export interface StoreData {
  carrier?: string | null;
  store: Store;
  partner: Partner;
  tierBenefit: TierBenefit[];
  distance: number;
}

export interface Store {
  storeId: number;
  storeName: string;
  business: string;
  city: string;
  town: string;
  legalDong: string;
  address: string;
  roadName: string;
  roadAddress: string;
  postCode: string;
  latitude: number;
  longitude: number;
  hasCoupon: boolean;
}

export interface Partner {
  partnerId: number;
  partnerName: string;
  image: string;
  category: string;
}

export interface TierBenefit {
  isAll?: boolean | null;
  usageType?: string | null;
  benefitId?: number | string | null;
  carrier?: string | null;
  grade: string;
  context: string;
  onlineContext?: string | null;
  offlineContext?: string | null;
}

// 상세 혜택 API 타입 정의
export interface BenefitDetailRequest {
  storeId: number;
  partnerId: number;
  mainCategory?: string | null;
  carrier?: string | null;
}

export interface BenefitDetailResponse {
  code: string;
  status: string;
  message: string;
  timestamp: string;
  data: BenefitDetailData;
}

export interface BenefitDetailData {
  policies?: Array<{
    benefitId: number | string;
    carrier?: string | null;
    usageType?: string | null;
    active?: boolean;
    tierBenefits?: DetailTierBenefit[];
  }>;
  benefitId: string;
  benefitName: string;
  image?: string | null;
  mainCategory: string;
  manual: string;
  url: string;
  sourceUrl?: string | null;
  sourceCapturedAt?: string | null;
  conditions?: BenefitConditions | null;
  usageType?: 'ONLINE' | 'OFFLINE' | 'BOTH' | 'UNKNOWN';
  carrier?: string | null;
  tierBenefits: DetailTierBenefit[];
  isFavorite: boolean;
}

export interface DetailTierBenefit {
  carrier?: string | null;
  grade: string;
  context: string;
  onlineContext?: string | null;
  offlineContext?: string | null;
  isAll: boolean;
}

// 좌표→주소 변환 API 타입
export interface ReverseGeocodeApiResponse {
  code: string;
  status: string;
  message: string;
  data: {
    addressName: string;
  };
  timestamp: string;
}

// API 파라미터 타입
export interface StoreListParams {
  lat: number;
  lng: number;
  radiusMeters: number;
}

export interface StoreClusterInViewParams {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
  category?: string;
  mapLevel: number;
}

export interface StoreInViewParams {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
  category?: string;
  userLat?: number;
  userLng?: number;
  limit?: number;
  includeBenefits?: boolean;
}

export type CompactStoreInViewParams = Omit<
  StoreInViewParams,
  'userLat' | 'userLng' | 'includeBenefits'
>;

export type StorePreviewInViewPageParams = Omit<CompactStoreInViewParams, 'limit'> & {
  userLat?: number;
  userLng?: number;
};
export type NearbyStorePreviewPageParams = StoreListParams & {
  category?: string;
  userLat?: number;
  userLng?: number;
};

// 즐겨찾기 API 타입
export interface FavoriteRequest {
  benefitId: number;
}

export interface FavoriteResponse {
  code: string;
  status: string;
  message: string;
  data: null;
  timestamp: string;
}

// 검색 API 타입
export interface SearchStoresParams {
  lat: number;
  lng: number;
  category?: string;
  keyword: string;
}

// 즐겨찾기 목록 조회 API 타입
export interface FavoritesListRequest {
  category?: string;
}

export interface FavoriteBenefit {
  benefitId: number;
  benefitName: string;
  partnerName: string;
  partnerImage: string;
}

// 맞춤 AI 추천 API 타입
export interface PersonalizedRecommendationResponse {
  data: PersonalizedRecommendationItem[];
}

export interface PersonalizedRecommendationItem {
  rank: number;
  partnerName: string;
  reason: string;
  imgUrl?: string;
  benefitIds?: number[];
}

// 추천 제휴처 매장 조회 응답 타입 (기존 StoreData 타입 재사용)
export interface RecommendationStoreResponse {
  code: string;
  status: string;
  message: string;
  data: StoreData[]; // 기존 StoreData 타입 재사용
  timestamp: string;
}
