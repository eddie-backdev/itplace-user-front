export function isMobileAppChoicePage(pathname: string) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

  return (
    path === '/' ||
    path === '/benefits' ||
    path.startsWith('/benefits/') ||
    path === '/map' ||
    path === '/membership' ||
    path.startsWith('/membership/') ||
    path === '/places' ||
    path.startsWith('/places/') ||
    path.startsWith('/stores/')
  );
}

export function getMobileAppIntentHref(pathname: string, playStoreHref: string) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const destination = path === '/map' ? 'map' : path === '/benefits' || path.startsWith('/benefits/') ? 'benefits' : '';
  const intentPath = destination ? `intent://${destination}` : 'intent:///';

  return `${intentPath}#Intent;scheme=itplace;package=com.itplace.userapp;S.browser_fallback_url=${encodeURIComponent(playStoreHref)};end`;
}
