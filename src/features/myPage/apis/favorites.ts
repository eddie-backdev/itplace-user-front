import api from '../../../apis/axiosInstance';
import { ensureCsrfToken, getCachedCsrfCredentials } from '../../../apis/csrf';
import { USER_API_BASE_URL } from '../../../apis/apiConfig';
import {
  FavoritesListResponse,
  FavoriteDetailResponse,
  FavoriteSearchResponse,
} from '../../../types/favorites';

let lastRemoval: Promise<void> = Promise.resolve();

// 목록 조회 (카테고리, 페이지, 사이즈)
export async function fetchFavorites(category?: string, page = 0, size = 6) {
  await lastRemoval;
  const res = await api.get<FavoritesListResponse>('api/v1/favorites', {
    params: { category: category ?? undefined, page, size },
  });
  return res.data;
}

// 상세 조회
export async function fetchFavoriteDetail(benefitId: number) {
  const res = await api.get<FavoriteDetailResponse>(`api/v1/favorites/benefits/${benefitId}`);
  return res.data;
}

// 검색
export async function searchFavorites(keyword: string, category?: string) {
  const res = await api.get<FavoriteSearchResponse>('api/v1/favorites/search', {
    params: { keyword, category: category ?? undefined },
  });
  return res.data;
}

export function deleteFavorites(ids: number[], leavingDocument = false) {
  async function send() {
    if (!leavingDocument) {
      await api.delete('api/v1/favorites', { data: { benefitIds: ids } });
      return;
    }
    if (!getCachedCsrfCredentials()) await ensureCsrfToken();
    const csrf = getCachedCsrfCredentials();
    if (!csrf) throw new Error('CSRF 토큰을 가져오지 못했습니다.');
    const response = await fetch(new URL('api/v1/favorites', USER_API_BASE_URL), {
      method: 'DELETE',
      credentials: 'include',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', [csrf.headerName]: csrf.token },
      body: JSON.stringify({ benefitIds: ids }),
    });
    if (!response.ok) throw new Error(`관심 혜택 해제 실패 (HTTP ${response.status})`);
  }

  const request = send();
  // A new list (including the My Page summary) must observe the completed edit.
  lastRemoval = Promise.all([lastRemoval, request.catch(() => undefined)]).then(() => undefined);
  return request;
}
