import { describe, it, expect } from 'vitest';
import { computeMoneySummary } from '../moneyEngine';
import { convertToBase } from '../fx';
import type { Account, Transaction, PeopleLedgerEntry, Asset, Liability, SavingsGoal, PlannedExpense } from '../../types';

const BASE_DATE = new Date('2026-12-11T10:00:00Z');

describe('FX conversion', () => {
  it('converts foreign currency to base currency using exchangeRates', () => {
    expect(convertToBase(100, 'USD', 'INR', { USD: 85 })).toBe(8500);
    expect(convertToBase(500, 'INR', 'INR', { USD: 85 })).toBe(500);
  });
});

describe('computeMoneySummary', () => {
  const accounts: Account[] = [
    {
      id: 'acc-bank',
      vaultId: 'v1',
      name: 'HDFC Savings',
      type: 'bank',
      currency: 'INR',
      balance: 100000,
      isVisibleOnDashboard: true,
      tag: 'personal',
      updatedAt: '2026-12-01',
    },
    {
      id: 'acc-usd',
      vaultId: 'v1',
      name: 'USD Wallet',
      type: 'wallet',
      currency: 'USD',
      balance: 100,
      isVisibleOnDashboard: false, // Hidden from dashboard must STILL count in Net Worth
      tag: 'personal',
      updatedAt: '2026-12-01',
    },
    {
      id: 'acc-cc',
      vaultId: 'v1',
      name: 'Credit Card',
      type: 'credit_card',
      currency: 'INR',
      balance: -8420,
      isVisibleOnDashboard: true,
      tag: 'personal',
      updatedAt: '2026-12-01',
    },
  ];

  const peopleLedger: PeopleLedgerEntry[] = [
    {
      id: 'p1',
      vaultId: 'v1',
      contactName: 'Rahul',
      type: 'lent',
      amount: 5000,
      currency: 'INR',
      date: '2026-12-05',
      status: 'open',
      settlements: [],
      updatedAt: '2026-12-05',
    },
    {
      id: 'p2',
      vaultId: 'v1',
      contactName: 'Mom Custody',
      type: 'holding',
      amount: 10000,
      currency: 'INR',
      date: '2026-12-02',
      status: 'open',
      settlements: [],
      updatedAt: '2026-12-02',
    },
  ];

  const assets: Asset[] = [
    {
      id: 'ast-1',
      vaultId: 'v1',
      name: 'Nifty 50 Index',
      type: 'mutual_fund',
      currency: 'INR',
      currentValue: 200000,
      valuationHistory: [
        { id: 'vh1', date: '2026-10-15', value: 150000 },
        { id: 'vh2', date: '2026-12-01', value: 200000 },
      ],
      updatedAt: '2026-12-01',
    },
  ];

  const liabilities: Liability[] = [
    {
      id: 'liab-1',
      vaultId: 'v1',
      name: 'Car Loan',
      type: 'personal_loan',
      lender: 'HDFC',
      currency: 'INR',
      principalAmount: 300000,
      outstandingBalance: 100000,
      interestRate: 9,
      emiAmount: 10000,
      updatedAt: '2026-12-01',
    },
  ];

  const goals: SavingsGoal[] = [
    {
      id: 'g1',
      vaultId: 'v1',
      name: 'Emergency',
      targetAmount: 100000,
      currentAmount: 20000,
      targetDate: '2027-12-01',
      currency: 'INR',
      deductFromAvailableToSpend: true,
      updatedAt: '2026-12-01',
    },
  ];

  const plannedExpenses: PlannedExpense[] = [
    {
      id: 'pe1',
      vaultId: 'v1',
      name: 'Rent',
      amount: 15000,
      dueDate: '2026-12-15',
      recurrence: 'monthly',
      status: 'pending',
      updatedAt: '2026-12-01',
    },
    {
      id: 'pe2',
      vaultId: 'v1',
      name: 'Car Loan EMI',
      amount: 10000,
      dueDate: '2026-12-20',
      recurrence: 'monthly',
      status: 'pending',
      linkedLiabilityId: 'liab-1',
      updatedAt: '2026-12-01',
    },
  ];

  const transactions: Transaction[] = [
    {
      id: 'tx1',
      vaultId: 'v1',
      date: '2026-12-01',
      amount: 50000,
      type: 'income',
      currency: 'INR',
      accountId: 'acc-bank',
      updatedAt: '2026-12-01',
    },
    {
      id: 'tx2',
      vaultId: 'v1',
      date: '2026-12-04',
      amount: 10000,
      type: 'expense',
      currency: 'INR',
      accountId: 'acc-bank',
      updatedAt: '2026-12-04',
    },
  ];

  it('computes FX-aware Net Worth including hidden accounts', () => {
    const summary = computeMoneySummary({
      accounts,
      transactions,
      peopleLedger,
      budgets: [],
      assets,
      liabilities,
      goals,
      plannedExpenses,
      baseCurrency: 'INR',
      exchangeRates: { USD: 85 },
      asOfDate: BASE_DATE,
    });

    // Total Assets = 100,000 + (100 * 85 = 8,500) + 200,000 + 5,000 (lent) = 313,500
    expect(summary.totalAssets).toBe(313500);
    // Total Liabilities = 8,420 (CC) + 100,000 (loan) + 10,000 (holding) = 118,420
    expect(summary.totalLiabilities).toBe(118420);
    // Net Worth = 313,500 - 118,420 = 195,080
    expect(summary.netWorth).toBe(195080);
  });

  it('subtracts others money, card dues, upcoming dues (without double-counting EMI), and goal earmarks from Spendable', () => {
    const summary = computeMoneySummary({
      accounts,
      transactions,
      peopleLedger,
      budgets: [],
      assets,
      liabilities,
      goals,
      plannedExpenses,
      baseCurrency: 'INR',
      exchangeRates: { USD: 85 },
      asOfDate: BASE_DATE,
    });

    // Liquid = 100,000 + 8,500 = 108,500
    // Subtract: 10,000 (others' money) + 8,420 (CC dues) + 25,000 (Rent 15k + Car EMI 10k, NOT 35k!) + 20,000 (goal)
    // = 108,500 - 10,000 - 8,420 - 25,000 - 20,000 = 45,080
    expect(summary.upcomingDuesTotal).toBe(25000);
    expect(summary.availableToSpend).toBe(45080);
    expect(summary.spendableBreakdown.creditCardDues).toBe(8420);
    expect(summary.spendableBreakdown.othersMoney).toBe(10000);
  });

  it('reconstructs non-flat historical net worth from asset valuationHistory & people dates', () => {
    const summary = computeMoneySummary({
      accounts,
      transactions,
      peopleLedger,
      budgets: [],
      assets,
      liabilities,
      goals,
      plannedExpenses,
      baseCurrency: 'INR',
      exchangeRates: { USD: 85 },
      asOfDate: BASE_DATE,
    });

    const octPoint = summary.series.find((s) => s.key === '2026-10');
    const decPoint = summary.series.find((s) => s.key === '2026-12');
    expect(octPoint).toBeDefined();
    expect(decPoint).toBeDefined();
    expect(octPoint!.netWorth).not.toBe(decPoint!.netWorth);
  });

  it('computes spendable = 5500 for balance 10000, EMI 2000, planned bill 1500, card due 1000', () => {
    const summary = computeMoneySummary({
      accounts: [
        { id: 'b1', vaultId: 'v1', name: 'Bank', type: 'bank', currency: 'INR', balance: 10000, isVisibleOnDashboard: true, tag: 'personal', updatedAt: '2026-12-01' },
        { id: 'c1', vaultId: 'v1', name: 'Card', type: 'credit_card', currency: 'INR', balance: -1000, isVisibleOnDashboard: true, tag: 'personal', updatedAt: '2026-12-01' },
      ],
      transactions: [],
      peopleLedger: [],
      budgets: [],
      assets: [],
      liabilities: [
        { id: 'l1', vaultId: 'v1', name: 'EMI', type: 'personal_loan', lender: 'Bank', principalAmount: 50000, outstandingBalance: 20000, interestRate: 10, emiAmount: 2000, currency: 'INR', updatedAt: '2026-12-01' },
      ],
      goals: [],
      plannedExpenses: [
        { id: 'pe1', vaultId: 'v1', name: 'Internet', amount: 1500, dueDate: '2026-12-20', recurrence: 'monthly', status: 'pending', updatedAt: '2026-12-01' },
      ],
      baseCurrency: 'INR',
      asOfDate: BASE_DATE,
    });
    expect(summary.availableToSpend).toBe(5500);
  });
});
