const first = (value) => (Array.isArray(value) ? value[0] : value);

export const getBenefitsSeoPolicy = (query = {}) => {
  const rawPartner = first(query.partner);
  if (rawPartner !== undefined) {
    const partnerId = Number(rawPartner);
    const ambiguousPartner = Array.isArray(query.partner) && query.partner.length !== 1;
    const validPartner = !ambiguousPartner
      && typeof rawPartner === 'string'
      && /^\d+$/.test(rawPartner)
      && Number.isSafeInteger(partnerId)
      && partnerId > 0
      && String(partnerId) === rawPartner;
    const filtered = Object.entries(query).some(([key, value]) => key !== 'partner' && value != null);
    return {
      page: 1,
      canonicalPath: validPartner ? `/benefits?partner=${partnerId}` : '/benefits',
      noIndex: !validPartner || filtered,
    };
  }

  const rawPage = first(query.page);
  const parsedPage = rawPage === undefined ? 1 : Number(rawPage);
  const validPage = Number.isSafeInteger(parsedPage) && parsedPage > 0;
  const page = validPage ? parsedPage : 1;
  const hasFilters = Object.entries(query).some(([key, value]) =>
    key === 'page' ? Array.isArray(value) && value.length > 1 : value != null
  );

  return {
    page,
    canonicalPath: page > 1 ? `/benefits?page=${page}` : '/benefits',
    noIndex: hasFilters || (rawPage !== undefined && !validPage),
  };
};
