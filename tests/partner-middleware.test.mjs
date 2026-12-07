import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);

const loadMiddleware = () => {
  const filename = resolve('src/middleware.ts');
  const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const nextResponse = {
    next: () => ({ type: 'next' }),
    rewrite: (url, options) => ({ type: 'rewrite', url, ...options }),
    redirect: (url, status) => ({ type: 'redirect', url, status }),
  };
  const localRequire = (name) => {
    if (name === 'next/server') return { NextResponse: nextResponse };
    if (name === '@/config/membershipPages') return { CARRIER_PAGE_CONFIGS: [] };
    if (name === '@/utils/membership') return { isCarrierCode: (value) => ['SKT', 'KT', 'LGU'].includes(value) };
    return require(name);
  };
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(localRequire, loaded, loaded.exports);
  return loaded.exports.middleware;
};

const createRequest = (path) => {
  const url = new URL(path, 'http://localhost:5173');
  return { nextUrl: Object.assign(url, { clone: () => new URL(url) }) };
};

test('기존 제휴처 링크가 이름과 관계없이 같은 공개 패널로 연결된다', async () => {
  const middleware = loadMiddleware();
  for (const path of ['/benefits/partners/483/볼트업', '/benefits/partners/0483/wrong', '/benefits/partners/483']) {
    const result = await middleware(createRequest(path));
    assert.equal(result.status, 308);
    assert.equal(result.url.pathname + result.url.search, '/benefits?partner=483');
  }
  const scoped = await middleware(createRequest('/benefits/partners/483/wrong?carrier=LGU&membership=mine'));
  assert.equal(scoped.url.searchParams.get('partner'), '483');
  assert.equal(scoped.url.searchParams.get('carrier'), 'LGU');
  assert.equal(scoped.url.searchParams.get('membership'), 'mine');
  assert.equal(scoped.url.hash, '');
  const invalid = await middleware(createRequest('/benefits/partners/invalid/wrong'));
  assert.equal(invalid.status, 404);
});
