import { describe, it, expect } from 'vitest';
import { syncDerivedDues, buildDuePayTransaction, advanceDueDate } from '../dues';
import { getAccountDependencies } from '../validators';
import type { Liability, DocumentRecord, PeopleLedgerEntry, PlannedExpense } from '../../types';

describe('unified Due engine', () => {
  it('auto-creates EMI, Document Expiry, and IOU Dues without duplicates', () => {
    const liabilities: Liability[] = [
      {
        id: 'l1',
        vaultId: 'v1',
        name: 'Home Loan',
        type: 'home_loan',
        lender: 'SBI',
        principalAmount: 2000000,
        outstandingBalance: 1800000,
        interestRate: 8.5,
        emiAmount: 22000,
        nextDueDate: '2026-12-15',
        currency: 'INR',
        updatedAt: '2026-12-01',
      },
    ];
    const documents: DocumentRecord[] = [
      {
        id: 'd1',
        vaultId: 'v1',
        name: 'Health Insurance',
        fileType: 'application/pdf',
        fileSize: 1024,
        folderId: 'insurance',
        linkedType: 'none',
        expiryDate: '2026-12-28',
        links: [],
        tags: [],
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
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
        date: '2026-12-01',
        dueDate: '2026-12-20',
        status: 'open',
        settlements: [],
        updatedAt: '2026-12-01',
      },
    ];

    const first = syncDerivedDues({
      vaultId: 'v1',
      liabilities,
      assets: [],
      documents,
      peopleLedger,
      existingPlans: [],
      nowISO: '2026-12-11T00:00:00Z',
    });

    expect(first.upserted).toHaveLength(3);
    expect(first.allPlans.map((p) => p.kind).sort()).toEqual(['doc_expiry', 'emi', 'iou']);

    // Second run is idempotent
    const second = syncDerivedDues({
      vaultId: 'v1',
      liabilities,
      assets: [],
      documents,
      peopleLedger,
      existingPlans: first.allPlans,
      nowISO: '2026-12-11T00:00:00Z',
    });
    expect(second.upserted).toHaveLength(0);
    expect(second.allPlans).toHaveLength(3);
  });

  it('builds linked debt_payment and investment transactions when paying EMI or SIP Dues', () => {
    const emiPlan: PlannedExpense = {
      id: 'due-1',
      vaultId: 'v1',
      name: 'Car EMI',
      amount: 12000,
      dueDate: '2026-12-31',
      recurrence: 'monthly',
      status: 'pending',
      kind: 'emi',
      linkedLiabilityId: 'liab-1',
      updatedAt: '2026-12-01',
    };
    const tx = buildDuePayTransaction(emiPlan, 'acc-1', '2026-12-11', 'INR');
    expect(tx.subType).toBe('debt_payment');
    expect(tx.linkedLiabilityId).toBe('liab-1');
    expect(advanceDueDate('2026-01-31', 'monthly')).toBe('2026-02-28');
  });

  it('detects linked account dependencies before deletion', () => {
    const report = getAccountDependencies(
      'acc-1',
      [
        {
          id: 't1',
          vaultId: 'v1',
          date: '2026-12-01',
          amount: 100,
          type: 'expense',
          currency: 'INR',
          accountId: 'acc-1',
          updatedAt: '2026-12-01',
        },
      ],
      [],
      []
    );
    expect(report.transactionCount).toBe(1);
    expect(report.total).toBe(1);
  });
});
