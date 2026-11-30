import InfoPageShell from '../components/InfoPageShell';
import { Link } from '@/lib/navigation';

const termsSections = [
  {
    title: '1. 목적',
    body: '본 약관은 ITPLACE가 제공하는 통신사 멤버십 혜택 검색, 지도 기반 제휴처 탐색, 관심 혜택, 추천 기능의 이용 조건과 절차를 안내합니다.',
  },
  {
    title: '2. 서비스 이용',
    body: '사용자는 회원가입 없이도 공개 혜택 정보를 조회할 수 있으며, 관심 혜택, 맞춤 추천, 마이페이지 등 개인화 기능은 로그인이 필요할 수 있습니다.',
  },
  {
    title: '3. 혜택 정보의 성격',
    body: 'ITPLACE는 통신사 멤버십 혜택과 제휴처 정보를 쉽게 찾을 수 있도록 정리해 제공하지만, 혜택 조건과 운영 여부는 통신사 또는 제휴처 정책에 따라 변경될 수 있습니다. 실제 이용 전 최신 조건을 확인해 주세요.',
  },
  {
    title: '4. 이용자의 의무',
    body: '이용자는 타인의 계정을 무단으로 사용하거나, 서비스 운영을 방해하거나, 허위 문의·자동화된 대량 요청 등 정상적인 이용 범위를 벗어난 행위를 해서는 안 됩니다.',
  },
  {
    title: '5. 계정과 데이터',
    body: '회원은 마이페이지 또는 계정 삭제 안내 절차를 통해 계정 삭제를 요청할 수 있습니다. 개인정보 처리 기준은 개인정보처리방침을 따릅니다.',
  },
  {
    title: '6. 문의와 정보 정정',
    body: '혜택 정보 오류, 제휴 문의, 서비스 이용 문의는 문의 페이지 또는 앱 내 문의 기능을 통해 접수할 수 있습니다.',
  },
];

const TermsPage = () => {
  return (
    <>
      <InfoPageShell
        title="이용약관"
        description="본 약관은 ITPLACE 웹 및 모바일 서비스 이용에 필요한 기본 기준을 설명합니다."
        contents={termsSections.map((section, index) => ({
          id: `terms-section-${index + 1}`,
          label: section.title,
        }))}
        relatedLinks={[
          { label: '개인정보처리방침', to: '/privacy' },
          { label: '계정 삭제 안내', to: '/account-deletion' },
          { label: '문의', to: '/contact' },
        ]}
      >
        <p className="text-sm font-medium text-warmMuted">시행일: 2026년 6월 27일</p>
        {termsSections.map((section, index) => (
          <section
            key={section.title}
            id={`terms-section-${index + 1}`}
            className="scroll-mt-6 border-b border-warmBorder pb-7"
          >
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink">{section.title}</h2>
            <p className="mt-3 max-w-[80ch] text-[15px] leading-7 text-grey06">{section.body}</p>
            {index === 4 ? (
              <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <Link
                  to="/privacy#privacy-section-7"
                  className="inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  개인정보 권리 안내
                </Link>
                <Link
                  to="/account-deletion"
                  className="inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  계정 삭제 안내
                </Link>
              </p>
            ) : null}
            {index === 5 ? (
              <Link
                to="/contact"
                className="mt-2 inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                문의 및 정보 정정
              </Link>
            ) : null}
          </section>
        ))}
      </InfoPageShell>
    </>
  );
};

export default TermsPage;
