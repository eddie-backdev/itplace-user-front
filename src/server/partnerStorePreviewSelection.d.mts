import type { StorePreviewBatch } from './storeApi';

export function selectPartnerStorePreviews(
  results: StoreFetchResult<StorePreviewBatch>[],
  partnerId: number,
  limit?: number
):
  | { status: 'success'; data: StorePreviewBatch['stores'] }
  | { status: 'not-found' | 'unavailable'; data: [] };
