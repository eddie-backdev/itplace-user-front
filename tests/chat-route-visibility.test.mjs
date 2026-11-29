import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInThisContext } from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../src/config/features.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const exports = {};
runInThisContext(`(function(exports) { ${outputText}\n})`, { filename: 'features.ts' })(exports);

test('benefit chat is hidden on login and map routes, including query and slash variants', () => {
  for (const pathname of ['/login', '/login/', '/login?returnTo=%2Fmap', '/login/?returnTo=%2Fmap', '/map', '/map/', '/map?search=coffee']) {
    assert.equal(exports.isBenefitChatRouteEnabled(pathname), false, pathname);
  }
});

test('benefit chat remains enabled on other routes', () => {
  for (const pathname of ['/', '/benefits', '/benefits/partners/1/example', '/mypage']) {
    assert.equal(exports.isBenefitChatRouteEnabled(pathname), true, pathname);
  }
});
