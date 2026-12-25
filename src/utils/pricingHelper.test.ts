import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSuggestedPrice, parseBrlToCents } from './pricingHelper';

test('calculateSuggestedPrice computes cost, rounds up to R$ 5 multiples, and returns net profit', () => {
  // Ingredients R$ 42,00 + Packaging R$ 11,00 = R$ 53,00 * 2.5 = R$ 132,50 -> rounds up to R$ 135,00
  const result = calculateSuggestedPrice({
    ingredientsCents: 4200,
    packagingCents: 1100,
    multiplier: 2.5,
  });

  assert.equal(result.totalCostCents, 5300);
  assert.equal(result.rawSuggestedCents, 13250);
  assert.equal(result.suggestedPriceCents, 13500);
  assert.equal(result.netProfitCents, 8200);
  assert.equal(result.marginPercent, 61);
});

test('calculateSuggestedPrice preserves exact multiples of R$ 5 without adding extra', () => {
  // R$ 50,00 * 3 = R$ 150,00 (already multiple of R$ 5)
  const result = calculateSuggestedPrice({
    ingredientsCents: 4000,
    packagingCents: 1000,
    multiplier: 3,
  });

  assert.equal(result.suggestedPriceCents, 15000);
  assert.equal(result.netProfitCents, 10000);
  assert.equal(result.marginPercent, 67);
});

test('calculateSuggestedPrice handles zero or negative inputs gracefully', () => {
  const result = calculateSuggestedPrice({
    ingredientsCents: -200,
    packagingCents: 0,
    multiplier: 2,
  });

  assert.equal(result.totalCostCents, 0);
  assert.equal(result.suggestedPriceCents, 0);
  assert.equal(result.netProfitCents, 0);
  assert.equal(result.marginPercent, 0);
});

test('parseBrlToCents converts Brazilian currency strings cleanly', () => {
  assert.equal(parseBrlToCents('45,50'), 4550);
  assert.equal(parseBrlToCents('R$ 120'), 12000);
  assert.equal(parseBrlToCents('abc'), 0);
});
