import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPartnerStorePreviews } from '../src/server/partnerStorePreviewSelection.mjs';

const batch = (stores, partners = [{ partnerId: 17, partnerName: '뚜레쥬르' }]) => ({
  status: 'success',
  data: { stores, partners, hasMore: false, nextCursor: null },
});

const store = (storeId, partnerId, address = '서울 주소') => ({
  storeId, partnerId, storeName: `매장 ${storeId}`, latitude: 37.5, longitude: 127,
  address,
});

test('partner store previews require exact partner ID and a public address', () => {
  const result = selectPartnerStorePreviews([
    batch([store(1, 17), store(2, 12), store(3, 17, '  ')]),
  ], 17);
  assert.equal(result.status, 'success');
  assert.deepEqual(result.data.map(({ storeId }) => storeId), [1]);
});

test('partner store previews tolerate partial regional failures and deduplicate in stable order', () => {
  const result = selectPartnerStorePreviews([
    batch([store(1, 17), store(2, 17)]),
    { status: 'unavailable', data: null },
    batch([store(2, 17), store(3, 17)]),
  ], 17, 2);
  assert.equal(result.status, 'success');
  assert.deepEqual(result.data.map(({ storeId }) => storeId), [1, 2]);
});

test('partner store previews return an empty successful result when no exact brand stores match', () => {
  const result = selectPartnerStorePreviews([batch([store(1, 12)])], 17);
  assert.equal(result.status, 'success');
  assert.deepEqual(result.data, []);
});

test('partner store previews report unavailable when every region fails', () => {
  assert.deepEqual(selectPartnerStorePreviews([
    { status: 'unavailable', data: null },
    { status: 'not-found', data: null },
  ], 17), { status: 'unavailable', data: [] });
});
