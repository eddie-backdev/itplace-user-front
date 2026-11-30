// src/components/ScrollToTop.tsx
import { useLayoutEffect } from 'react';
import { useLocation } from '@/lib/navigation';

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    // 메인 페이지는 자체 레이아웃에서 처리하므로 제외
    if (pathname === '/') return;

    if (hash) {
      try {
        if (document.getElementById(decodeURIComponent(hash.slice(1)))) return;
      } catch {
        // 잘못 인코딩된 fragment는 일반 페이지 스크롤 초기화로 처리
      }
    }

    // 일반 페이지들은 단순 스크롤 초기화
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
};

export default ScrollToTop;
