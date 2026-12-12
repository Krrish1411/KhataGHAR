import { describe, it, expect } from 'vitest';
import { generateDueRecurringTransactions } from '../recurring';
import { convert } from '../fx';
import type { Transaction } from '../../types';

describe('FX convert()', () => {
  it('converts between USD, EUR, and INR using manual rates', () => {
    expect(convert(100, 'USD', 'INR', { USD: 85, EUR: 92 })).toBe(8500);
    expect(convert(8500, 'INR', 'USD', { USD: 85, EUR: 92 })).toBe(100);
    expect(convert(100, 'EUR', 'USD', { USD: 85, EUR: 92 })).toBe(108.24);
  });
});

describe('generateDueRecurringTransactions', () => {
  it('monthly rule from 1 Jan opened 15 Mar produces 2 generated + 1 original = 3 total, and reload stays 3', () => {
    const template: Transaction = {
      id: 'rec-1',
      vaultId: 'v1',
      date: '2026-01-01',
      amount: 5000,
      type: 'expense',
      currency: 'INR',
      accountId: 'acc-1',
      note: 'SIP',
      isRecurring: true,
      recurringFrequency: 'monthly',
      updatedAt: '2026-01-01',
    };

    const firstRun = generateDueRecurringTransactions([template], '2026-03-15');
    // Jan 1 (original) + Feb 1 + Mar 1 = 3 transactions total
    expect(firstRun.newTransactions).toHaveLength(2);
    expect(firstRun.newTransactions.map((t) => t.date)).toEqual(['2026-02-01', '2026-03-01']);
    expect(firstRun.updatedTemplates[0].lastGeneratedDate).toBe('2026-03-01');

    // Reloading on the same day (15 Mar) produces 0 duplicates -> still 3 total
    const allAfterFirst = [firstRun.updatedTemplates[0], ...firstRun.newTransactions];
    const secondRun = generateDueRecurringTransactions(allAfterFirst, '2026-03-15');
    expect(secondRun.newTransactions).toHaveLength(0);
    expect(allAfterFirst).toHaveLength(3);
  });
});
