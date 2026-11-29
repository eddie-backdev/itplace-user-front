import assert from 'node:assert/strict';
import test from 'node:test';
import { getMobileAppIntentHref, isMobileAppChoicePage } from '../src/lib/mobileAppChoice.ts';

const playStoreHref = 'https://play.google.com/store/apps/details?id=com.itplace.userapp';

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

test('app links map only supported routes and keep Play Store as the encoded fallback', () => {
  const fallback = `S.browser_fallback_url=${encodeURIComponent(playStoreHref)}`;
  assert.equal(
    getMobileAppIntentHref('/', playStoreHref),
    `intent:///#Intent;scheme=itplace;package=com.itplace.userapp;${fallback};end`
  );
  assert.equal(
    getMobileAppIntentHref('/benefits/partners/12/coffee', playStoreHref),
    `intent://benefits#Intent;scheme=itplace;package=com.itplace.userapp;${fallback};end`
  );
  assert.equal(
    getMobileAppIntentHref('/map', playStoreHref),
    `intent://map#Intent;scheme=itplace;package=com.itplace.userapp;${fallback};end`
  );
  assert.equal(getMobileAppIntentHref('/stores/12/coffee', playStoreHref).startsWith('intent:///'), true);
});
