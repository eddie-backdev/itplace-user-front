import { Link } from '@/lib/navigation';
import InfoPageShell from '../components/InfoPageShell';
import { CARRIER_PAGE_CONFIGS } from '../config/membershipPages';
import guide from '../content/membership-guide.json';

type GuideStep = {
  id: string;
  title: string;
  body: string;
  checks?: { id?: string; label: string; text: string }[];
};

const steps: GuideStep[] = guide.steps;

const MembershipGuidePage = () => (
  <InfoPageShell
    title="혜택 이용 가이드"
    description="매장을 찾은 다음, 결제 전에 내 멤버십으로 쓸 수 있는 혜택인지 확인하는 방법입니다."
  >
    <div className="divide-y divide-warmBorder">
      {steps.map((step, index) => (
        <section key={step.id} id={step.id} className="scroll-mt-4 py-7 first:pt-0">
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink sm:text-2xl">
            {index + 1}. {step.title}
          </h2>
          <p className="mt-3 max-w-[70ch] leading-7 text-grey06">{step.body}</p>

          {step.id === 'find-benefits' ? (
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
              <Link
                to="/benefits"
                className="inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                브랜드 혜택 검색
              </Link>
              <Link
                to="/places"
                className="inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                지역별 매장 보기
              </Link>
              <Link
                to="/map"
                className="inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                주변 지도 열기
              </Link>
            </div>
          ) : null}

          {step.checks ? (
            <dl className="mt-4 divide-y divide-warmBorder rounded-xl bg-warmCanvas px-4 sm:px-5">
              {step.checks.map((check) => (
                <div
                  key={check.label}
                  id={check.id}
                  className="grid scroll-mt-4 gap-1 py-3 sm:grid-cols-[6rem_1fr] sm:gap-3"
                >
                  <dt className="font-semibold text-ink">{check.label}</dt>
                  <dd className="leading-7 text-grey06">{check.text}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {step.id === 'when-it-fails' ? (
            <>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                {CARRIER_PAGE_CONFIGS.map((carrier) => (
                  <a
                    key={carrier.code}
                    href={carrier.sourceUrl}
                    className="inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {carrier.name} 공식 안내
                  </a>
                ))}
              </div>
              <Link
                to="/contact"
                className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brandStrong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                혜택 정보 제보하기
              </Link>
            </>
          ) : null}
        </section>
      ))}
    </div>
  </InfoPageShell>
);

export default MembershipGuidePage;
