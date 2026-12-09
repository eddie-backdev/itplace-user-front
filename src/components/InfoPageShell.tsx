'use client';

import { ReactNode } from 'react';
import { Link, useLocation } from '@/lib/navigation';
import { TbArrowLeft, TbChevronDown, TbList } from 'react-icons/tb';
import { helpNavigationSections } from '@/config/helpNavigation';
import styles from './InfoPageShell.module.css';

type PageContentsLink = { id: string; label: string };
type RelatedPageLink = { label: string; to: string };

type InfoPageShellProps = {
  eyebrow?: string;
  title: string;
  description: string;
  children: ReactNode;
  contents?: PageContentsLink[];
  relatedLinks?: RelatedPageLink[];
  mobileNavTo?: string;
  mobileNavLabel?: string;
  mobileSectionLabel?: string;
  compactMobile?: boolean;
};

const InfoPageShell = ({
  eyebrow,
  title,
  description,
  children,
  contents,
  relatedLinks,
  mobileNavTo = '/',
  mobileNavLabel = '홈으로',
  mobileSectionLabel = '도움말',
  compactMobile = false,
}: InfoPageShellProps) => {
  const { pathname } = useLocation();

  return (
    <div className={styles.page}>
      <nav className={styles.mobileNav} aria-label="서비스 탐색">
        <Link to={mobileNavTo}>
          <TbArrowLeft aria-hidden="true" />
          {mobileNavLabel}
        </Link>
        <span aria-hidden="true">{mobileSectionLabel}</span>
      </nav>
      <div className={`${styles.layout} ${compactMobile ? styles.compactMobile : ''}`}>
        <nav className={styles.sidebar} aria-label="도움말 메뉴">
          {helpNavigationSections.map((section) => (
            <div className={styles.navSection} key={section.label}>
              <h2>{section.label}</h2>
              {section.links.map((item) => {
                const active = pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`${styles.navLink}${active ? ` ${styles.active}` : ''}`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className={styles.main}>
          <header className={styles.header}>
            {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
            <h1>{title}</h1>
            <p className={styles.description}>{description}</p>
          </header>
          {contents?.length ? (
            <details className={styles.contents}>
              <summary>
                <TbList aria-hidden="true" size={18} />
                문서 목차
                <TbChevronDown aria-hidden="true" size={16} />
              </summary>
              <nav aria-label="이 페이지의 항목">
                {contents.map((item) => (
                  <a key={item.id} href={`#${item.id}`}>
                    {item.label}
                  </a>
                ))}
              </nav>
            </details>
          ) : null}
          <div className={styles.article}>{children}</div>
          {relatedLinks?.length ? (
            <nav className={styles.related} aria-label="관련 안내">
              <span>관련 안내</span>
              {relatedLinks.map((item) => (
                <Link key={item.to} to={item.to}>
                  {item.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default InfoPageShell;
