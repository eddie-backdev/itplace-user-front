import test from 'node:test';
import assert from 'node:assert/strict';
import { getSktCampaignSourceSummary } from '../src/features/allBenefitsPage/apis/sktCampaignSourceSummary.mjs';

test('keeps every numbered official benefit line verbatim and ignores mismatched fact amounts', () => {
  assert.equal(getSktCampaignSourceSummary({
    key: 'program',
    title: '혜택 1: 30,000원 이상 구매 시 20,000원 할인 쿠폰 1장',
    facts: [
      { type: 'DISCOUNT_AMOUNT', value: 25000, sourceText: '혜택 2: 50,000원 이상 구매 시 25,000원 할인 쿠폰 1장+본품 바디워시 증정' },
      { type: 'MIN_SPEND', value: 10000, sourceText: '혜택 3: SKT 휴대폰 결제로 최종 결제한 금액이 10,000원 이상일 경우 5,000원 추가 청구 할인' },
    ],
  }, { isCampaign: true }), '혜택 1: 30,000원 이상 구매 시 20,000원 할인 쿠폰 1장 · 혜택 2: 50,000원 이상 구매 시 25,000원 할인 쿠폰 1장+본품 바디워시 증정 · 혜택 3: SKT 휴대폰 결제로 최종 결제한 금액이 10,000원 이상일 경우 5,000원 추가 청구 할인');
});

test('uses the official grade-scoped literal when a campaign has tier-specific terms', () => {
  const base = {
    key: 'SKT_GOLD',
    title: '캠페인 할인 안내',
    facts: [{ type: 'DISCOUNT_AMOUNT', value: 30000, sourceText: '30% 할인(최대 30,000원)' }],
  };
  assert.equal(getSktCampaignSourceSummary({ ...base, sourceText: 'VIP 고객은 40% 할인' }, { isCampaign: true }), 'VIP 고객은 40% 할인');
  assert.equal(getSktCampaignSourceSummary(base, { isCampaign: true }), '30% 할인(최대 30,000원)');
});

test('uses the official campaign title plus monthly usage limit when no reward fact exists', () => {
  assert.equal(getSktCampaignSourceSummary({
    key: 'SKT_VIP',
    title: '온라인 도서문화상품권 5만 원권 2장 동시 구매 시 7% 할인',
    facts: [{
      type: 'USAGE_LIMIT',
      value: 1,
      period: 'MONTH',
      sourceText: '* 월 1회 구매 가능(단, 다른 VIP PICK 혜택을 이용한 달에는 구매할 수 없음)',
    }],
  }, { isCampaign: true }), '온라인 도서문화상품권 5만 원권 2장 동시 구매 시 7% 할인 · 월 1회 구매 가능(단, 다른 VIP PICK 혜택을 이용한 달에는 구매할 수 없음)');
});

test('does not apply source overrides outside a campaign or without an official reward line', () => {
  assert.equal(getSktCampaignSourceSummary({ key: 'program', title: '일반 할인형', facts: [] }), null);
  assert.equal(getSktCampaignSourceSummary({ key: 'program', title: '이용 안내', facts: [] }, { isCampaign: true }), null);
});

test('a complete numbered programme section takes precedence over repeated titles and eligibility notes', () => {
  const summary = getSktCampaignSourceSummary({
    sourceText: '혜택 1: 서울 및 부산 55% 할인\n혜택 2: 서울에서 츄러스 무료 증정\nT 멤버십 회원만 이용 가능합니다.',
    title: '혜택 1: 서울 및 부산 55% 할인',
    facts: [{ sourceText: '혜택 2: 서울에서 츄러스 무료 증정' }],
  }, { isCampaign: true });
  assert.equal(summary, '혜택 1: 서울 및 부산 55% 할인 · 혜택 2: 서울에서 츄러스 무료 증정');
});
