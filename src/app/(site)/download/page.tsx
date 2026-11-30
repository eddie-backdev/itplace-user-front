import Image from 'next/image';
import Link from 'next/link';
import SiteFooter from '@/components/SiteFooter';
import { createPageMetadata } from '@/lib/metadata';
import { APP_DOWNLOAD } from '@/lib/appDownload';
import styles from './page.module.css';

export const metadata = createPageMetadata({
  title: '앱 다운로드 | 잇플레이스',
  description: 'Google Play에서 잇플레이스 앱을 설치하는 방법을 확인하세요.',
  path: '/download',
});

export default function DownloadPage() {
  return (
    <div className={styles.page}>
      <div className={styles.main}>
        <header className={styles.header}>
          <h1>앱 다운로드</h1>
          <p>Android 휴대폰에서 주변 제휴 매장과 통신사 멤버십 혜택을 찾아보세요.</p>
        </header>

        <section className={styles.download} aria-labelledby="download-title">
          <div className={styles.appInfo}>
            <Image
              className={styles.icon}
              src={APP_DOWNLOAD.iconImage}
              alt=""
              width={72}
              height={72}
            />
            <div>
              <h2 id="download-title">잇플레이스</h2>
              <p>{APP_DOWNLOAD.minimumAndroid}</p>
            </div>
          </div>

          <div className={styles.mobileCta}>
            <a className={styles.downloadButton} href={APP_DOWNLOAD.playStoreHref}>
              Google Play에서 설치하기
            </a>
          </div>

          <div className={styles.desktopQr}>
            <Image
              src={APP_DOWNLOAD.qrImage}
              alt="잇플레이스 앱 다운로드 페이지 QR 코드"
              width={144}
              height={144}
            />
            <p>
              휴대폰 카메라로 스캔해
              <br />
              다운로드 페이지를 여세요.
            </p>
          </div>
        </section>

        <section className={styles.install} aria-labelledby="install-title">
          <h2 id="install-title">iPhone이나 PC에서 이용하려면</h2>
          <p>브라우저에서 바로 혜택을 검색하고 지도를 볼 수 있습니다.</p>
          <Link className={styles.webLink} href="/">
            잇플레이스 웹으로 이동 <span aria-hidden="true">→</span>
          </Link>
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}
