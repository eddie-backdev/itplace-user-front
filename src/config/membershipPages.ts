import type { CarrierCode } from '@/utils/membership';

export type CarrierPageSlug = 'skt' | 'kt' | 'lguplus';

export type CarrierPageConfig = {
  code: CarrierCode;
  slug: CarrierPageSlug;
  name: string;
  serviceName: string;
  summary: string;
  checks: string[];
  learningPoints: { title: string; body: string }[];
  sourceLabel: string;
  sourceUrl: string;
  additionalSources?: { label: string; url: string }[];
  checkedAt: string;
};

export const MEMBERSHIP_INDEX_PAGE = {
  title: '통신 3사 멤버십 혜택 비교 | 잇플레이스',
  heading: '통신사 멤버십 혜택',
  description:
    'SKT, KT, LG U+ 통신사별 멤버십 제휴처와 혜택 정보를 찾아볼 수 있습니다.',
  path: '/membership',
} as const;

export const CARRIER_PAGE_CONFIGS: CarrierPageConfig[] = [
  {
    code: 'SKT',
    slug: 'skt',
    name: 'SKT',
    serviceName: 'T 멤버십',
    summary: 'SKT T 멤버십 제휴처와 혜택 정보를 찾아보고 공식 이용 안내를 확인합니다.',
    checks: [
      '혜택 상세에 표시된 대상과 적용 등급 확인',
      '공식 안내에서 이용 채널과 조건 확인',
      '이용 시점의 통신사 공식 안내 확인',
    ],
    learningPoints: [
      {
        title: '혜택별 공식 조건을 확인하세요',
        body: '제공 내용, 대상, 적용 등급과 이용 조건은 혜택 상세와 연결된 T 멤버십 공식 안내에서 확인하세요.',
      },
      {
        title: '이용 시점의 안내를 확인하세요',
        body: '혜택 조건은 바뀔 수 있으므로 이용 전에 T 멤버십 공식 안내에서 최신 내용을 확인하세요.',
      },
    ],
    sourceLabel: 'T 멤버십 혜택 브랜드 공식 안내',
    sourceUrl: 'https://sktmembership.tworld.co.kr/mps/pc-bff/benefitbrand/list-tab1.do',
    additionalSources: [
      {
        label: 'SKT GS25 안내',
        url: 'https://sktmembership.tworld.co.kr/mps/pc-bff/benefitbrand/detail.do?brandId=5321',
      },
      {
        label: 'SKT CGV 안내',
        url: 'https://sktmembership.tworld.co.kr/mps/pc-bff/benefitbrand/detail.do?brandId=973',
      },
    ],
    checkedAt: '2026-11-29',
  },
  {
    code: 'KT',
    slug: 'kt',
    name: 'KT',
    serviceName: 'KT 멤버십',
    summary: 'KT 멤버십 제휴처와 혜택 정보를 찾아보고 공식 이용 안내를 확인합니다.',
    checks: [
      '혜택 상세에 표시된 대상과 적용 등급 확인',
      '공식 안내에서 이용 채널과 조건 확인',
      '이용 시점의 통신사 공식 안내 확인',
    ],
    learningPoints: [
      {
        title: '혜택별 공식 조건을 확인하세요',
        body: '제공 내용, 대상, 적용 등급과 이용 조건은 혜택 상세와 연결된 KT 공식 안내에서 확인하세요.',
      },
      {
        title: '이용 시점의 안내를 확인하세요',
        body: '혜택 조건은 바뀔 수 있으므로 이용 전에 KT 공식 안내에서 최신 내용을 확인하세요.',
      },
    ],
    sourceLabel: 'KT 멤버십 제휴 브랜드 공식 안내',
    sourceUrl: 'https://membership.kt.com/discount/partner/PartnerList.do',
    additionalSources: [
      { label: 'KT 영화예매 안내', url: 'https://showmovie.mobile.kt.com/default.aspx' },
    ],
    checkedAt: '2026-11-29',
  },
  {
    code: 'LGU',
    slug: 'lguplus',
    name: 'LG U+',
    serviceName: 'U+ 멤버십',
    summary: 'LG U+ 멤버십 제휴처와 혜택 정보를 찾아보고 공식 이용 안내를 확인합니다.',
    checks: [
      '혜택 상세에 표시된 대상과 적용 등급 확인',
      '공식 안내에서 이용 채널과 조건 확인',
      '이용 시점의 통신사 공식 안내 확인',
    ],
    learningPoints: [
      {
        title: '혜택별 공식 조건을 확인하세요',
        body: '제공 내용, 대상, 적용 등급과 이용 조건은 혜택 상세와 연결된 U+ 공식 안내에서 확인하세요.',
      },
      {
        title: '이용 시점의 안내를 확인하세요',
        body: '혜택 조건은 바뀔 수 있으므로 이용 전에 U+ 공식 안내에서 최신 내용을 확인하세요.',
      },
    ],
    sourceLabel: 'U+ 멤버십 소개 공식 안내',
    sourceUrl: 'https://m.lguplus.com/membership/intro',
    checkedAt: '2026-11-29',
  },
];

export const getCarrierPageBySlug = (slug?: string) =>
  CARRIER_PAGE_CONFIGS.find((carrier) => carrier.slug === slug) ?? null;
