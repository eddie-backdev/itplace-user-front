const clean = (value) => value.replace(/\s+/g, ' ').trim();
const cleanStep = (value) => clean(value).replace(/^[*-]\s*/, '');

/** Returns only order or presentation instructions explicitly present in source manual text. */
export const getPartnerOrderGuide = (manual = '') => {
  const text = typeof manual === 'string' ? manual.trim() : '';
  if (!text) return [];

  const ktMethod = text.match(/- 이용방법\s*:\s*([\s\S]*?)(?=\n(?:※|\[|▶|■)|$)/)?.[1];
  if (ktMethod) {
    return ktMethod
      .split(/\s*>\s*|\n\s*[*-]\s*/)
      .map(cleanStep)
      .filter(Boolean);
  }

  const lguMethod = text.split(/\n\s*■\s*유의 사항/)[0];
  if (/파파존스 홈페이지 접속/.test(lguMethod)) {
    return lguMethod
      .split(/\s*>\s*/)
      .map(cleanStep)
      .filter(Boolean);
  }

  const sktBarcode = text.match(/할인 또는 적립 혜택을 받기 위해서는[^\n]*/)?.[0];
  const barcodeNote = text.match(/일회용 바코드는[^\n]*/)?.[0];
  return [sktBarcode, barcodeNote]
    .filter(Boolean)
    .flatMap((sentence) => sentence.split(/(?<=[.!?])\s+/))
    .map(cleanStep)
    .filter(Boolean);
};

export const getPartnerOrderGuides = (carrierGroups = []) =>
  carrierGroups.flatMap((group) => {
    const benefit = group.benefits?.find((item) => getPartnerOrderGuide(item.manual).length);
    if (!benefit) return [];
    const manual = benefit.manual ?? '';
    const ktOfferSelection = group.carrier === 'KT'
      ? [...manual.matchAll(/'([^']+)'\s*선택/g)]
          .map((match) => match[1])
          .find((selection) => /^KT\s+/i.test(selection) && /(?:혜택|할인|쿠폰|적립)/.test(selection))
      : null;
    return [{
      carrier: group.carrier,
      steps: getPartnerOrderGuide(manual),
      sourceUrl: benefit.sourceUrl || benefit.url || null,
      scope: ktOfferSelection ? `${ktOfferSelection} 적용 경로` : null,
    }];
  });
