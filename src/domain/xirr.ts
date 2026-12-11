import type { AssetTranche } from '../types';

interface Cashflow {
  date: Date;
  amount: number; // Negative = outflow (investment), Positive = inflow (redemption / current valuation)
}

/**
 * Computes annualized XIRR (%) using Newton-Raphson on dated asset tranches
 * plus the current valuation as a terminal positive cashflow.
 */
export function computeAssetXIRR(
  tranches: AssetTranche[] = [],
  currentValue: number,
  asOfDate: Date = new Date()
): number | null {
  if (tranches.length === 0 || currentValue < 0) return null;

  const flows: Cashflow[] = [];
  for (const t of tranches) {
    const d = new Date(t.date);
    if (Number.isNaN(d.getTime()) || t.amount <= 0) continue;
    flows.push({
      date: d,
      amount: t.type === 'sell' ? t.amount : -t.amount,
    });
  }
  if (flows.length === 0) return null;

  if (currentValue > 0) {
    flows.push({ date: asOfDate, amount: currentValue });
  }

  const hasNeg = flows.some((f) => f.amount < 0);
  const hasPos = flows.some((f) => f.amount > 0);
  if (!hasNeg || !hasPos) return null;

  const t0 = flows[0].date.getTime();
  const years = (d: Date) => (d.getTime() - t0) / (365 * 24 * 60 * 60 * 1000);

  let rate = 0.12;
  for (let iter = 0; iter < 50; iter++) {
    let npv = 0;
    let dNpv = 0;
    for (const f of flows) {
      const y = years(f.date);
      const base = 1 + rate;
      if (base <= 0) break;
      npv += f.amount / Math.pow(base, y);
      dNpv -= (y * f.amount) / Math.pow(base, y + 1);
    }
    if (Math.abs(npv) < 1e-4) {
      return Math.round(rate * 10000) / 100;
    }
    if (Math.abs(dNpv) < 1e-9) break;
    const next = rate - npv / dNpv;
    if (!Number.isFinite(next) || next <= -0.99 || next > 50) break;
    rate = next;
  }

  return Number.isFinite(rate) ? Math.round(rate * 10000) / 100 : null;
}
