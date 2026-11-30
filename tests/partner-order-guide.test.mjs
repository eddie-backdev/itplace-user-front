import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPartnerOrderGuide,
  getPartnerOrderGuides,
} from '../src/features/allBenefitsPage/apis/partnerOrderGuide.mjs';

test('uses KT order sequence and scope from current source wording', () => {
  const manual = "이용안내\n- 혜택: 온라인 주문 방문 포장 할인\n- 이용방법: 홈페이지 로그인 및 회원가입\n* 메뉴 선택 > 결제 페이지 이동 > '통신사 및 카드사 제휴 할인' 선택 > 'KT 달달혜택 할인' 선택 > 멤버십 카드번호 입력 > 결제 완료\n※ 유의사항\n다른 행사";
  assert.deepEqual(getPartnerOrderGuide(manual), [
    '홈페이지 로그인 및 회원가입',
    '메뉴 선택',
    '결제 페이지 이동',
    "'통신사 및 카드사 제휴 할인' 선택",
    "'KT 달달혜택 할인' 선택",
    '멤버십 카드번호 입력',
    '결제 완료',
  ]);
  assert.deepEqual(
    getPartnerOrderGuides([{ carrier: 'KT', benefits: [{ manual, sourceUrl: 'https://kt.example/source' }] }]),
    [{ carrier: 'KT', steps: getPartnerOrderGuide(manual), sourceUrl: 'https://kt.example/source', scope: 'KT 달달혜택 할인 적용 경로' }]
  );
});

test('derives scope only from an explicit KT named offer selection', () => {
  const genericSelection = "- 이용방법: 홈페이지 로그인\n* 결제 > '통신사 및 카드사 제휴 할인' 선택 > 결제 완료";
  const lguSelection = "- 파파존스 홈페이지 접속 > 'U+멤버십 제휴 할인' 선택 > 결제하기";
  assert.equal(
    getPartnerOrderGuides([{ carrier: 'KT', benefits: [{ manual: genericSelection }] }])[0].scope,
    null
  );
  assert.equal(
    getPartnerOrderGuides([{ carrier: 'LGU', benefits: [{ manual: lguSelection }] }])[0].scope,
    null
  );
});

test('uses LG U+ homepage sequence and excludes following notes', () => {
  assert.deepEqual(
    getPartnerOrderGuide('- 파파존스 홈페이지 접속 > 로그인 > 제휴 할인 > 결제하기\n\n■ 유의 사항\n쿠폰 중복 불가'),
    ['파파존스 홈페이지 접속', '로그인', '제휴 할인', '결제하기']
  );
});

test('uses SKT barcode presentation wording without inventing online steps', () => {
  assert.deepEqual(
    getPartnerOrderGuide('할인 또는 적립 혜택을 받기 위해서는 직원에게 일회용 바코드 또는 플라스틱 카드를 제시해야 합니다.\n일회용 바코드는 20분 단위로 변경됩니다.'),
    [
      '할인 또는 적립 혜택을 받기 위해서는 직원에게 일회용 바코드 또는 플라스틱 카드를 제시해야 합니다.',
      '일회용 바코드는 20분 단위로 변경됩니다.',
    ]
  );
});

test('shows one unfiltered source route per carrier and leaves membership filters to the caller', () => {
  const guides = getPartnerOrderGuides([
    { carrier: 'SKT', benefits: [
      { manual: '할인 또는 적립 혜택을 받기 위해서는 직원에게 바코드를 제시해야 합니다.', sourceUrl: 'https://skt.example' },
      { manual: '할인 또는 적립 혜택을 받기 위해서는 직원에게 바코드를 제시해야 합니다.', sourceUrl: 'https://skt-duplicate.example' },
    ] },
    { carrier: 'KT', benefits: [{ manual: '- 이용방법: 홈페이지 로그인\n* 메뉴 선택 > 결제\n\n▶대상: VVIP/VIP\n- 오프라인 주문 시 카드 제시', sourceUrl: 'https://kt.example' }] },
    { carrier: 'LGU', benefits: [{ manual: '파파존스 홈페이지 접속 > 로그인 > 제휴 할인\n■ 유의 사항', sourceUrl: 'https://lgu.example' }] },
    { carrier: 'SKT', benefits: [{ manual: '안내 문구만 있음' }] },
  ]);
  assert.deepEqual(guides.map(({ carrier }) => carrier), ['SKT', 'KT', 'LGU']);
  assert.deepEqual(guides.map(({ sourceUrl }) => sourceUrl), [
    'https://skt.example',
    'https://kt.example',
    'https://lgu.example',
  ]);
  assert.equal(guides[1].steps.join(' '), '홈페이지 로그인 메뉴 선택 결제');
});

test('returns no route for manual text without a source order instruction', () => {
  assert.deepEqual(getPartnerOrderGuide('혜택은 변경될 수 있습니다.'), []);
});
