import axiosInstance from '../../../apis/axiosInstance';
import { CarrierCode } from '../../../utils/membership';
import type { BenefitConditions } from './benefitConditions.mjs';

import {
  normalizePartnerBenefitDetail,
  type PartnerBenefitDetailResponse,
  type TierBenefit,
} from './partnerBenefitModel';
export {
  deduplicateProgramSourceOffers,
  getCarrierBenefitDisplayName,
  getMembershipOptionLabel,
  getSourceOptionLabel,
  getVipPickOptionPresentation,
  partitionCarrierBenefitProgramItems,
  normalizePartnerBenefitDetail,
} from './partnerBenefitModel';
export type {
  CarrierBenefitDetail,
  CarrierBenefitGroup,
  CarrierBenefitProgram,
  PartnerBenefitDetailResponse,
  TierBenefit,
} from './partnerBenefitModel';

// API 응답 타입 정의
export interface BenefitItem {
  benefitId: number;
  benefitName: string;
  mainCategory: string;
  usageType: 'ONLINE' | 'OFFLINE' | 'BOTH' | 'UNKNOWN';
  category: string;
  image: string;
  carrier?: string | null;
  tierBenefits: TierBenefit[];
  isFavorite: boolean;
  favoriteCount: number;
}

export interface BenefitResponse {
  content: BenefitItem[];
  currentPage: number;
  totalPages: number;
  totalElements: number;
  hasNext: boolean;
}

export interface BenefitApiParams {
  mainCategory: string;
  page?: number;
  size?: number;
  keyword?: string;
  category?: string;
  filter?: 'ONLINE' | 'OFFLINE';
  sort?: string;
  carriers?: string[];
}

export interface PartnerBenefitPreview {
  carrier: CarrierCode;
  benefitId: number;
  benefitName: string;
  benefitLimit: string | null;
  usageType: 'ONLINE' | 'OFFLINE' | 'BOTH' | 'UNKNOWN';
  tierBenefits: Pick<TierBenefit, 'grade' | 'context' | 'isAll'>[];
  summary?: {
    offerKey: string;
    title: string;
    condition: string;
    limit: string;
    usage: 'ONLINE' | 'OFFLINE' | 'BOTH' | 'UNKNOWN';
    grades: string[];
    allGrades: boolean;
    version: '1';
  } | null;
  offers?: BenefitConditions['offers'];
  offerResolution?: BenefitConditions['offerResolution'];
  channelDecision?: BenefitConditions['channelDecision'];
  sourceBlocks?: BenefitConditions['sourceBlocks'];
  normalizationIssues?: BenefitConditions['normalizationIssues'];
  sourceUrl?: string | null;
  sourceCapturedAt?: string | null;
}

export interface PartnerBenefitItem {
  partnerId: number;
  partnerName: string;
  category: string | null;
  image: string | null;
  carriers: CarrierCode[];
  previews?: PartnerBenefitPreview[];
}

export interface PartnerBenefitResponse {
  content: PartnerBenefitItem[];
  currentPage: number;
  totalPages: number;
  totalElements: number;
  hasNext: boolean;
}

export type PartnerBenefitApiParams = Omit<BenefitApiParams, 'mainCategory'> & {
  mainCategory?: BenefitApiParams['mainCategory'];
  grade?: string;
  searchScope?: 'BRAND';
  signal?: AbortSignal;
};

// 즐겨찾기 요청 타입
export interface FavoriteRequest {
  benefitId: number;
}

// 즐겨찾기 삭제 요청 타입 (새로운 API 스펙)
export interface RemoveFavoritesRequest {
  benefitId: number;
}

// 혜택 상세 정보 타입
export interface BenefitDetailResponse {
  benefitId: number;
  partnerId: number;
  active: boolean;
  benefitName: string;
  description: string;
  benefitLimit: string;
  manual: string;
  url: string;
  sourceUrl?: string | null;
  sourceCapturedAt?: string | null;
  conditions?: BenefitConditions | null;
  usageType?: 'ONLINE' | 'OFFLINE' | 'BOTH' | 'UNKNOWN';
  partnerName: string;
  carrier?: string | null;
  image: string;
  tierBenefits: TierBenefit[];
}

// 혜택 목록 조회 API
export const getBenefits = async (params: BenefitApiParams): Promise<BenefitResponse> => {
  // 기본값 설정
  const queryParams = {
    mainCategory: params.mainCategory,
    page: params.page ?? 0,
    size: params.size ?? 12,
    sort: params.sort ?? 'POPULARITY',
    ...(params.category && { category: params.category }),
    ...(params.filter && { filter: params.filter }),
    ...(params.keyword && { keyword: params.keyword }),
    ...(params.carriers && params.carriers.length > 0 && { carriers: params.carriers.join(',') }),
  };

  const response = await axiosInstance.get('/api/v1/benefits', { params: queryParams });
  return response.data.data;
};

export const getPartnerBenefits = async (
  params: PartnerBenefitApiParams
): Promise<PartnerBenefitResponse> => {
  const queryParams = {
    mainCategory: params.mainCategory,
    page: params.page ?? 0,
    size: params.size ?? 15,
    sort: params.sort ?? 'POPULARITY',
    ...(params.category && { category: params.category }),
    ...(params.filter && { filter: params.filter }),
    ...(params.keyword && { keyword: params.keyword }),
    ...(params.grade && { grade: params.grade }),
    ...(params.searchScope && { searchScope: params.searchScope }),
    ...(params.carriers && params.carriers.length > 0 && { carriers: params.carriers.join(',') }),
  };

  const response = await axiosInstance.get('/api/v1/benefits/partners', {
    params: queryParams,
    signal: params.signal,
  });
  return response.data.data;
};

// 즐겨찾기 추가 API
export const addFavorite = async (benefitId: number): Promise<void> => {
  const requestBody: FavoriteRequest = { benefitId };
  await axiosInstance.post('/api/v1/favorites', requestBody);
};

// 즐겨찾기 삭제 API
export const removeFavorite = async (benefitId: number): Promise<void> => {
  const requestBody = { benefitIds: [benefitId] };
  await axiosInstance.delete('/api/v1/favorites', {
    data: requestBody,
    headers: {
      'Content-Type': 'application/json',
    },
  });
};

// 혜택 상세 조회 API
export const getBenefitDetail = async (benefitId: number): Promise<BenefitDetailResponse> => {
  const response = await axiosInstance.get(`/api/v1/benefits/${benefitId}`);
  return response.data.data;
};

export const getPartnerBenefitDetail = async (
  partnerId: number,
  membership?: { carrier: CarrierCode; grade?: string }
): Promise<PartnerBenefitDetailResponse> => {
  const response = await axiosInstance.get(`/api/v1/benefits/partners/${partnerId}`, {
    params: membership
      ? { ...membership, mainCategory: undefined }
      : {},
  });
  return normalizePartnerBenefitDetail(response.data.data);
};
