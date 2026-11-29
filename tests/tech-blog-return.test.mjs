import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getTechBlogReturnUrl,
  isTechBlogReturn,
} from '../src/features/loginPage/utils/techBlogReturn.mjs';

test('accepts only safe tech blog return markers and known intent hints', () => {
  for (const value of [
    '/auth/tech/return',
    '/auth/tech/return?from=comments&post=hello-world',
    '/auth/tech/return?from=bookmark&post=hello-world',
    '/auth/tech/return?from=bookmarks',
  ]) assert.equal(isTechBlogReturn(value), true, value);

  for (const value of [
    'https://evil.test/auth/tech/return?from=comments&post=a',
    '//evil.test/auth/tech/return?from=comments&post=a',
    '/auth/tech/return/extra?from=comments&post=a',
    '/auth/tech/return?from=comments&post=Bad_Slug',
    '/auth/tech/return?from=comments&post=a%2fb',
    '/auth/tech/return?from=comments&post=a&post=b',
    '/auth/tech/return?from=comments&post=a&next=https%3A%2F%2Fevil.test',
    '/auth/tech/return?from=bookmarks&post=a',
    '/auth/tech/return?from=comments',
  ]) assert.equal(isTechBlogReturn(value), false, value);
});

test('maps validated markers to fixed blog destinations', () => {
  assert.equal(
    getTechBlogReturnUrl('/auth/tech/return?from=comments&post=hello', { nodeEnv: 'production' }),
    'https://tech.itplace.click/blog/hello/#comments'
  );
  assert.equal(
    getTechBlogReturnUrl('/auth/tech/return?from=bookmark&post=hello', { nodeEnv: 'development' }),
    'http://localhost:4327/blog/hello/#bookmark'
  );
  assert.equal(
    getTechBlogReturnUrl('/auth/tech/return?from=bookmarks', { nodeEnv: 'production' }),
    'https://tech.itplace.click/bookmarks/'
  );
  assert.equal(
    getTechBlogReturnUrl('/auth/tech/return', { nodeEnv: 'production' }),
    'https://tech.itplace.click/blog/'
  );
  assert.equal(
    getTechBlogReturnUrl('/auth/tech/return?from=comments&post=hello', { configuredOrigin: 'http://localhost:4400' }),
    'http://localhost:4400/blog/hello/#comments'
  );
  assert.equal(
    getTechBlogReturnUrl('/auth/tech/return?from=comments&post=hello', { configuredOrigin: 'https://evil.test/path' }),
    'http://localhost:4327/blog/hello/#comments'
  );
  assert.equal(
    getTechBlogReturnUrl('/auth/tech/return?from=comments&post=x&next=https://evil.test'),
    'http://localhost:4327/blog/'
  );
});
