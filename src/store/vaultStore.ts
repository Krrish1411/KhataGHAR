import { useSyncExternalStore } from 'react';
import type {
  Account,
  Transaction,
  Category,
  PeopleLedgerEntry,
  Budget,
  SavingsGoal,
  Asset,
  Liability,
  PlannedExpense,
  DocumentRecord,
  DocumentFolder,
  VaultNote,
  NoteFolder,
} from '../types';

export interface VaultSliceState {
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  peopleLedger: PeopleLedgerEntry[];
  budgets: Budget[];
  goals: SavingsGoal[];
  assets: Asset[];
  liabilities: Liability[];
  plannedExpenses: PlannedExpense[];
  documents: DocumentRecord[];
  documentFolders: DocumentFolder[];
  notes: VaultNote[];
  folders: NoteFolder[];
}

const INITIAL_STATE: VaultSliceState = {
  accounts: [],
  transactions: [],
  categories: [],
  peopleLedger: [],
  budgets: [],
  goals: [],
  assets: [],
  liabilities: [],
  plannedExpenses: [],
  documents: [],
  documentFolders: [],
  notes: [],
  folders: [],
};

let currentState: VaultSliceState = INITIAL_STATE;
const listeners = new Set<() => void>();

export const vaultStore = {
  getState(): VaultSliceState {
    return currentState;
  },
  setState(partial: Partial<VaultSliceState> | ((prev: VaultSliceState) => Partial<VaultSliceState>)): void {
    const nextPartial = typeof partial === 'function' ? partial(currentState) : partial;
    currentState = { ...currentState, ...nextPartial };
    listeners.forEach((l) => l());
  },
  reset(): void {
    currentState = INITIAL_STATE;
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useVaultSlice<T>(selector: (state: VaultSliceState) => T): T {
  return useSyncExternalStore(
    vaultStore.subscribe,
    () => selector(vaultStore.getState()),
    () => selector(INITIAL_STATE)
  );
}
