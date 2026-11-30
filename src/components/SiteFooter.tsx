'use client';

import { usePathname } from 'next/navigation';
import { footerLinks } from '@/config/helpNavigation';
import { Link } from '@/lib/navigation';
import styles from './SiteFooter.module.css';

export default function SiteFooter() {
  const pathname = usePathname();

  return (
    <footer id="site-footer" className={styles.footer}>
      <div className={styles.layout}>
        <p className={styles.credit}>© {new Date().getFullYear()} IT:PLACE</p>
        <nav className={styles.navigation} aria-label="사이트 링크">
          {footerLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={link.to === '/privacy' ? styles.privacyLink : undefined}
              aria-current={pathname === link.to ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
