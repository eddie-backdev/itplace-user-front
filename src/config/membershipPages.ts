import type { CarrierCode } from '@/utils/membership';

export type CarrierPageSlug = 'skt' | 'kt' | 'lguplus';

export type CarrierPageConfig = {
  code: CarrierCode;
  slug: CarrierPageSlug;
  name: string;
  serviceName: string;
  summary: string;
  sourceLabel: string;
  sourceUrl: string;
  additionalSources?: { label: string; url: string }[];
  checkedAt: string;
};

export const MEMBERSHIP_INDEX_PAGE = {
  title: '통신 3사 멤버십 혜택 비교 | 잇플레이스',
  heading: '통신사 멤버십 혜택',
  description:
    'SKT·KT·LG U+ 중 이용 중인 통신사를 선택해 등급별 혜택과 공식 이용 안내를 확인하세요.',
  path: '/membership',
} as const;

export const CARRIER_PAGE_CONFIGS: CarrierPageConfig[] = [
  {
    code: 'SKT',
    slug: 'skt',
    name: 'SKT',
    serviceName: 'T 멤버십',
    summary: 'SKT T 멤버십 제휴처와 혜택 정보를 찾아보고 공식 이용 안내를 확인합니다.',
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
    sourceLabel: 'U+ 멤버십 소개 공식 안내',
    sourceUrl: 'https://m.lguplus.com/membership/intro',
    checkedAt: '2026-11-29',
  },
];

export const getCarrierPageBySlug = (slug?: string) =>
  CARRIER_PAGE_CONFIGS.find((carrier) => carrier.slug === slug) ?? null;
