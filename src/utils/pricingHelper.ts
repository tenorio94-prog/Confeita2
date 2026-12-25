export type PricingMultiplier = 2 | 2.5 | 3;

export interface SuggestedPriceInput {
  ingredientsCents: number;
  packagingCents: number;
  multiplier: PricingMultiplier;
}

export interface SuggestedPriceResult {
  totalCostCents: number;
  rawSuggestedCents: number;
  suggestedPriceCents: number;
  netProfitCents: number;
  marginPercent: number;
}

/**
 * Computes a practical bakery selling price rounded up to the nearest R$ 5,00 (500 cents)
 * so home bakers get clean menu prices with clear net profit visibility.
 */
export function calculateSuggestedPrice({
  ingredientsCents,
  packagingCents,
  multiplier,
}: SuggestedPriceInput): SuggestedPriceResult {
  const safeIngredients = Math.max(0, Math.round(Number.isFinite(ingredientsCents) ? ingredientsCents : 0));
  const safePackaging = Math.max(0, Math.round(Number.isFinite(packagingCents) ? packagingCents : 0));
  const totalCostCents = safeIngredients + safePackaging;

  if (totalCostCents <= 0) {
    return {
      totalCostCents: 0,
      rawSuggestedCents: 0,
      suggestedPriceCents: 0,
      netProfitCents: 0,
      marginPercent: 0,
    };
  }

  const safeMult = multiplier === 2 || multiplier === 2.5 || multiplier === 3 ? multiplier : 2.5;
  const rawSuggestedCents = Math.round(totalCostCents * safeMult);
  // Round up cleanly to multiples of R$ 5,00 (500 cents)
  const suggestedPriceCents = Math.ceil(rawSuggestedCents / 500) * 500;
  const netProfitCents = Math.max(0, suggestedPriceCents - totalCostCents);
  const marginPercent = Math.round((netProfitCents / suggestedPriceCents) * 100);

  return {
    totalCostCents,
    rawSuggestedCents,
    suggestedPriceCents,
    netProfitCents,
    marginPercent,
  };
}

export function parseBrlToCents(raw: string): number {
  const cleaned = raw.replace(/[^\d,.-]/g, '').replace(',', '.');
  const num = Number.parseFloat(cleaned);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}
