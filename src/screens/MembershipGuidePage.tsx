import { Link } from '@/lib/navigation';
import InfoPageShell from '../components/InfoPageShell';

import guide from '../content/membership-guide.json';
import { CARRIER_PAGE_CONFIGS } from '../config/membershipPages';

const MembershipGuidePage = () => (
  <InfoPageShell
    title="혜택, 이렇게 확인하세요"
    description="통신사 멤버십 혜택을 찾고, 이용 전에 공식 안내의 적용 조건을 확인하는 방법을 안내합니다."
  >
    <nav aria-label="이용 가이드 목차" className="flex flex-wrap gap-2">
      {[
        { id: 'before-payment', label: '결제 전 안내' },
        { id: 'online-offline', label: '이용 채널 확인' },
        { id: 'discount-vs-points', label: '할인·적립 조건' },
        { id: 'when-it-fails', label: '정보 확인·문의' },
      ].map((item) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          className="inline-flex min-h-11 items-center border-b border-warmBorder px-2 text-sm font-semibold text-grey06 transition-colors hover:border-accent hover:text-accentStrong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {item.label}
        </a>
      ))}
    </nav>

    <div className="min-w-0 divide-y divide-warmBorder">
      {guide.steps.map((step) => (
        <section key={step.id} id={step.id} className="scroll-mt-28 min-w-0 py-7">
          <h2 className="text-balance text-xl font-semibold tracking-[-0.02em] text-ink sm:text-2xl">
            {step.title}
          </h2>
          <p className="mt-4 max-w-[70ch] leading-7 text-grey06">{step.body}</p>
          {step.id === 'before-payment' ? (
            <div className="mt-5 border-l-2 border-accent pl-5">
              <h3 className="font-bold text-accentStrong">공식 안내에서 확인할 항목</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-7 text-grey06">
                {guide.beforePaymentChecks.map((check) => <li key={check}>{check}</li>)}
              </ul>
            </div>
          ) : null}
        </section>
      ))}
    </div>

    <section className="border-t border-warmBorder pt-7">
      <h2 className="text-xl font-semibold text-ink">통신사 공식 안내</h2>
      <p className="mt-3 max-w-[70ch] leading-7 text-grey06">
        이용 전에 통신사 공식 페이지에서 해당 혜택의 최신 조건을 확인하세요.
      </p>
      <div className="mt-4 flex flex-wrap gap-x-5">
        {CARRIER_PAGE_CONFIGS.map((carrier) => (
          <a
            key={carrier.code}
            href={carrier.sourceUrl}
            className="inline-flex min-h-11 items-center rounded-md text-sm font-bold text-accentStrong underline underline-offset-4 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
          >
            {carrier.name} 공식 안내
          </a>
        ))}
      </div>
    </section>

    <section className="border-t border-warmBorder pt-7">
      <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink">주변 혜택 찾기</h2>
      <p className="mt-4 leading-7 text-grey06">
        지도에서 주변 제휴처를 찾거나 전체 혜택 목록에서 브랜드와 카테고리별 정보를 확인할 수 있습니다.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link to="/map" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 py-2 font-semibold text-white hover:bg-brandStrong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
          지도에서 찾기
        </Link>
        <Link to="/benefits" className="inline-flex min-h-11 items-center rounded-xl border border-warmBorder bg-warmSurface px-5 py-2 font-semibold text-ink hover:bg-warmCanvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
          전체 혜택 보기
        </Link>
      </div>
    </section>
  </InfoPageShell>
);

export default MembershipGuidePage;
