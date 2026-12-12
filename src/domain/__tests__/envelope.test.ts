import { describe, it, expect } from 'vitest';
import type { Transaction } from '../../types';
import { weeklyEnvelope } from '../envelope';

const mkTx = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 'tx-1',
  vaultId: 'v1',
  date: '2026-12-09',
  amount: 100,
  type: 'expense',
  currency: 'INR',
  accountId: 'cash-home',
  updatedAt: '2026-12-09T00:00:00Z',
  ...overrides,
});

describe('weeklyEnvelope domain logic', () => {
  it('sums Monday-to-today expenses for the household cash account only', () => {
    // 2026-12-10 is Thursday (Monday = 2026-12-07, Sunday = 2026-12-13 => 3 daysLeft)
    const txs: Transaction[] = [
      mkTx({ id: 'prev-sun', date: '2026-12-06', amount: 500 }), // previous Sunday excluded
      mkTx({ id: 'mon', date: '2026-12-07', amount: 400 }), // Monday included
      mkTx({ id: 'thu', date: '2026-12-10', amount: 1400 }), // Today included
      mkTx({ id: 'future', date: '2026-12-11', amount: 300 }), // future excluded
      mkTx({ id: 'inc', date: '2026-12-08', amount: 2000, type: 'income' }), // income excluded
      mkTx({ id: 'other-acc', date: '2026-12-08', amount: 900, accountId: 'bank-1' }), // other account excluded
    ];

    expect(weeklyEnvelope(txs, 'cash-home', 3000, '2026-12-10')).toEqual({
      spent: 1800,
      left: 1200,
      pctUsed: 60,
      daysLeft: 3,
    });
  });

  it('handles Monday and Sunday week boundaries accurately', () => {
    // 2026-12-07 is Monday => daysLeft 6; 2026-12-13 is Sunday => daysLeft 0
    const txs = [
      mkTx({ id: 'mon', date: '2026-12-07', amount: 250 }),
      mkTx({ id: 'sun', date: '2026-12-13', amount: 750 }),
    ];

    expect(weeklyEnvelope(txs, 'cash-home', 2000, '2026-12-07')).toEqual({
      spent: 250,
      left: 1750,
      pctUsed: 12.5,
      daysLeft: 6,
    });

    expect(weeklyEnvelope(txs, 'cash-home', 2000, '2026-12-13')).toEqual({
      spent: 1000,
      left: 1000,
      pctUsed: 50,
      daysLeft: 0,
    });
  });

  it('returns left=0 and pctUsed=0 when budget is 0', () => {
    const txs = [mkTx({ date: '2026-12-08', amount: 450 })];
    expect(weeklyEnvelope(txs, 'cash-home', 0, '2026-12-10')).toEqual({
      spent: 450,
      left: 0,
      pctUsed: 0,
      daysLeft: 3,
    });
  });
});
