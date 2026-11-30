export const selectPartnerStorePreviews = (results, partnerId, limit = 6) => {
  if (!Number.isSafeInteger(partnerId) || partnerId <= 0) {
    return { status: 'not-found', data: [] };
  }
  const successful = results.filter((result) => result.status === 'success');
  if (successful.length === 0) return { status: 'unavailable', data: [] };

  const stores = new Map();
  for (const result of successful) {
    if (!result.data.partners.some((partner) => partner.partnerId === partnerId)) continue;
    for (const store of result.data.stores) {
      if (store.partnerId !== partnerId || !(store.roadAddress?.trim() || store.address?.trim())) continue;
      if (!stores.has(store.storeId)) stores.set(store.storeId, store);
    }
  }
  return { status: 'success', data: [...stores.values()].slice(0, limit) };
};
