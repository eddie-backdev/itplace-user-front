import test from 'node:test';
import assert from 'node:assert/strict';
import { getBenefitRefreshState } from '../src/features/allBenefitsPage/apis/benefitRefreshState.mjs';

test('refresh keeps prior results visible but locked while loading', () => {
  assert.deepEqual(getBenefitRefreshState(true, 'loading', false), {
    hasStaleResults: true,
    isRefreshing: true,
    resultsLocked: true,
  });
});

test('failed refresh leaves stale results locked for safety', () => {
  assert.deepEqual(getBenefitRefreshState(true, 'error', false), {
    hasStaleResults: true,
    isRefreshing: false,
    resultsLocked: true,
  });
});

test('same-query retry locks cards while refreshing', () => {
  assert.deepEqual(getBenefitRefreshState(true, 'loading', true), {
    hasStaleResults: false,
    isRefreshing: true,
    resultsLocked: true,
  });
});

test('current results are interactive after success', () => {
  assert.deepEqual(getBenefitRefreshState(true, 'ready', true), {
    hasStaleResults: false,
    isRefreshing: false,
    resultsLocked: false,
  });
});

test('first load has no stale results to lock', () => {
  assert.deepEqual(getBenefitRefreshState(false, 'loading', false), {
    hasStaleResults: false,
    isRefreshing: false,
    resultsLocked: false,
  });
});
