import test from 'node:test';
import assert from 'node:assert/strict';
import { getCanonicalBenefitOwner } from '../src/features/allBenefitsPage/apis/benefitLinkResolution.mjs';

const benefit = (overrides = {}) => ({
  benefitId: 5209,
  partnerId: 183,
  active: true,
  ...overrides,
});

test('resolves an active legacy benefit hash to its canonical partner', () => {
  assert.equal(getCanonicalBenefitOwner({
    benefitId: 5209,
    currentPartnerId: 8,
    loadedBenefitIds: new Set([5208]),
    detail: benefit(),
  }), 183);
});

test('does not redirect known, inactive, mismatched, same-owner, or unverified benefit details', () => {
  const common = { benefitId: 5209, currentPartnerId: 8, loadedBenefitIds: new Set([5208]) };
  assert.equal(getCanonicalBenefitOwner({ ...common, loadedBenefitIds: new Set([5209]), detail: benefit() }), null);
  assert.equal(getCanonicalBenefitOwner({ ...common, detail: benefit({ active: false }) }), null);
  assert.equal(getCanonicalBenefitOwner({ ...common, detail: benefit({ benefitId: 2 }) }), null);
  assert.equal(getCanonicalBenefitOwner({ ...common, detail: benefit({ partnerId: 8 }) }), null);
  assert.equal(getCanonicalBenefitOwner({ ...common, detail: benefit({ partnerId: null }) }), null);
});
