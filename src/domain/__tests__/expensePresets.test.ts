import { describe, it, expect } from 'vitest';
import type { Category, Transaction } from '../../types';
import { deriveFrequentExpensePresets } from '../expensePresets';

const mkCat = (id: string, name: string): Category => ({
  id,
  vaultId: 'v1',
  name,
  type: 'expense',
  icon: 'ShoppingCart',
  isEssential: true,
  updatedAt: '2026-12-12T00:00:00Z',
});

const mkTx = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 't1',
  vaultId: 'v1',
  date: '2026-12-10',
  amount: 50,
  type: 'expense',
  currency: 'INR',
  accountId: 'acc-1',
  updatedAt: '2026-12-10T00:00:00Z',
  ...overrides,
});

describe('expensePresets domain helpers', () => {
  it('populates default presets including Groceries with category match for new vaults', () => {
    const cats = [mkCat('c-groc', 'Groceries'), mkCat('c-food', 'Food & Dining')];
    const incomeOnly = [mkTx({ type: 'income', amount: 50000, note: 'Salary' })];

    const presets = deriveFrequentExpensePresets(incomeOnly, cats, 6);
    expect(presets).toHaveLength(6);
    expect(presets[0]).toMatchObject({ label: 'Groceries', amount: 300, categoryId: 'c-groc' });
  });

  it('ranks frequent expenses first and pads remaining slots with defaults', () => {
    const cats = [mkCat('c1', 'Dining Out'), mkCat('c2', 'Groceries')];
    const txs = [
      mkTx({ id: '1', date: '2026-12-01', amount: 280, note: 'Local Cafe & Chai', categoryId: 'c1' }),
      mkTx({ id: '2', date: '2026-12-05', amount: 280, note: 'Local Cafe & Chai', categoryId: 'c1' }),
      mkTx({ id: '3', date: '2026-12-09', amount: 280, note: 'Local Cafe & Chai', categoryId: 'c1' }),
      mkTx({ id: '4', date: '2026-12-12', amount: 2500, note: 'One-time jacket', categoryId: 'c2' }),
      mkTx({ id: '5', date: '2026-12-06', amount: 420, note: 'Swiggy Biryani', categoryId: 'c1' }),
      mkTx({ id: '6', date: '2026-12-11', amount: 420, note: 'Swiggy Biryani', categoryId: 'c1' }),
    ];

    const presets = deriveFrequentExpensePresets(txs, cats, 6);
    expect(presets).toHaveLength(6);
    expect(presets[0]).toMatchObject({ label: 'Local Cafe & Chai', amount: 280, categoryId: 'c1' });
    expect(presets[1]).toMatchObject({ label: 'Swiggy Biryani', amount: 420, categoryId: 'c1' });
    expect(presets[2]).toMatchObject({ label: 'One-time jacket', amount: 2500, categoryId: 'c2' });
    expect(presets.some((p) => p.label === 'Groceries')).toBe(true);
  });
});
