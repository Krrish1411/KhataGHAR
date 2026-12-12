import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { applyAddTransaction, applyDeleteTransaction, applyAddSettlementWithTx, type LedgerState } from '../ledger';
import { createVault, saveEncryptedRecord, unlockVault } from '../../services/storage';
import type { Account, Transaction, SavingsGoal, Asset, Liability } from '../../types';

let seq = 1;
const idGen = () => `id-${seq++}`;

describe('pure ledger engine', () => {
  const baseState: LedgerState = {
    accounts: [
      {
        id: 'acc-1',
        vaultId: 'v1',
        name: 'Bank',
        type: 'bank',
        currency: 'INR',
        balance: 10000,
        isVisibleOnDashboard: true,
        tag: 'personal',
        updatedAt: '2026-12-01',
      },
    ],
    transactions: [],
    assets: [
      {
        id: 'ast-1',
        vaultId: 'v1',
        name: 'Index Fund',
        type: 'mutual_fund',
        currency: 'INR',
        currentValue: 50000,
        purchasePrice: 40000,
        totalUnits: 500,
        currentUnitPrice: 100,
        tranches: [],
        valuationHistory: [],
        updatedAt: '2026-12-01',
      },
    ],
    liabilities: [
      {
        id: 'liab-1',
        vaultId: 'v1',
        name: 'Home Loan',
        type: 'home_loan',
        lender: 'SBI',
        currency: 'INR',
        principalAmount: 500000,
        outstandingBalance: 400000,
        interestRate: 8.5,
        emiAmount: 10000,
        updatedAt: '2026-12-01',
      },
    ],
    peopleLedger: [
      {
        id: 'p-1',
        vaultId: 'v1',
        contactName: 'Amit',
        type: 'lent',
        amount: 2000,
        currency: 'INR',
        date: '2026-12-01',
        status: 'open',
        settlements: [],
        updatedAt: '2026-12-01',
      },
    ],
  };

  it('reverses addTransaction cleanly on deleteTransaction', () => {
    const tx: Transaction = {
      id: 'tx-10',
      vaultId: 'v1',
      date: '2026-12-10',
      amount: 2500,
      type: 'expense',
      currency: 'INR',
      accountId: 'acc-1',
      linkedAssetId: 'ast-1',
      units: 25,
      unitPrice: 100,
      updatedAt: '2026-12-10',
    };

    const added = applyAddTransaction(baseState, tx, idGen);
    expect(added.nextState.accounts[0].balance).toBe(7500);
    expect(added.nextState.assets[0].totalUnits).toBe(525);
    expect(added.nextState.assets[0].currentValue).toBe(52500);

    const deleted = applyDeleteTransaction(added.nextState, 'tx-10');
    expect(deleted.nextState.accounts[0].balance).toBe(10000);
    expect(deleted.nextState.assets[0].totalUnits).toBe(500);
    expect(deleted.nextState.assets[0].currentValue).toBe(50000);
    expect(deleted.nextState.transactions).toHaveLength(0);
  });

  it('creates a linked people_settlement transaction when settling with an account', () => {
    const res = applyAddSettlementWithTx(
      baseState,
      'p-1',
      { date: '2026-12-11', amount: 2000, accountId: 'acc-1', note: 'UPI return' },
      idGen
    );
    expect(res.nextState.peopleLedger[0].status).toBe('closed');
    expect(res.nextState.accounts[0].balance).toBe(12000);
    expect(res.nextState.transactions).toHaveLength(1);
    expect(res.nextState.transactions[0].subType).toBe('people_settlement');
    expect(res.nextState.transactions[0].linkedPeopleEntryId).toBe('p-1');
  });
});

describe('vault persistence round-trip (unlock keeps goals, assets & liabilities)', () => {
  it('saves and reloads goals, assets, liabilities, and accounts intact', async () => {
    const created = await createVault({
      name: 'Test Vault',
      password: 'StrongPassword#2026',
      currency: 'INR',
      numberFormat: 'indian',
      fyStartMonth: 4,
    });

    const goal: SavingsGoal = {
      id: 'g-1',
      vaultId: created.vault.id,
      name: 'Bike Fund',
      targetAmount: 120000,
      currentAmount: 30000,
      targetDate: '2027-06-01',
      currency: 'INR',
      updatedAt: new Date().toISOString(),
    };
    const asset: Asset = {
      id: 'a-1',
      vaultId: created.vault.id,
      name: 'Gold ETF',
      type: 'gold',
      currency: 'INR',
      currentValue: 85000,
      valuationHistory: [],
      updatedAt: new Date().toISOString(),
    };
    const liability: Liability = {
      id: 'l-1',
      vaultId: created.vault.id,
      name: 'Education Loan',
      type: 'education_loan',
      lender: 'SBI',
      currency: 'INR',
      principalAmount: 200000,
      outstandingBalance: 150000,
      interestRate: 8,
      emiAmount: 5000,
      updatedAt: new Date().toISOString(),
    };

    await saveEncryptedRecord('goal', goal, created.key);
    await saveEncryptedRecord('asset', asset, created.key);
    await saveEncryptedRecord('liability', liability, created.key);

    const unlocked = await unlockVault(created.vault.id, 'StrongPassword#2026');
    expect(unlocked).not.toBeNull();
    expect(unlocked!.data.goals).toHaveLength(1);
    expect(unlocked!.data.assets).toHaveLength(1);
    expect(unlocked!.data.liabilities).toHaveLength(1);
    expect(unlocked!.data.goals[0].name).toBe('Bike Fund');
    expect(unlocked!.data.assets[0].currentValue).toBe(85000);
    expect(unlocked!.data.liabilities[0].outstandingBalance).toBe(150000);
  });

  it('maintains sum(account balances) == initial + sum(income) - sum(expense) across 50 seeded random operations', () => {
    let seed = 421337;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const initialA = 50000;
    const initialB = 25000;
    let state: LedgerState = {
      accounts: [
        { id: 'a1', vaultId: 'v-prop', name: 'Bank A', type: 'bank', currency: 'INR', balance: initialA, isVisibleOnDashboard: true, tag: 'personal', updatedAt: '2026-01-01' },
        { id: 'a2', vaultId: 'v-prop', name: 'Bank B', type: 'bank', currency: 'INR', balance: initialB, isVisibleOnDashboard: true, tag: 'personal', updatedAt: '2026-01-01' },
      ],
      transactions: [],
      assets: [],
      liabilities: [],
      peopleLedger: [],
    };

    let opIdx = 0;
    for (let i = 0; i < 50; i++) {
      const r = nextRand();
      const amt = Math.round((100 + nextRand() * 2500) * 100) / 100;
      const type: 'income' | 'expense' | 'transfer' = r < 0.35 ? 'income' : r < 0.75 ? 'expense' : 'transfer';
      const fromAcc = nextRand() < 0.5 ? 'a1' : 'a2';
      const toAcc = fromAcc === 'a1' ? 'a2' : 'a1';
      const txId = `tx-${++opIdx}`;
      state = applyAddTransaction(
        state,
        {
          id: txId,
          vaultId: 'v-prop',
          accountId: fromAcc,
          toAccountId: type === 'transfer' ? toAcc : undefined,
          amount: amt,
          type,
          categoryId: type === 'income' ? 'Salary' : type === 'transfer' ? 'Transfer' : 'Food',
          currency: 'INR',
          date: '2026-12-01',
          tags: ['personal'],
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
        () => `sub-${opIdx}`
      ).nextState;
    }

    const totalAccountBal = Math.round(state.accounts.reduce((s, a) => s + a.balance, 0) * 100) / 100;
    const netTxFlow = state.transactions.reduce((s, t) => {
      if (t.type === 'income') return s + t.amount;
      if (t.type === 'expense') return s - t.amount;
      return s; // transfers net to 0 across all accounts
    }, 0);
    const expectedTotal = Math.round((initialA + initialB + netTxFlow) * 100) / 100;

    expect(state.transactions).toHaveLength(50);
    expect(totalAccountBal).toBeCloseTo(expectedTotal, 2);
  });
});
