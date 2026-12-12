import { describe, it, expect } from 'vitest';
import { convert, convertToBase, round2 } from '../fx';
import { generateDueRecurringTransactions } from '../recurring';
import { advanceDueDate } from '../dues';
import { computeAssetXIRR } from '../xirr';
import { computeMoneySummary } from '../moneyEngine';
import type { Transaction } from '../../types';

describe('Domain Quality Gate Suite', () => {
  it('round2 handles floating point precision accurately', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round2(1234.5678)).toBe(1234.57);
  });

  it('convertToBase falls back to raw amount when rate is missing or invalid', () => {
    expect(convertToBase(100, 'JPY', 'INR', { USD: 85 })).toBe(100);
    expect(convertToBase(100, 'USD', 'INR', { USD: -5 })).toBe(100);
    expect(convertToBase(NaN, 'USD', 'INR', { USD: 85 })).toBe(0);
  });

  it('convert handles same-currency and missing-target safely', () => {
    expect(convert(250, 'EUR', 'EUR', { EUR: 92 })).toBe(250);
    expect(convert(250, 'USD', 'INR', {})).toBe(250);
  });

  it('recurring generates daily occurrences cleanly without duplicating on rerun', () => {
    const tpl: Transaction = {
      id: 'd1',
      vaultId: 'v1',
      date: '2026-12-01',
      amount: 100,
      type: 'expense',
      currency: 'INR',
      accountId: 'a1',
      isRecurring: true,
      recurringFrequency: 'daily',
      updatedAt: '2026-12-01',
    };
    const r1 = generateDueRecurringTransactions([tpl], '2026-12-04');
    expect(r1.newTransactions.map((t) => t.date)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04']);
    const r2 = generateDueRecurringTransactions([r1.updatedTemplates[0], ...r1.newTransactions], '2026-12-04');
    expect(r2.newTransactions).toHaveLength(0);
  });

  it('recurring generates weekly occurrences cleanly', () => {
    const tpl: Transaction = {
      id: 'w1',
      vaultId: 'v1',
      date: '2026-12-01',
      amount: 500,
      type: 'expense',
      currency: 'INR',
      accountId: 'a1',
      isRecurring: true,
      recurringFrequency: 'weekly',
      updatedAt: '2026-12-01',
    };
    const r1 = generateDueRecurringTransactions([tpl], '2026-12-16');
    expect(r1.newTransactions.map((t) => t.date)).toEqual(['2026-12-08', '2026-12-15']);
  });

  it('recurring generates yearly occurrences cleanly', () => {
    const tpl: Transaction = {
      id: 'y1',
      vaultId: 'v1',
      date: '2024-05-10',
      amount: 15000,
      type: 'expense',
      currency: 'INR',
      accountId: 'a1',
      isRecurring: true,
      recurringFrequency: 'yearly',
      updatedAt: '2024-05-10',
    };
    const r1 = generateDueRecurringTransactions([tpl], '2026-06-01');
    expect(r1.newTransactions.map((t) => t.date)).toEqual(['2025-05-10', '2026-05-10']);
  });

  it('recurring skips non-recurring or already auto-generated child entries', () => {
    const child: Transaction = {
      id: 'c1',
      vaultId: 'v1',
      date: '2026-01-01',
      amount: 100,
      type: 'expense',
      currency: 'INR',
      accountId: 'a1',
      isRecurring: true,
      recurringFrequency: 'monthly',
      tags: ['recurring-auto'],
      updatedAt: '2026-01-01',
    };
    expect(generateDueRecurringTransactions([child], '2026-12-01').newTransactions).toHaveLength(0);
  });

  it('advanceDueDate handles monthly, yearly, and once intervals', () => {
    expect(advanceDueDate('2026-01-10', 'monthly')).toBe('2026-02-10');
    expect(advanceDueDate('2026-03-15', 'yearly')).toBe('2027-03-15');
    expect(advanceDueDate('2026-03-15', 'once')).toBe('2026-03-15');
  });

  it('computeAssetXIRR returns null on empty tranches or zero value', () => {
    expect(computeAssetXIRR([], 10000)).toBeNull();
    expect(computeAssetXIRR([{ id: 't1', date: '2026-01-01', amount: 1000 }], 0)).toBeNull();
  });

  it('moneyEngine handles empty vault gracefully with zero totals', () => {
    const res = computeMoneySummary({
      accounts: [],
      transactions: [],
      peopleLedger: [],
      budgets: [],
      assets: [],
      liabilities: [],
      goals: [],
      plannedExpenses: [],
      baseCurrency: 'INR',
    });
    expect(res.netWorth).toBe(0);
    expect(res.liquidBalance).toBe(0);
    expect(res.availableToSpend).toBe(0);
    expect(res.series).toHaveLength(8);
  });

  it('moneyEngine counts credit card debt in liabilities rather than liquid balance', () => {
    const res = computeMoneySummary({
      accounts: [
        { id: 'cc1', vaultId: 'v1', name: 'Card', type: 'credit_card', currency: 'INR', balance: -25000, isVisibleOnDashboard: true, tag: 'personal', updatedAt: '2026-12-01' },
      ],
      transactions: [],
      peopleLedger: [],
      budgets: [],
      assets: [],
      liabilities: [],
      goals: [],
      plannedExpenses: [],
      baseCurrency: 'INR',
    });
    expect(res.totalLiabilities).toBe(25000);
    expect(res.netWorth).toBe(-25000);
  });

  it('moneyEngine excludes non-deducted savings goals from spendable reduction', () => {
    const res = computeMoneySummary({
      accounts: [
        { id: 'b1', vaultId: 'v1', name: 'Bank', type: 'bank', currency: 'INR', balance: 50000, isVisibleOnDashboard: true, tag: 'personal', updatedAt: '2026-12-01' },
      ],
      transactions: [],
      peopleLedger: [],
      budgets: [],
      assets: [],
      liabilities: [],
      goals: [
        { id: 'g1', vaultId: 'v1', name: 'Goal', targetAmount: 100000, currentAmount: 20000, targetDate: '2027-01-01', currency: 'INR', deductFromAvailableToSpend: false, updatedAt: '2026-12-01' },
      ],
      plannedExpenses: [],
      baseCurrency: 'INR',
    });
    expect(res.availableToSpend).toBe(50000);
  });

  it('moneyEngine subtracts borrowed money from spendable cash', () => {
    const res = computeMoneySummary({
      accounts: [
        { id: 'b1', vaultId: 'v1', name: 'Bank', type: 'bank', currency: 'INR', balance: 15000, isVisibleOnDashboard: true, tag: 'personal', updatedAt: '2026-12-01' },
      ],
      transactions: [],
      peopleLedger: [
        { id: 'p1', vaultId: 'v1', contactName: 'Friend', type: 'borrowed', amount: 4000, currency: 'INR', date: '2026-12-01', status: 'open', settlements: [], updatedAt: '2026-12-01' },
      ],
      budgets: [],
      assets: [],
      liabilities: [],
      goals: [],
      plannedExpenses: [],
      baseCurrency: 'INR',
    });
    expect(res.availableToSpend).toBe(11000);
  });

  it('moneyEngine includes lent money as receivable asset in net worth', () => {
    const res = computeMoneySummary({
      accounts: [
        { id: 'b1', vaultId: 'v1', name: 'Bank', type: 'bank', currency: 'INR', balance: 10000, isVisibleOnDashboard: true, tag: 'personal', updatedAt: '2026-12-01' },
      ],
      transactions: [],
      peopleLedger: [
        { id: 'p1', vaultId: 'v1', contactName: 'Friend', type: 'lent', amount: 3000, currency: 'INR', date: '2026-12-01', status: 'open', settlements: [{ id: 's1', amount: 1000, date: '2026-12-02' }], updatedAt: '2026-12-02' },
      ],
      budgets: [],
      assets: [],
      liabilities: [],
      goals: [],
      plannedExpenses: [],
      baseCurrency: 'INR',
    });
    expect(res.givenOutTotal).toBe(2000);
    expect(res.netWorth).toBe(12000);
  });
});
