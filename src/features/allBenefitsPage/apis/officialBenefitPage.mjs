const LGU_PROGRAM_QUERY = {
  LGU_BASIC: ['01', '02'],
  LGU_VIP_KKOK: ['01', '01'],
  LGU_LG_TWINS: ['02', '01'],
  LGU_LOCAL: ['03', '01'],
};

const parseHttpUrl = (value) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
};

const isLguApiUrl = (url) => url.hostname === 'www.lguplus.com'
  && url.pathname.startsWith('/uhdc/fo/prdv/mebfjnco/v1/jnco');

export const getOfficialBenefitPageUrl = ({ sourceUrl, url, carrier, programCode }) => {
  const source = parseHttpUrl(sourceUrl);
  const legacy = parseHttpUrl(url);

  if (source && isLguApiUrl(source)) {
    const partnerId = source.pathname.match(/\/jnco\/(\d+)\/?$/u)?.[1];
    const category = LGU_PROGRAM_QUERY[programCode];
    if (partnerId && category && carrier === 'LGU') {
      const page = new URL('https://www.lguplus.com/benefit-membership');
      page.searchParams.set('urcMbspBnftDivsCd', category[1]);
      page.searchParams.set('urcMbspDivsCd', category[0]);
      page.searchParams.set('urcMbspJncoNo', partnerId);
      return page.href;
    }
  }

  for (const candidate of [source, legacy]) {
    if (!candidate || isLguApiUrl(candidate) || /(?:\.json|\/api\/|\/graphql)(?:$|[?#])/iu.test(candidate.href)) continue;
    return candidate.href;
  }

  return null;
};
