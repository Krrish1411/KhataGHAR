import type {
  Asset,
  DocumentRecord,
  Liability,
  PeopleLedgerEntry,
  PlannedExpense,
  Transaction,
} from '../types';

export interface SyncDerivedDuesParams {
  vaultId: string;
  liabilities: Liability[];
  assets: Asset[];
  documents: DocumentRecord[];
  peopleLedger: PeopleLedgerEntry[];
  existingPlans: PlannedExpense[];
  nowISO?: string;
}

/**
 * Generates or updates auto-linked PlannedExpense ("Due") records for:
 * - Loans with an EMI amount (`kind: 'emi'`)
 * - Documents with an expiry date (`kind: 'doc_expiry'`)
 * - Open People Ledger IOUs with a due date (`kind: 'iou'`)
 */
export function syncDerivedDues(params: SyncDerivedDuesParams): {
  upserted: PlannedExpense[];
  allPlans: PlannedExpense[];
} {
  const { vaultId, liabilities, documents, peopleLedger, existingPlans } = params;
  const nowISO = params.nowISO || new Date().toISOString();
  const todayStr = nowISO.split('T')[0];

  const byLinkKey = new Map<string, PlannedExpense>();
  for (const p of existingPlans) {
    if (p.linkedLiabilityId) byLinkKey.set(`liab:${p.linkedLiabilityId}`, p);
    else if (p.linkedAssetId) byLinkKey.set(`asset:${p.linkedAssetId}`, p);
    else if (p.linkedDocumentId) byLinkKey.set(`doc:${p.linkedDocumentId}`, p);
    else if (p.linkedPeopleEntryId) byLinkKey.set(`people:${p.linkedPeopleEntryId}`, p);
  }

  const upserted: PlannedExpense[] = [];
  const nextPlans = [...existingPlans];

  const upsert = (key: string, candidate: PlannedExpense) => {
    const existing = byLinkKey.get(key);
    if (!existing) {
      nextPlans.push(candidate);
      upserted.push(candidate);
      byLinkKey.set(key, candidate);
    } else if (
      existing.autoCreated &&
      (existing.amount !== candidate.amount || existing.name !== candidate.name)
    ) {
      const updated: PlannedExpense = {
        ...existing,
        name: candidate.name,
        amount: candidate.amount,
        updatedAt: nowISO,
      };
      const idx = nextPlans.findIndex((p) => p.id === existing.id);
      if (idx >= 0) nextPlans[idx] = updated;
      upserted.push(updated);
    }
  };

  for (const liab of liabilities) {
    if (!liab.emiAmount || liab.emiAmount <= 0 || liab.outstandingBalance <= 0) continue;
    const dueDate = liab.nextDueDate || `${todayStr.slice(0, 7)}-05`;
    upsert(`liab:${liab.id}`, {
      id: `due-emi-${liab.id}`,
      vaultId,
      name: `${liab.name} EMI`,
      amount: liab.emiAmount,
      dueDate,
      recurrence: 'monthly',
      status: 'pending',
      kind: 'emi',
      autoCreated: true,
      linkedLiabilityId: liab.id,
      reminderEnabled: true,
      reminderDaysBefore: 2,
      updatedAt: nowISO,
    });
  }

  for (const doc of documents) {
    if (!doc.expiryDate) continue;
    upsert(`doc:${doc.id}`, {
      id: `due-doc-${doc.id}`,
      vaultId,
      name: `Renew: ${doc.name}`,
      amount: 0,
      dueDate: doc.expiryDate,
      recurrence: 'once',
      status: 'pending',
      kind: 'doc_expiry',
      autoCreated: true,
      linkedDocumentId: doc.id,
      reminderEnabled: true,
      reminderDaysBefore: 7,
      updatedAt: nowISO,
    });
  }

  for (const person of peopleLedger) {
    if (person.status === 'closed' || !person.dueDate) continue;
    const settled = (person.settlements || []).reduce((s, st) => s + st.amount, 0);
    const rem = Math.max(0, person.amount - settled);
    if (rem <= 0) continue;
    upsert(`people:${person.id}`, {
      id: `due-iou-${person.id}`,
      vaultId,
      name: `${person.type === 'lent' ? 'Collect from' : 'Pay'} ${person.contactName}`,
      amount: rem,
      dueDate: person.dueDate,
      recurrence: 'once',
      status: 'pending',
      kind: 'iou',
      autoCreated: true,
      linkedPeopleEntryId: person.id,
      reminderEnabled: true,
      reminderDaysBefore: 1,
      updatedAt: nowISO,
    });
  }

  return { upserted, allPlans: nextPlans };
}

export function advanceDueDate(dueDate: string, recurrence: PlannedExpense['recurrence']): string {
  const parts = dueDate.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (recurrence === 'monthly') {
    let nextYear = y;
    let nextMonth = m + 1;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    const maxDay = new Date(nextYear, nextMonth, 0).getDate();
    return `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(Math.min(d, maxDay)).padStart(2, '0')}`;
  }
  if (recurrence === 'yearly') {
    const nextYear = y + 1;
    const maxDay = new Date(nextYear, m, 0).getDate();
    return `${nextYear}-${String(m).padStart(2, '0')}-${String(Math.min(d, maxDay)).padStart(2, '0')}`;
  }
  return dueDate;
}

export function buildDuePayTransaction(
  plan: PlannedExpense,
  accountId: string,
  date: string,
  baseCurrency: string,
  accrualMonth?: string
): Omit<Transaction, 'id' | 'vaultId' | 'updatedAt'> {
  const base: Omit<Transaction, 'id' | 'vaultId' | 'updatedAt'> = {
    date,
    amount: plan.amount,
    type: 'expense',
    currency: baseCurrency,
    accountId,
    categoryId: plan.categoryId || undefined,
    note: `Paid: ${plan.name}`,
    accrualMonth: accrualMonth || date.slice(0, 7),
  };

  if (plan.linkedLiabilityId) {
    return {
      ...base,
      subType: 'debt_payment',
      linkedLiabilityId: plan.linkedLiabilityId,
    };
  }
  if (plan.linkedAssetId) {
    return {
      ...base,
      subType: 'investment',
      linkedAssetId: plan.linkedAssetId,
    };
  }
  return base;
}
