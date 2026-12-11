import type {
  Account,
  Transaction,
  Asset,
  AssetTranche,
  Liability,
  PeopleLedgerEntry,
  SettlementRecord,
} from '../types';
import { round2 } from './fx';

export interface LedgerState {
  accounts: Account[];
  transactions: Transaction[];
  assets: Asset[];
  liabilities: Liability[];
  peopleLedger: PeopleLedgerEntry[];
}

export interface LedgerMutationResult {
  nextState: LedgerState;
  dirtyAccounts: Account[];
  dirtyTransactions: Transaction[];
  dirtyAssets: Asset[];
  dirtyLiabilities: Liability[];
  dirtyPeople: PeopleLedgerEntry[];
  deletedTransactionIds: string[];
}

function emptyResult(state: LedgerState): LedgerMutationResult {
  return {
    nextState: state,
    dirtyAccounts: [],
    dirtyTransactions: [],
    dirtyAssets: [],
    dirtyLiabilities: [],
    dirtyPeople: [],
    deletedTransactionIds: [],
  };
}

function updateAccountBalance(
  accounts: Account[],
  accountId: string,
  delta: number,
  txDate: string,
  nowISO: string
): { accounts: Account[]; updated?: Account } {
  let updated: Account | undefined;
  const next = accounts.map((acc) => {
    if (acc.id !== accountId) return acc;
    const newBaseline = !acc.balanceAsOfDate || txDate < acc.balanceAsOfDate ? txDate : acc.balanceAsOfDate;
    updated = {
      ...acc,
      balance: round2(acc.balance + delta),
      balanceAsOfDate: newBaseline,
      updatedAt: nowISO,
    };
    return updated;
  });
  return { accounts: next, updated };
}

export function applyAddTransaction(
  state: LedgerState,
  tx: Transaction,
  idFactory: () => string
): LedgerMutationResult {
  const nowISO = tx.updatedAt || new Date().toISOString();
  const validAmount = round2(Math.abs(Number(tx.amount)));
  const newTx: Transaction = { ...tx, amount: validAmount, updatedAt: nowISO };

  let accounts = [...state.accounts];
  let assets = [...state.assets];
  let liabilities = [...state.liabilities];
  const dirtyAccountsMap = new Map<string, Account>();
  const dirtyAssetsMap = new Map<string, Asset>();
  const dirtyLiabsMap = new Map<string, Liability>();

  // 1. Account balance delta
  if (newTx.type === 'expense' && !newTx.paidByContactName && !newTx.paidByContactId) {
    const res = updateAccountBalance(accounts, newTx.accountId, -newTx.amount, newTx.date, nowISO);
    accounts = res.accounts;
    if (res.updated) dirtyAccountsMap.set(res.updated.id, res.updated);
  } else if (newTx.type === 'income') {
    const res = updateAccountBalance(accounts, newTx.accountId, newTx.amount, newTx.date, nowISO);
    accounts = res.accounts;
    if (res.updated) dirtyAccountsMap.set(res.updated.id, res.updated);
  } else if (newTx.type === 'transfer' && newTx.toAccountId) {
    const outRes = updateAccountBalance(accounts, newTx.accountId, -newTx.amount, newTx.date, nowISO);
    accounts = outRes.accounts;
    if (outRes.updated) dirtyAccountsMap.set(outRes.updated.id, outRes.updated);

    const inRes = updateAccountBalance(accounts, newTx.toAccountId, newTx.amount, newTx.date, nowISO);
    accounts = inRes.accounts;
    if (inRes.updated) dirtyAccountsMap.set(inRes.updated.id, inRes.updated);
  }

  // 2. Linked Asset (purchase/SIP or sale; skip tranche if regular yield/dividend income)
  if (newTx.linkedAssetId && !newTx.isSaleTrancheHandled && newTx.subType !== 'regular') {
    const targetAsset = assets.find((a) => a.id === newTx.linkedAssetId);
    if (targetAsset) {
      const isSale =
        newTx.type === 'income' ||
        newTx.subType === 'asset_sale' ||
        Boolean(newTx.tags?.includes('asset-sale'));
      const trancheId = newTx.trancheId || idFactory();
      newTx.trancheId = trancheId;
      const trancheUnits = newTx.units || undefined;
      const trancheUnitPrice = newTx.unitPrice || undefined;

      if (isSale) {
        const unitsSold = trancheUnits || 0;
        const totalUnits = targetAsset.totalUnits || 0;
        const remainingUnits = Math.max(0, totalUnits - unitsSold);
        const currentCostBasis = targetAsset.purchasePrice || targetAsset.currentValue;
        const costBasis =
          totalUnits > 0
            ? round2((unitsSold / totalUnits) * currentCostBasis)
            : targetAsset.currentValue > 0
            ? round2((newTx.amount / targetAsset.currentValue) * currentCostBasis)
            : newTx.amount;
        const realizedGain =
          newTx.realizedGain !== undefined ? newTx.realizedGain : round2(newTx.amount - costBasis);
        newTx.realizedGain = realizedGain;

        let newCurrentVal = Math.max(0, round2(targetAsset.currentValue - newTx.amount));
        if (targetAsset.currentUnitPrice && remainingUnits > 0) {
          newCurrentVal = round2(remainingUnits * targetAsset.currentUnitPrice);
        } else if (remainingUnits === 0 && totalUnits > 0) {
          newCurrentVal = 0;
        }

        const newTranche: AssetTranche = {
          id: trancheId,
          date: newTx.date,
          amount: newTx.amount,
          units: unitsSold > 0 ? unitsSold : undefined,
          unitPrice: trancheUnitPrice,
          type: 'sell',
          realizedGain,
          transactionId: newTx.id,
          note: newTx.note || 'Asset Sale / Redemption',
        };

        const updatedAsset: Asset = {
          ...targetAsset,
          tranches: [...(targetAsset.tranches || []), newTranche],
          totalUnits: remainingUnits > 0 ? remainingUnits : undefined,
          currentValue: newCurrentVal,
          purchasePrice: Math.max(0, round2(currentCostBasis - costBasis)),
          updatedAt: nowISO,
        };
        assets = assets.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
        dirtyAssetsMap.set(updatedAsset.id, updatedAsset);
      } else {
        const isInitial = Boolean(newTx.isInitialPurchase);
        const newTranche: AssetTranche = {
          id: trancheId,
          date: newTx.date,
          amount: newTx.amount,
          units: trancheUnits || (isInitial ? targetAsset.totalUnits : undefined),
          unitPrice: trancheUnitPrice || (isInitial ? targetAsset.currentUnitPrice : undefined),
          transactionId: newTx.id,
          note: newTx.note,
        };
        const updatedTranches = [...(targetAsset.tranches || []), newTranche];
        const newTotalUnits = isInitial
          ? targetAsset.totalUnits || trancheUnits || undefined
          : (targetAsset.totalUnits || 0) + (trancheUnits || 0);

        let newCurrentVal = isInitial ? targetAsset.currentValue : round2(targetAsset.currentValue + newTx.amount);
        if (!isInitial && targetAsset.currentUnitPrice && newTotalUnits && newTotalUnits > 0) {
          newCurrentVal = round2(newTotalUnits * targetAsset.currentUnitPrice);
        }

        const updatedAsset: Asset = {
          ...targetAsset,
          tranches: updatedTranches,
          totalUnits: newTotalUnits && newTotalUnits > 0 ? newTotalUnits : undefined,
          currentValue: newCurrentVal,
          purchasePrice: isInitial
            ? targetAsset.purchasePrice ?? newTx.amount
            : round2((targetAsset.purchasePrice || 0) + newTx.amount),
          updatedAt: nowISO,
        };
        assets = assets.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
        dirtyAssetsMap.set(updatedAsset.id, updatedAsset);
      }
    }
  }

  // 3. Linked Liability
  if (newTx.linkedLiabilityId) {
    const targetLiab = liabilities.find((l) => l.id === newTx.linkedLiabilityId);
    if (targetLiab) {
      const isLoanReceived =
        newTx.type === 'income' ||
        newTx.subType === 'loan_received' ||
        Boolean(newTx.tags?.includes('loan-disbursement'));
      const newOutstanding = isLoanReceived
        ? round2(targetLiab.outstandingBalance + newTx.amount)
        : Math.max(0, round2(targetLiab.outstandingBalance - newTx.amount));
      const updatedLiab: Liability = { ...targetLiab, outstandingBalance: newOutstanding, updatedAt: nowISO };
      liabilities = liabilities.map((l) => (l.id === updatedLiab.id ? updatedLiab : l));
      dirtyLiabsMap.set(updatedLiab.id, updatedLiab);
    }
  }

  // 4. Splits
  if (newTx.splits && newTx.splits.length > 0) {
    for (const sp of newTx.splits) {
      if (sp.linkedAssetId && sp.amount > 0) {
        const targetAsset = assets.find((a) => a.id === sp.linkedAssetId);
        if (targetAsset) {
          const newTranche: AssetTranche = {
            id: idFactory(),
            date: newTx.date,
            amount: sp.amount,
            transactionId: newTx.id,
            note: sp.note || newTx.note || 'Split Allocation',
          };
          const updatedAsset: Asset = {
            ...targetAsset,
            tranches: [...(targetAsset.tranches || []), newTranche],
            currentValue: round2(targetAsset.currentValue + sp.amount),
            purchasePrice: round2((targetAsset.purchasePrice || 0) + sp.amount),
            updatedAt: nowISO,
          };
          assets = assets.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
          dirtyAssetsMap.set(updatedAsset.id, updatedAsset);
        }
      }
      if (sp.linkedLiabilityId && sp.amount > 0) {
        const targetLiab = liabilities.find((l) => l.id === sp.linkedLiabilityId);
        if (targetLiab) {
          const updatedLiab: Liability = {
            ...targetLiab,
            outstandingBalance: Math.max(0, round2(targetLiab.outstandingBalance - sp.amount)),
            updatedAt: nowISO,
          };
          liabilities = liabilities.map((l) => (l.id === updatedLiab.id ? updatedLiab : l));
          dirtyLiabsMap.set(updatedLiab.id, updatedLiab);
        }
      }
    }
  }

  const transactions = [newTx, ...state.transactions].sort((a, b) => b.date.localeCompare(a.date));
  return {
    nextState: { ...state, accounts, transactions, assets, liabilities },
    dirtyAccounts: Array.from(dirtyAccountsMap.values()),
    dirtyTransactions: [newTx],
    dirtyAssets: Array.from(dirtyAssetsMap.values()),
    dirtyLiabilities: Array.from(dirtyLiabsMap.values()),
    dirtyPeople: [],
    deletedTransactionIds: [],
  };
}

export function applyDeleteTransaction(state: LedgerState, txId: string): LedgerMutationResult {
  const target = state.transactions.find((t) => t.id === txId);
  if (!target) return emptyResult(state);

  const nowISO = new Date().toISOString();
  let accounts = [...state.accounts];
  let assets = [...state.assets];
  let liabilities = [...state.liabilities];
  const dirtyAccountsMap = new Map<string, Account>();
  const dirtyAssetsMap = new Map<string, Asset>();
  const dirtyLiabsMap = new Map<string, Liability>();

  // Reverse account balance
  if (target.type === 'expense' && !target.paidByContactName && !target.paidByContactId) {
    const res = updateAccountBalance(accounts, target.accountId, target.amount, target.date, nowISO);
    accounts = res.accounts;
    if (res.updated) dirtyAccountsMap.set(res.updated.id, res.updated);
  } else if (target.type === 'income') {
    const res = updateAccountBalance(accounts, target.accountId, -target.amount, target.date, nowISO);
    accounts = res.accounts;
    if (res.updated) dirtyAccountsMap.set(res.updated.id, res.updated);
  } else if (target.type === 'transfer' && target.toAccountId) {
    const outRes = updateAccountBalance(accounts, target.accountId, target.amount, target.date, nowISO);
    accounts = outRes.accounts;
    if (outRes.updated) dirtyAccountsMap.set(outRes.updated.id, outRes.updated);

    const inRes = updateAccountBalance(accounts, target.toAccountId, -target.amount, target.date, nowISO);
    accounts = inRes.accounts;
    if (inRes.updated) dirtyAccountsMap.set(inRes.updated.id, inRes.updated);
  }

  // Reverse linked asset tranche
  if (target.linkedAssetId && target.trancheId) {
    const ast = assets.find((a) => a.id === target.linkedAssetId);
    if (ast) {
      const removedTranche = (ast.tranches || []).find((tr) => tr.id === target.trancheId);
      const remainingTranches = (ast.tranches || []).filter((tr) => tr.id !== target.trancheId);
      const isSell = removedTranche?.type === 'sell' || target.type === 'income';
      const deltaUnits = removedTranche?.units || 0;
      const newUnits = isSell
        ? (ast.totalUnits || 0) + deltaUnits
        : Math.max(0, (ast.totalUnits || 0) - deltaUnits);
      const newVal = isSell
        ? round2(ast.currentValue + target.amount)
        : Math.max(0, round2(ast.currentValue - target.amount));
      const newCost = isSell
        ? round2((ast.purchasePrice || 0) + (target.amount - (target.realizedGain || 0)))
        : Math.max(0, round2((ast.purchasePrice || 0) - target.amount));

      const updatedAst: Asset = {
        ...ast,
        tranches: remainingTranches,
        totalUnits: newUnits > 0 ? newUnits : undefined,
        currentValue: ast.currentUnitPrice && newUnits > 0 ? round2(newUnits * ast.currentUnitPrice) : newVal,
        purchasePrice: newCost,
        updatedAt: nowISO,
      };
      assets = assets.map((a) => (a.id === updatedAst.id ? updatedAst : a));
      dirtyAssetsMap.set(updatedAst.id, updatedAst);
    }
  }

  // Reverse linked liability
  if (target.linkedLiabilityId) {
    const liab = liabilities.find((l) => l.id === target.linkedLiabilityId);
    if (liab) {
      const isLoanReceived =
        target.type === 'income' || target.subType === 'loan_received' || Boolean(target.tags?.includes('loan-disbursement'));
      const nextBal = isLoanReceived
        ? Math.max(0, round2(liab.outstandingBalance - target.amount))
        : round2(liab.outstandingBalance + target.amount);
      const updatedLiab: Liability = { ...liab, outstandingBalance: nextBal, updatedAt: nowISO };
      liabilities = liabilities.map((l) => (l.id === updatedLiab.id ? updatedLiab : l));
      dirtyLiabsMap.set(updatedLiab.id, updatedLiab);
    }
  }

  const transactions = state.transactions.filter((t) => t.id !== txId);
  return {
    nextState: { ...state, accounts, transactions, assets, liabilities },
    dirtyAccounts: Array.from(dirtyAccountsMap.values()),
    dirtyTransactions: [],
    dirtyAssets: Array.from(dirtyAssetsMap.values()),
    dirtyLiabilities: Array.from(dirtyLiabsMap.values()),
    dirtyPeople: [],
    deletedTransactionIds: [txId],
  };
}

/**
 * Records a People Ledger settlement AND generates a linked Transaction
 * (`subType: 'people_settlement'`) when an accountId is specified, keeping cashflow accurate.
 */
export function applyAddSettlementWithTx(
  state: LedgerState,
  entryId: string,
  settlement: Omit<SettlementRecord, 'id'>,
  idFactory: () => string
): LedgerMutationResult {
  const target = state.peopleLedger.find((p) => p.id === entryId);
  if (!target) return emptyResult(state);

  const amt = round2(Math.abs(Number(settlement.amount)));
  if (amt <= 0) return emptyResult(state);

  const nowISO = new Date().toISOString();
  const settlementId = idFactory();
  const newSettlement: SettlementRecord = { ...settlement, id: settlementId, amount: amt };
  const updatedSettlements = [...(target.settlements || []), newSettlement];
  const totalSettled = round2(updatedSettlements.reduce((s, r) => s + r.amount, 0));

  const updatedEntry: PeopleLedgerEntry = {
    ...target,
    settlements: updatedSettlements,
    status: totalSettled >= target.amount ? 'closed' : totalSettled > 0 ? 'partially_settled' : 'open',
    updatedAt: nowISO,
  };

  let workingState: LedgerState = {
    ...state,
    peopleLedger: state.peopleLedger.map((p) => (p.id === entryId ? updatedEntry : p)),
  };

  let dirtyTransactions: Transaction[] = [];
  let dirtyAccounts: Account[] = [];

  if (settlement.accountId) {
    const isInflow = target.type === 'lent';
    const linkedTx: Transaction = {
      id: idFactory(),
      vaultId: target.vaultId,
      date: settlement.date,
      amount: amt,
      type: isInflow ? 'income' : 'expense',
      subType: 'people_settlement',
      currency: target.currency,
      accountId: settlement.accountId,
      linkedPeopleEntryId: target.id,
      linkedSettlementId: settlementId,
      note: settlement.note || `Settlement: ${target.contactName}`,
      updatedAt: nowISO,
    };
    const txResult = applyAddTransaction(workingState, linkedTx, idFactory);
    workingState = txResult.nextState;
    dirtyTransactions = txResult.dirtyTransactions;
    dirtyAccounts = txResult.dirtyAccounts;
  }

  return {
    nextState: workingState,
    dirtyAccounts,
    dirtyTransactions,
    dirtyAssets: [],
    dirtyLiabilities: [],
    dirtyPeople: [updatedEntry],
    deletedTransactionIds: [],
  };
}
