import { describe, it, expect } from 'vitest';
import { computeAssetXIRR } from '../xirr';

describe('computeAssetXIRR', () => {
  it('computes ~10% annualized return for a 1-year investment', () => {
    const xirr = computeAssetXIRR(
      [{ id: 't1', date: '2025-12-11', amount: 100000 }],
      110000,
      new Date('2026-12-11')
    );
    expect(xirr).not.toBeNull();
    expect(xirr!).toBeGreaterThan(9.5);
    expect(xirr!).toBeLessThan(10.5);
  });

  it('returns null when tranches are empty', () => {
    expect(computeAssetXIRR([], 50000)).toBeNull();
  });
});
