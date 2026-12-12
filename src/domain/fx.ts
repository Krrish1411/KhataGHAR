export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Converts an amount from `currency` into `baseCurrency` using `exchangeRates`
 * (where `exchangeRates[code]` represents 1 unit of `code` in `baseCurrency`).
 */
export function convertToBase(
  amount: number,
  currency: string | undefined,
  baseCurrency: string,
  exchangeRates: Record<string, number> = {}
): number {
  if (!Number.isFinite(amount)) return 0;
  const from = (currency || baseCurrency || 'INR').toUpperCase();
  const base = (baseCurrency || 'INR').toUpperCase();
  if (from === base) return round2(amount);

  const rate = exchangeRates[from] ?? exchangeRates[currency || ''];
  if (!rate || !Number.isFinite(rate) || rate <= 0) {
    return round2(amount);
  }
  return round2(amount * rate);
}

/**
 * Converts an amount from `from` currency to `to` currency using `rates` relative to INR (INR = 1).
 */
export function convert(
  amount: number,
  from: string | undefined,
  to: string | undefined,
  rates: Record<string, number> = {}
): number {
  if (!Number.isFinite(amount)) return 0;
  const f = (from || 'INR').toUpperCase();
  const t = (to || 'INR').toUpperCase();
  if (f === t) return round2(amount);

  const fromInInr = f === 'INR' ? 1 : rates[f];
  const toInInr = t === 'INR' ? 1 : rates[t];
  if (!fromInInr || !toInInr || fromInInr <= 0 || toInInr <= 0) {
    return round2(amount);
  }
  return round2((amount * fromInInr) / toInInr);
}
