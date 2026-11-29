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

export function getMobileAppIntentHref(pathname: string, fallbackHref: string) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const destination = path === '/map' ? 'map' : path === '/benefits' || path.startsWith('/benefits/') ? 'benefits' : '';
  const intentPath = destination ? `intent://${destination}` : 'intent:///';

  return `${intentPath}#Intent;scheme=itplace;package=com.itplace.userapp;S.browser_fallback_url=${encodeURIComponent(fallbackHref)};end`;
}

export function deferPlayStoreFallback(fallbackHref: string, browser: Window = window) {
  const { document: page, location } = browser;
  const originalHref = location.href;
  let finished = false;
  const events = new AbortController();

  const cancel = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    events.abort();
  };

  const onVisibilityChange = () => {
    if (page.visibilityState === 'hidden') cancel();
  };

  const timer = setTimeout(() => {
    if (finished) return;

    const shouldFallback =
      page.visibilityState === 'visible' && page.hasFocus() && location.href === originalHref;
    finished = true;
    events.abort();

    if (shouldFallback) location.assign(fallbackHref);
  }, 2800);

  const options = { signal: events.signal };
  browser.addEventListener('blur', cancel, options);
  browser.addEventListener('pagehide', cancel, options);
  browser.addEventListener('popstate', cancel, options);
  page.addEventListener('visibilitychange', onVisibilityChange, options);
  page.addEventListener('pointerdown', cancel, { ...options, capture: true });
  page.addEventListener('keydown', cancel, { ...options, capture: true });

  return cancel;
}
