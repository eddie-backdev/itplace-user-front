import { useEffect } from 'react';
import RouteLoadingFallback from '@/components/RouteLoadingFallback';
import MainPageLayout from '../features/mainPage/components/Layout';

const MainPage = () => {
  const needsLocalRedirect =
    process.env.NODE_ENV === 'development' && window.location.hostname === '127.0.0.1';

  useEffect(() => {
    if (!needsLocalRedirect) return;
    // Both the local map SDK key and the user API allow the localhost origin.
    const destination = new URL(window.location.href);
    destination.hostname = 'localhost';
    window.location.replace(destination.href);
  }, [needsLocalRedirect]);

  return needsLocalRedirect ? <RouteLoadingFallback /> : <MainPageLayout />;
};

export default MainPage;
