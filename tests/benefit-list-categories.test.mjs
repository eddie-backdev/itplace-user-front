import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('partner discovery includes every program without a grade and keeps explicit grade filters', async () => {
  const serverApi = await readFile('src/server/userApi.ts', 'utf8');
  const serverListRequest = serverApi.match(
    /const getPublicPartnerBenefitsCached = cache\(([\s\S]*?)\n\);\n\nexport const getPublicPartnerBenefits/
  )?.[1];

  assert.ok(serverListRequest, 'SSR partner list request must exist');
  assert.doesNotMatch(serverListRequest, /mainCategory/);
  assert.match(serverListRequest, /if \(hasValidGrade\) url\.searchParams\.set\('grade', grade\)/);
  assert.match(serverListRequest, /if \(carrier\) url\.searchParams\.set\('carriers', carrier\)/);

  const client = await readFile('src/features/allBenefitsPage/index.tsx', 'utf8');
  const clientRequests = [...client.matchAll(/void getPartnerBenefits\(\{([\s\S]*?)\n\s*\}\)\.then\(/g)]
    .map(([, request]) => request);

  assert.equal(clientRequests.length, 2, 'brand suggestions and partner listing requests must exist');
  for (const request of clientRequests) {
    assert.match(request, /mainCategory: undefined/);
    assert.match(request, /grade: effectiveGrade/);
  }
});

test('fallback partner catalog generator paginates without a BASIC-only restriction', async () => {
  const generator = await readFile('scripts/update-partner-catalog.mjs', 'utf8');

  assert.doesNotMatch(generator, /mainCategory/);
  assert.match(generator, /while \(page < totalPages && page < maximumPages\)/);
  assert.match(generator, /url\.searchParams\.set\('page', String\(page\)\)/);
});
