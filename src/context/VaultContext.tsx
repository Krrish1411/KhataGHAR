import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import type {
  Account,
  Transaction,
  Category,
  PeopleLedgerEntry,
  Budget,
  SavingsGoal,
  Asset,
  AssetTranche,
  Liability,
  DocumentRecord,
  LinkedEntityType,
  DocumentLink,
  DocumentFolder,
  DocumentPayload,
  PlannedExpense,
  VaultMeta,
  SettlementRecord,
  ValuationLog,
  VaultNote,
  NoteFolder,
  VaultData,
} from '../types';
import { useAuth } from './AuthContext';
import { FEATURES } from '../config/features';
import { syncDerivedDues, buildDuePayTransaction, advanceDueDate } from '../domain/dues';
import { db } from '../db';
import {
  saveEncryptedRecord,
  bulkSaveEncryptedRecords,
  deleteRecord,
  generateUUID,
  DEFAULT_NOTE_FOLDERS,
  DEFAULT_DOCUMENT_FOLDERS,
  autoMigrateVaultTo600k,
} from '../services/storage';
import { generateThumbnail } from '../utils/imageCompressor';
import { decryptData, encryptData, verifyKey } from '../services/crypto';
import { syncEngine, mergeFullState } from '../services/sync/syncEngine';
import { generateDemoDataset } from '../services/demoData';
import { isTxAfterBaseline, formatDateISO, parseSafeDate } from '../utils/dates';
import { generateStarterCategories } from '../utils/categories';
import { suggestCategoryIcon } from '../components/common/IconRenderer';
import { checkAndNotifyUpcomingReminders } from '../utils/nativeNotification';

interface VaultContextType {
  // Active Vault Meta
  activeVault: VaultMeta | null;

  // Demo Data Seeder & Reload
  loadDemoData: () => Promise<void>;
  reloadVaultData: () => Promise<void>;

  // In-Memory Data
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  peopleLedger: PeopleLedgerEntry[];
  budgets: Budget[];
  goals: SavingsGoal[];
  assets: Asset[];
  liabilities: Liability[];
  documents: DocumentRecord[];
  plannedExpenses: PlannedExpense[];
  notes: VaultNote[];
  folders: NoteFolder[];
  isDecrypting: boolean;

  // Account Operations
  addAccount: (account: Omit<Account, 'id' | 'vaultId' | 'updatedAt'>) => Promise<Account>;
  updateAccount: (account: Account) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  reconcileAccounts: (targetAccountIds?: string[]) => Promise<void>;
  getReconciliationPreview: () => Array<{
    account: Account;
    currentBalance: number;
    calculatedBalance: number;
    initialBalance: number;
    delta: number;
    hasDiscrepancy: boolean;
  }>;

  // Transaction Operations
  addTransaction: (tx: Omit<Transaction, 'id' | 'vaultId' | 'updatedAt'>) => Promise<Transaction>;
  updateTransaction: (tx: Transaction) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  bulkAddTransactions: (txs: Array<Omit<Transaction, 'id' | 'vaultId' | 'updatedAt'>>) => Promise<void>;
  undoImport: (importBatchId: string) => Promise<number>;

  // Category Operations
  addCategory: (cat: Omit<Category, 'id' | 'vaultId' | 'updatedAt'>) => Promise<Category>;
  updateCategory: (cat: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  resetCategoriesToDefault: () => Promise<void>;

  // People Ledger Operations
  addPeopleEntry: (entry: Omit<PeopleLedgerEntry, 'id' | 'vaultId' | 'updatedAt' | 'settlements' | 'status'>) => Promise<PeopleLedgerEntry>;
  updatePeopleEntry: (entry: PeopleLedgerEntry) => Promise<void>;
  updateContactProfile: (
    oldName: string,
    newDetails: { name: string; phone?: string; notes?: string }
  ) => Promise<void>;
  addSettlement: (entryId: string, settlement: Omit<SettlementRecord, 'id'>) => Promise<void>;
  updateSettlement: (
    entryId: string,
    settlementId: string,
    updates: { amount: number; date: string; accountId?: string; note?: string }
  ) => Promise<void>;
  deleteSettlement: (entryId: string, settlementId: string) => Promise<void>;
  deletePeopleEntry: (id: string) => Promise<void>;

  // Budget & Goal Operations
  addBudget: (budget: Omit<Budget, 'id' | 'vaultId' | 'updatedAt'>) => Promise<Budget>;
  updateBudget: (budget: Budget) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  addGoal: (goal: Omit<SavingsGoal, 'id' | 'vaultId' | 'updatedAt'>) => Promise<SavingsGoal>;
  updateGoal: (goal: SavingsGoal) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;

  // Planned Expenses Operations
  addPlannedExpense: (plan: Omit<PlannedExpense, 'id' | 'vaultId' | 'updatedAt'>) => Promise<PlannedExpense>;
  updatePlannedExpense: (id: string, updates: Partial<PlannedExpense>) => Promise<void>;
  deletePlannedExpense: (id: string) => Promise<void>;
  markPlanPaid: (planId: string, accountId: string, date: string, accrualMonth?: string) => Promise<void>;

  // Asset & Liability Operations
  addAsset: (asset: Omit<Asset, 'id' | 'vaultId' | 'updatedAt' | 'valuationHistory'>) => Promise<Asset>;
  updateAsset: (asset: Asset) => Promise<void>;
  addValuationLog: (assetId: string, log: Omit<ValuationLog, 'id'>) => Promise<void>;
  deleteAsset: (id: string) => Promise<void>;
  addAssetTranche: (assetId: string, tranche: Omit<AssetTranche, 'id'>) => Promise<void>;
  deleteAssetTranche: (assetId: string, trancheId: string) => Promise<void>;
  updateAssetUnitPrice: (assetId: string, newUnitPrice: number) => Promise<void>;
  sellAsset: (assetId: string, params: {
    unitsSold: number;
    salePricePerUnit?: number;
    totalProceeds: number;
    accountId: string;
    date: string;
    note?: string;
  }) => Promise<void>;
  recordDividend: (assetId: string, params: {
    amount: number;
    accountId: string;
    date: string;
    note?: string;
  }) => Promise<void>;

  // Liability Operations
  addLiability: (liability: Omit<Liability, 'id' | 'vaultId' | 'updatedAt'>) => Promise<Liability>;
  updateLiability: (liability: Liability) => Promise<void>;
  deleteLiability: (id: string) => Promise<void>;

  // Document Operations
  documentFolders: DocumentFolder[];
  loadDocumentDataUrl: (docId: string) => Promise<string>;
  addDocument: (
    doc: Omit<DocumentRecord, 'id' | 'vaultId' | 'createdAt' | 'updatedAt'>,
    fileDataUrl?: string,
    options?: { isUncompressed?: boolean }
  ) => Promise<DocumentRecord>;
  updateDocument: (id: string, updates: Partial<DocumentRecord>) => Promise<DocumentRecord>;
  deleteDocument: (id: string) => Promise<void>;
  linkDocumentToEntity: (
    docId: string,
    entityType: LinkedEntityType,
    entityId: string,
    entityName?: string
  ) => Promise<void>;
  unlinkDocumentFromEntity: (
    docId: string,
    entityType: LinkedEntityType,
    entityId: string
  ) => Promise<void>;
  addDocumentFolder: (
    folder: Omit<DocumentFolder, 'id' | 'vaultId' | 'createdAt' | 'updatedAt'>
  ) => Promise<DocumentFolder>;
  updateDocumentFolder: (
    id: string,
    updates: Partial<Omit<DocumentFolder, 'id' | 'vaultId' | 'createdAt'>>
  ) => Promise<DocumentFolder>;
  deleteDocumentFolder: (id: string) => Promise<void>;

  // Notes & Folders Operations
  addNote: (note: Omit<VaultNote, 'id' | 'vaultId' | 'createdAt' | 'updatedAt'>) => Promise<VaultNote>;
  updateNote: (note: VaultNote) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  addFolder: (folder: Omit<NoteFolder, 'id' | 'vaultId' | 'updatedAt'>) => Promise<NoteFolder>;
  deleteFolder: (id: string) => Promise<void>;

  // Vault Settings Operations
  updateVaultSettings: (updatedSettings: Partial<VaultMeta>) => Promise<void>;

  // Data Migration Recovery
  needsMigrationRecovery: boolean;
  recoverVaultData: (password: string) => Promise<{ success: boolean; count: number; error?: string }>;
  dismissMigrationRecovery: () => void;
}

const VaultContext = createContext<VaultContextType | undefined>(undefined);

export const VaultProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activeVault, sessionKey, isUnlocked, isDecoyMode, setActiveVaultMeta, refreshVaultList, setSessionCredentials } = useAuth();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [peopleLedger, setPeopleLedger] = useState<PeopleLedgerEntry[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [liabilities, setLiabilities] = useState<Liability[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [plannedExpenses, setPlannedExpenses] = useState<PlannedExpense[]>([]);
  const [notes, setNotes] = useState<VaultNote[]>([]);
  const [folders, setFolders] = useState<NoteFolder[]>([]);
  const [documentFolders, setDocumentFolders] = useState<DocumentFolder[]>(DEFAULT_DOCUMENT_FOLDERS);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [needsMigrationRecovery, setNeedsMigrationRecovery] = useState<boolean>(false);

  // Synchronous refs to prevent stale closure bugs during multi-step batch / import loops
  const accountsRef = useRef<Account[]>(accounts);
  accountsRef.current = accounts;
  const transactionsRef = useRef<Transaction[]>(transactions);
  transactionsRef.current = transactions;
  const categoriesRef = useRef<Category[]>(categories);
  categoriesRef.current = categories;
  const peopleLedgerRef = useRef<PeopleLedgerEntry[]>(peopleLedger);
  peopleLedgerRef.current = peopleLedger;
  const budgetsRef = useRef<Budget[]>(budgets);
  budgetsRef.current = budgets;
  const goalsRef = useRef<SavingsGoal[]>(goals);
  goalsRef.current = goals;
  const assetsRef = useRef<Asset[]>(assets);
  assetsRef.current = assets;
  const liabilitiesRef = useRef<Liability[]>(liabilities);
  liabilitiesRef.current = liabilities;
  const documentsRef = useRef<DocumentRecord[]>(documents);
  documentsRef.current = documents;
  const documentFoldersRef = useRef<DocumentFolder[]>(documentFolders);
  documentFoldersRef.current = documentFolders;
  const plannedExpensesRef = useRef<PlannedExpense[]>(plannedExpenses);
  plannedExpensesRef.current = plannedExpenses;
  const notesRef = useRef<VaultNote[]>(notes);
  notesRef.current = notes;
  const foldersRef = useRef<NoteFolder[]>(folders);
  foldersRef.current = folders;

  // Self-heal and auto-rebalance unbalanced settlements (e.g. 2k + 2k holding vs 4k return)
  const rebalancePeopleSettlements = async (
    entries: PeopleLedgerEntry[],
    key: CryptoKey
  ): Promise<PeopleLedgerEntry[]> => {
    const groups = new Map<string, PeopleLedgerEntry[]>();
    for (const e of entries) {
      const keyStr = `${e.contactName.trim().toLowerCase()}__${e.type}`;
      const list = groups.get(keyStr) || [];
      list.push(e);
      groups.set(keyStr, list);
    }

    let hasChanges = false;
    const finalEntries: PeopleLedgerEntry[] = [];

    for (const group of groups.values()) {
      if (group.length <= 1) {
        finalEntries.push(...group);
        continue;
      }

      // Check if rebalancing is needed
      const isAnyOverSettled = group.some((e) => {
        const sTotal = (e.settlements || []).reduce((sum, s) => sum + s.amount, 0);
        return sTotal > e.amount + 0.001;
      });
      const isAnyUnderSettled = group.some((e) => {
        const sTotal = (e.settlements || []).reduce((sum, s) => sum + s.amount, 0);
        return sTotal < e.amount - 0.001;
      });

      if (!isAnyOverSettled || !isAnyUnderSettled) {
        finalEntries.push(...group);
        continue;
      }

      hasChanges = true;
      const allSettlements: SettlementRecord[] = group.flatMap((e) => e.settlements || []);
      const sortedEntries = [...group].sort((a, b) => a.date.localeCompare(b.date));

      const rebalancedGroup: PeopleLedgerEntry[] = sortedEntries.map((e) => ({
        ...e,
        settlements: [],
      }));

      for (const s of allSettlements) {
        let sAmount = s.amount;
        for (let i = 0; i < rebalancedGroup.length; i++) {
          if (sAmount <= 0) break;
          const entry = rebalancedGroup[i];
          const currSettled = entry.settlements.reduce((sum, x) => sum + x.amount, 0);
          const needed = Math.max(0, round2(entry.amount - currSettled));

          if (needed <= 0 && i < rebalancedGroup.length - 1) {
            continue;
          }

          if (i === rebalancedGroup.length - 1 && needed <= 0) {
            const lastS = entry.settlements[entry.settlements.length - 1];
            if (lastS) {
              lastS.amount = round2(lastS.amount + sAmount);
            } else {
              entry.settlements.push({ ...s, amount: sAmount });
            }
            sAmount = 0;
            break;
          }

          const take = Math.min(needed, sAmount);
          entry.settlements.push({
            ...s,
            id: generateUUID(),
            amount: take,
          });
          sAmount = round2(sAmount - take);
        }
      }

      for (const entry of rebalancedGroup) {
        const total = round2(entry.settlements.reduce((sum, x) => sum + x.amount, 0));
        entry.status = total >= entry.amount ? 'closed' : total > 0 ? 'partially_settled' : 'open';
        entry.updatedAt = new Date().toISOString();
        await saveEncryptedRecord('people', entry, key);
        finalEntries.push(entry);
      }
    }

    return hasChanges ? finalEntries : entries;
  };

  // Load and decrypt records whenever activeVault and sessionKey change
  const loadVaultData = useCallback(async () => {
    if (!activeVault || !sessionKey) {
      setAccounts([]);
      setTransactions([]);
      setCategories([]);
      setPeopleLedger([]);
      setBudgets([]);
      setGoals([]);
      setAssets([]);
      setLiabilities([]);
      setDocuments([]);
      setPlannedExpenses([]);
      return;
    }

    if (isDecoyMode) {
      let encryptedSnapshot = activeVault.decoyConfig?.encryptedSnapshot;
      try {
        const opaqueBlob = await db.appConfig.get(`decoy_blob_${activeVault.id}`);
        if (opaqueBlob?.value) {
          const parsed = JSON.parse(opaqueBlob.value);
          if (parsed?.snapshot?.iv && parsed?.snapshot?.ciphertext) {
            encryptedSnapshot = parsed.snapshot;
          }
        }
      } catch {}

      if (encryptedSnapshot) {
        try {
          const snapshot = await decryptData<{
            accounts: Account[];
            transactions: Transaction[];
            categories: Category[];
          }>(
            encryptedSnapshot.iv,
            encryptedSnapshot.ciphertext,
            sessionKey
          );
          if (snapshot && snapshot.accounts && snapshot.accounts.length > 0) {
            setAccounts(snapshot.accounts);
            setTransactions(snapshot.transactions || []);
            setCategories(snapshot.categories && snapshot.categories.length > 0 ? snapshot.categories : categories);
            setPeopleLedger([]);
            setBudgets([]);
            setGoals([]);
            setAssets([]);
            setLiabilities([]);
            setDocuments([]);
            setPlannedExpenses([]);
            setIsDecrypting(false);
            return;
          }
        } catch (err) {
          console.warn('Could not decrypt decoy snapshot, using realistic pocket fallback', err);
        }
      }

      // Robust fallback: realistic pocket balance & expenses (never shows 0!)
      const todayStr = new Date().toISOString().split('T')[0];
      const cur = activeVault.currency || 'INR';
      setAccounts([
        {
          id: 'decoy-acc-1',
          vaultId: activeVault.id,
          name: 'Daily Wallet / Cash',
          type: 'wallet',
          currency: cur,
          balance: 1850,
          isVisibleOnDashboard: true,
          tag: 'personal',
          updatedAt: todayStr,
        },
        {
          id: 'decoy-acc-2',
          vaultId: activeVault.id,
          name: 'Primary Savings Bank',
          type: 'bank',
          currency: cur,
          balance: 4200,
          isVisibleOnDashboard: true,
          tag: 'personal',
          updatedAt: todayStr,
        },
      ]);
      const dCats: Category[] = [
        { id: 'decoy-c-1', vaultId: activeVault.id, name: 'Food & Groceries', type: 'expense', color: '#12855a', icon: 'shopping-cart', isEssential: true, updatedAt: todayStr },
        { id: 'decoy-c-2', vaultId: activeVault.id, name: 'Commute & Fuel', type: 'expense', color: '#0284c7', icon: 'car', isEssential: true, updatedAt: todayStr },
        { id: 'decoy-c-3', vaultId: activeVault.id, name: 'Chai & Snacks', type: 'expense', color: '#d97706', icon: 'coffee', isEssential: false, updatedAt: todayStr },
        { id: 'decoy-c-4', vaultId: activeVault.id, name: 'Pocket Allowance', type: 'income', color: '#16a34a', icon: 'wallet', isEssential: true, updatedAt: todayStr },
      ];
      setCategories(dCats);
      setTransactions([
        { id: 'decoy-t-1', vaultId: activeVault.id, date: todayStr, amount: 45, type: 'expense', currency: cur, accountId: 'decoy-acc-1', categoryId: 'decoy-c-3', note: 'Chai & snacks', updatedAt: todayStr },
        { id: 'decoy-t-2', vaultId: activeVault.id, date: todayStr, amount: 160, type: 'expense', currency: cur, accountId: 'decoy-acc-1', categoryId: 'decoy-c-1', note: 'Vegetables & milk', updatedAt: todayStr },
        { id: 'decoy-t-3', vaultId: activeVault.id, date: new Date(Date.now() - 86400000).toISOString().split('T')[0], amount: 50, type: 'expense', currency: cur, accountId: 'decoy-acc-1', categoryId: 'decoy-c-2', note: 'Metro recharge', updatedAt: todayStr },
        { id: 'decoy-t-4', vaultId: activeVault.id, date: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0], amount: 3500, type: 'income', currency: cur, accountId: 'decoy-acc-2', categoryId: 'decoy-c-4', note: 'Monthly allowance', updatedAt: todayStr },
      ]);
      setPeopleLedger([]);
      setBudgets([{ id: 'decoy-b-1', vaultId: activeVault.id, categoryId: 'decoy-c-1', amount: 2500, period: 'monthly', rollover: false, updatedAt: todayStr }]);
      setGoals([]);
      setAssets([]);
      setLiabilities([]);
      setDocuments([]);
      setPlannedExpenses([]);
      setIsDecrypting(false);
      return;
    }

    setIsDecrypting(true);
    try {
      // Validate key matches activeVault before decrypting to prevent cross-vault decryption errors
      if (sessionKey && activeVault?.verifier) {
        const isKeyValid = await verifyKey(sessionKey, activeVault.verifier);
        if (!isKeyValid) {
          console.warn(`[VaultContext] Session key does not match active vault ${activeVault.name}, skipping load`);
          setIsDecrypting(false);
          return;
        }
      }

      const records = await db.records.where('vaultId').equals(activeVault.id).toArray();

      const accs: Account[] = [];
      const txs: Transaction[] = [];
      const cats: Category[] = [];
      const people: PeopleLedgerEntry[] = [];
      const bdgs: Budget[] = [];
      const gls: SavingsGoal[] = [];
      const asts: Asset[] = [];
      const liabs: Liability[] = [];
      const docs: DocumentRecord[] = [];
      const docFldrs: DocumentFolder[] = [];
      const plans: PlannedExpense[] = [];
      const nts: VaultNote[] = [];
      const fldrs: NoteFolder[] = [];

      let failedDecryptionCount = 0;
      await Promise.all(
        records.map(async (row) => {
          try {
            switch (row.type) {
              case 'account':
                accs.push(await decryptData<Account>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'transaction':
                txs.push(await decryptData<Transaction>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'category':
                cats.push(await decryptData<Category>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'people':
                people.push(await decryptData<PeopleLedgerEntry>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'budget':
                bdgs.push(await decryptData<Budget>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'goal':
                gls.push(await decryptData<SavingsGoal>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'asset':
                asts.push(await decryptData<Asset>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'liability':
                liabs.push(await decryptData<Liability>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'document':
                docs.push(await decryptData<DocumentRecord>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'doc_folder':
                docFldrs.push(await decryptData<DocumentFolder>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'doc_payload':
                // Lazy loaded on demand to keep RAM low and vault unlocking instant (<50ms)
                break;
              case 'plan':
                plans.push(await decryptData<PlannedExpense>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'note':
                nts.push(await decryptData<VaultNote>(row.iv, row.ciphertext, sessionKey));
                break;
              case 'folder':
                fldrs.push(await decryptData<NoteFolder>(row.iv, row.ciphertext, sessionKey));
                break;
            }
          } catch (err) {
            failedDecryptionCount++;
            console.error(`Failed to decrypt record ${row.id}:`, err);
          }
        })
      );

      // Detect if records exist in DB but failed decryption because of iteration upgrade
      if (records.length > 0 && failedDecryptionCount > 0 && accs.length === 0 && txs.length === 0) {
        console.warn(`[VaultContext] ${failedDecryptionCount} records in vault ${activeVault.name} failed to decrypt with current session key. Prompting for migration recovery.`);
        setNeedsMigrationRecovery(true);
      } else {
        setNeedsMigrationRecovery(false);
      }

      // Sort transactions descending by date
      txs.sort((a, b) => b.date.localeCompare(a.date));

      // Auto-purge legacy subcategories (_sub_ or parentId) from vault
      let cleanCats = cats;
      const legacySubCats = cats.filter((c) => Boolean(c.parentId) || c.id.includes('_sub_'));
      if (legacySubCats.length > 0) {
        const subToParentMap = new Map<string, string>();
        legacySubCats.forEach((sc) => {
          if (sc.parentId) subToParentMap.set(sc.id, sc.parentId);
        });

        // Reassign any transactions referencing a subcategory to its parent
        for (const t of txs) {
          if (t.categoryId && subToParentMap.has(t.categoryId)) {
            t.categoryId = subToParentMap.get(t.categoryId)!;
            await saveEncryptedRecord('transaction', t, sessionKey);
          }
        }

        // Delete legacy subcategories from database
        for (const sc of legacySubCats) {
          await deleteRecord(sc.id);
        }

        cleanCats = cats.filter((c) => !c.parentId && !c.id.includes('_sub_'));
      }

      // Auto-migrate legacy 🟢 / 🔴 category icons to authentic semantic Lucide icons
      let migratedCats = cleanCats;
      const catsWithDots = cleanCats.filter((c) => c.icon === '🟢' || c.icon === '🔴');
      if (catsWithDots.length > 0) {
        migratedCats = await Promise.all(
          cleanCats.map(async (c) => {
            if (c.icon === '🟢' || c.icon === '🔴') {
              const upgraded: Category = {
                ...c,
                icon: suggestCategoryIcon(c.name, c.type),
                updatedAt: new Date().toISOString(),
              };
              await saveEncryptedRecord('category', upgraded, sessionKey);
              return upgraded;
            }
            return c;
          })
        );
      }

      // Self-heal and auto-rebalance any unbalanced settlements (e.g. 2k + 2k holding vs 4k return)
      const rebalancedPeople = await rebalancePeopleSettlements(people, sessionKey);

      // Self-heal any assets that were doubled by the initial-purchase linkToBank bug
      const healedAssets = await Promise.all(
        asts.map(async (ast) => {
          if (ast.tranches && ast.tranches.length === 1) {
            const singleTranche = ast.tranches[0];
            const isInitialNote = singleTranche.note?.toLowerCase().startsWith('initial purchase');
            // If purchasePrice is exactly 2x the single initial tranche amount
            if (
              isInitialNote &&
              ast.purchasePrice !== undefined &&
              Math.abs(ast.purchasePrice - singleTranche.amount * 2) < 0.05
            ) {
              const healed: Asset = {
                ...ast,
                purchasePrice: singleTranche.amount,
                currentValue:
                  Math.abs(ast.currentValue - singleTranche.amount * 2) < 0.05
                    ? singleTranche.amount
                    : Math.max(0, round2(ast.currentValue - singleTranche.amount)),
                updatedAt: new Date().toISOString(),
              };
              await saveEncryptedRecord('asset', healed, sessionKey);
              return healed;
            }
          }
          return ast;
        })
      );

      accountsRef.current = accs;
      transactionsRef.current = txs;
      peopleLedgerRef.current = rebalancedPeople;
      goalsRef.current = gls;
      assetsRef.current = healedAssets;
      liabilitiesRef.current = liabs;
      categoriesRef.current = migratedCats;

      setAccounts(accs);
      setTransactions(txs);
      setCategories(migratedCats);
      setPeopleLedger(rebalancedPeople);
      setBudgets(bdgs);
      setGoals(gls);
      setAssets(healedAssets);
      setLiabilities(liabs);
      const sanitizedDocs = docs.map((d) => {
        let createdAt = d.createdAt;
        if (!createdAt || createdAt === 'Invalid Date' || createdAt === 'undefined' || !parseSafeDate(createdAt)) {
          createdAt = d.updatedAt && d.updatedAt !== 'Invalid Date' && parseSafeDate(d.updatedAt)
            ? d.updatedAt
            : new Date().toISOString();
        }
        return {
          ...d,
          createdAt,
          updatedAt: d.updatedAt || createdAt,
        };
      });
      setDocuments(sanitizedDocs);
      documentsRef.current = sanitizedDocs;
      const mergedDocFolders: DocumentFolder[] = [
        ...DEFAULT_DOCUMENT_FOLDERS.map((df) => ({
          id: df.id,
          vaultId: activeVault.id,
          name: df.name,
          icon: df.icon,
          color: df.color,
          isSystem: true,
          updatedAt: new Date().toISOString(),
        })),
        ...docFldrs.filter((f) => !DEFAULT_DOCUMENT_FOLDERS.some((df) => df.id === f.id)),
      ];
      documentFoldersRef.current = mergedDocFolders;
      setDocumentFolders(mergedDocFolders);

      // Sync derived Dues (EMIs, Document Expiry, IOU due dates)
      const { upserted: upsertedDues, allPlans: syncedPlans } = syncDerivedDues({
        vaultId: activeVault.id,
        liabilities: liabs,
        assets: healedAssets,
        documents: sanitizedDocs,
        peopleLedger: rebalancedPeople,
        existingPlans: plans,
      });
      if (upsertedDues.length > 0) {
        await bulkSaveEncryptedRecords('plan', upsertedDues, sessionKey);
      }
      plannedExpensesRef.current = syncedPlans;
      setPlannedExpenses(syncedPlans);
      checkAndNotifyUpcomingReminders(syncedPlans, gls).catch(() => {});

      const loadedNotes = nts;
      let loadedFolders = fldrs;
      if (loadedFolders.length === 0) {
        loadedFolders = DEFAULT_NOTE_FOLDERS.map((df) => ({
          id: df.id,
          vaultId: activeVault.id,
          name: df.name,
          icon: df.icon,
          color: df.color,
          updatedAt: new Date().toISOString(),
        }));
        await bulkSaveEncryptedRecords('folder', loadedFolders, sessionKey);
      }
      notesRef.current = loadedNotes;
      foldersRef.current = loadedFolders;
      setNotes(loadedNotes);
      setFolders(loadedFolders);
    } catch (err) {
      console.error('Error loading vault data:', err);
    } finally {
      setIsDecrypting(false);
    }
  }, [activeVault, sessionKey, isDecoyMode]);

  useEffect(() => {
    if (isUnlocked) {
      loadVaultData();
    }
  }, [isUnlocked, activeVault?.id, sessionKey, loadVaultData]);

  const recoverVaultData = async (
    password: string
  ): Promise<{ success: boolean; count: number; error?: string }> => {
    if (!activeVault) return { success: false, count: 0, error: 'No active vault' };
    try {
      const result = await autoMigrateVaultTo600k(activeVault, password);
      if (!result.isValid) {
        return { success: false, count: 0, error: 'Incorrect master password' };
      }
      setSessionCredentials(activeVault, result.modernKey);
      setNeedsMigrationRecovery(false);
      await loadVaultData();
      return { success: true, count: result.migratedCount };
    } catch (err: any) {
      return { success: false, count: 0, error: err?.message || 'Recovery failed' };
    }
  };

  const dismissMigrationRecovery = () => {
    setNeedsMigrationRecovery(false);
  };

  // Auto broadcast to connected sync peers
  const broadcastTimerRef = useRef<any>(null);
  const scheduleBroadcast = useCallback(() => {
    if (!FEATURES.P2P_SYNC_ENABLED) return;
    if (broadcastTimerRef.current) clearTimeout(broadcastTimerRef.current);
    broadcastTimerRef.current = setTimeout(() => {
      const s = syncEngine.getStatus();
      if ((s !== 'connected' && s !== 'synced') || !activeVault) return;
      const payload: VaultData = {
        accounts: accountsRef.current,
        transactions: transactionsRef.current,
        categories: categoriesRef.current,
        peopleLedger: peopleLedgerRef.current,
        budgets: budgetsRef.current,
        goals: goalsRef.current,
        assets: assetsRef.current,
        liabilities: liabilitiesRef.current,
        documents: documentsRef.current,
        plannedExpenses: plannedExpensesRef.current,
        notes: notesRef.current,
        folders: foldersRef.current,
      };
      syncEngine.broadcastFullState(payload, activeVault).catch((err) => {
        console.warn('[VaultContext] Sync auto-broadcast failed:', err);
      });
    }, 150);
  }, [activeVault]);

  // Register local state getter for syncEngine
  useEffect(() => {
    syncEngine.registerLocalStateGetter(() => {
      if (!activeVault) return null;
      return {
        data: {
          accounts: accountsRef.current,
          transactions: transactionsRef.current,
          categories: categoriesRef.current,
          peopleLedger: peopleLedgerRef.current,
          budgets: budgetsRef.current,
          goals: goalsRef.current,
          assets: assetsRef.current,
          liabilities: liabilitiesRef.current,
          documents: documentsRef.current,
          plannedExpenses: plannedExpensesRef.current,
          notes: notesRef.current,
          folders: foldersRef.current,
        },
        meta: activeVault,
      };
    });
  }, [activeVault]);

  // Permanent sync state apply listener
  const isApplyingRemoteSyncRef = useRef<boolean>(false);

  useEffect(() => {
    if (!FEATURES.P2P_SYNC_ENABLED) return;
    const unsub = syncEngine.onStateApply(async (receivedState) => {
      if (!activeVault || !sessionKey) {
        console.warn('[VaultContext] Peer state received but vault is locked, skipping live apply.');
        return;
      }
      try {
        isApplyingRemoteSyncRef.current = true;
        const currentVaultId = activeVault.id;

        const isTwoWay = typeof localStorage !== 'undefined' && localStorage.getItem('khataghar_sync_masterRole') === 'two_way';
        const currentState: VaultData = {
          accounts: accountsRef.current,
          transactions: transactionsRef.current,
          categories: categoriesRef.current,
          peopleLedger: peopleLedgerRef.current,
          budgets: budgetsRef.current,
          goals: goalsRef.current,
          assets: assetsRef.current,
          liabilities: liabilitiesRef.current,
          documents: documentsRef.current,
          plannedExpenses: plannedExpensesRef.current,
          notes: notesRef.current,
          folders: foldersRef.current,
        };

        const stateToApply = isTwoWay ? mergeFullState(currentState, receivedState) : receivedState;

        const encryptedRecords: Array<{ id: string; vaultId: string; type: any; iv: string; ciphertext: string; updatedAt: string }> = [];
        const groups: Array<{ type: any; items: any[] }> = [
          { type: 'account', items: stateToApply.accounts || [] },
          { type: 'transaction', items: stateToApply.transactions || [] },
          { type: 'category', items: stateToApply.categories || [] },
          { type: 'people', items: stateToApply.peopleLedger || [] },
          { type: 'budget', items: stateToApply.budgets || [] },
          { type: 'goal', items: stateToApply.goals || [] },
          { type: 'asset', items: stateToApply.assets || [] },
          { type: 'liability', items: stateToApply.liabilities || [] },
          { type: 'document', items: stateToApply.documents || [] },
          { type: 'doc_folder', items: stateToApply.documentFolders || [] },
          { type: 'plan', items: stateToApply.plannedExpenses || [] },
          { type: 'note', items: stateToApply.notes || [] },
          { type: 'folder', items: stateToApply.folders || [] },
        ];

        for (const grp of groups) {
          for (const item of grp.items) {
            item.vaultId = currentVaultId;
            const enc = await encryptData(item, sessionKey);
            encryptedRecords.push({
              id: item.id,
              vaultId: currentVaultId,
              type: grp.type,
              iv: enc.iv,
              ciphertext: enc.ciphertext,
              updatedAt: item.updatedAt || new Date().toISOString(),
            });
          }
        }

        await db.records.bulkPut(encryptedRecords);

        // Update in-memory state & refs
        const newAccs = stateToApply.accounts || [];
        setAccounts(newAccs);
        accountsRef.current = newAccs;

        const newTxs = stateToApply.transactions || [];
        setTransactions(newTxs);
        transactionsRef.current = newTxs;

        const newCats = stateToApply.categories || [];
        setCategories(newCats);
        categoriesRef.current = newCats;

        const newPeople = stateToApply.peopleLedger || [];
        setPeopleLedger(newPeople);
        peopleLedgerRef.current = newPeople;

        const newBdgs = stateToApply.budgets || [];
        setBudgets(newBdgs);
        budgetsRef.current = newBdgs;

        const newGoals = stateToApply.goals || [];
        setGoals(newGoals);
        goalsRef.current = newGoals;

        const newAssets = stateToApply.assets || [];
        setAssets(newAssets);
        assetsRef.current = newAssets;

        const newLiabs = stateToApply.liabilities || [];
        setLiabilities(newLiabs);
        liabilitiesRef.current = newLiabs;

        const newDocs = stateToApply.documents || [];
        setDocuments(newDocs);
        documentsRef.current = newDocs;

        const newPlans = stateToApply.plannedExpenses || [];
        setPlannedExpenses(newPlans);
        plannedExpensesRef.current = newPlans;

        const newNotes = stateToApply.notes || [];
        setNotes(newNotes);
        notesRef.current = newNotes;

        const newFolders = stateToApply.folders || [];
        setFolders(newFolders);
        foldersRef.current = newFolders;
      } catch (err) {
        console.error('[VaultContext] Error applying live state from peer:', err);
      } finally {
        setTimeout(() => {
          isApplyingRemoteSyncRef.current = false;
        }, 500);
      }
    });

    return () => unsub();
  }, [activeVault, sessionKey]);

  // Automatically broadcast local mutations to connected peer with debounce & echo protection
  useEffect(() => {
    if (!isUnlocked || isDecrypting || !activeVault) return;
    if (isApplyingRemoteSyncRef.current) return;
    scheduleBroadcast();
  }, [
    accounts,
    transactions,
    categories,
    peopleLedger,
    budgets,
    goals,
    assets,
    liabilities,
    documents,
    plannedExpenses,
    notes,
    folders,
    isUnlocked,
    isDecrypting,
    activeVault,
    scheduleBroadcast,
  ]);

  // Account Operations
  const addAccount = async (data: Omit<Account, 'id' | 'vaultId' | 'updatedAt'>): Promise<Account> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const validBal = typeof data.balance === 'number' && !isNaN(data.balance) ? round2(data.balance) : 0;
    const validInitial = typeof data.initialBalance === 'number' && !isNaN(data.initialBalance)
      ? round2(data.initialBalance)
      : validBal;
    const baseDate = data.balanceAsOfDate || formatDateISO(new Date());

    const newAccount: Account = {
      ...data,
      balance: validBal,
      initialBalance: validInitial,
      balanceAsOfDate: baseDate,
      id: generateUUID(),
      vaultId: activeVault.id,
      updatedAt: new Date().toISOString(),
    };
    accountsRef.current = [...accountsRef.current, newAccount];
    setAccounts(accountsRef.current);
    await saveEncryptedRecord('account', newAccount, sessionKey);
    scheduleBroadcast();
    return newAccount;
  };

  const updateAccount = async (account: Account): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const validBal = typeof account.balance === 'number' && !isNaN(account.balance) ? round2(account.balance) : 0;
    const validInitial = typeof account.initialBalance === 'number' && !isNaN(account.initialBalance)
      ? round2(account.initialBalance)
      : validBal;
    const updated = {
      ...account,
      balance: validBal,
      initialBalance: validInitial,
      balanceAsOfDate: account.balanceAsOfDate || formatDateISO(new Date()),
      updatedAt: new Date().toISOString(),
    };
    accountsRef.current = accountsRef.current.map((a) => (a.id === updated.id ? updated : a));
    setAccounts(accountsRef.current);
    await saveEncryptedRecord('account', updated, sessionKey);
    scheduleBroadcast();
  };

  const deleteAccount = async (id: string): Promise<void> => {
    accountsRef.current = accountsRef.current.filter((a) => a.id !== id);
    setAccounts(accountsRef.current);
    await deleteRecord(id);
    scheduleBroadcast();
  };

  // Financial arithmetic precision helper (avoids floating-point errors like 0.1 + 0.2 = 0.30000000000000004)
  const round2 = (num: number): number => Math.round((num + Number.EPSILON) * 100) / 100;

  // Compute double-entry ledger deltas across transactions and people ledger
  const computeLedgerDeltas = useCallback((): Record<string, number> => {
    const calculatedDeltas: Record<string, number> = {};

    transactionsRef.current.forEach((tx) => {
      const amt = round2(Math.abs(Number(tx.amount))) || 0;
      const sourceAcc = accountsRef.current.find((a) => a.id === tx.accountId);

      if (sourceAcc && isTxAfterBaseline(tx.date, sourceAcc.balanceAsOfDate)) {
        if (tx.type === 'expense') {
          calculatedDeltas[tx.accountId] = (calculatedDeltas[tx.accountId] || 0) - amt;
        } else if (tx.type === 'income') {
          calculatedDeltas[tx.accountId] = (calculatedDeltas[tx.accountId] || 0) + amt;
        } else if (tx.type === 'transfer') {
          calculatedDeltas[tx.accountId] = (calculatedDeltas[tx.accountId] || 0) - amt;
        }
      }

      if (tx.type === 'transfer' && tx.toAccountId) {
        const destAcc = accountsRef.current.find((a) => a.id === tx.toAccountId);
        if (destAcc && isTxAfterBaseline(tx.date, destAcc.balanceAsOfDate)) {
          calculatedDeltas[tx.toAccountId] = (calculatedDeltas[tx.toAccountId] || 0) + amt;
        }
      }
    });

    peopleLedgerRef.current.forEach((entry) => {
      if (entry.accountId) {
        const acc = accountsRef.current.find((a) => a.id === entry.accountId);
        if (acc && isTxAfterBaseline(entry.date, acc.balanceAsOfDate)) {
          const delta = entry.type === 'lent' ? -entry.amount : entry.amount;
          calculatedDeltas[entry.accountId] = (calculatedDeltas[entry.accountId] || 0) + delta;
        }
      }
      (entry.settlements || []).forEach((s) => {
        if (s.accountId) {
          const acc = accountsRef.current.find((a) => a.id === s.accountId);
          if (acc && isTxAfterBaseline(s.date, acc.balanceAsOfDate)) {
            const sDelta = entry.type === 'lent' ? s.amount : -s.amount;
            calculatedDeltas[s.accountId] = (calculatedDeltas[s.accountId] || 0) + sDelta;
          }
        }
      });
    });

    return calculatedDeltas;
  }, []);

  // Compute live discrepancy diff preview for all accounts without mutating database
  const getReconciliationPreview = useCallback(() => {
    const calculatedDeltas = computeLedgerDeltas();

    return accountsRef.current.map((acc) => {
      const delta = calculatedDeltas[acc.id] || 0;
      const initial = acc.initialBalance !== undefined ? acc.initialBalance : (acc.balance - delta);
      const calculatedBalance = round2(initial + delta);
      const discrepancyDelta = round2(calculatedBalance - acc.balance);
      const hasDiscrepancy = Math.abs(discrepancyDelta) > 0.001;

      return {
        account: acc,
        currentBalance: acc.balance,
        calculatedBalance,
        initialBalance: initial,
        delta: discrepancyDelta,
        hasDiscrepancy,
      };
    });
  }, [computeLedgerDeltas]);

  // Reconcile and recalculate current account balances from the complete transaction ledger and people records
  const reconcileAccounts = async (targetAccountIds?: string[]): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');

    const calculatedDeltas = computeLedgerDeltas();
    const targetSet = targetAccountIds && targetAccountIds.length > 0 ? new Set(targetAccountIds) : null;

    const toSave: Account[] = [];
    const updatedAccs = accountsRef.current.map((acc) => {
      if (targetSet && !targetSet.has(acc.id)) {
        return acc;
      }
      const delta = calculatedDeltas[acc.id] || 0;
      const initial = acc.initialBalance !== undefined ? acc.initialBalance : (acc.balance - delta);
      const newBal = round2(initial + delta);
      const updatedAcc = {
        ...acc,
        initialBalance: initial,
        balance: newBal,
        updatedAt: new Date().toISOString(),
      };
      toSave.push(updatedAcc);
      return updatedAcc;
    });

    accountsRef.current = updatedAccs;
    setAccounts(updatedAccs);
    for (const a of toSave) {
      await saveEncryptedRecord('account', a, sessionKey);
    }
  };

  // Transaction Operations
  const addTransaction = async (data: Omit<Transaction, 'id' | 'vaultId' | 'updatedAt'>): Promise<Transaction> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const validAmount = round2(Math.abs(Number(data.amount)));
    const newTx: Transaction = {
      ...data,
      amount: validAmount,
      id: generateUUID(),
      vaultId: activeVault.id,
      updatedAt: new Date().toISOString(),
    };

    // Update in-memory state & sort
    transactionsRef.current = [newTx, ...transactionsRef.current].sort((a, b) => b.date.localeCompare(a.date));
    setTransactions(transactionsRef.current);

    // Update connected account balances with precise 2-decimal rounding (awaited atomically)
    const modifiedAccounts: Account[] = [];
    if (newTx.type === 'expense') {
      if (!newTx.paidByContactName && !newTx.paidByContactId) {
        accountsRef.current = accountsRef.current.map((acc) => {
          if (acc.id === newTx.accountId) {
            const newBaseline = !acc.balanceAsOfDate || newTx.date < acc.balanceAsOfDate ? newTx.date : acc.balanceAsOfDate;
            const updated = {
              ...acc,
              balance: round2(acc.balance - newTx.amount),
              balanceAsOfDate: newBaseline,
              updatedAt: new Date().toISOString(),
            };
            modifiedAccounts.push(updated);
            return updated;
          }
          return acc;
        });
        setAccounts([...accountsRef.current]);
      }
    } else if (newTx.type === 'income') {
      accountsRef.current = accountsRef.current.map((acc) => {
        if (acc.id === newTx.accountId) {
          const newBaseline = !acc.balanceAsOfDate || newTx.date < acc.balanceAsOfDate ? newTx.date : acc.balanceAsOfDate;
          const updated = {
            ...acc,
            balance: round2(acc.balance + newTx.amount),
            balanceAsOfDate: newBaseline,
            updatedAt: new Date().toISOString(),
          };
          modifiedAccounts.push(updated);
          return updated;
        }
        return acc;
      });
      setAccounts([...accountsRef.current]);
    } else if (newTx.type === 'transfer' && newTx.toAccountId) {
      accountsRef.current = accountsRef.current.map((acc) => {
        if (acc.id === newTx.accountId) {
          const newBaseline = !acc.balanceAsOfDate || newTx.date < acc.balanceAsOfDate ? newTx.date : acc.balanceAsOfDate;
          const updated = {
            ...acc,
            balance: round2(acc.balance - newTx.amount),
            balanceAsOfDate: newBaseline,
            updatedAt: new Date().toISOString(),
          };
          modifiedAccounts.push(updated);
          return updated;
        }
        if (acc.id === newTx.toAccountId) {
          const newBaseline = !acc.balanceAsOfDate || newTx.date < acc.balanceAsOfDate ? newTx.date : acc.balanceAsOfDate;
          const updated = {
            ...acc,
            balance: round2(acc.balance + newTx.amount),
            balanceAsOfDate: newBaseline,
            updatedAt: new Date().toISOString(),
          };
          modifiedAccounts.push(updated);
          return updated;
        }
        return acc;
      });
      setAccounts([...accountsRef.current]);
    }
    if (modifiedAccounts.length > 0) {
      await Promise.all(modifiedAccounts.map((acc) => saveEncryptedRecord('account', acc, sessionKey)));
    }

    // If linked to an Asset (Investment / SIP / Asset purchase OR Asset Sale / Redemption)
    if (newTx.linkedAssetId) {
      if (newTx.isSaleTrancheHandled) {
        // Tranche and asset valuation already updated by sellAsset
      } else {
        const targetAsset = assetsRef.current.find((a) => a.id === newTx.linkedAssetId);
        if (targetAsset) {
          const isSale =
            newTx.type === 'income' ||
            newTx.subType === 'asset_sale' ||
            (newTx.tags && newTx.tags.includes('asset-sale'));

          const trancheId = newTx.trancheId || generateUUID();
          newTx.trancheId = trancheId;
          const trancheUnits = newTx.units || undefined;
          const trancheUnitPrice = newTx.unitPrice || undefined;

          if (isSale) {
            // Asset Sale / Redemption: DEDUCT from currentValue and purchasePrice
            const unitsSold = trancheUnits || 0;
            const totalUnits = targetAsset.totalUnits || 0;
            const remainingUnits = Math.max(0, totalUnits - unitsSold);
            const currentCostBasis = targetAsset.purchasePrice || targetAsset.currentValue;

            // Proportional cost basis if units tracked, or proportional to value sold if untracked
            const costBasis = totalUnits > 0
              ? round2((unitsSold / totalUnits) * currentCostBasis)
              : targetAsset.currentValue > 0
                ? round2((newTx.amount / targetAsset.currentValue) * currentCostBasis)
                : newTx.amount;
            const realizedGain = newTx.realizedGain !== undefined
              ? newTx.realizedGain
              : round2(newTx.amount - costBasis);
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
              updatedAt: new Date().toISOString(),
            };

            assetsRef.current = assetsRef.current.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
            setAssets(assetsRef.current);
            await saveEncryptedRecord('asset', updatedAsset, sessionKey);
          } else {
            // Asset Purchase / Investment: ADD to currentValue and purchasePrice
            const isInitial = Boolean((newTx as any).isInitialPurchase);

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
              ? (targetAsset.totalUnits || trancheUnits || undefined)
              : (targetAsset.totalUnits || 0) + (trancheUnits || 0);

            // If it's an initial purchase transaction, the asset's initial currentValue and purchasePrice already reflect this purchase!
            // Do NOT add on top of it.
            let newCurrentVal = isInitial
              ? targetAsset.currentValue
              : round2(targetAsset.currentValue + newTx.amount);

            if (!isInitial && targetAsset.currentUnitPrice && newTotalUnits && newTotalUnits > 0) {
              newCurrentVal = round2(newTotalUnits * targetAsset.currentUnitPrice);
            }

            const newPurchasePrice = isInitial
              ? (targetAsset.purchasePrice ?? newTx.amount)
              : round2((targetAsset.purchasePrice || 0) + newTx.amount);

            const updatedAsset: Asset = {
              ...targetAsset,
              tranches: updatedTranches,
              totalUnits: newTotalUnits && newTotalUnits > 0 ? newTotalUnits : undefined,
              currentValue: newCurrentVal,
              purchasePrice: newPurchasePrice,
              updatedAt: new Date().toISOString(),
            };

            assetsRef.current = assetsRef.current.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
            setAssets(assetsRef.current);
            await saveEncryptedRecord('asset', updatedAsset, sessionKey);
          }
        }
      }
    }

    // If linked to a Liability (Debt payment / EMI OR Loan Inflow Received)
    if (newTx.linkedLiabilityId) {
      const targetLiab = liabilitiesRef.current.find((l) => l.id === newTx.linkedLiabilityId);
      if (targetLiab) {
        const isLoanReceived =
          newTx.type === 'income' ||
          (newTx as any).subType === 'loan_received' ||
          (newTx.tags && newTx.tags.includes('loan-disbursement'));

        const newOutstanding = isLoanReceived
          ? round2(targetLiab.outstandingBalance + newTx.amount)
          : Math.max(0, round2(targetLiab.outstandingBalance - newTx.amount));

        const updatedLiab: Liability = {
          ...targetLiab,
          outstandingBalance: newOutstanding,
          updatedAt: new Date().toISOString(),
        };

        liabilitiesRef.current = liabilitiesRef.current.map((l) => (l.id === updatedLiab.id ? updatedLiab : l));
        setLiabilities(liabilitiesRef.current);
        await saveEncryptedRecord('liability', updatedLiab, sessionKey);
      }
    }

    // If transaction has Splits with linked assets or liabilities (using fresh refs)
    if (newTx.splits && newTx.splits.length > 0) {
      for (const sp of newTx.splits) {
        if (sp.linkedAssetId && sp.amount > 0) {
          const targetAsset = assetsRef.current.find((a) => a.id === sp.linkedAssetId);
          if (targetAsset) {
            const trancheId = generateUUID();
            const newTranche: AssetTranche = {
              id: trancheId,
              date: newTx.date,
              amount: sp.amount,
              transactionId: newTx.id,
              note: sp.note || newTx.note || 'Split Allocation',
            };
            const updatedTranches = [...(targetAsset.tranches || []), newTranche];
            const updatedAsset: Asset = {
              ...targetAsset,
              tranches: updatedTranches,
              currentValue: round2(targetAsset.currentValue + sp.amount),
              purchasePrice: round2((targetAsset.purchasePrice || 0) + sp.amount),
              updatedAt: new Date().toISOString(),
            };
            assetsRef.current = assetsRef.current.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
            setAssets(assetsRef.current);
            await saveEncryptedRecord('asset', updatedAsset, sessionKey);
          }
        }
        if (sp.linkedLiabilityId && sp.amount > 0) {
          const targetLiab = liabilitiesRef.current.find((l) => l.id === sp.linkedLiabilityId);
          if (targetLiab) {
            const newOutstanding = Math.max(0, round2(targetLiab.outstandingBalance - sp.amount));
            const updatedLiab: Liability = {
              ...targetLiab,
              outstandingBalance: newOutstanding,
              updatedAt: new Date().toISOString(),
            };
            liabilitiesRef.current = liabilitiesRef.current.map((l) => (l.id === updatedLiab.id ? updatedLiab : l));
            setLiabilities(liabilitiesRef.current);
            await saveEncryptedRecord('liability', updatedLiab, sessionKey);
          }
        }
      }
    }

    await saveEncryptedRecord('transaction', newTx, sessionKey);
    scheduleBroadcast();
    return newTx;
  };

  const updateTransaction = async (tx: Transaction): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const validAmount = round2(Math.abs(Number(tx.amount)));
    const updated: Transaction = {
      ...tx,
      amount: validAmount,
      updatedAt: new Date().toISOString(),
    };

    const oldTx = transactionsRef.current.find((t) => t.id === tx.id);
    if (oldTx) {
      const balanceDeltas: Record<string, number> = {};

      // 1. Reverse old transaction's financial effect (strictly if after baseline)
      const oldSourceAcc = accountsRef.current.find((a) => a.id === oldTx.accountId);
      if (oldSourceAcc && isTxAfterBaseline(oldTx.date, oldSourceAcc.balanceAsOfDate)) {
        if (oldTx.type === 'expense') {
          if (!oldTx.paidByContactName && !oldTx.paidByContactId) {
            balanceDeltas[oldTx.accountId] = (balanceDeltas[oldTx.accountId] || 0) + oldTx.amount;
          }
        } else if (oldTx.type === 'income') {
          balanceDeltas[oldTx.accountId] = (balanceDeltas[oldTx.accountId] || 0) - oldTx.amount;
        } else if (oldTx.type === 'transfer') {
          balanceDeltas[oldTx.accountId] = (balanceDeltas[oldTx.accountId] || 0) + oldTx.amount;
        }
      }
      if (oldTx.type === 'transfer' && oldTx.toAccountId) {
        const oldDestAcc = accountsRef.current.find((a) => a.id === oldTx.toAccountId);
        if (oldDestAcc && isTxAfterBaseline(oldTx.date, oldDestAcc.balanceAsOfDate)) {
          balanceDeltas[oldTx.toAccountId] = (balanceDeltas[oldTx.toAccountId] || 0) - oldTx.amount;
        }
      }

      // 2. Apply updated transaction's financial effect (strictly if after baseline)
      const newSourceAcc = accountsRef.current.find((a) => a.id === updated.accountId);
      if (newSourceAcc && isTxAfterBaseline(updated.date, newSourceAcc.balanceAsOfDate)) {
        if (updated.type === 'expense') {
          if (!updated.paidByContactName && !updated.paidByContactId) {
            balanceDeltas[updated.accountId] = (balanceDeltas[updated.accountId] || 0) - updated.amount;
          }
        } else if (updated.type === 'income') {
          balanceDeltas[updated.accountId] = (balanceDeltas[updated.accountId] || 0) + updated.amount;
        } else if (updated.type === 'transfer') {
          balanceDeltas[updated.accountId] = (balanceDeltas[updated.accountId] || 0) - updated.amount;
        }
      }
      if (updated.type === 'transfer' && updated.toAccountId) {
        const newDestAcc = accountsRef.current.find((a) => a.id === updated.toAccountId);
        if (newDestAcc && isTxAfterBaseline(updated.date, newDestAcc.balanceAsOfDate)) {
          balanceDeltas[updated.toAccountId] = (balanceDeltas[updated.toAccountId] || 0) + updated.amount;
        }
      }

      // 3. Apply net non-zero balance changes to accounts
      const changedIds = Object.keys(balanceDeltas).filter((accId) => Math.abs(balanceDeltas[accId]) > 0.0001);
      if (changedIds.length > 0) {
        accountsRef.current = accountsRef.current.map((acc) => {
          if (balanceDeltas[acc.id]) {
            const updatedAcc = {
              ...acc,
              balance: round2(acc.balance + balanceDeltas[acc.id]),
              updatedAt: new Date().toISOString(),
            };
            saveEncryptedRecord('account', updatedAcc, sessionKey);
            return updatedAcc;
          }
          return acc;
        });
        setAccounts(accountsRef.current);
      }

      // 4. Synchronize linked Asset if changed or updated
      const oldAssetId = oldTx.linkedAssetId;
      const newAssetId = updated.linkedAssetId;

      if (oldAssetId) {
        const oldAsset = assetsRef.current.find((a) => a.id === oldAssetId);
        if (oldAsset && oldAsset.tranches) {
          const oldIsSale =
            oldTx.type === 'income' ||
            (oldTx as any).subType === 'asset_sale' ||
            (oldTx.tags && oldTx.tags.includes('asset-sale'));
          const trancheToRemove = oldAsset.tranches.find(
            (t) => t.id === oldTx.trancheId || t.transactionId === oldTx.id
          );
          const updatedTranches = oldAsset.tranches.filter(
            (t) => t.id !== oldTx.trancheId && t.transactionId !== oldTx.id
          );
          const unitsDiff = trancheToRemove?.units || oldTx.units || 0;

          let newTotalUnits = oldAsset.totalUnits || 0;
          let newCurrentVal = oldAsset.currentValue;
          let newPurchasePrice = oldAsset.purchasePrice || 0;

          if (oldIsSale) {
            // Reversing sale: restore units and cost basis
            newTotalUnits = newTotalUnits + unitsDiff;
            const costBasisRestored = trancheToRemove
              ? (trancheToRemove.amount - (trancheToRemove.realizedGain || 0))
              : (oldTx.realizedGain !== undefined ? (oldTx.amount - oldTx.realizedGain) : oldTx.amount);
            newPurchasePrice = round2((oldAsset.purchasePrice || 0) + costBasisRestored);
            newCurrentVal = oldAsset.currentUnitPrice && newTotalUnits > 0
              ? round2(newTotalUnits * oldAsset.currentUnitPrice)
              : round2(oldAsset.currentValue + oldTx.amount);
          } else {
            // Reversing purchase: remove units and purchase price
            newTotalUnits = Math.max(0, newTotalUnits - unitsDiff);
            newPurchasePrice = Math.max(0, round2((oldAsset.purchasePrice || 0) - oldTx.amount));
            newCurrentVal = oldAsset.currentUnitPrice && newTotalUnits > 0
              ? round2(newTotalUnits * oldAsset.currentUnitPrice)
              : Math.max(0, round2(oldAsset.currentValue - oldTx.amount));
          }

          const revertedAsset: Asset = {
            ...oldAsset,
            tranches: updatedTranches,
            totalUnits: newTotalUnits > 0 ? newTotalUnits : undefined,
            currentValue: newCurrentVal,
            purchasePrice: newPurchasePrice,
            updatedAt: new Date().toISOString(),
          };

          assetsRef.current = assetsRef.current.map((a) => (a.id === revertedAsset.id ? revertedAsset : a));
          setAssets(assetsRef.current);
          await saveEncryptedRecord('asset', revertedAsset, sessionKey);
        }
      }

      if (newAssetId) {
        const targetAsset = assetsRef.current.find((a) => a.id === newAssetId);
        if (targetAsset) {
          const isSale =
            updated.type === 'income' ||
            (updated as any).subType === 'asset_sale' ||
            (updated.tags && updated.tags.includes('asset-sale'));

          const trancheId = updated.trancheId || generateUUID();
          updated.trancheId = trancheId;
          const trancheUnits = updated.units || (updated as any).units || undefined;
          const trancheUnitPrice = updated.unitPrice || (updated as any).unitPrice || undefined;

          if (isSale) {
            const unitsSold = trancheUnits || 0;
            const totalUnits = targetAsset.totalUnits || 0;
            const remainingUnits = Math.max(0, totalUnits - unitsSold);
            const currentCostBasis = targetAsset.purchasePrice || targetAsset.currentValue;

            const costBasis = totalUnits > 0
              ? round2((unitsSold / totalUnits) * currentCostBasis)
              : targetAsset.currentValue > 0
                ? round2((updated.amount / targetAsset.currentValue) * currentCostBasis)
                : updated.amount;
            const realizedGain = updated.realizedGain !== undefined
              ? updated.realizedGain
              : round2(updated.amount - costBasis);
            updated.realizedGain = realizedGain;

            let newCurrentVal = Math.max(0, round2(targetAsset.currentValue - updated.amount));
            if (targetAsset.currentUnitPrice && remainingUnits > 0) {
              newCurrentVal = round2(remainingUnits * targetAsset.currentUnitPrice);
            } else if (remainingUnits === 0 && totalUnits > 0) {
              newCurrentVal = 0;
            }

            const newTranche: AssetTranche = {
              id: trancheId,
              date: updated.date,
              amount: updated.amount,
              units: unitsSold > 0 ? unitsSold : undefined,
              unitPrice: trancheUnitPrice,
              type: 'sell',
              realizedGain,
              transactionId: updated.id,
              note: updated.note || 'Asset Sale / Redemption',
            };

            const updatedAsset: Asset = {
              ...targetAsset,
              tranches: [...(targetAsset.tranches || []).filter((t) => t.id !== trancheId && t.transactionId !== updated.id), newTranche],
              totalUnits: remainingUnits > 0 ? remainingUnits : undefined,
              currentValue: newCurrentVal,
              purchasePrice: Math.max(0, round2(currentCostBasis - costBasis)),
              updatedAt: new Date().toISOString(),
            };

            assetsRef.current = assetsRef.current.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
            setAssets(assetsRef.current);
            await saveEncryptedRecord('asset', updatedAsset, sessionKey);
          } else {
            const newTranche: AssetTranche = {
              id: trancheId,
              date: updated.date,
              amount: updated.amount,
              units: trancheUnits,
              unitPrice: trancheUnitPrice,
              transactionId: updated.id,
              note: updated.note,
            };

            const updatedTranches = [
              ...(targetAsset.tranches || []).filter((t) => t.id !== trancheId && t.transactionId !== updated.id),
              newTranche,
            ];
            const newTotalUnits = (targetAsset.totalUnits || 0) + (trancheUnits || 0);
            let newCurrentVal = round2(targetAsset.currentValue + updated.amount);
            if (targetAsset.currentUnitPrice && newTotalUnits > 0) {
              newCurrentVal = round2(newTotalUnits * targetAsset.currentUnitPrice);
            }

            const updatedAsset: Asset = {
              ...targetAsset,
              tranches: updatedTranches,
              totalUnits: newTotalUnits > 0 ? newTotalUnits : undefined,
              currentValue: newCurrentVal,
              purchasePrice: round2((targetAsset.purchasePrice || 0) + updated.amount),
              updatedAt: new Date().toISOString(),
            };

            assetsRef.current = assetsRef.current.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
            setAssets(assetsRef.current);
            await saveEncryptedRecord('asset', updatedAsset, sessionKey);
          }
        }
      }

      // 5. Synchronize linked Liability if changed or updated
      const oldLiabId = oldTx.linkedLiabilityId;
      const newLiabId = updated.linkedLiabilityId;

      if (oldLiabId) {
        const oldLiab = liabilitiesRef.current.find((l) => l.id === oldLiabId);
        if (oldLiab) {
          const oldIsLoanReceived =
            oldTx.type === 'income' ||
            (oldTx as any).subType === 'loan_received' ||
            (oldTx.tags && oldTx.tags.includes('loan-disbursement'));
          const restoredBalance = oldIsLoanReceived
            ? Math.max(0, round2(oldLiab.outstandingBalance - oldTx.amount))
            : round2(oldLiab.outstandingBalance + oldTx.amount);

          const revertedLiab: Liability = {
            ...oldLiab,
            outstandingBalance: restoredBalance,
            updatedAt: new Date().toISOString(),
          };
          liabilitiesRef.current = liabilitiesRef.current.map((l) => (l.id === revertedLiab.id ? revertedLiab : l));
          setLiabilities(liabilitiesRef.current);
          await saveEncryptedRecord('liability', revertedLiab, sessionKey);
        }
      }

      if (newLiabId) {
        const newLiab = liabilitiesRef.current.find((l) => l.id === newLiabId);
        if (newLiab) {
          const newIsLoanReceived =
            updated.type === 'income' ||
            (updated as any).subType === 'loan_received' ||
            (updated.tags && updated.tags.includes('loan-disbursement'));
          const adjustedBalance = newIsLoanReceived
            ? round2(newLiab.outstandingBalance + updated.amount)
            : Math.max(0, round2(newLiab.outstandingBalance - updated.amount));

          const updatedLiab: Liability = {
            ...newLiab,
            outstandingBalance: adjustedBalance,
            updatedAt: new Date().toISOString(),
          };
          liabilitiesRef.current = liabilitiesRef.current.map((l) => (l.id === updatedLiab.id ? updatedLiab : l));
          setLiabilities(liabilitiesRef.current);
          await saveEncryptedRecord('liability', updatedLiab, sessionKey);
        }
      }
    }

    transactionsRef.current = transactionsRef.current
      .map((t) => (t.id === updated.id ? updated : t))
      .sort((a, b) => b.date.localeCompare(a.date));
    setTransactions(transactionsRef.current);
    await saveEncryptedRecord('transaction', updated, sessionKey);
  };

  const deleteTransaction = async (id: string): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const txToDel = transactionsRef.current.find((t) => t.id === id);

    if (txToDel) {
      const balanceDeltas: Record<string, number> = {};
      const sourceAcc = accountsRef.current.find((a) => a.id === txToDel.accountId);

      if (sourceAcc && isTxAfterBaseline(txToDel.date, sourceAcc.balanceAsOfDate)) {
        if (txToDel.type === 'expense') {
          if (!txToDel.paidByContactName && !txToDel.paidByContactId) {
            balanceDeltas[txToDel.accountId] = (balanceDeltas[txToDel.accountId] || 0) + txToDel.amount;
          }
        } else if (txToDel.type === 'income') {
          balanceDeltas[txToDel.accountId] = (balanceDeltas[txToDel.accountId] || 0) - txToDel.amount;
        } else if (txToDel.type === 'transfer') {
          balanceDeltas[txToDel.accountId] = (balanceDeltas[txToDel.accountId] || 0) + txToDel.amount;
        }
      }

      if (txToDel.type === 'transfer' && txToDel.toAccountId) {
        const destAcc = accountsRef.current.find((a) => a.id === txToDel.toAccountId);
        if (destAcc && isTxAfterBaseline(txToDel.date, destAcc.balanceAsOfDate)) {
          balanceDeltas[txToDel.toAccountId] = (balanceDeltas[txToDel.toAccountId] || 0) - txToDel.amount;
        }
      }

      const changedAccIds = Object.keys(balanceDeltas);
      if (changedAccIds.length > 0) {
        accountsRef.current = accountsRef.current.map((acc) => {
          if (balanceDeltas[acc.id]) {
            const updated = {
              ...acc,
              balance: round2(acc.balance + balanceDeltas[acc.id]),
              updatedAt: new Date().toISOString(),
            };
            saveEncryptedRecord('account', updated, sessionKey);
            return updated;
          }
          return acc;
        });
        setAccounts(accountsRef.current);
      }

      // If linked to an Asset, remove the tranche and adjust valuation/units
      if (txToDel.linkedAssetId) {
        const targetAsset = assetsRef.current.find((a) => a.id === txToDel.linkedAssetId);
        if (targetAsset && targetAsset.tranches) {
          const isSale =
            txToDel.type === 'income' ||
            (txToDel as any).subType === 'asset_sale' ||
            (txToDel.tags && txToDel.tags.includes('asset-sale'));
          const trancheToRemove = targetAsset.tranches.find(
            (t) => t.id === txToDel.trancheId || t.transactionId === txToDel.id
          );
          const updatedTranches = targetAsset.tranches.filter(
            (t) => t.id !== txToDel.trancheId && t.transactionId !== txToDel.id
          );
          const unitsDiff = trancheToRemove?.units || txToDel.units || 0;

          let newTotalUnits = targetAsset.totalUnits || 0;
          let newCurrentVal = targetAsset.currentValue;
          let newPurchasePrice = targetAsset.purchasePrice || 0;

          if (isSale) {
            // Deleting a sale: restore units and add cost basis back to asset
            newTotalUnits = newTotalUnits + unitsDiff;
            const costBasisRestored = trancheToRemove
              ? (trancheToRemove.amount - (trancheToRemove.realizedGain || 0))
              : (txToDel.realizedGain !== undefined ? (txToDel.amount - txToDel.realizedGain) : txToDel.amount);
            newPurchasePrice = round2((targetAsset.purchasePrice || 0) + costBasisRestored);
            newCurrentVal = targetAsset.currentUnitPrice && newTotalUnits > 0
              ? round2(newTotalUnits * targetAsset.currentUnitPrice)
              : round2(targetAsset.currentValue + txToDel.amount);
          } else {
            // Deleting a purchase: remove units and subtract amount
            newTotalUnits = Math.max(0, newTotalUnits - unitsDiff);
            newCurrentVal = targetAsset.currentUnitPrice && newTotalUnits > 0
              ? round2(newTotalUnits * targetAsset.currentUnitPrice)
              : Math.max(0, round2(targetAsset.currentValue - txToDel.amount));
            newPurchasePrice = Math.max(0, round2((targetAsset.purchasePrice || 0) - txToDel.amount));
          }

          const updatedAsset: Asset = {
            ...targetAsset,
            tranches: updatedTranches,
            totalUnits: newTotalUnits > 0 ? newTotalUnits : undefined,
            currentValue: newCurrentVal,
            purchasePrice: newPurchasePrice,
            updatedAt: new Date().toISOString(),
          };

          assetsRef.current = assetsRef.current.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
          setAssets(assetsRef.current);
          await saveEncryptedRecord('asset', updatedAsset, sessionKey);
        }
      }

      // If linked to a Liability, restore the debt balance
      if (txToDel.linkedLiabilityId) {
        const targetLiab =
          liabilitiesRef.current.find((l) => l.id === txToDel.linkedLiabilityId) ||
          liabilities.find((l) => l.id === txToDel.linkedLiabilityId);
        if (targetLiab) {
          const isLoanReceived =
            txToDel.type === 'income' ||
            (txToDel as any).subType === 'loan_received' ||
            (txToDel.tags && txToDel.tags.includes('loan-disbursement'));

          const updatedLiab: Liability = {
            ...targetLiab,
            outstandingBalance: isLoanReceived
              ? Math.max(0, round2(targetLiab.outstandingBalance - txToDel.amount))
              : round2(targetLiab.outstandingBalance + txToDel.amount),
            updatedAt: new Date().toISOString(),
          };

          liabilitiesRef.current = liabilitiesRef.current.map((l) => (l.id === updatedLiab.id ? updatedLiab : l));
          setLiabilities(liabilitiesRef.current);
          await saveEncryptedRecord('liability', updatedLiab, sessionKey);
        }
      }

      // If transaction had splits, reverse split assets and liabilities
      if (txToDel.splits && txToDel.splits.length > 0) {
        for (const sp of txToDel.splits) {
          if (sp.linkedAssetId && sp.amount > 0) {
            const targetAsset = assets.find((a) => a.id === sp.linkedAssetId);
            if (targetAsset && targetAsset.tranches) {
              const updatedTranches = targetAsset.tranches.filter(
                (t) => t.transactionId !== txToDel.id
              );
              const updatedAsset: Asset = {
                ...targetAsset,
                tranches: updatedTranches,
                currentValue: Math.max(0, round2(targetAsset.currentValue - sp.amount)),
                purchasePrice: Math.max(0, round2((targetAsset.purchasePrice || 0) - sp.amount)),
                updatedAt: new Date().toISOString(),
              };
              setAssets((prev) => prev.map((a) => (a.id === updatedAsset.id ? updatedAsset : a)));
              await saveEncryptedRecord('asset', updatedAsset, sessionKey);
            }
          }
          if (sp.linkedLiabilityId && sp.amount > 0) {
            const targetLiab = liabilities.find((l) => l.id === sp.linkedLiabilityId);
            if (targetLiab) {
              const updatedLiab: Liability = {
                ...targetLiab,
                outstandingBalance: round2(targetLiab.outstandingBalance + sp.amount),
                updatedAt: new Date().toISOString(),
              };
              setLiabilities((prev) => prev.map((l) => (l.id === updatedLiab.id ? updatedLiab : l)));
              await saveEncryptedRecord('liability', updatedLiab, sessionKey);
            }
          }
        }
      }
    }

    setTransactions((prev) => prev.filter((t) => t.id !== id));
    await deleteRecord(id);
    scheduleBroadcast();
  };

  const bulkAddTransactions = async (
    items: Array<Omit<Transaction, 'id' | 'vaultId' | 'updatedAt'>>
  ): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newTxs: Transaction[] = items.map((data) => ({
      ...data,
      amount: round2(Math.abs(Number(data.amount))),
      id: generateUUID(),
      vaultId: activeVault.id,
      updatedAt: new Date().toISOString(),
    }));

    transactionsRef.current = [...newTxs, ...transactionsRef.current].sort((a, b) => b.date.localeCompare(a.date));
    setTransactions(transactionsRef.current);

    // Update balances including transfers (strictly respecting account balanceAsOfDate baseline)
    const balanceDeltas: Record<string, number> = {};
    newTxs.forEach((tx) => {
      const sourceAcc = accountsRef.current.find((a) => a.id === tx.accountId);

      if (sourceAcc && isTxAfterBaseline(tx.date, sourceAcc.balanceAsOfDate)) {
        if (tx.type === 'expense') {
          balanceDeltas[tx.accountId] = (balanceDeltas[tx.accountId] || 0) - tx.amount;
        } else if (tx.type === 'income') {
          balanceDeltas[tx.accountId] = (balanceDeltas[tx.accountId] || 0) + tx.amount;
        } else if (tx.type === 'transfer') {
          balanceDeltas[tx.accountId] = (balanceDeltas[tx.accountId] || 0) - tx.amount;
        }
      }

      if (tx.type === 'transfer' && tx.toAccountId) {
        const destAcc = accountsRef.current.find((a) => a.id === tx.toAccountId);
        if (destAcc && isTxAfterBaseline(tx.date, destAcc.balanceAsOfDate)) {
          balanceDeltas[tx.toAccountId] = (balanceDeltas[tx.toAccountId] || 0) + tx.amount;
        }
      }
    });

    const changedAccIds = Object.keys(balanceDeltas);
    if (changedAccIds.length > 0) {
      accountsRef.current = accountsRef.current.map((acc) => {
        if (balanceDeltas[acc.id]) {
          const updated = {
            ...acc,
            balance: round2(acc.balance + balanceDeltas[acc.id]),
            updatedAt: new Date().toISOString(),
          };
          saveEncryptedRecord('account', updated, sessionKey);
          return updated;
        }
        return acc;
      });
      setAccounts(accountsRef.current);
    }

    await bulkSaveEncryptedRecords('transaction', newTxs, sessionKey);
  };

  const undoImport = async (importBatchId: string): Promise<number> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const batchTxs = transactionsRef.current.filter((t) => t.importBatchId === importBatchId);
    const batchPeople = peopleLedgerRef.current.filter(
      (p) =>
        p.importBatchId === importBatchId ||
        (batchTxs.length === 0 && (p.notes?.includes('Imported from statement:') || p.notes?.includes('Settled on import:')))
    );
    const batchAssets = assetsRef.current.filter((a) => a.importBatchId === importBatchId);
    const batchLiabilities = liabilitiesRef.current.filter((l) => l.importBatchId === importBatchId);

    if (batchTxs.length === 0 && batchPeople.length === 0 && batchAssets.length === 0 && batchLiabilities.length === 0) return 0;

    // Calculate reverse balance deltas from transactions (strictly if after baseline)
    const balanceDeltas: Record<string, number> = {};
    for (const tx of batchTxs) {
      const amt = tx.amount;
      const sourceAcc = accountsRef.current.find((a) => a.id === tx.accountId);
      if (sourceAcc && isTxAfterBaseline(tx.date, sourceAcc.balanceAsOfDate)) {
        if (tx.type === 'expense') {
          balanceDeltas[tx.accountId] = (balanceDeltas[tx.accountId] || 0) + amt;
        } else if (tx.type === 'income') {
          balanceDeltas[tx.accountId] = (balanceDeltas[tx.accountId] || 0) - amt;
        } else if (tx.type === 'transfer') {
          balanceDeltas[tx.accountId] = (balanceDeltas[tx.accountId] || 0) + amt;
        }
      }
      if (tx.type === 'transfer' && tx.toAccountId) {
        const destAcc = accountsRef.current.find((a) => a.id === tx.toAccountId);
        if (destAcc && isTxAfterBaseline(tx.date, destAcc.balanceAsOfDate)) {
          balanceDeltas[tx.toAccountId] = (balanceDeltas[tx.toAccountId] || 0) - amt;
        }
      }

      // Revert any linked asset tranches
      if (tx.linkedAssetId) {
        const asset = assetsRef.current.find((a) => a.id === tx.linkedAssetId);
        if (asset && asset.tranches) {
          const isSale =
            tx.type === 'income' ||
            (tx as any).subType === 'asset_sale' ||
            (tx.tags && tx.tags.includes('asset-sale'));
          const trancheToRemove = asset.tranches.find(
            (tr) => tr.transactionId === tx.id || tr.id === tx.trancheId
          );
          const updatedTranches = asset.tranches.filter(
            (tr) => tr.transactionId !== tx.id && tr.id !== tx.trancheId
          );
          const unitsDiff = trancheToRemove?.units || 0;

          let newTotalUnits = asset.totalUnits || 0;
          let newCurrentVal = asset.currentValue;
          let newPurchasePrice = asset.purchasePrice || 0;

          if (isSale) {
            newTotalUnits = newTotalUnits + unitsDiff;
            newCurrentVal = round2(asset.currentValue + tx.amount);
            newPurchasePrice = round2((asset.purchasePrice || 0) + tx.amount);
          } else {
            newTotalUnits = Math.max(0, newTotalUnits - unitsDiff);
            newCurrentVal = Math.max(0, round2(asset.currentValue - tx.amount));
            newPurchasePrice = Math.max(0, round2((asset.purchasePrice || 0) - tx.amount));
          }

          if (asset.currentUnitPrice && newTotalUnits > 0) {
            newCurrentVal = round2(newTotalUnits * asset.currentUnitPrice);
          }

          const updatedAsset: Asset = {
            ...asset,
            tranches: updatedTranches,
            totalUnits: newTotalUnits > 0 ? newTotalUnits : undefined,
            currentValue: newCurrentVal,
            purchasePrice: newPurchasePrice,
            updatedAt: new Date().toISOString(),
          };
          assetsRef.current = assetsRef.current.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
          setAssets(assetsRef.current);
          await saveEncryptedRecord('asset', updatedAsset, sessionKey);
        }
      }

      // Revert any linked liability changes (payments or loan disbursements)
      if (tx.linkedLiabilityId) {
        const liab = liabilitiesRef.current.find((l) => l.id === tx.linkedLiabilityId);
        if (liab) {
          const isLoanReceived =
            tx.type === 'income' ||
            (tx as any).subType === 'loan_received' ||
            (tx.tags && tx.tags.includes('loan-disbursement'));

          const updatedBalance = isLoanReceived
            ? Math.max(0, round2(liab.outstandingBalance - tx.amount))
            : round2(liab.outstandingBalance + tx.amount);

          const updatedLiab: Liability = {
            ...liab,
            outstandingBalance: updatedBalance,
            updatedAt: new Date().toISOString(),
          };
          liabilitiesRef.current = liabilitiesRef.current.map((l) => (l.id === updatedLiab.id ? updatedLiab : l));
          setLiabilities(liabilitiesRef.current);
          await saveEncryptedRecord('liability', updatedLiab, sessionKey);
        }
      }
    }

    // Calculate reverse balance deltas from people entries (strictly if after baseline)
    for (const p of batchPeople) {
      if (p.accountId) {
        const acc = accountsRef.current.find((a) => a.id === p.accountId);
        if (acc && isTxAfterBaseline(p.date, acc.balanceAsOfDate)) {
          const revDelta = p.type === 'lent' ? p.amount : -p.amount;
          balanceDeltas[p.accountId] = (balanceDeltas[p.accountId] || 0) + revDelta;
        }
      }
      (p.settlements || []).forEach((s) => {
        if (s.accountId) {
          const acc = accountsRef.current.find((a) => a.id === s.accountId);
          if (acc && isTxAfterBaseline(s.date, acc.balanceAsOfDate)) {
            const sRevDelta = p.type === 'lent' ? -s.amount : s.amount;
            balanceDeltas[s.accountId] = (balanceDeltas[s.accountId] || 0) + sRevDelta;
          }
        }
      });
    }

    // Also check any other people entries that received settlements from this batch
    for (const p of peopleLedgerRef.current) {
      if (batchPeople.some((bp) => bp.id === p.id)) continue;
      const matchingSettles = (p.settlements || []).filter(
        (s) => s.importBatchId === importBatchId
      );
      if (matchingSettles.length > 0) {
        for (const s of matchingSettles) {
          if (s.accountId) {
            const acc = accountsRef.current.find((a) => a.id === s.accountId);
            if (acc && isTxAfterBaseline(s.date, acc.balanceAsOfDate)) {
              const sRevDelta = p.type === 'lent' ? -s.amount : s.amount;
              balanceDeltas[s.accountId] = (balanceDeltas[s.accountId] || 0) + sRevDelta;
            }
          }
        }
        const remainingSettles = p.settlements.filter((s) => s.importBatchId !== importBatchId);
        const totalSettled = round2(remainingSettles.reduce((sum, s) => sum + s.amount, 0));
        let newStatus: PeopleLedgerEntry['status'] = 'open';
        if (totalSettled >= p.amount) newStatus = 'closed';
        else if (totalSettled > 0) newStatus = 'partially_settled';

        const updatedP: PeopleLedgerEntry = {
          ...p,
          settlements: remainingSettles,
          status: newStatus,
          updatedAt: new Date().toISOString(),
        };
        peopleLedgerRef.current = peopleLedgerRef.current.map((x) => (x.id === p.id ? updatedP : x));
        await saveEncryptedRecord('people', updatedP, sessionKey);
      }
    }

    // Apply combined account balance reversions
    const changedAccIds = Object.keys(balanceDeltas);
    if (changedAccIds.length > 0) {
      accountsRef.current = accountsRef.current.map((acc) => {
        if (balanceDeltas[acc.id]) {
          const updated = {
            ...acc,
            balance: round2(acc.balance + balanceDeltas[acc.id]),
            updatedAt: new Date().toISOString(),
          };
          saveEncryptedRecord('account', updated, sessionKey);
          return updated;
        }
        return acc;
      });
      setAccounts(accountsRef.current);
    }

    // Delete batch transactions
    if (batchTxs.length > 0) {
      const batchTxIds = new Set(batchTxs.map((t) => t.id));
      transactionsRef.current = transactionsRef.current.filter((t) => !batchTxIds.has(t.id));
      setTransactions(transactionsRef.current);
      for (const id of batchTxIds) {
        await deleteRecord(id);
      }
    }

    // Delete batch people entries
    if (batchPeople.length > 0) {
      const batchPeopleIds = new Set(batchPeople.map((p) => p.id));
      peopleLedgerRef.current = peopleLedgerRef.current.filter((p) => !batchPeopleIds.has(p.id));
      setPeopleLedger(peopleLedgerRef.current);
      for (const id of batchPeopleIds) {
        await deleteRecord(id);
      }
    }

    // Delete batch assets (if created from this batch and has no other manual transactions)
    if (batchAssets.length > 0) {
      const assetIds = new Set(batchAssets.map((a) => a.id));
      assetsRef.current = assetsRef.current.filter((a) => !assetIds.has(a.id));
      setAssets(assetsRef.current);
      for (const id of assetIds) {
        await deleteRecord(id);
      }
    }

    // Delete batch liabilities (if created from this batch)
    if (batchLiabilities.length > 0) {
      const liabIds = new Set(batchLiabilities.map((l) => l.id));
      liabilitiesRef.current = liabilitiesRef.current.filter((l) => !liabIds.has(l.id));
      setLiabilities(liabilitiesRef.current);
      for (const id of liabIds) {
        await deleteRecord(id);
      }
    }

    return batchTxs.length + batchPeople.length;
  };

  // Category Operations
  const addCategory = async (data: Omit<Category, 'id' | 'vaultId' | 'updatedAt'>): Promise<Category> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newCat: Category = {
      ...data,
      id: generateUUID(),
      vaultId: activeVault.id,
      updatedAt: new Date().toISOString(),
    };
    setCategories((prev) => [...prev, newCat]);
    await saveEncryptedRecord('category', newCat, sessionKey);
    return newCat;
  };

  const updateCategory = async (cat: Category): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const updated = { ...cat, updatedAt: new Date().toISOString() };
    setCategories((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    await saveEncryptedRecord('category', updated, sessionKey);
  };

  const deleteCategory = async (id: string): Promise<void> => {
    const toDelete = categories.filter((c) => c.id === id || c.parentId === id);
    setCategories((prev) => prev.filter((c) => c.id !== id && c.parentId !== id));
    for (const c of toDelete) {
      await deleteRecord(c.id);
    }
  };

  const resetCategoriesToDefault = async (): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    for (const c of categories) {
      await deleteRecord(c.id);
    }
    const freshCats = generateStarterCategories(activeVault.id);
    await bulkSaveEncryptedRecords('category', freshCats, sessionKey);
    setCategories(freshCats);
  };

  // People Ledger Operations
  const addPeopleEntry = async (
    data: Omit<PeopleLedgerEntry, 'id' | 'vaultId' | 'updatedAt' | 'settlements' | 'status'>
  ): Promise<PeopleLedgerEntry> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const validAmount = round2(Math.abs(Number(data.amount || 0)));
    const newEntry: PeopleLedgerEntry = {
      ...data,
      amount: validAmount,
      id: generateUUID(),
      vaultId: activeVault.id,
      settlements: [],
      status: validAmount === 0 ? 'closed' : 'open',
      updatedAt: new Date().toISOString(),
    };

    peopleLedgerRef.current = [newEntry, ...peopleLedgerRef.current];
    setPeopleLedger(peopleLedgerRef.current);
    await saveEncryptedRecord('people', newEntry, sessionKey);

    // If an account is linked to this debt / loan, adjust account balance (strictly after baseline opening date)
    if (data.accountId) {
      const acc = accountsRef.current.find((a) => a.id === data.accountId);
      if (acc && isTxAfterBaseline(data.date, acc.balanceAsOfDate)) {
        const delta = data.type === 'lent' ? -validAmount : validAmount;
        const updatedAcc = { ...acc, balance: round2(acc.balance + delta), updatedAt: new Date().toISOString() };
        accountsRef.current = accountsRef.current.map((a) => (a.id === updatedAcc.id ? updatedAcc : a));
        setAccounts(accountsRef.current);
        await saveEncryptedRecord('account', updatedAcc, sessionKey);
      }
    }

    return newEntry;
  };

  const updatePeopleEntry = async (entry: PeopleLedgerEntry): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const oldEntry = peopleLedgerRef.current.find((p) => p.id === entry.id);
    const validAmount = round2(Math.abs(Number(entry.amount)));

    // Recalculate status based on settlements and updated principal
    const totalSettled = round2((entry.settlements || []).reduce((sum, s) => sum + s.amount, 0));
    let newStatus: PeopleLedgerEntry['status'] = 'open';
    if (validAmount === 0 || totalSettled >= validAmount) {
      newStatus = 'closed';
    } else if (totalSettled > 0) {
      newStatus = 'partially_settled';
    }

    // Reconcile linked account balances if account, amount, or type changed
    const balanceDeltas: Record<string, number> = {};

    // 1. Reverse old entry's financial delta if linked to an account
    if (oldEntry && oldEntry.accountId) {
      const oldAcc = accountsRef.current.find((a) => a.id === oldEntry.accountId);
      if (oldAcc && isTxAfterBaseline(oldEntry.date, oldAcc.balanceAsOfDate)) {
        const revDelta = oldEntry.type === 'lent' ? oldEntry.amount : -oldEntry.amount;
        balanceDeltas[oldEntry.accountId] = (balanceDeltas[oldEntry.accountId] || 0) + revDelta;
      }
    }

    // 2. Apply new entry's financial delta
    if (entry.accountId) {
      const newAcc = accountsRef.current.find((a) => a.id === entry.accountId);
      if (newAcc && isTxAfterBaseline(entry.date, newAcc.balanceAsOfDate)) {
        const newDelta = entry.type === 'lent' ? -validAmount : validAmount;
        balanceDeltas[entry.accountId] = (balanceDeltas[entry.accountId] || 0) + newDelta;
      }
    }

    // Apply account updates if any delta is non-zero
    let accountsChanged = false;
    for (const [accId, delta] of Object.entries(balanceDeltas)) {
      if (Math.abs(delta) > 0.0001) {
        const acc = accountsRef.current.find((a) => a.id === accId);
        if (acc) {
          const updatedAcc = { ...acc, balance: round2(acc.balance + delta), updatedAt: new Date().toISOString() };
          accountsRef.current = accountsRef.current.map((a) => (a.id === updatedAcc.id ? updatedAcc : a));
          await saveEncryptedRecord('account', updatedAcc, sessionKey);
          accountsChanged = true;
        }
      }
    }
    if (accountsChanged) {
      setAccounts(accountsRef.current);
    }

    const updated: PeopleLedgerEntry = {
      ...entry,
      amount: validAmount,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };
    peopleLedgerRef.current = peopleLedgerRef.current.map((p) => (p.id === updated.id ? updated : p));
    setPeopleLedger(peopleLedgerRef.current);
    await saveEncryptedRecord('people', updated, sessionKey);
  };

  const updateContactProfile = async (
    oldName: string,
    newDetails: { name: string; phone?: string; notes?: string }
  ): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const trimmedOld = oldName.trim().toLowerCase();
    const trimmedNew = newDetails.name.trim();

    const affected = peopleLedgerRef.current.filter(
      (e) => e.contactName.trim().toLowerCase() === trimmedOld
    );

    if (affected.length === 0) {
      // Create a directory profile if no entries exist
      await addPeopleEntry({
        contactName: trimmedNew,
        contactPhone: newDetails.phone?.trim() || undefined,
        notes: newDetails.notes?.trim() || undefined,
        amount: 0,
        type: 'holding',
        currency: activeVault.currency || 'INR',
        date: new Date().toISOString().split('T')[0],
      });
      return;
    }

    const updated = peopleLedgerRef.current.map((e) => {
      if (e.contactName.trim().toLowerCase() === trimmedOld) {
        return {
          ...e,
          contactName: trimmedNew,
          contactPhone: newDetails.phone !== undefined ? newDetails.phone.trim() || undefined : e.contactPhone,
          notes: newDetails.notes !== undefined ? newDetails.notes.trim() || undefined : e.notes,
          updatedAt: new Date().toISOString(),
        };
      }
      return e;
    });

    peopleLedgerRef.current = updated;
    setPeopleLedger(updated);

    for (const entry of updated) {
      if (entry.contactName.trim().toLowerCase() === trimmedNew.toLowerCase()) {
        await saveEncryptedRecord('people', entry, sessionKey);
      }
    }
  };

  const addSettlement = async (entryId: string, settlement: Omit<SettlementRecord, 'id'>): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const target = peopleLedgerRef.current.find((p) => p.id === entryId);
    if (!target) return;

    const validSettlementAmt = round2(Math.abs(Number(settlement.amount)));
    if (validSettlementAmt <= 0) return;

    const targetSettled = round2((target.settlements || []).reduce((sum, s) => sum + s.amount, 0));
    const targetNeeded = Math.max(0, round2(target.amount - targetSettled));

    const targetAssign = Math.min(targetNeeded, validSettlementAmt);
    let remainder = round2(validSettlementAmt - targetAssign);

    const modifiedEntries: PeopleLedgerEntry[] = [];

    // 1. Update target entry
    const targetNewSettlements = [...(target.settlements || [])];
    const applyToTarget = targetAssign > 0 ? targetAssign : (remainder === validSettlementAmt ? validSettlementAmt : 0);
    if (applyToTarget > 0) {
      targetNewSettlements.push({
        ...settlement,
        amount: applyToTarget,
        id: generateUUID(),
      });
      if (targetAssign === 0) {
        remainder = 0;
      }
    }

    const newTargetTotal = round2(targetNewSettlements.reduce((sum, s) => sum + s.amount, 0));
    const updatedTarget: PeopleLedgerEntry = {
      ...target,
      settlements: targetNewSettlements,
      status: newTargetTotal >= target.amount ? 'closed' : newTargetTotal > 0 ? 'partially_settled' : 'open',
      updatedAt: new Date().toISOString(),
    };
    modifiedEntries.push(updatedTarget);

    // 2. If remainder > 0, cascade FIFO to other open entries for same contact & type
    if (remainder > 0) {
      const cNameLower = target.contactName.trim().toLowerCase();
      const otherOpenEntries = peopleLedgerRef.current
        .filter(
          (p) =>
            p.id !== target.id &&
            p.contactName.trim().toLowerCase() === cNameLower &&
            p.type === target.type &&
            p.status !== 'closed'
        )
        .sort((a, b) => a.date.localeCompare(b.date)); // FIFO

      for (const other of otherOpenEntries) {
        if (remainder <= 0) break;
        const otherSettled = round2((other.settlements || []).reduce((sum, s) => sum + s.amount, 0));
        const otherNeeded = Math.max(0, round2(other.amount - otherSettled));
        if (otherNeeded <= 0) continue;

        const otherAssign = Math.min(otherNeeded, remainder);
        const otherNewSettlements = [
          ...(other.settlements || []),
          {
            ...settlement,
            amount: otherAssign,
            id: generateUUID(),
            note: settlement.note ? `${settlement.note} (Cascaded)` : `Cascaded settlement`,
          },
        ];
        remainder = round2(remainder - otherAssign);
        const newOtherTotal = round2(otherNewSettlements.reduce((sum, s) => sum + s.amount, 0));
        modifiedEntries.push({
          ...other,
          settlements: otherNewSettlements,
          status: newOtherTotal >= other.amount ? 'closed' : newOtherTotal > 0 ? 'partially_settled' : 'open',
          updatedAt: new Date().toISOString(),
        });
      }

      // If there is still an excess remainder, add it to the last modified entry
      if (remainder > 0 && modifiedEntries.length > 0) {
        const lastEntry = modifiedEntries[modifiedEntries.length - 1];
        const lastS = lastEntry.settlements[lastEntry.settlements.length - 1];
        if (lastS) {
          lastS.amount = round2(lastS.amount + remainder);
        }
      }
    }

    // Update peopleLedgerRef and state
    const modifiedMap = new Map(modifiedEntries.map((e) => [e.id, e]));
    peopleLedgerRef.current = peopleLedgerRef.current.map((p) => modifiedMap.get(p.id) || p);
    setPeopleLedger(peopleLedgerRef.current);

    // Save modified entries
    for (const entry of modifiedEntries) {
      await saveEncryptedRecord('people', entry, sessionKey);
    }

    // Adjust account balance ONCE for the FULL settlement amount
    if (settlement.accountId) {
      const acc = accountsRef.current.find((a) => a.id === settlement.accountId);
      if (acc && isTxAfterBaseline(settlement.date, acc.balanceAsOfDate)) {
        const delta = target.type === 'lent' ? validSettlementAmt : -validSettlementAmt;
        const updatedAcc = { ...acc, balance: round2(acc.balance + delta), updatedAt: new Date().toISOString() };
        accountsRef.current = accountsRef.current.map((a) => (a.id === updatedAcc.id ? updatedAcc : a));
        setAccounts(accountsRef.current);
        await saveEncryptedRecord('account', updatedAcc, sessionKey);
      }
    }
  };

  const updateSettlement = async (
    entryId: string,
    settlementId: string,
    updates: { amount: number; date: string; accountId?: string; note?: string }
  ): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const target = peopleLedgerRef.current.find((p) => p.id === entryId);
    if (!target) return;

    const oldSettlement = (target.settlements || []).find((s) => s.id === settlementId);
    if (!oldSettlement) return;

    const validAmount = round2(Math.abs(Number(updates.amount)));
    const balanceDeltas: Record<string, number> = {};

    // 1. Reverse old settlement effect from old account
    if (oldSettlement.accountId) {
      const oldAcc = accountsRef.current.find((a) => a.id === oldSettlement.accountId);
      if (oldAcc && isTxAfterBaseline(oldSettlement.date, oldAcc.balanceAsOfDate)) {
        const revDelta = target.type === 'lent' ? -oldSettlement.amount : oldSettlement.amount;
        balanceDeltas[oldSettlement.accountId] = (balanceDeltas[oldSettlement.accountId] || 0) + revDelta;
      }
    }

    // 2. Apply new settlement effect on new account
    if (updates.accountId) {
      const newAcc = accountsRef.current.find((a) => a.id === updates.accountId);
      if (newAcc && isTxAfterBaseline(updates.date, newAcc.balanceAsOfDate)) {
        const newDelta = target.type === 'lent' ? validAmount : -validAmount;
        balanceDeltas[updates.accountId] = (balanceDeltas[updates.accountId] || 0) + newDelta;
      }
    }

    // Apply account updates if any delta is non-zero
    let accountsChanged = false;
    for (const [accId, delta] of Object.entries(balanceDeltas)) {
      if (Math.abs(delta) > 0.0001) {
        const acc = accountsRef.current.find((a) => a.id === accId);
        if (acc) {
          const updatedAcc = { ...acc, balance: round2(acc.balance + delta), updatedAt: new Date().toISOString() };
          accountsRef.current = accountsRef.current.map((a) => (a.id === updatedAcc.id ? updatedAcc : a));
          await saveEncryptedRecord('account', updatedAcc, sessionKey);
          accountsChanged = true;
        }
      }
    }
    if (accountsChanged) {
      setAccounts(accountsRef.current);
    }

    // 3. Update settlement in target entry and recalculate status
    const updatedSettlements = (target.settlements || []).map((s) =>
      s.id === settlementId
        ? {
            ...s,
            amount: validAmount,
            date: updates.date,
            accountId: updates.accountId || undefined,
            note: updates.note !== undefined ? updates.note.trim() || undefined : s.note,
          }
        : s
    );

    const totalSettled = round2(updatedSettlements.reduce((sum, s) => sum + s.amount, 0));
    let newStatus: PeopleLedgerEntry['status'] = 'open';
    if (target.amount === 0 || totalSettled >= target.amount) {
      newStatus = 'closed';
    } else if (totalSettled > 0) {
      newStatus = 'partially_settled';
    }

    const updatedTarget: PeopleLedgerEntry = {
      ...target,
      settlements: updatedSettlements,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };

    peopleLedgerRef.current = peopleLedgerRef.current.map((p) => (p.id === entryId ? updatedTarget : p));
    setPeopleLedger(peopleLedgerRef.current);
    await saveEncryptedRecord('people', updatedTarget, sessionKey);
  };

  const deleteSettlement = async (entryId: string, settlementId: string): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const target = peopleLedgerRef.current.find((p) => p.id === entryId);
    if (!target) return;

    const settlementToDelete = (target.settlements || []).find((s) => s.id === settlementId);
    if (!settlementToDelete) return;

    const remainingSettlements = (target.settlements || []).filter((s) => s.id !== settlementId);
    const totalSettled = round2(remainingSettlements.reduce((sum, s) => sum + s.amount, 0));

    let newStatus: PeopleLedgerEntry['status'] = 'open';
    if (totalSettled >= target.amount) {
      newStatus = 'closed';
    } else if (totalSettled > 0) {
      newStatus = 'partially_settled';
    }

    const updatedEntry: PeopleLedgerEntry = {
      ...target,
      settlements: remainingSettlements,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };

    peopleLedgerRef.current = peopleLedgerRef.current.map((p) => (p.id === entryId ? updatedEntry : p));
    setPeopleLedger(peopleLedgerRef.current);
    await saveEncryptedRecord('people', updatedEntry, sessionKey);

    // Reverse account balance if settlement had an account linked
    if (settlementToDelete.accountId) {
      const acc = accountsRef.current.find((a) => a.id === settlementToDelete.accountId);
      if (acc && isTxAfterBaseline(settlementToDelete.date, acc.balanceAsOfDate)) {
        const revDelta = target.type === 'lent' ? -settlementToDelete.amount : settlementToDelete.amount;
        const updatedAcc = { ...acc, balance: round2(acc.balance + revDelta), updatedAt: new Date().toISOString() };
        accountsRef.current = accountsRef.current.map((a) => (a.id === updatedAcc.id ? updatedAcc : a));
        setAccounts(accountsRef.current);
        await saveEncryptedRecord('account', updatedAcc, sessionKey);
      }
    }
  };

  const deletePeopleEntry = async (id: string): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const target = peopleLedgerRef.current.find((p) => p.id === id);

    if (target) {
      const balanceDeltas: Record<string, number> = {};

      // 1. Reverse initial principal if linked to an account (and after baseline)
      if (target.accountId) {
        const acc = accountsRef.current.find((a) => a.id === target.accountId);
        if (acc && isTxAfterBaseline(target.date, acc.balanceAsOfDate)) {
          const revDelta = target.type === 'lent' ? target.amount : -target.amount;
          balanceDeltas[target.accountId] = (balanceDeltas[target.accountId] || 0) + revDelta;
        }
      }

      // 2. Reverse each settlement (if after baseline)
      (target.settlements || []).forEach((s) => {
        if (s.accountId) {
          const acc = accountsRef.current.find((a) => a.id === s.accountId);
          if (acc && isTxAfterBaseline(s.date, acc.balanceAsOfDate)) {
            const sRevDelta = target.type === 'lent' ? -s.amount : s.amount;
            balanceDeltas[s.accountId] = (balanceDeltas[s.accountId] || 0) + sRevDelta;
          }
        }
      });

      // Apply deltas to accounts
      const changedIds = Object.keys(balanceDeltas).filter((aId) => Math.abs(balanceDeltas[aId]) > 0.0001);
      if (changedIds.length > 0) {
        accountsRef.current = accountsRef.current.map((acc) => {
          if (balanceDeltas[acc.id]) {
            const updatedAcc = {
              ...acc,
              balance: round2(acc.balance + balanceDeltas[acc.id]),
              updatedAt: new Date().toISOString(),
            };
            saveEncryptedRecord('account', updatedAcc, sessionKey);
            return updatedAcc;
          }
          return acc;
        });
        setAccounts(accountsRef.current);
      }
    }

    peopleLedgerRef.current = peopleLedgerRef.current.filter((p) => p.id !== id);
    setPeopleLedger(peopleLedgerRef.current);
    await deleteRecord(id);
  };

  // Budget & Goal Operations
  const addBudget = async (data: Omit<Budget, 'id' | 'vaultId' | 'updatedAt'>): Promise<Budget> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newBudget: Budget = {
      ...data,
      id: generateUUID(),
      vaultId: activeVault.id,
      updatedAt: new Date().toISOString(),
    };
    setBudgets((prev) => [...prev, newBudget]);
    await saveEncryptedRecord('budget', newBudget, sessionKey);
    return newBudget;
  };

  const updateBudget = async (budget: Budget): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const updated = { ...budget, updatedAt: new Date().toISOString() };
    setBudgets((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    await saveEncryptedRecord('budget', updated, sessionKey);
  };

  const deleteBudget = async (id: string): Promise<void> => {
    setBudgets((prev) => prev.filter((b) => b.id !== id));
    await deleteRecord(id);
  };

  const addGoal = async (data: Omit<SavingsGoal, 'id' | 'vaultId' | 'updatedAt'>): Promise<SavingsGoal> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newGoal: SavingsGoal = {
      ...data,
      id: generateUUID(),
      vaultId: activeVault.id,
      updatedAt: new Date().toISOString(),
    };
    setGoals((prev) => [...prev, newGoal]);
    await saveEncryptedRecord('goal', newGoal, sessionKey);
    return newGoal;
  };

  const updateGoal = async (goal: SavingsGoal): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const updated = { ...goal, updatedAt: new Date().toISOString() };
    setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    await saveEncryptedRecord('goal', updated, sessionKey);
  };

  const deleteGoal = async (id: string): Promise<void> => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
    await deleteRecord(id);
  };

  // Planned Expense Operations
  const addPlannedExpense = async (
    data: Omit<PlannedExpense, 'id' | 'vaultId' | 'updatedAt'>
  ): Promise<PlannedExpense> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newPlan: PlannedExpense = {
      ...data,
      id: generateUUID(),
      vaultId: activeVault.id,
      updatedAt: new Date().toISOString(),
    };
    setPlannedExpenses((prev) => [...prev, newPlan]);
    await saveEncryptedRecord('plan', newPlan, sessionKey);
    return newPlan;
  };

  const updatePlannedExpense = async (id: string, updates: Partial<PlannedExpense>): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const existing = plannedExpenses.find((p) => p.id === id);
    if (!existing) return;
    const updated: PlannedExpense = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    setPlannedExpenses((prev) => prev.map((p) => (p.id === id ? updated : p)));
    await saveEncryptedRecord('plan', updated, sessionKey);
  };

  const deletePlannedExpense = async (id: string): Promise<void> => {
    setPlannedExpenses((prev) => prev.filter((p) => p.id !== id));
    await deleteRecord(id);
  };

  const markPlanPaid = async (
    planId: string,
    accountId: string,
    date: string,
    accrualMonth?: string
  ): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const plan = plannedExpenses.find((p) => p.id === planId);
    if (!plan) return;

    // 1. Record linked transaction in ledger (EMI -> reduces loan, SIP -> adds asset tranche, Bill -> expense)
    if (plan.linkedPeopleEntryId) {
      await addSettlement(plan.linkedPeopleEntryId, {
        date,
        amount: plan.amount,
        accountId,
        note: `Paid: ${plan.name}`,
      });
    } else if (plan.amount > 0) {
      const txPayload = buildDuePayTransaction(
        plan,
        accountId,
        date,
        activeVault.currency || 'INR',
        accrualMonth
      );
      await addTransaction(txPayload);
    }

    // 2. Advance recurrence or mark paid
    if (plan.recurrence === 'monthly' || plan.recurrence === 'yearly') {
      const nextDue = advanceDueDate(plan.dueDate, plan.recurrence);
      await updatePlannedExpense(planId, { dueDate: nextDue, paidDate: date });
    } else {
      await updatePlannedExpense(planId, { status: 'paid', paidDate: date });
    }
  };

  // Asset & Liability Operations
  const addAsset = async (
    data: Omit<Asset, 'id' | 'vaultId' | 'updatedAt' | 'valuationHistory'>
  ): Promise<Asset> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newAsset: Asset = {
      ...data,
      id: generateUUID(),
      vaultId: activeVault.id,
      valuationHistory: [
        {
          id: generateUUID(),
          date: data.purchaseDate || new Date().toISOString().split('T')[0],
          value: data.currentValue,
          note: 'Initial Valuation',
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    assetsRef.current = [...assetsRef.current, newAsset];
    setAssets(assetsRef.current);
    await saveEncryptedRecord('asset', newAsset, sessionKey);
    return newAsset;
  };

  const updateAsset = async (asset: Asset): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const updated = { ...asset, updatedAt: new Date().toISOString() };
    setAssets((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    await saveEncryptedRecord('asset', updated, sessionKey);
  };

  const addValuationLog = async (assetId: string, log: Omit<ValuationLog, 'id'>): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const asset = assets.find((a) => a.id === assetId);
    if (!asset) return;

    const newLog: ValuationLog = { ...log, id: generateUUID() };
    const updatedHistory = [...asset.valuationHistory, newLog].sort((a, b) => a.date.localeCompare(b.date));
    const updatedAsset: Asset = {
      ...asset,
      currentValue: log.value,
      valuationHistory: updatedHistory,
      updatedAt: new Date().toISOString(),
    };

    setAssets((prev) => prev.map((a) => (a.id === assetId ? updatedAsset : a)));
    await saveEncryptedRecord('asset', updatedAsset, sessionKey);
  };

  const deleteAsset = async (id: string): Promise<void> => {
    setAssets((prev) => prev.filter((a) => a.id !== id));
    await deleteRecord(id);
  };

  const addAssetTranche = async (assetId: string, trancheData: Omit<AssetTranche, 'id'>): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const asset = assets.find((a) => a.id === assetId);
    if (!asset) return;

    const validAmount = round2(Math.abs(Number(trancheData.amount)));
    const newTranche: AssetTranche = {
      ...trancheData,
      id: generateUUID(),
      amount: validAmount,
      units: trancheData.units ? Number(trancheData.units) : undefined,
      unitPrice: trancheData.unitPrice ? Number(trancheData.unitPrice) : undefined,
    };

    const updatedTranches = [...(asset.tranches || []), newTranche];
    const newTotalUnits = (asset.totalUnits || 0) + (newTranche.units || 0);
    let newCurrentVal = round2(asset.currentValue + newTranche.amount);
    if (asset.currentUnitPrice && newTotalUnits > 0) {
      newCurrentVal = round2(newTotalUnits * asset.currentUnitPrice);
    }

    const updatedAsset: Asset = {
      ...asset,
      tranches: updatedTranches,
      totalUnits: newTotalUnits > 0 ? newTotalUnits : undefined,
      currentValue: newCurrentVal,
      purchasePrice: round2((asset.purchasePrice || 0) + newTranche.amount),
      updatedAt: new Date().toISOString(),
    };

    setAssets((prev) => prev.map((a) => (a.id === assetId ? updatedAsset : a)));
    await saveEncryptedRecord('asset', updatedAsset, sessionKey);
  };

  const deleteAssetTranche = async (assetId: string, trancheId: string): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const asset = assets.find((a) => a.id === assetId);
    if (!asset || !asset.tranches) return;

    const targetTranche = asset.tranches.find((t) => t.id === trancheId);
    if (!targetTranche) return;

    const updatedTranches = asset.tranches.filter((t) => t.id !== trancheId);
    const isSell = targetTranche.type === 'sell';

    let newTotalUnits = asset.totalUnits || 0;
    let newPurchasePrice = asset.purchasePrice || 0;
    let newCurrentVal = asset.currentValue;

    if (isSell) {
      // Reverting a sale: restore redeemed units and cost basis back to asset
      const unitsRestored = targetTranche.units || 0;
      newTotalUnits = newTotalUnits + unitsRestored;
      const costBasisRestored = round2((targetTranche.amount || 0) - (targetTranche.realizedGain || 0));
      newPurchasePrice = round2(newPurchasePrice + costBasisRestored);
      newCurrentVal = asset.currentUnitPrice && newTotalUnits > 0
        ? round2(newTotalUnits * asset.currentUnitPrice)
        : round2(asset.currentValue + costBasisRestored);
    } else {
      // Reverting a purchase lot: subtract units and purchase price
      const unitsRemoved = targetTranche.units || 0;
      newTotalUnits = Math.max(0, newTotalUnits - unitsRemoved);
      newPurchasePrice = Math.max(0, round2(newPurchasePrice - targetTranche.amount));
      newCurrentVal = asset.currentUnitPrice && newTotalUnits > 0
        ? round2(newTotalUnits * asset.currentUnitPrice)
        : Math.max(0, round2(asset.currentValue - targetTranche.amount));
    }

    const updatedAsset: Asset = {
      ...asset,
      tranches: updatedTranches,
      totalUnits: newTotalUnits > 0 ? newTotalUnits : undefined,
      currentValue: newCurrentVal,
      purchasePrice: newPurchasePrice,
      updatedAt: new Date().toISOString(),
    };

    // If there is an associated transaction, delete it
    if (targetTranche.transactionId) {
      await deleteTransaction(targetTranche.transactionId);
    }

    setAssets((prev) => prev.map((a) => (a.id === assetId ? updatedAsset : a)));
    await saveEncryptedRecord('asset', updatedAsset, sessionKey);
  };

  const updateAssetUnitPrice = async (assetId: string, newUnitPrice: number): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const asset = assets.find((a) => a.id === assetId);
    if (!asset) return;

    const validPrice = round2(Math.abs(Number(newUnitPrice)));
    const newCurrentVal = asset.totalUnits && asset.totalUnits > 0
      ? round2(asset.totalUnits * validPrice)
      : asset.currentValue;

    const newLog: ValuationLog = {
      id: generateUUID(),
      date: new Date().toISOString().split('T')[0],
      value: newCurrentVal,
      note: `NAV / Market price updated to ${validPrice}`,
    };

    const updatedAsset: Asset = {
      ...asset,
      currentUnitPrice: validPrice,
      currentValue: newCurrentVal,
      valuationHistory: [...(asset.valuationHistory || []), newLog],
      updatedAt: new Date().toISOString(),
    };

    setAssets((prev) => prev.map((a) => (a.id === assetId ? updatedAsset : a)));
    await saveEncryptedRecord('asset', updatedAsset, sessionKey);
  };

  const sellAsset = async (
    assetId: string,
    params: {
      unitsSold: number;
      salePricePerUnit?: number;
      totalProceeds: number;
      accountId: string;
      date: string;
      note?: string;
    }
  ): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const targetAsset = assetsRef.current.find((a) => a.id === assetId);
    if (!targetAsset) throw new Error('Asset not found');

    const unitsSold = Number(params.unitsSold) || 0;
    const totalProceeds = round2(Math.abs(Number(params.totalProceeds)));
    const totalUnits = targetAsset.totalUnits || 0;
    const currentCostBasis = targetAsset.purchasePrice || targetAsset.currentValue;

    // Cost basis of sold units: proportional if units tracked, else proportional to value redeemed
    const costBasis = totalUnits > 0
      ? round2((unitsSold / totalUnits) * currentCostBasis)
      : targetAsset.currentValue > 0
        ? round2((totalProceeds / targetAsset.currentValue) * currentCostBasis)
        : totalProceeds;
    const realizedGain = round2(totalProceeds - costBasis);

    const remainingUnits = Math.max(0, totalUnits - unitsSold);
    const remainingCost = Math.max(0, round2(currentCostBasis - costBasis));

    let newCurrentVal = Math.max(0, round2(targetAsset.currentValue - totalProceeds));
    if (targetAsset.currentUnitPrice && remainingUnits > 0) {
      newCurrentVal = round2(remainingUnits * targetAsset.currentUnitPrice);
    } else if (remainingUnits === 0 && totalUnits > 0) {
      newCurrentVal = 0;
    }

    const sellTrancheId = generateUUID();
    const sellTranche: AssetTranche = {
      id: sellTrancheId,
      date: params.date,
      amount: totalProceeds,
      units: unitsSold > 0 ? unitsSold : undefined,
      unitPrice: params.salePricePerUnit,
      type: 'sell',
      realizedGain,
      note: params.note || (unitsSold > 0 ? `Redeemed ${unitsSold} units` : 'Asset Sale / Redemption'),
    };

    const updatedAsset: Asset = {
      ...targetAsset,
      totalUnits: remainingUnits > 0 ? remainingUnits : undefined,
      purchasePrice: remainingCost,
      currentValue: newCurrentVal,
      tranches: [...(targetAsset.tranches || []), sellTranche],
      updatedAt: new Date().toISOString(),
    };

    assetsRef.current = assetsRef.current.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
    setAssets(assetsRef.current);
    await saveEncryptedRecord('asset', updatedAsset, sessionKey);

    // Credit selected bank/cash account with sale proceeds
    await addTransaction({
      date: params.date,
      amount: totalProceeds,
      type: 'income',
      currency: targetAsset.currency || activeVault.currency || 'INR',
      accountId: params.accountId,
      note: `Asset Sale / Redemption: ${targetAsset.name}${params.note ? ` (${params.note})` : ''}`,
      linkedAssetId: targetAsset.id,
      trancheId: sellTrancheId,
      subType: 'asset_sale',
      realizedGain,
      units: unitsSold > 0 ? unitsSold : undefined,
      unitPrice: params.salePricePerUnit,
      tags: ['asset-sale', 'redemption'],
      isSaleTrancheHandled: true,
    } as any);
  };

  const recordDividend = async (
    assetId: string,
    params: {
      amount: number;
      accountId: string;
      date: string;
      note?: string;
    }
  ): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const targetAsset = assets.find((a) => a.id === assetId);
    if (!targetAsset) throw new Error('Asset not found');

    const divAmount = round2(Math.abs(Number(params.amount)));
    const updatedAsset: Asset = {
      ...targetAsset,
      totalDividends: round2((targetAsset.totalDividends || 0) + divAmount),
      updatedAt: new Date().toISOString(),
    };

    setAssets((prev) => prev.map((a) => (a.id === updatedAsset.id ? updatedAsset : a)));
    await saveEncryptedRecord('asset', updatedAsset, sessionKey);

    // Record pure income credited to user's chosen account
    await addTransaction({
      date: params.date,
      amount: divAmount,
      type: 'income',
      currency: targetAsset.currency || activeVault.currency || 'INR',
      accountId: params.accountId,
      note: `Dividend Inflow: ${targetAsset.name}${params.note ? ` (${params.note})` : ''}`,
      linkedAssetId: targetAsset.id,
      subType: 'regular',
      tags: ['dividend', 'investment-income'],
    } as any);
  };

  const addLiability = async (
    data: Omit<Liability, 'id' | 'vaultId' | 'updatedAt'>
  ): Promise<Liability> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newLiability: Liability = {
      ...data,
      id: generateUUID(),
      vaultId: activeVault.id,
      updatedAt: new Date().toISOString(),
    };
    setLiabilities((prev) => [...prev, newLiability]);
    await saveEncryptedRecord('liability', newLiability, sessionKey);
    return newLiability;
  };

  const updateLiability = async (liability: Liability): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const updated = { ...liability, updatedAt: new Date().toISOString() };
    setLiabilities((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    await saveEncryptedRecord('liability', updated, sessionKey);
  };

  const deleteLiability = async (id: string): Promise<void> => {
    setLiabilities((prev) => prev.filter((l) => l.id !== id));
    await deleteRecord(id);
  };

  // Document Operations
  const loadDocumentDataUrl = async (docId: string): Promise<string> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const memDoc = documentsRef.current.find((d) => d.id === docId);
    if (memDoc?.dataUrl) {
      return memDoc.dataUrl;
    }

    try {
      // 1. Try payload_${docId} first
      let row = await db.records.get(`payload_${docId}`);
      // 2. Fallback to docId if saved under legacy key
      if (!row) {
        row = await db.records.get(docId);
      }
      if (row) {
        if ((row.type as any) === 'doc_payload') {
          const payload = await decryptData<DocumentPayload>(row.iv, row.ciphertext, sessionKey);
          if (memDoc) memDoc.dataUrl = payload.dataUrl;
          return payload.dataUrl;
        } else if ((row.type as any) === 'document') {
          const fullDoc = await decryptData<DocumentRecord>(row.iv, row.ciphertext, sessionKey);
          if (fullDoc.dataUrl) {
            if (memDoc) memDoc.dataUrl = fullDoc.dataUrl;
            return fullDoc.dataUrl;
          }
        }
      }
    } catch (err) {
      console.error('Failed to load document data URL:', err);
    }
    return '';
  };

  const addDocument = async (
    data: Omit<DocumentRecord, 'id' | 'vaultId' | 'createdAt' | 'updatedAt'>,
    fileDataUrl?: string,
    options?: { isUncompressed?: boolean }
  ): Promise<DocumentRecord> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const docId = generateUUID();
    const now = new Date().toISOString();
    const actualDataUrl = fileDataUrl || data.dataUrl || '';

    // Auto-compute thumbnail for image if missing
    let thumbUrl = data.thumbnailUrl;
    if (!thumbUrl && actualDataUrl.startsWith('data:image/')) {
      try {
        thumbUrl = await generateThumbnail(actualDataUrl);
      } catch {
        thumbUrl = undefined;
      }
    }

    // Auto-assign folderId if missing based on linkedType
    let folderId = data.folderId;
    if (!folderId) {
      if (data.linkedType === 'transaction') folderId = 'receipts';
      else if (data.linkedType === 'asset') folderId = 'deeds';
      else if (data.linkedType === 'liability') folderId = 'loans';
      else if (data.linkedType === 'people') folderId = 'people';
      else if (data.linkedType === 'account') folderId = 'bank';
      else folderId = 'unfiled';
    }

    // Format links array
    const links: DocumentLink[] = data.links ? [...data.links] : [];
    if (links.length === 0 && data.linkedType && data.linkedType !== 'none' && data.linkedId) {
      links.push({
        entityType: data.linkedType,
        entityId: data.linkedId,
        linkedAt: now,
      });
    }

    // 1. Save doc_payload (the heavy dataUrl) with isolated payload_ prefix
    if (actualDataUrl) {
      const payload: DocumentPayload = {
        id: `payload_${docId}`,
        vaultId: activeVault.id,
        dataUrl: actualDataUrl,
        updatedAt: now,
      };
      await saveEncryptedRecord('doc_payload' as any, payload, sessionKey);
    }

    // 2. Save DocumentRecord metadata (ultra-light, low RAM!)
    const newDoc: DocumentRecord = {
      ...data,
      id: docId,
      vaultId: activeVault.id,
      folderId,
      thumbnailUrl: thumbUrl,
      isUncompressed: options?.isUncompressed ?? data.isUncompressed ?? false,
      links,
      dataUrl: actualDataUrl, // in-memory for instant preview
      createdAt: now,
      updatedAt: now,
    };

    documentsRef.current = [newDoc, ...documentsRef.current];
    setDocuments(documentsRef.current);

    // Encrypt metadata row without the heavy dataUrl to keep IndexedDB row tiny and unlock fast
    const metadataToSave: DocumentRecord = {
      ...newDoc,
      dataUrl: undefined,
    };
    await saveEncryptedRecord('document', metadataToSave, sessionKey);

    return newDoc;
  };

  const updateDocument = async (id: string, updates: Partial<DocumentRecord>): Promise<DocumentRecord> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const existing = documentsRef.current.find((d) => d.id === id);
    if (!existing) throw new Error('Document not found');

    const updatedDoc: DocumentRecord = {
      ...existing,
      ...updates,
      dataUrl: updates.dataUrl || existing.dataUrl,
      updatedAt: new Date().toISOString(),
    };

    if (updates.dataUrl) {
      const payload: DocumentPayload = {
        id: `payload_${id}`,
        vaultId: activeVault.id,
        dataUrl: updates.dataUrl,
        updatedAt: new Date().toISOString(),
      };
      await saveEncryptedRecord('doc_payload' as any, payload, sessionKey);
    }

    documentsRef.current = documentsRef.current.map((d) => (d.id === id ? updatedDoc : d));
    setDocuments(documentsRef.current);

    const metadataToSave: DocumentRecord = {
      ...updatedDoc,
      dataUrl: undefined,
    };
    await saveEncryptedRecord('document', metadataToSave, sessionKey);
    return updatedDoc;
  };

  const deleteDocument = async (id: string): Promise<void> => {
    documentsRef.current = documentsRef.current.filter((d) => d.id !== id);
    setDocuments(documentsRef.current);
    await deleteRecord(id);
    try {
      await deleteRecord(`payload_${id}`);
    } catch {}
  };

  const linkDocumentToEntity = async (
    docId: string,
    entityType: LinkedEntityType,
    entityId: string,
    entityName?: string
  ): Promise<void> => {
    const doc = documentsRef.current.find((d) => d.id === docId);
    if (!doc) return;

    const existingLinks = doc.links || [];
    const alreadyLinked = existingLinks.some((l) => l.entityType === entityType && l.entityId === entityId);
    if (alreadyLinked) return;

    const newLink: DocumentLink = {
      entityType,
      entityId,
      entityName,
      linkedAt: new Date().toISOString(),
    };

    const newLinks = [...existingLinks, newLink];
    const newLinkedType = doc.linkedType === 'none' ? entityType : doc.linkedType;
    const newLinkedId = !doc.linkedId ? entityId : doc.linkedId;

    await updateDocument(docId, {
      links: newLinks,
      linkedType: newLinkedType,
      linkedId: newLinkedId,
    });
  };

  const unlinkDocumentFromEntity = async (
    docId: string,
    entityType: LinkedEntityType,
    entityId: string
  ): Promise<void> => {
    const doc = documentsRef.current.find((d) => d.id === docId);
    if (!doc) return;

    const newLinks = (doc.links || []).filter((l) => !(l.entityType === entityType && l.entityId === entityId));
    let newLinkedType = doc.linkedType;
    let newLinkedId = doc.linkedId;

    if (doc.linkedType === entityType && doc.linkedId === entityId) {
      if (newLinks.length > 0) {
        newLinkedType = newLinks[0].entityType;
        newLinkedId = newLinks[0].entityId;
      } else {
        newLinkedType = 'none';
        newLinkedId = undefined;
      }
    }

    await updateDocument(docId, {
      links: newLinks,
      linkedType: newLinkedType,
      linkedId: newLinkedId,
    });
  };

  const addDocumentFolder = async (
    folder: Omit<DocumentFolder, 'id' | 'vaultId' | 'createdAt' | 'updatedAt'>
  ): Promise<DocumentFolder> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newFolder: DocumentFolder & { id: string; vaultId: string; updatedAt: string } = {
      ...folder,
      id: generateUUID(),
      vaultId: activeVault.id,
      isSystem: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    documentFoldersRef.current = [...documentFoldersRef.current, newFolder];
    setDocumentFolders(documentFoldersRef.current);
    await saveEncryptedRecord('doc_folder' as any, newFolder, sessionKey);
    return newFolder;
  };

  const updateDocumentFolder = async (
    id: string,
    updates: Partial<Omit<DocumentFolder, 'id' | 'vaultId' | 'createdAt'>>
  ): Promise<DocumentFolder> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const existing = documentFoldersRef.current.find((f) => f.id === id);
    if (!existing) throw new Error('Folder not found');
    const updated: DocumentFolder = {
      ...existing,
      ...updates,
      vaultId: existing.vaultId || activeVault.id,
      updatedAt: new Date().toISOString(),
    };
    documentFoldersRef.current = documentFoldersRef.current.map((f) => (f.id === id ? updated : f));
    setDocumentFolders(documentFoldersRef.current);
    await saveEncryptedRecord('doc_folder' as any, { ...updated, vaultId: updated.vaultId || activeVault.id }, sessionKey);
    return updated;
  };

  const deleteDocumentFolder = async (id: string): Promise<void> => {
    documentFoldersRef.current = documentFoldersRef.current.filter((f) => f.id !== id);
    setDocumentFolders(documentFoldersRef.current);
    await deleteRecord(id);
  };

  // Notes & Folders Operations
  const addNote = async (
    data: Omit<VaultNote, 'id' | 'vaultId' | 'createdAt' | 'updatedAt'>
  ): Promise<VaultNote> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newNote: VaultNote = {
      ...data,
      id: generateUUID(),
      vaultId: activeVault.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    notesRef.current = [newNote, ...notesRef.current];
    setNotes(notesRef.current);
    await saveEncryptedRecord('note', newNote, sessionKey);
    scheduleBroadcast();
    return newNote;
  };

  const updateNote = async (note: VaultNote): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const updated: VaultNote = {
      ...note,
      updatedAt: new Date().toISOString(),
    };
    notesRef.current = notesRef.current.map((n) => (n.id === updated.id ? updated : n));
    setNotes(notesRef.current);
    await saveEncryptedRecord('note', updated, sessionKey);
    scheduleBroadcast();
  };

  const deleteNote = async (id: string): Promise<void> => {
    notesRef.current = notesRef.current.filter((n) => n.id !== id);
    setNotes(notesRef.current);
    await deleteRecord(id);
    scheduleBroadcast();
  };

  const addFolder = async (
    data: Omit<NoteFolder, 'id' | 'vaultId' | 'updatedAt'>
  ): Promise<NoteFolder> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const newFolder: NoteFolder = {
      ...data,
      id: generateUUID(),
      vaultId: activeVault.id,
      updatedAt: new Date().toISOString(),
    };
    foldersRef.current = [...foldersRef.current, newFolder];
    setFolders(foldersRef.current);
    await saveEncryptedRecord('folder', newFolder, sessionKey);
    return newFolder;
  };

  const deleteFolder = async (id: string): Promise<void> => {
    foldersRef.current = foldersRef.current.filter((f) => f.id !== id);
    setFolders(foldersRef.current);
    await deleteRecord(id);
  };

  // Vault Settings Operations
  const updateVaultSettings = async (updatedSettings: Partial<VaultMeta>): Promise<void> => {
    if (!activeVault) return;
    const updated: VaultMeta = {
      ...activeVault,
      ...updatedSettings,
    };
    await db.vaults.put(updated);
    setActiveVaultMeta(updated);
    await refreshVaultList();
  };

  const loadDemoData = async (): Promise<void> => {
    if (!activeVault || !sessionKey) throw new Error('Vault is locked');
    const demo = generateDemoDataset(activeVault.id, activeVault.currency || 'INR');

    await bulkSaveEncryptedRecords('category', demo.categories, sessionKey);
    await bulkSaveEncryptedRecords('account', demo.accounts, sessionKey);
    await bulkSaveEncryptedRecords('transaction', demo.transactions, sessionKey);
    await bulkSaveEncryptedRecords('people', demo.peopleLedger, sessionKey);
    await bulkSaveEncryptedRecords('budget', demo.budgets, sessionKey);
    await bulkSaveEncryptedRecords('goal', demo.goals, sessionKey);
    await bulkSaveEncryptedRecords('asset', demo.assets, sessionKey);
    await bulkSaveEncryptedRecords('liability', demo.liabilities, sessionKey);
    await bulkSaveEncryptedRecords('plan', demo.plannedExpenses, sessionKey);

    await reloadVaultData();
  };

  const reloadVaultData = async (): Promise<void> => {
    await loadVaultData();
  };

  return (
    <VaultContext.Provider
      value={{
        activeVault,
        loadDemoData,
        reloadVaultData,
        accounts,
        transactions,
        categories,
        peopleLedger,
        budgets,
        goals,
        assets,
        liabilities,
        documents,
        plannedExpenses,
        notes,
        folders,
        isDecrypting,
        addAccount,
        updateAccount,
        deleteAccount,
        reconcileAccounts,
        getReconciliationPreview,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        bulkAddTransactions,
        undoImport,
        addCategory,
        updateCategory,
        deleteCategory,
        resetCategoriesToDefault,
        addPeopleEntry,
        updatePeopleEntry,
        updateContactProfile,
        addSettlement,
        updateSettlement,
        deleteSettlement,
        deletePeopleEntry,
        addBudget,
        updateBudget,
        deleteBudget,
        addGoal,
        updateGoal,
        deleteGoal,
        addPlannedExpense,
        updatePlannedExpense,
        deletePlannedExpense,
        markPlanPaid,
        addAsset,
        updateAsset,
        addValuationLog,
        deleteAsset,
        addAssetTranche,
        deleteAssetTranche,
        updateAssetUnitPrice,
        sellAsset,
        recordDividend,
        addLiability,
        updateLiability,
        deleteLiability,
        documentFolders,
        loadDocumentDataUrl,
        addDocument,
        updateDocument,
        deleteDocument,
        linkDocumentToEntity,
        unlinkDocumentFromEntity,
        addDocumentFolder,
        updateDocumentFolder,
        deleteDocumentFolder,
        addNote,
        updateNote,
        deleteNote,
        addFolder,
        deleteFolder,
        updateVaultSettings,
        needsMigrationRecovery,
        recoverVaultData,
        dismissMigrationRecovery,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
};

export function useVault() {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return context;
}
