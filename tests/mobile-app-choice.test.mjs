import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_DOWNLOAD } from '../src/lib/appDownload.ts';
import { deferPlayStoreFallback, getMobileAppIntentHref, isMobileAppChoicePage } from '../src/lib/mobileAppChoice.ts';

const fallbackHref = APP_DOWNLOAD.playStoreHref;

test('app choice is limited to public discovery routes', () => {
  for (const path of [
    '/',
    '/benefits',
    '/benefits/partners/12/coffee',
    '/map',
    '/membership',
    '/membership/kt',
    '/places',
    '/places/seoul',
    '/stores/12/coffee',
  ]) {
    assert.equal(isMobileAppChoicePage(path), true, path);
  }

  for (const path of ['/login', '/mypage', '/auth/tech/return', '/download', '/privacy', '/terms', '/about']) {
    assert.equal(isMobileAppChoicePage(path), false, path);
  }
});

test('app intents keep the official Play Store URL as their direct fallback', () => {
  assert.equal(fallbackHref, 'https://play.google.com/store/apps/details?id=com.itplace.userapp');
  const fallback = `S.browser_fallback_url=${encodeURIComponent(fallbackHref)}`;
  assert.equal(
    getMobileAppIntentHref('/', fallbackHref),
    `intent:///#Intent;scheme=itplace;package=com.itplace.userapp;${fallback};end`
  );
  assert.equal(
    getMobileAppIntentHref('/benefits/partners/12/coffee', fallbackHref),
    `intent://benefits#Intent;scheme=itplace;package=com.itplace.userapp;${fallback};end`
  );
  assert.equal(
    getMobileAppIntentHref('/map', fallbackHref),
    `intent://map#Intent;scheme=itplace;package=com.itplace.userapp;${fallback};end`
  );
  assert.equal(getMobileAppIntentHref('/stores/12/coffee', fallbackHref).startsWith('intent:///'), true);
});

test('delayed Play Store fallback runs only if the page stays focused and unchanged', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { browser, page, navigations } = createBrowser();

  deferPlayStoreFallback(fallbackHref, browser);
  t.mock.timers.tick(2799);
  assert.deepEqual(navigations, []);
  t.mock.timers.tick(1);
  assert.deepEqual(navigations, [fallbackHref]);

  for (const change of [
    ({ browser: currentBrowser }) => { currentBrowser.location.href += '?other'; },
    ({ page: currentPage }) => { currentPage.hasFocus = () => false; },
    ({ page: currentPage }) => { currentPage.visibilityState = 'hidden'; },
  ]) {
    const scenario = createBrowser();
    deferPlayStoreFallback(fallbackHref, scenario.browser);
    change(scenario);
    t.mock.timers.tick(2800);
    assert.deepEqual(scenario.navigations, []);
  }
});

test('blur, visibility, history, and later pointer or keyboard input cancel the fallback', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  for (const event of ['blur', 'pagehide', 'popstate', 'visibilitychange', 'pointerdown', 'keydown']) {
    const { browser, page, navigations } = createBrowser();
    deferPlayStoreFallback(fallbackHref, browser);
    if (event === 'visibilitychange') page.visibilityState = 'hidden';
    const target = ['blur', 'pagehide', 'popstate'].includes(event) ? browser : page;
    target.dispatchEvent(new Event(event));
    t.mock.timers.tick(2800);
    assert.deepEqual(navigations, [], event);
  }
});

function createBrowser() {
  const browser = new EventTarget();
  const page = new EventTarget();
  const navigations = [];
  browser.location = {
    href: 'https://itplace.click/map',
    assign: (href) => navigations.push(href),
  };
  browser.document = page;
  page.visibilityState = 'visible';
  page.hasFocus = () => true;
  return { browser, page, navigations };
}
