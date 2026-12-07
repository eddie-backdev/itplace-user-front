import assert from 'node:assert/strict';
import test from 'node:test';
import { getOfficialBenefitPageUrl } from '../src/features/allBenefitsPage/apis/officialBenefitPage.mjs';

const lguApi = 'https://www.lguplus.com/uhdc/fo/prdv/mebfjnco/v1/jnco/267';

test('known LGU program and partner IDs map API source URLs to navigable membership pages', () => {
  assert.equal(
    getOfficialBenefitPageUrl({ sourceUrl: lguApi, carrier: 'LGU', programCode: 'LGU_VIP_KKOK' }),
    'https://www.lguplus.com/benefit-membership?urcMbspBnftDivsCd=01&urcMbspDivsCd=01&urcMbspJncoNo=267'
  );
  assert.equal(
    getOfficialBenefitPageUrl({ sourceUrl: lguApi, carrier: 'LGU', programCode: 'LGU_LG_TWINS' }),
    'https://www.lguplus.com/benefit-membership?urcMbspBnftDivsCd=01&urcMbspDivsCd=02&urcMbspJncoNo=267'
  );
});

test('unknown LGU API sources are rejected so callers can use the official directory fallback', () => {
  assert.equal(getOfficialBenefitPageUrl({ sourceUrl: lguApi, carrier: 'LGU' }), null);
  assert.equal(getOfficialBenefitPageUrl({ sourceUrl: `${lguApi}.json`, carrier: 'LGU' }), null);
});

test('HTML source pages are preserved and unsafe or non-HTML URLs are rejected', () => {
  assert.equal(
    getOfficialBenefitPageUrl({ sourceUrl: 'https://example.com/benefits?x=1', url: 'https://legacy.example' }),
    'https://example.com/benefits?x=1'
  );
  assert.equal(getOfficialBenefitPageUrl({ sourceUrl: 'javascript:alert(1)' }), null);
  assert.equal(getOfficialBenefitPageUrl({ sourceUrl: 'https://example.com/data.json' }), null);
});
