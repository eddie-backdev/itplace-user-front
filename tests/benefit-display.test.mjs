import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getCarrierBenefitDisplayName,
  isCampaignBenefitTitleRedundant,
  isRedundantMembershipHeading,
  getMembershipOptionLabel,
  getSourceOptionLabel,
} from '../src/features/allBenefitsPage/apis/benefitDisplay.mjs';

const benefit = (overrides = {}) => ({ benefitName: 'GS25 멤버십 혜택 · 할인형', ...overrides });

test('common detail titles prefer source wording and use a neutral fallback when absent', () => {
  assert.equal(
    getCarrierBenefitDisplayName(benefit({ displayName: ' GS25 멤버십 혜택 ', sourceBenefitName: ' GS25 1,000원당 50원 할인 ' })),
    'GS25 1,000원당 50원 할인'
  );
  assert.equal(getCarrierBenefitDisplayName(benefit({ sourceOptionLabel: '공식 명칭' })), '공식 명칭');
  assert.equal(getCarrierBenefitDisplayName(benefit()), '혜택 조건 확인');
});

test('only known membership option types become choice labels', () => {
  assert.equal(getMembershipOptionLabel(benefit({ membershipOptionType: 'DISCOUNT' })), '할인형');
  assert.equal(
    getMembershipOptionLabel(benefit({ membershipOptionType: 'POINT_ACCRUAL' })),
    '적립형'
  );
  for (const membershipOptionType of ['NOT_APPLICABLE', 'UNKNOWN', undefined]) {
    assert.equal(getMembershipOptionLabel(benefit({ membershipOptionType })), null);
  }
});

test('source option labels remain separate text and are omitted when redundant', () => {
  assert.equal(
    getSourceOptionLabel(
      benefit({ membershipOptionType: 'DISCOUNT', sourceOptionLabel: '  멤버십 할인  ' })
    ),
    '멤버십 할인'
  );
  assert.equal(
    getSourceOptionLabel(
      benefit({ membershipOptionType: 'DISCOUNT', sourceOptionLabel: '할인형' })
    ),
    null
  );
  assert.equal(
    getSourceOptionLabel(
      benefit({ membershipOptionType: 'UNKNOWN', sourceOptionLabel: '<b>원문</b>' })
    ),
    '<b>원문</b>'
  );
});

test('membership boilerplate headings are detected across language and punctuation variants', () => {
  assert.equal(isRedundantMembershipHeading('지니 (genie) KT 멤버십', 'genie', '지니 (genie) 멤버십 혜택', ['KT']), true);
  assert.equal(isRedundantMembershipHeading('롯데면세점(오프라인) LGU+ 멤버십 혜택', '롯데면세점', '롯데면세점(오프라인) 멤버십 혜택', ['LGU', 'LG U+']), true);
  assert.equal(isRedundantMembershipHeading('청연 (구.청소연구소) KT Membership', '청연 (구.청소연구소)', '청연 (구.청소연구소) 멤버십 혜택', ['KT']), true);
  assert.equal(isRedundantMembershipHeading('구 원천 상호명 LGU+ 멤버십', '롯데면세점', '구 원천 상호명 멤버십 혜택', ['LGU+']), true);
  assert.equal(isRedundantMembershipHeading('롯데면세점(온라인) LGU+ 멤버십', '롯데면세점', '롯데면세점(온라인) 멤버십 혜택', ['LGU+']), true);
});

test('real offer and campaign titles remain visible', () => {
  assert.equal(isRedundantMembershipHeading('파리바게뜨 VIP PICK', '파리바게뜨', '파리바게뜨 VIP PICK', ['SKT']), false);
  assert.equal(isRedundantMembershipHeading('청연 10% 할인 KT 멤버십', '청연', '청연 멤버십 혜택', ['KT']), false);
  assert.equal(isRedundantMembershipHeading('T day 50% 할인', '청연', '청연 멤버십 혜택', ['SKT']), false);
  assert.equal(isRedundantMembershipHeading('롯데면세점(온라인 행사) LGU+ 멤버십', '롯데면세점', '롯데면세점 멤버십 혜택', ['LGU+']), false);
  assert.equal(isRedundantMembershipHeading('지니뮤직 KT 멤버십 10% 할인', '지니', '지니 멤버십 혜택', ['KT']), false);
});

test('SKT campaign record titles are suppressed while regular benefit titles remain eligible', () => {
  assert.equal(isCampaignBenefitTitleRedundant('SKT_T_DAY'), true);
  assert.equal(isCampaignBenefitTitleRedundant('SKT_VIP_PICK'), true);
  assert.equal(isCampaignBenefitTitleRedundant('SKT_BASIC'), false);
  assert.equal(isCampaignBenefitTitleRedundant(undefined), false);
});
