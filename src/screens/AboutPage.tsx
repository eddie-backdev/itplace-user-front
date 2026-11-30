import { TbArrowRight, TbMapPin, TbSearch } from 'react-icons/tb';
import { Link } from '@/lib/navigation';
import InfoPageShell from '../components/InfoPageShell';

const AboutPage = () => (
  <InfoPageShell
    title="서비스 소개"
    description="잇플레이스에서 SKT·KT·LG U+ 멤버십 혜택을 비교하고 내 주변 제휴 매장을 찾을 수 있습니다."
  >
    <section
      aria-label="혜택 찾기"
      className="grid overflow-hidden rounded-xl border border-warmBorder sm:grid-cols-2"
    >
      {[
        {
          to: '/benefits',
          icon: TbSearch,
          title: '브랜드별 혜택',
          description: '자주 가는 브랜드를 검색해 내 통신사와 등급에 해당하는 혜택을 확인하세요.',
          action: '전체 혜택 보기',
        },
        {
          to: '/map',
          icon: TbMapPin,
          title: '내 주변 제휴 매장',
          description:
            '현재 위치나 약속 장소를 기준으로 주변에 어떤 제휴 매장이 있는지 살펴보세요.',
          action: '지도 열기',
        },
      ].map(({ to, icon: Icon, title, description, action }) => (
        <Link
          key={to}
          to={to}
          className="group flex min-w-0 flex-col items-start gap-3 px-5 py-5 text-ink hover:bg-warmCanvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-accent max-sm:[&+a]:border-t sm:p-7 sm:[&+a]:border-l [&+a]:border-warmBorder"
        >
          <Icon aria-hidden="true" size={26} strokeWidth={1.7} className="text-accentStrong" />
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          <p className="max-w-[36ch] leading-7 text-grey06">{description}</p>
          <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-semibold text-accentStrong group-hover:underline">
            {action}
            <TbArrowRight aria-hidden="true" size={16} />
          </span>
        </Link>
      ))}
    </section>

    <section
      aria-labelledby="about-saved-title"
      className="grid gap-2 border-b border-warmBorder py-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-8 sm:py-7"
    >
      <div>
        <h2 id="about-saved-title" className="font-semibold text-ink">
          관심 혜택과 사용 기록
        </h2>
        <p className="mt-1 leading-7 text-grey06">
          로그인하면 관심 혜택과 사용 기록을 계정에 저장할 수 있습니다.
        </p>
      </div>
      <Link
        to="/mypage"
        className="inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        저장한 혜택과 기록 보기
      </Link>
    </section>

    <section aria-labelledby="about-source-title" className="pt-6">
      <h2 id="about-source-title" className="font-semibold text-ink">
        혜택 조건은 공식 안내로 확인하세요
      </h2>
      <p className="mt-2 max-w-[72ch] leading-7 text-grey06">
        잇플레이스는 통신사나 제휴처의 공식 운영 서비스가 아닙니다. 혜택 상세에 연결된 통신사 공식
        원문에서 이용 시점의 조건을 확인해 주세요. 표시된 내용이 다르면 통신사·제휴처명과 공식 안내
        주소를 함께 보내주세요.
      </p>
      <Link
        to="/contact"
        className="mt-2 inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        혜택 정보 제보하기
      </Link>
    </section>
  </InfoPageShell>
);

export default AboutPage;
