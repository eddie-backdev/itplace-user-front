const benefitMarker = /혜택\s*\d+\s*[:：]/gu;
const rewardLanguage = /할인|적립|쿠폰|무료|예매|1\s*[+＋]\s*1|증정|드림|특가|할인가|포인트\s*사용/u;

function clean(text) {
  return text.replace(/^[※▶•*-]+\s*/u, '').replace(/\s+/gu, ' ').trim();
}

function unique(lines) {
  const seen = new Set();
  return lines.filter((line) => {
    const key = line.replace(/[\s.,，。·]/gu, '');
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function numberedBenefitLines(texts) {
  const lines = new Map();
  for (const text of texts.flatMap((value) => (value ?? '').split('\n'))) {
    if (!text) continue;
    const markers = [...text.matchAll(benefitMarker)];
    for (const [index, marker] of markers.entries()) {
      const start = marker.index;
      const end = markers[index + 1]?.index ?? text.length;
      const line = clean(text.slice(start, end));
      const number = marker[0].match(/\d+/u)[0];
      if (rewardLanguage.test(line) && !lines.has(number)) lines.set(number, line);
    }
  }
  return [...lines.entries()].sort(([a], [b]) => Number(a) - Number(b)).map(([, line]) => line);
}

export function getSktCampaignSourceSummary(offer, { isCampaign = false } = {}) {
  if (!isCampaign) return null;

  const facts = offer.facts ?? [];
  const sourceTexts = [offer.sourceText, offer.title, ...facts.map((fact) => fact.sourceText)];
  const numbered = numberedBenefitLines(sourceTexts);
  if (numbered.length) return numbered.join(' · ');

  const literal = [offer.sourceText, ...facts.map((fact) => fact.sourceText), offer.title]
    .flatMap((text) => (text ?? '').split('\n'))
    .map(clean)
    .find((text) => rewardLanguage.test(text));
  if (!literal) return null;

  const conditions = unique(facts
    .filter((fact) => fact.type === 'USAGE_LIMIT' && fact.sourceText)
    .map((fact) => clean(fact.sourceText))
    .filter((text) => !literal.includes(text)));
  return [literal, ...conditions].join(' · ');
}
