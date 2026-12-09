# 검색엔진 운영 가이드

잇플레이스 사용자 서비스(`https://itplace.click`)의 검색 노출 기반과 배포 후 운영 절차를 정리합니다. 검색 결과의 순위는 검색엔진이 결정하므로 상단 노출을 보장할 수는 없지만, 아래 구조와 점검 절차를 유지하면 검색엔진이 브랜드·통신사·제휴처 페이지를 정확히 수집할 수 있습니다.

## 현재 검색 노출 구조

- 브랜드 홈: `/`
- 통신사 멤버십 통합: `/membership`
- 통신사별 랜딩: `/membership/skt`, `/membership/kt`, `/membership/lguplus`
- 전체 제휴처: `/benefits`
- Android 앱 다운로드: `/download`
- 제휴처 선택: `/benefits?partner={partnerId}`
- 지역 매장 검색: `/places`, `/places/{regionSlug}`
- 매장 상세: `/stores/{storeId}/{storeSlug}`
- 지도 탐색: `/map`

Next.js 서버는 공개 사용자 API에서 제휴처 목록과 실제 혜택 내용을 조회해 공개 페이지의 초기 HTML을 렌더링합니다. 공개 데이터는 `no-store`로 요청마다 조회하고 같은 서버 렌더링 요청 안에서만 중복 호출을 합칩니다. API가 일시적으로 응답하지 않으면 해당 요청은 오류 상태 UI로 복구됩니다.

- 제휴처 HTML에는 혜택명, 이용 채널, 등급별 조건, 이용 제한, 이용 방법이 포함됩니다.
- 같은 통신사 응답에 동일 `benefitId`가 중복되면 정보가 더 풍부한 항목으로 합칩니다.
- 제휴처 상세 경로(`/benefits/partners/{partnerId}` 및 하위 경로)는 사용하지 않으며 404를 반환합니다. 제휴처는 전체 제휴처 화면의 `?partner={partnerId}` 선택 상태로 제공합니다.
- 페이지 컴포넌트는 경로별로 분리해 첫 화면에서 불필요한 지도·혜택·로그인 코드를 받지 않습니다.
- `app/robots.ts`와 `app/sitemap.ts`가 배포 런타임에서 검색엔진용 문서를 생성합니다.

## 로컬 검증

```zsh
npm run verify
```

빌드와 자동 테스트에는 아래 검증이 포함됩니다.

- 브랜드 홈 title, canonical, WebSite 구조화 데이터
- 통신사 랜딩 페이지별 고유 title과 서버 렌더링 본문
- 제휴처 선택 URL의 canonical, 실제 혜택 본문과 구조화 데이터
- 동일 `benefitId` 중복 제거
- App Router 엔트리와 Vite/React Router 제거 상태
- robots.txt의 sitemap 선언

공개 API를 `no-store`로 조회하므로 새 제휴처나 혜택 변경은 다음 요청의 서버 렌더링 HTML과 sitemap에 반영됩니다. 5분 재검증을 기다리거나 데이터 변경만으로 재배포·캐시 무효화를 수행할 필요는 없습니다. sitemap은 API 장애나 불완전 응답일 때만 저장소의 비상 카탈로그를 사용하며, 갱신 명령은 README를 참고합니다.

## 대표 도메인 통일

코드가 생성하는 canonical URL은 모두 `https://itplace.click`입니다. OCI nginx의 `infra/oci/userfront-site.conf`가 HTTP apex/www와 HTTPS www 요청을 apex HTTPS로 영구 리디렉션합니다. 모든 리디렉션은 원본 경로와 query string을 보존합니다. HTTPS www 연결은 기존 `/etc/ssl/certs/itplace.pem` 인증서를 사용합니다.

GitHub Actions 배포 workflow는 이 nginx site 설정 파일을 서버에 복사하거나 갱신하지 않습니다. 도메인 설정을 바꿀 때는 [OCI 배포 안내](OCI_DEPLOYMENT.md)의 백업, 동일 파일 in-place 적용, `nginx -t`, reload 및 복구 절차를 따릅니다. 적용 후 네 요청을 확인합니다.

```zsh
curl -sSI 'http://itplace.click/membership?from=seo' | rg -i '^(HTTP/|location:)'
curl -sSI 'http://www.itplace.click/membership?from=seo' | rg -i '^(HTTP/|location:)'
curl -sSI 'https://www.itplace.click/membership?from=seo' | rg -i '^(HTTP/|location:)'
curl -sSI 'https://itplace.click/membership?from=seo' | rg -i '^(HTTP/|location:)'
```

HTTP apex 요청은 apex HTTPS로 리디렉션됩니다. HTTP www 요청은 HTTPS www로 리디렉션된 뒤, HTTPS www 요청에서 apex HTTPS로 한 번 더 리디렉션됩니다. 각 `Location`과 최종 apex HTTPS 응답에서 경로와 query string이 보존되고 서비스가 응답하는지 확인합니다.

## 배포 후 확인 URL

- `https://itplace.click/`
- `https://itplace.click/membership`
- `https://itplace.click/membership/skt`
- `https://itplace.click/membership/kt`
- `https://itplace.click/membership/lguplus`
- `https://itplace.click/benefits`
- `https://itplace.click/download`
- `https://itplace.click/places`
- 지역 검색 결과와 매장 상세 URL
- 대표 제휴처 선택 URL (`/benefits?partner={partnerId}`)
- `https://itplace.click/robots.txt`
- `https://itplace.click/sitemap.xml`

각 HTML에서 title, description, canonical, H1이 페이지 내용과 일치하는지 확인합니다. `robots.txt`와 `sitemap.xml`은 HTML이 아니라 각각 텍스트와 XML로 응답해야 합니다.

## Google Search Console

1. `https://search.google.com/search-console`에서 `itplace.click` 도메인 속성을 추가합니다.
2. Cloudflare DNS에 Google이 제시한 TXT 값을 등록해 소유권을 확인합니다.
3. **색인 생성 → Sitemaps**에서 `https://itplace.click/sitemap.xml`을 제출합니다.
4. **URL 검사**에서 홈, `/membership`, 통신사별 랜딩, `/benefits`와 대표 제휴처 선택 URL의 색인 생성을 요청합니다.
5. **실적 → 검색 결과**에서 `잇플레이스`, `ITPLACE`, `잇플`, `통신사 멤버십`, 통신사명과 제휴처명 조합의 노출수·클릭수·CTR·평균 게재순위를 확인합니다.

사이트맵 제출과 URL 검사 요청은 수집을 돕지만 색인 또는 순위를 보장하지 않습니다. 신규 페이지를 대량으로 하나씩 요청하기보다 sitemap을 기본 수집 경로로 사용하고 핵심 페이지 위주로 URL 검사를 사용합니다.

## 네이버 서치어드바이저

1. `https://searchadvisor.naver.com`에서 호스트 `https://itplace.click`을 사이트로 등록합니다. 경로가 포함된 URL이나 `www` 호스트 대신 canonical인 apex HTTPS 호스트를 사용합니다.
2. 서치어드바이저가 발급한 실제 소유 확인 메타 태그 또는 HTML 파일로 소유권을 확인합니다. 아직 값을 발급받지 않았다면 임의의 확인값을 코드나 배포 설정에 넣지 말고, 콘솔에서 값을 받은 뒤 확인합니다.
3. **요청 → 사이트맵 제출**에서 `https://itplace.click/sitemap.xml`을 제출합니다. 사이트맵의 URL 호스트가 확인한 사이트 호스트와 일치하는지 확인합니다.
4. **검증 → robots.txt**에서 robots 규칙이 수집을 막지 않는지 확인하고, **사이트 간단 체크** 또는 URL 검사로 홈과 대표 페이지의 title, description, canonical, index/follow 및 실제 본문을 확인합니다. `robots.txt`는 수집 대상이 아닌 경로만 제한하도록 유지합니다.
5. 필요하면 홈, `/download`, `/membership`, 대표 제휴처 선택 URL처럼 소수의 주요 페이지만 **요청 → 웹페이지 수집**으로 요청합니다. sitemap에 든 전체 URL을 개별 제출하지 않습니다.
6. **리포트 → 수집 현황**, URL 검사 및 사이트 진단에서 수집·색인 데이터가 반영되는지 확인합니다. 수집 요청은 우선순위에 따라 최소 1일부터 수주가 걸릴 수 있으므로 같은 URL을 매일 반복 요청하지 않습니다.

네이버는 자동 수집을 기반으로 검색 결과를 만들며, 사이트 등록·소유 확인·수집 성공은 검색 노출이나 순위를 보장하지 않습니다. 현재 공개 콘텐츠는 게시물 RSS 피드가 없으므로 RSS를 새로 만들거나 제출할 필요가 없고, IndexNow 연동도 추가하지 않습니다. 먼저 사이트맵 제출과 대표 URL 수집을 진행한 뒤 리포트에 수집 데이터가 쌓일 때까지 기다립니다. 절차는 [네이버 검색엔진 최적화 가이드](https://searchadvisor.naver.com/guide/seo-basic-intro), [RSS 및 사이트맵 제출 가이드](https://searchadvisor.naver.com/guide/request-feed), [수집요청 가이드](https://searchadvisor.naver.com/guide/request-crawl)를 따릅니다.

## 목표 검색어와 담당 페이지

| 검색 의도   | 대표 검색어                            | 담당 페이지   |
| ----------- | -------------------------------------- | ------------- |
| 브랜드      | 잇플레이스, ITPLACE, 잇플              | `/`           |
| 멤버십 통합 | 멤버십 혜택, 통신사 멤버십             | `/membership` |
| 통신사별    | SKT 멤버십, KT 멤버십, LG U+ 멤버십    | 통신사별 랜딩 |
| 제휴처별    | GS25 멤버십 혜택, 파파존스 통신사 할인 | `/benefits?partner={partnerId}` |
| 지역 탐색   | 주변 멤버십 혜택, 멤버십 혜택 지도     | `/map`        |

검색어를 모든 페이지에 반복하지 않습니다. 검색 의도별로 담당 URL을 분리하고, 페이지 title·H1·본문·내부 링크가 같은 주제를 가리키도록 유지합니다.

## 월간 운영 점검

1. Search Console과 네이버에서 수집 오류와 제외 URL을 확인합니다.
2. 브랜드 검색어의 노출수, 클릭수, CTR, 평균 순위를 지난달과 비교합니다.
3. 노출은 많지만 CTR이 낮은 페이지의 title과 description을 실제 검색 의도에 맞게 개선합니다.
4. 동일 제휴처가 여러 이름으로 분리되지 않았는지 관리자 데이터 품질 화면에서 확인합니다.
5. 신규 제휴처 또는 제휴처명 변경이 다음 요청의 HTML과 sitemap에 반영됐는지 확인합니다. 공개 API 데이터는 `no-store`로 조회하므로 5분 재검증 대기 없이 다음 요청에서 반영됩니다.
