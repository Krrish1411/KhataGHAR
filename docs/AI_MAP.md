# KhataGHAR — AI Codebase Map (Token-Efficient Index)

Read this file first before scanning `src/` so you only open the exact module you need.

## 1. Pure Domain Logic (`src/domain/` — zero React/DB)
- `src/domain/moneyEngine.ts` — Single source of truth for Net Worth, Spendable (`spendableBreakdown`), monthly cashflow, savings rate, DTI, and 8-month historical Net Worth.
- `src/domain/ledger.ts` — Pure state transitions (`applyAddTransaction`, `applyDeleteTransaction`, `applyAddSettlementWithTx`).
- `src/domain/dues.ts` — Unified Due engine (`syncDerivedDues`, `buildDuePayTransaction`, `advanceDueDate`) linking EMIs, SIPs, Document Expiry, and IOUs.
- `src/domain/fx.ts` — `convertToBase` & `round2` currency helpers.
- `src/domain/validators.ts` — Safe-delete dependency checks (`getAccountDependencies`, `getCategoryDependencies`).
- `src/domain/__tests__/` — Vitest unit & `fake-indexeddb` persistence tests.

## 2. State, Auth & Persistence (`src/store/`, `src/context/`)
- `src/config/features.ts` — Feature flags (`P2P_SYNC_ENABLED`).
- `src/store/vaultStore.ts` — External `useSyncExternalStore` slice store.
- `src/store/persistence.ts` — Serialized encrypted `bulkPut` / `bulkDelete` DB transaction queue.
- `src/context/AuthContext.tsx` — Unlock/lock, auto-lock timers, opaque encrypted decoy auth.
- `src/context/ThemeContext.tsx` — Curated Calm Money themes (`pine`, `neel`, `gulal` × light/dark).
- `src/context/VaultContext.tsx` — Vault CRUD & compatibility shim.

## 3. Shared UI Primitives (`src/ui/`, `src/components/common/`)
- `src/ui/ErrorBoundary.tsx` — Route-level crash recovery card.
- `src/index.css` & `tailwind.config.js` — Calm Money design tokens & motion rules.
