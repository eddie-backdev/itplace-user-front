import styles from './TechBlogHeader.module.css';

type TechBlogHeaderProps = {
  blogOrigin: string;
};

export function TechBlogHeader({ blogOrigin }: TechBlogHeaderProps) {
  const origin = new URL(blogOrigin).origin;

  return (
    <header className={styles.header}>
      <div className={styles.shell}>
        <a className={styles.brand} href={`${origin}/`} aria-label="IT:PLACE tech 홈">
          <img src="/tech-favicon.svg" alt="" width="32" height="32" />
          <span translate="no">IT:PLACE tech</span>
        </a>
        <nav className={styles.nav} aria-label="주요 메뉴">
          <a href={`${origin}/blog/`}>글 목록</a>
          <a href={`${origin}/about/`}>소개</a>
          <a className={`${styles.utility} ${styles.saved}`} href={`${origin}/bookmarks/`} aria-label="저장한 글" title="저장한 글">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6.5 4.5h11v15l-5.5-3.6-5.5 3.6z" />
            </svg>
            <span>저장한 글</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
