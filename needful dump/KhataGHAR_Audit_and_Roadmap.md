# KhataGHAR — Full Code, Feature & Interconnectivity Audit
**Repo:** `github.com/Krrish1411/KhataGHAR` · v1.0.0 · ~61,800 lines of TS/TSX · 156 source files · 16 views
**Audited:** 11 Dec 2026 · Method: full source clone + static analysis of every service, context, view and component

---

## 0. Executive Summary

**Verdict: You have built something genuinely impressive — and genuinely risky.** The feature ambition (double-entry-style linking, SIP tranche merging, duress vault, reconciliation, P2P sync, health score, merged family vaults) is beyond most commercial apps. The wiring between features is *already better than you probably think*. But three things undermine it:

1. **Trust gaps** — the "zero network" promise is contradicted by Google Fonts, public MQTT/ntfy relays, and a **brute-forceable 6-digit sync PIN**. For a privacy-first finance app, these are existential, not cosmetic.
2. **No safety net** — zero tests, no error boundary, fire-and-forget database writes, and a 3,426-line god-context doing incremental balance math. One race condition can silently corrupt a ledger.
3. **Complexity wall** — 16 nav destinations, a 7-mode 1,861-line QuickAdd modal, and 10 themes (half-broken by hardcoded colors). Your own `test_ui.html` prototype ("Essentials vs Pro") is the right answer — **it was never shipped into the app.**

**The strategy in one line:** *Fix trust → make the ledger provably correct → ship progressive disclosure (Essentials/Pro) → then apply the visual overhaul on a clean foundation.*

### Scorecard

| Area | Grade | One-liner |
|---|---|---|
| Feature breadth & interconnection | **A−** | Tx↔Assets↔Loans↔People↔Plans wiring is real and mostly correct |
| Cryptography (at rest) | **A** | AES-256-GCM, PBKDF2-600k, non-extractable keys, per-record IVs — textbook |
| Security (in transit / claims) | **C−** | 6-digit PIN sync over public brokers; "zero network" claim is false |
| Ledger integrity engineering | **C+** | Right ideas (rollback, reconciliation) but non-atomic writes, no tests, no tombstones |
| Architecture & maintainability | **C** | God-context, god-components, `as any` in money paths, no lint/tests |
| Performance | **C−** | No code-splitting, obfuscation penalty, no virtualization, O(n·m) scans |
| UI foundation (components/tokens) | **B+** | Real design system exists — Button/Card/StatCard/tokens/motion keyframes |
| UI consistency & simplicity | **C** | Token leakage (slate/hardcoded), 16-item nav, native `alert()`, no Essentials mode |
| Repo hygiene | **C** | No LICENSE file (MIT badge!), no description/topics, reference folders committed |

---

## 1. P0 — Critical Fixes (do these before any redesign)

### 1.1 The sync PIN is offline-brute-forceable 🔴
**Where:** `src/services/p2pSync.ts:12–60`, `src/services/sync/syncEngine.ts:19–20`

- Pairing key = PBKDF2(**6-digit PIN**, **fixed global salt** `khata_ghar_p2p_sync_salt_v1`, 100k rounds).
- Keyspace = 1,000,000. A GPU does ~50k+ PBKDF2-100k/sec → **every possible PIN in ~20 seconds** against any captured ciphertext.
- Room ID = `SHA256("khataghar_room_" + pin)` truncated to 24 hex chars. An attacker can **precompute all 1M room IDs**, subscribe on the *public* HiveMQ broker (`wss://broker.hivemq.com:8884/mqtt`) or poll public `ntfy.sh` topics, find live sessions, record ciphertext, then crack offline. AES-GCM-256 is irrelevant if the key has 20 bits of entropy.
- The fixed salt also means one rainbow table works against *every user forever*.

**Fix (in order of preference):**
1. **QR-code pairing as the primary flow**: device A generates a random 128-bit secret, renders QR (contains secret + room ID + random per-session salt). Device B scans. PIN becomes a fallback only.
2. If PIN must stay: use a **PAKE** (SPAKE2/SRP via WASM) so the relay exchange never yields offline-guessable material, or at minimum **8+ chars base32** (~40 bits) with a **random per-session salt** exchanged in the room, plus attempt limiting.
3. Prefer the WebRTC datachannel path you already scaffold (`RTCPeerConnection` in syncEngine) with fingerprint verification; use relays only for signaling, never bulk state.

### 1.2 The duress PIN hash defeats the duress feature 🔴
**Where:** `src/types/index.ts:8` (`pinHash: SHA-256 hex of decoy pin`), `src/context/AuthContext.tsx:122–124`

The decoy PIN is stored as **unsalted SHA-256** in vault metadata. The duress threat model is *device seizure* — an examiner with the IndexedDB file can brute-force all 4–6-digit PINs in **milliseconds**, discover a decoy config exists, and know the real vault is hidden. The feature's entire promise ("zero visual hint") is broken at the storage layer.

**Fix:** never store a PIN hash. Derive the decoy vault's key from the duress PIN itself (PBKDF2, vault salt, 600k rounds) and let "unlock" = "attempt decrypt of decoy verifier". No hash to find, no timing difference, no metadata flag (`decoyConfig.enabled` is also a plaintext tell — move it inside encrypted state).

### 1.3 "Zero network / 100% offline" claims are false 🟠
**Where:** `index.html:20–23` (Google Fonts CDN), `src/services/updater.ts:4–5` (api.github.com), sync relays above.

- Every launch leaks the user's IP + UA to Google Fonts. For a app whose README headline is *"Zero HTTP Network Requests"*, this is a credibility bomb waiting for a Hacker News comment.
- Offline/PWA: fonts fail → your entire typographic identity (Bricolage/IBM Plex) silently collapses to system fonts.

**Fix:**
1. **Self-host 2 variable fonts** (Bricolage Grotesque + IBM Plex Sans, woff2, subset latin+devanagari if you add Hindi). Drop Plus Jakarta + JetBrains (redundant). ~120 KB total, precached by the PWA.
2. Make the updater **opt-in** (default off, "Check for updates" button), and say so.
3. Rewrite README claims honestly — honesty is a feature: *"No accounts, no telemetry, no cloud database. Your data never leaves your device in readable form. Optional device-to-device sync relays only end-to-end ciphertext. Optional update checks contact GitHub."*

### 1.4 Fire-and-forget writes + stale refs in the money path 🔴
**Where:** `src/context/VaultContext.tsx:1063–1330` (`addTransaction`)

- Inside `accountsRef.current.map(...)` you call `saveEncryptedRecord('account', updated, sessionKey)` **without `await`** (lines ~1088, 1105, 1121, 1129). Rejections are unhandled; write ordering is unguaranteed; a failed persist leaves memory ≠ disk → **silent balance drift**.
- The **splits section reads stale state**: it uses `assets.find(...)` / `liabilities.find(...)` (closure state) instead of `assetsRef.current`, and `setAssets(prev => ...)` never updates `assetsRef.current`. Two linked operations in one tick can compute tranche math from stale data.
- `(newTx as any).units`, `(newTx as any).isInitialPurchase`, `(newTx as any).isSaleTrancheHandled` — **type holes in the most critical code you own**.

**Fix:**
1. Extract a **pure ledger engine** (`src/services/ledger.ts`): `(state, command) → { newState, writes[] }`. No React, no I/O. Every mutation becomes a tested pure function.
2. Persist via **one awaited batch** (`bulkPut`) per command; on failure, roll back memory state and surface a toast. Never partial-write.
3. Extend `Transaction` with the real fields (`units`, `unitPrice`, `isInitialPurchase`, …) and delete every `as any` in VaultContext.

### 1.5 No tests, no error boundary, no lint 🔴
- `find . -name "*.test.*"` → **nothing**. CI (`ci.yml`) = typecheck + build only. For a ledger, this is the single highest-ROI investment.
- No React `ErrorBoundary` anywhere → one render exception = white screen of the whole vault.
- No ESLint/Prettier config.

**Fix (one week):**
- **Vitest** on the pure ledger engine: invariants like *"sum of transaction deltas == balance change"*, *"delete(tx) exactly reverses add(tx)"*, tranche unit math, realized-gain math, LWW merge, reconciliation. Property-based tests (fast-check) with random transaction sequences.
- Crypto round-trip tests (encrypt→decrypt, wrong-password rejection, legacy 250k migration).
- **Playwright** smoke: create vault → add account → add expense → reconcile → lock → unlock → delete tx → balances correct.
- Add `ErrorBoundary` per route with a calm "Something broke — your data is safe" recovery card + reload/export buttons.
- ESLint + `react-hooks` plugin + Prettier; wire into CI.

### 1.6 Remove the JavaScript obfuscator 🟠
**Where:** `vite.config.ts:6–42`

`controlFlowFlattening: 0.35` + `stringArray` + `splitStrings` on **every app chunk** costs **20–80% runtime speed** on hot code and bloats the bundle — to "protect" code that is **public on GitHub under MIT**. It's pure downside: slower app, undebuggable crash reports (`disableConsoleOutput: true`), zero actual protection.

**Fix:** delete the plugin. Keep normal minification. If you want tamper-evidence for releases, sign builds / publish SHA-256 (you already show checksums on the welcome page — good).

---

## 2. Architecture & Code Health

### 2.1 The god-context
`VaultContext.tsx` = **3,426 lines**: 14 entity arrays + ~60 mutation functions + sync plumbing + migration logic in one provider. Every `setState` re-renders **every consumer of `useVault()`** — which is every view. With the "100,000+ records" the README promises, this will not survive.

**Target architecture:**
```
src/
  core/ledger.ts        ← pure functions: apply(state, cmd) → {state, writes}
  core/selectors.ts     ← memoized derived data (balances, budgets, ratios)
  store/vaultStore.ts   ← single external store (useSyncExternalStore or zustand)
                           components subscribe to SLICES, not the whole vault
  store/persistence.ts  ← queued, awaited, batched writes w/ retry + error surface
  context/VaultContext  ← thin compatibility shim during migration
```
You don't need Redux. A ~200-line external store with selector subscriptions kills the re-render storm and makes the ledger testable. Migrate entity-by-entity; keep the `useVault()` API as a shim so views don't change on day one.

### 2.2 God-components (split these)
| File | Lines | Split into |
|---|---|---|
| `GoogleDriveView.tsx` | 3,555 | FileGrid, FileToolbar, PreviewPane, useDriveState hook |
| `ReportsView.tsx` | 2,215 | one file per report section + `useReportData` |
| `WelcomeLandingView.tsx` | 2,156 | Hero, Simulators, DownloadCards, RestorePanel |
| `QuickAddModal.tsx` | 1,861 | AmountStep, DetailsStep, mode-specific fieldsets, `useQuickAdd` reducer |
| `ImportView.tsx` | 1,816 | per-step wizard components |
| `SettingsView.tsx` | 1,629 | already has cards — extract the remaining inline sections |
| `NotesView.tsx` | 1,515 | Editor, NoteList, WikiLink autocomplete |

Rule of thumb: **>400 lines = a hook + 3 components hiding in a trench coat.**

### 2.3 Storage layer: document reality
`src/db/index.ts` routes Electron → native SQLite, Web → `WebSqliteAdapter`… which is actually **a Dexie/IndexedDB delegate** (`webSqlite.ts:21` — "Delegate core operations to resilient storage"). There is no WASM SQLite on web. That's a fine engineering choice, but the file names and README ("Dexie & IndexedDB" badge vs "WASM SQLite" comments) contradict each other. Rename to `WebIndexedDbAdapter`, update README, and write an ADR (`docs/adr/001-storage.md`) so future-you doesn't "fix" it.

### 2.4 Sync merge has two correctness holes
**Where:** `src/services/sync/syncEngine.ts:150–215`

1. **No tombstones.** `mergeList` is union + last-write-wins. Delete a transaction on device A, sync with B → **the deleted record resurrects**. Add a `deletions` log (`{id, type, deletedAt}`) merged alongside entities; purge after all peers acknowledge.
2. **Incomplete coverage.** `mergeFullState` omits `documentFolders` (present in `VaultData`), and vault settings/exchange rates never merge. Two devices diverge silently.
3. **LWW on account balances is structurally wrong**: balances are *derived* data. If A and B each add different transactions offline, the union of transactions is correct but the merged balance is whichever device wrote last → balance ≠ ledger. **Deriving balances from the merged transaction log (opening balance + Σ deltas) eliminates this entire bug class** and makes your existing reconciliation feature a *verification* tool instead of a repair tool.

### 2.5 Multi-currency is half-wired
`VaultMeta.exchangeRates` exists; transactions carry `currency`; **but `addTransaction` applies `newTx.amount` to `acc.balance` with no FX conversion** (no `exchangeRates` usage in VaultContext). A USD expense on an INR account corrupts the balance by ~86×.

**Fix:** convert at entry using the rate for the transaction date; store both `amount` (tx currency) and `baseAmount` (vault currency); reports use `baseAmount`. Add realized FX gain/loss on cross-currency transfers later (P2).

### 2.6 "Recurring" is a label, not a feature
`Transaction.isRecurring` / `recurringFrequency` exist in types and QuickAdd, but **nothing materializes them**. Meanwhile `PlannedExpense` recurrence *does* work correctly (`markPlanPaid` creates the expense, advances the due date, handles month-end clamping — nice code, `VaultContext.tsx:2617–2664`).

**Fix:** make **Plans the single recurrence engine**. Deprecate `isRecurring` on transactions (migrate existing flags into Plans). On app open: surface due/overdue plans as a "Due today" strip with one-tap pay (you already have plan notifications in `nativeNotification.ts` — connect them).

---

## 3. Interconnectivity Audit — the heart of your question

### 3.1 What's already connected (credit where due — keep and polish)

| Link | Status | Where |
|---|---|---|
| Tx → Account balances (+rollback on edit/delete) | ✅ working | `VaultContext` add/update/deleteTransaction |
| Tx → Asset tranches (SIP lots, units, NAV revalue, sale w/ realized gain) | ✅ working, genuinely good | `addTransaction` asset branch |
| Tx → Liability paydown / loan received | ✅ working | liability branch |
| Planned bill → paid → creates Tx + advances recurrence + accrual month | ✅ working | `markPlanPaid` |
| People settlements → account balances | ✅ working | `addSettlement` |
| Third-party paid (`paidByContact`) → skips balance hit | ✅ correct | expense branch guard |
| Goals → dashboard "available to spend" reservation | ✅ nice touch | `DashboardView:395–402` |
| Insights engine → deep-link routes with actions | ✅ working | `insights.ts` (`targetRoute`) |
| Health score ← ratios ← tx/assets/liabilities | ✅ working | `ratios.ts` |
| Documents ↔ entities (`documentIds`, links) | ✅ partial | types + AttachmentField |
| Import batch → one-click undo | ✅ working | `undoImport` |
| Notes ↔ notes (wiki links) | ✅ working | `markdown.tsx` |
| Multi-vault merge + family overview + P2P clone | ✅ working (merge holes above) | vault modals |
| Keyboard shortcuts, privacy blur, auto-lock, plan reminders | ✅ working | shortcuts.ts / PrivacyContext |

### 3.2 Missing links — ranked by user value

| # | Missing connection | Why it matters | Concrete implementation |
|---|---|---|---|
| **1** | **People settlements → Transaction ledger** | Settlements adjust balances but create **no transaction** (`addSettlement` only writes account+entry). Cashflow reports, burn rate, and monthly P&L are **blind to all udhar money movement**. | In `addSettlement`/`deleteSettlement`, create/reverse a linked Tx (`subType:'people_settlement'`, `linkedPeopleEntryId`). Reports include it; People view filters it out of "spending". |
| **2** | **Goals → Accounts (contributions)** | `goal.currentAmount` is a manually typed number. Dashboard reserves it from spendable, but nothing verifies the money exists. Double bookkeeping. | Add `linkedAccountId` to `SavingsGoal` + "Add to goal" action = tagged transfer → auto-increments `currentAmount`. Goal card shows real account balance vs target. |
| **3** | **Liabilities → Planned bills (EMI autopilot)** | Amortization modal exists but the EMI never appears in the bills calendar or reminders. | On liability create, generate a monthly `PlannedExpense` from EMI amount + due day; `markPlanPaid` splits principal/interest via the amortization schedule. |
| **4** | **Budgets → Plans ("committed" overlay)** | Budget bars show only *spent*; a ₹18,000 rent due in 3 days is invisible until paid → false "safe to spend". | Budget progress = spent (solid) + pending plans in category (hatched/amber segment). One selector in `BudgetsGoalsView`. |
| **5** | **Assets → Income (yield tracking + XIRR)** | Dividends/rent/interest can't link to the asset → per-asset total return is wrong; no XIRR anywhere. | Allow `linkedAssetId` on income Tx (no tranche created); asset detail shows price return + yield + XIRR (cashflow series already exists in tranches). |
| **6** | **Credit cards → statement cycle** | `credit_card` type exists but no statement date, due date, min-due, utilization, or "pay bill" flow. | Add statement fields to Account; card detail = statement view + "Pay from account" (creates transfer) + utilization insight. |
| **7** | **Global search / command palette** | 16 views, no cross-entity search. Shortcuts exist but no `Ctrl+K`. | One palette: search tx notes/amounts, contacts, assets, docs, notes + all shortcut actions. Highest-ROI navigation fix. |
| **8** | **Calculators → Goals/Plans** | FIRE/SIP/loan results are dead ends. | "Turn this into a goal" / "Add as planned bill" buttons passing computed values. |
| **9** | **Health score → actions** | Advice strings ("build emergency fund") don't link anywhere. | Each improvement gets a deep-link: create goal with suggested target = 6× burn, open debt simulator, etc. |
| **10** | **Insights → notifications** | Insight engine computes overspend/overdraft/due bills; notifications only exist for plans. | Bridge: critical insights → local notification (opt-in), digest on open. |
| **11** | **Notes/Docs ↔ everything (backlinks)** | `LinkedEntityType` exists but notes only link to notes. | "Related" chip row on tx/asset/contact detail pulling linked notes & docs; wiki-link autocomplete extends to `@contact`, `#asset`. |
| **12** | **Tags → analytics** | `tx.tags` exists, no tag browser/reports. | Tag filter in Transactions + tag breakdown in Reports. Cheap, high utility. |
| **13** | **Receipts → entry assist** | Attachments exist; no extraction. | Optional on-device OCR (Tesseract WASM, lazy-loaded) suggests amount/date from receipt image. Privacy-safe, lazy, opt-in. |
| **14** | **Frequent entries / templates** | QuickAdd has 7 modes but no "same as last time". | Recent-entries chips + saved templates (chai ₹20, milk ₹32…) — the #1 daily-use speed feature for a khata app. |

**Do #1–4 first.** They close the loop on money correctness *and* make the app feel intelligent. #7 and #14 are the biggest daily-UX wins.

---

## 4. Performance

| Issue | Evidence | Fix |
|---|---|---|
| **No route-level code splitting** | Zero `React.lazy`/dynamic `import()` in src; all 16 views + recharts + jspdf + html2canvas + xlsx load at startup. `manualChunks` splits files but everything is still fetched eagerly. Estimated 2.5–4 MB initial JS. | `React.lazy` per route + `Suspense` skeleton; `import('../services/export')` *inside* export handlers (jspdf+xlsx+html2canvas ≈ 1.3 MB min — nobody needs it to view a dashboard). |
| **Obfuscation tax** | §1.6 | Remove. |
| **Whole-vault re-renders** | §2.1 | Selector store. |
| **O(n·m) scans** | `BudgetsGoalsView:51–63` loops all transactions per budget; insights/ratios re-scan everything | Date-bucketed index (`Map<'YYYY-MM', Tx[]>`) built once per data change; selectors memoized. |
| **No list virtualization** | TransactionsView renders full filtered list | `@tanstack/react-virtual` for tx/notes/drive lists (windowed rows). |
| **Full decrypt into RAM at unlock** | `loadVaultData` decrypts every record incl. all metadata | Fine to start; later: decrypt lazily per entity type, keep doc payloads on-demand (you already do `loadDocumentDataUrl` — good). |
| **5 font families from CDN** | index.html | 2 self-hosted variable woff2 (§1.3). |

**Target budgets:** initial JS < 400 KB gzip, unlock→dashboard < 1.5 s on a mid-range Android, 60 fps list scroll with 50k transactions.

---

## 5. UI/UX Audit (current state)

### What's genuinely good — keep
- Real component library: `Button` (7 variants, loading, `active:scale-[0.97]`), `Card`, `StatCard` (sparkline+trend), `Badge`, `Tabs`, `Input`, `Select`.
- Semantic token attempt (`ink/moss/card/line`) + 10 themes + dark mode.
- Money in `font-mono tabular-nums` — correct instinct.
- `AnimatedNumber` count-up, `fadeUp/popIn/sheetUp/tickIn` keyframes, hero sheen.
- Privacy blur mode, safe-area insets, bottom nav + FAB, keyboard shortcuts, `touch-action: manipulation`.

### What's broken
1. **Token leakage:** 82 lines of `slate-*` + hundreds of hardcoded `amber/emerald/rose/indigo` utilities across views. `StatCard` — your most-used component — is hardcoded slate → **wrong on ember/sand/berry/ocean themes**. The `brand` palette is half-amber-half-green (legacy scar), `navy` is actually green-black. Themes are half-illusory.
2. **89 dead utility classes:** `shadow-2xs` and `duration-120` don't exist in Tailwind 3.4 → silently no-op. Your intended micro-shadows/motion partially never render. Define them in config or fix to `duration-150`.
3. **35 native `alert()`/`confirm()` calls** (e.g. QuickAddModal:287) — OS dialogs inside an otherwise crafted UI. You already have `DialogContext` + a toast in AppLayout: route everything through them. Add **undo toasts** for deletes instead of confirm-friction.
4. **No `prefers-reduced-motion`** anywhere; no skeleton loaders; no error boundary UI.
5. **Zoom disabled:** `maximum-scale=1.0, user-scalable=no` (index.html) — WCAG failure and hostile to low-vision users (a large share of household-finance users). Remove it.
6. **16 nav items / 4 groups** + dense dashboard = institutional terminal. The README's own "Overwhelm Reducer" prototype (`test_ui.html`) never shipped. **This is the product's central UX contradiction: advanced features, no beginner surface.**
7. **QuickAdd = 7 modes in one 1,861-line modal.** Powerful, but a first-timer faces mode tabs + splits + group splits + attachments + contacts at once.
8. **10 themes** is a maintenance tax that multiplies every token leak. Nobody needs 10; everybody needs 2 perfect ones.

---

## 6. Repo Hygiene (30-minute fixes)

- ❌ **No LICENSE file** despite the MIT badge → add `LICENSE` (MIT) today; legally the repo is currently all-rights-reserved.
- Add repo **description + topics** (`personal-finance`, `offline-first`, `encrypted`, `pwa`, `react`, `india`, `ledger`) — discoverability.
- README: add **screenshots/GIFs** (biggest conversion fix), fix the clone URL (`khata-ghar` vs `KhataGHAR`), align storage claims (§2.3), honest network claims (§1.3).
- Remove/relocate `sync refrence/` (typo + reference code), `skills/`, `test_ui.html` → `docs/prototypes/`.
- Add `CONTRIBUTING.md`, issue templates, and a `SECURITY.md` (you *want* responsible disclosure for a vault app).
- Tag hygiene is good (7 tags, release notes, CHANGELOG) — keep it.

---

## 7. The Roadmap (sequenced, with effort)

### Phase 0 — Trust & Safety (≈1 week) 🔴
Remove obfuscator · self-host fonts · honest README + LICENSE · duress-PIN redesign · sync PIN → QR pairing (or 8-char + random salt interim) · await/batch all writes · fix splits stale-ref bug · ErrorBoundary · alerts→dialogs · fix dead Tailwind classes · allow zoom.

### Phase 1 — Provable Ledger (≈2–3 weeks)
Pure `ledger.ts` engine + Vitest invariant suite + Playwright smoke · derived balances (reconciliation becomes verification) · tombstones + complete merge coverage · FX conversion at entry · Plans as the single recurrence engine · people-settlement transactions (#1) · ESLint in CI.

### Phase 2 — Simple Surface, Advanced Depth (≈2–3 weeks)
**Ship Essentials/Pro** (from your own prototype): Essentials = 5 tabs (Home, Money, Grow, People, More), 1-hero dashboard, amount-first QuickAdd; Pro unlocks everything · `Ctrl+K` palette · frequent-entry chips/templates · selector store + route lazy-loading + virtualization · token purge (all slate/hardcoded → semantic) · themes 10 → 4 curated.

### Phase 3 — The Visual Overhaul (≈2–3 weeks, parallel with Phase 2 tail)
Apply `KhataGHAR_UI_Redesign_Spec.md` + the interactive preview (`KhataGHAR_Redesign_Preview.html`): refined pine/marigold palette, 2-font system, motion tokens, new cards/buttons/sheets, staggered reveals, goal confetti-tick, swipe actions, onboarding rewrite.

### Phase 4 — Intelligent Connections (≈3–4 weeks)
Goal contributions (#2) · EMI autopilot (#3) · budget committed overlay (#4) · asset yield + XIRR (#5) · card statements (#6) · calculator→goal (#8) · health-score deep links (#9) · insights→notifications (#10) · backlinks (#11) · tags analytics (#12).

### Phase 5 — Reach (ongoing)
Hindi + regional i18n (the app's soul is Hindi; the UI is English-only) · receipt OCR assist (#13, opt-in, on-device) · tax-lot export (LTCG/STCG) · backup format v2 with integrity checksum + restore preview · optional user-owned relay (self-hosted ntfy) for sync.

---

## 8. "Comprehensive yet simple" — the product doctrine

1. **One number that matters.** Home = net worth (or spendable — user picks). Everything else is drill-down.
2. **Progressive disclosure, not feature deletion.** Essentials mode is a *lens*, not a fork: same data, same engine. A toggle in Settings + an "Unlock Pro tools" card. Never two codebases.
3. **Amount-first entry.** Open keypad → type ₹ amount → smart defaults (last category/account) → Save. Details (splits, attachments, links) live behind one "Add details" expander. 80% of entries finish in 2 taps + 3 digits.
4. **The app does the connecting.** Users never manually sync goal numbers or EMI dates — the links in §3.2 make features feed each other. *Advanced = automatic, not more buttons.*
5. **Every insight ends in an action.** No dead-end advice; every card deep-links into the flow that fixes it.
6. **Calm over loud.** One accent (marigold) reserved for "needs attention". Money-green for positive, soft rose for debt, sky for people. No rainbow dashboards.

---

*Companion documents:* `KhataGHAR_UI_Redesign_Spec.md` (exact tokens/components/motion) · `KhataGHAR_Redesign_Preview.html` (interactive visual direction — open in a browser).