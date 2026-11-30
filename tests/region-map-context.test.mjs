import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import ts from 'typescript';

test('region query values resolve only to configured station centers', () => {
  const filename = new URL('../src/data/storeRegions.ts', import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  runInThisContext(`(function(exports) { ${outputText}\n})`, { filename: filename.pathname })(exports);

  assert.deepEqual(exports.getStoreRegion('gangnam-station'), {
    slug: 'gangnam-station',
    name: '강남역',
    latitude: 37.4979,
    longitude: 127.0276,
    radiusMeters: 1800,
  });
  assert.equal(exports.getStoreRegion('37.4979,127.0276'), undefined);
  assert.equal(exports.getStoreRegion('unknown'), undefined);
});
