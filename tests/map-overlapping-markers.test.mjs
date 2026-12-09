import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInThisContext } from 'node:vm';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import ts from 'typescript';

const source = readFileSync(
  new URL(
    '../src/features/mainPage/components/MapSection/KakaoMap/CustomMarker.tsx',
    import.meta.url
  ),
  'utf8'
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.React,
    esModuleInterop: true,
  },
});
const exports = {};
runInThisContext(`(function(require, exports) { ${outputText}\n})`, {
  filename: 'CustomMarker.tsx',
})((name) => {
  if (name === 'react') return React;
  if (name.includes('/utils/image'))
    return { getImageFallbackText: () => '마', normalizeImageSrc: () => null };
  if (name.includes('/utils/formatDistance'))
    return {
      formatDistance: (distance) =>
        distance < 1 ? `${Math.round(distance * 1000)}m` : `${distance.toFixed(1)}km`,
    };
  if (name.endsWith('/markerMetrics'))
    return {
      CUSTOM_MARKER_METRICS: {
        full: { width: 48, height: 57, imageSize: 36 },
        compact: { width: 36, height: 45, imageSize: 26 },
      },
    };
  throw new Error(`Unexpected import: ${name}`);
}, exports);

const platform = (id, name, distance) => ({
  id,
  storeId: Number(id),
  partnerId: 1,
  name,
  latitude: 37.5,
  longitude: 127,
  distance,
  category: '',
  business: '',
  city: '',
  town: '',
  legalDong: '',
  address: '',
  roadName: '',
  roadAddress: '',
  postCode: '',
  carrier: null,
  benefits: [],
  rating: 0,
  hasCoupon: false,
});

const groupModule = readFileSync(
  new URL(
    '../src/features/mainPage/components/MapSection/KakaoMap/markerGroups.ts',
    import.meta.url
  ),
  'utf8'
);
const groupModuleOutput = ts.transpileModule(groupModule, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const groupExports = {};
runInThisContext(`(function(require, exports) { ${groupModuleOutput}\n})`, {
  filename: 'markerGroups.ts',
})((name) => {
  throw new Error(`Unexpected import: ${name}`);
}, groupExports);

test('overlapping marker exposes count and keyboard reachable store choices with distances', () => {
  const html = ReactDOMServer.renderToStaticMarkup(
    React.createElement(exports.default, {
      name: '대표 매장',
      overlapCount: 2,
      overlapPlatforms: [
        platform('1', '한국프레스센터점', 0.12),
        platform('2', '뉴국제호텔점', 0.18),
      ],
    })
  );

  assert.match(html, /2개 매장 겹침, 눌러서 선택/);
  assert.match(html, /data-marker-choice-list="true"/);
  assert.match(html, /한국프레스센터점/);
  assert.match(html, /뉴국제호텔점/);
  assert.match(html, /120m/);
  assert.match(html, /180m/);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /aria-haspopup/);
  assert.match(html, /role="group"/);
  assert.match(html, /var\(--itplace-color-surface\)/);
  assert.match(html, /var\(--itplace-color-text\)/);
});

test('single marker keeps direct store selection label and no choice list', () => {
  const html = ReactDOMServer.renderToStaticMarkup(
    React.createElement(exports.default, { name: '단독 매장' })
  );
  assert.match(html, /단독 매장 혜택 위치/);
  assert.doesNotMatch(html, /data-marker-choice-list/);
});

test('screen-space groups handle same and different coordinates, and split after zoom', () => {
  const stores = ['same-a', 'same-b', 'nearby', 'far'].map((id) => ({ id }));
  const points = new Map([
    ['same-a', { x: 100, y: 100 }],
    ['same-b', { x: 100, y: 100 }],
    ['nearby', { x: 130, y: 100 }],
    ['far', { x: 230, y: 100 }],
  ]);
  const group = (items, currentPoints) =>
    groupExports.groupPlatformsByScreenOverlap(items, ({ id }) => currentPoints.get(id), 48, 59);

  assert.deepEqual(
    group(stores, points).map((members) => members.map(({ id }) => id)),
    [['same-a', 'same-b', 'nearby'], ['far']]
  );
  const zoomedPoints = new Map(
    stores.map(({ id }, index) => [id, { x: 100 + index * 80, y: 100 }])
  );
  assert.deepEqual(
    group(stores, zoomedPoints).map((members) => members.length),
    [1, 1, 1, 1]
  );
});

test('greedy screen-space grouping prevents transitive chain merges', () => {
  const stores = ['A', 'B', 'C'].map((id) => ({ id }));
  const points = new Map([
    ['A', { x: 100, y: 100 }],
    ['B', { x: 140, y: 100 }],
    ['C', { x: 180, y: 100 }],
  ]);
  const groups = groupExports.groupPlatformsByScreenOverlap(
    stores,
    ({ id }) => points.get(id),
    48,
    59
  );
  assert.deepEqual(
    groups.map((members) => members.map(({ id }) => id)),
    [['A', 'B'], ['C']]
  );
});

test('choice list placement stays inside map and visible mobile viewport', () => {
  const placement = groupExports.getMarkerChoicePlacement(
    { left: 0, top: 4, right: 36, bottom: 48, width: 36, height: 44 },
    { left: 0, top: 0, right: 390, bottom: 844, width: 390, height: 844 },
    390,
    844,
    300,
    224,
    280
  );
  assert.equal(placement.left, 8);
  assert.equal(placement.top, 8);
  assert.ok(placement.left + placement.width <= 382);
  assert.ok(placement.top + placement.height <= 536);
});

test('mobile markers distinguish nearby buildings, blocks and ambiguous addresses', () => {
  const key = (roadAddress) => groupExports.getBuildingAddressKey({
    ...platform('1', '테스트 매장', 0.1), roadAddress,
  });
  const address = key('경기도 화성시 동탄대로 120-3');
  assert.ok(address);
  assert.equal(address, key('경기 화성시 동탄대로 120-3 2층'));
  assert.notEqual(address, key('경기 화성시 동탄대로 120'));
  assert.notEqual(key('서울 강남구 강남대로 390 A동'), key('서울 강남구 강남대로 390 B동'));
  assert.equal(key('서울 강남구 강남대로 지하 390'), key('서울 강남구 강남대로 390 지하'));
  assert.notEqual(key('서울 강남구 강남대로 지하 390'), key('서울 강남구 강남대로 390'));
  assert.equal(key(''), null);
  assert.equal(key('강남대로 390'), null);
});
