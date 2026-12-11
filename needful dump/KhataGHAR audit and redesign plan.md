# KhataGHAR audit and redesign plan

Dec 11, 2026 · @Krish Patel

## Verdict

KhataGHAR has more features than most finance apps, but today it cannot be trusted with real money data. Fix four data and security bugs first, then unify the money logic, then redesign. Redesign the interface; do not rewrite the app.

Checked on commit dee6760: I built the app, loaded the demo, captured 16 screens on desktop and several on mobile, and read the core money, vault and sync code. Excel import and export were not tested. Sync was reviewed in code only, not run between two devices.

## Fix first: data and security bugs

Until bugs 1 to 3 are fixed, do not use device sync on a vault you care about, and take a backup now.

### 1. Goals, assets and loans vanish after unlock

`loadVaultData` in `src/context/VaultContext.tsx` decrypts them but never calls their setters (near line 619). The data is still in storage but the screens show zero.

```
setBudgets(bdgs);
setGoals(gls);              // add
setAssets(healedAssets);    // add
setLiabilities(liabs);      // add
```

I added these three lines in a test copy. Demo net worth went from ₹39,310 to ₹1.46 crore, and the health score fell from 52 to 31 because 7 loans reappeared.

### 2. Sync can permanently delete data

On receiving data, the app deletes every record of the vault (line 787), then writes back only some types.

- Attached file contents (`doc_payload`) and custom document folders (`doc_folder`) are not written back.
- Because of bug 1, goals, assets and loans are empty in memory, so a sync after unlock can wipe them from storage.
- Deleted entries have no deletion marker, so a two-way merge brings them back.

Fix: never bulk-delete. Merge record by record inside one database transaction, add `deletedAt` markers, and take an automatic backup before applying.

### 3. Sync publishes its own encryption key

`syncEngine.ts` (line 655) posts the secret in plain text to public relays (ntfy.sh, ntfy.envs.net). The channel name holds only a 6-digit PIN made with `Math.random`. Anyone who finds or guesses the channel can read the key. The host also sends the vault to a connected peer with no approval step.

Fix: turn sync off in releases for now. Rebuild it so the key travels only by QR code or typed phrase, never through a server, and ask the host to approve each device.

### 4. Decoy PIN does not protect you

- The PIN is stored as an unsalted SHA-256 hash beside the vault, so a 4-digit PIN is cracked instantly and the decoy's existence is visible.
- The decoy copies your real account names and up to 40 real transactions with only the amounts scaled. The "full dummy" option is saved but ignored.

Fix: derive the decoy as a second, ordinary-looking encrypted vault from invented data only.

### Claims to correct in the README

"Zero HTTP network requests" is not true: the app loads Google Fonts, checks GitHub for updates, and sync uses Google STUN and public relays. Bundle the fonts locally and describe the rest honestly.

## Money logic and interconnections

The screens disagree because several places each calculate money their own way. Build one `moneyEngine` module and make every screen read from it.

### Wrong or conflicting numbers

| What you see | Why |
| --- | --- |
| "Spendable after bills" ignores Planned Bills (₹48,249 due, none subtracted) | `computeDerivedFinancials` never receives planned expenses |
| Credit card dues (₹8,420) are not subtracted from Spendable | Only holdings, borrowings, EMIs and flagged goals are |
| Net worth breakdown does not add up to the net worth shown | "Assets" already includes money given out, and "owed" already includes others' money; both are listed again |
| Savings rate is -23% on Home and -4.5% on Health Score | Different periods and different rules for investments |
| Net worth chart is flat for past months | Today's assets, loans and people balances are applied to every past month |
| Foreign currency amounts are added as rupees | Exchange rates are stored but never used |

### Links that are missing

| When this happens | It should also |
| --- | --- |
| A planned bill is an EMI or SIP and you tap Pay | Reduce that loan or add units to that fund (today it logs a plain expense) |
| A loan has a due date, or an asset has a SIP day or premium date | Appear in Planned Bills and reminders automatically |
| An entry is marked recurring | Create the next one (today only the flag is saved) |
| A document has an expiry date | Remind you on its own, not only after a manual button |
| A person's due date arrives | Notify you, with a one-tap message to share |
| You add to a savings goal | Move or earmark real money from an account |
| You delete an account, category, loan or asset | Reassign or archive linked entries (today they are left pointing at nothing) |
| An imported statement row matches an EMI, SIP or bill | Mark it paid instead of adding a duplicate |
| Health Score flags a problem | Offer a button that opens the fix: set a budget, plan a prepayment |

### The one change that unlocks most of this

Create a single "Due" record: amount, date, repeat rule, and a link to a loan, asset, person, document or category. EMIs, SIPs, premiums, rent, subscriptions and IOUs all become Dues. Home, calendar, reminders and Spendable then read one list.

**Spendable = cash in accounts − others' money − card dues − Dues before next income − goal earmarks.**

Show that as a tap-to-open breakdown, so people can see why the number is what it is.

## Code health

The code builds, but nothing would catch a bug like number 1 before users do.

| Finding | Do this |
| --- | --- |
| No test files | Add Vitest for the money engine and a Playwright test: add data, lock, unlock, count it |
| `VaultContext.tsx` is about 3,400 lines | Split into one store per domain plus pure functions |
| Account balances are stored and also patched on every change | Calculate balances from opening balance plus ledger |
| 194 uses of `any` | Type the database and sync layers first |
| Main script is 2.6 MB | Load Reports, Documents, Notes and Import only when opened |
| Release build obfuscates code and blocks developer tools | Remove both: the app is open source and privacy claims should be checkable |
| `SmartInsightsBanner` is not used anywhere | Delete it or wire it in |
| Excel library comes from a vendor URL, not the package registry | Keep it only if needed, and note it for people building the app |
| Zoom is disabled in `index.html` | Allow pinch zoom |

## Making it simple

Keep every advanced feature, but show it only when the person's data needs it. Today there are 16 destinations and heavy wording on each.

### Five places instead of sixteen

| Tab | Holds |
| --- | --- |
| Home | Spendable, next Dues, net worth, one suggestion |
| Money | Accounts, entries, import |
| Plan | Dues, budgets, goals, calculators |
| Wealth | Assets, loans, people, reports, health score |
| Vault | Documents, notes, family vaults, sync, settings |

### Plain words

| Now | Use |
| --- | --- |
| Sovereign Wealth Operating System | Your private money book |
| Enclave | Vault |
| Executive Financial Dossier | Reports |
| Custodial holdings | Others' money |
| Operating EBITDA (on a personal P&L) | Monthly surplus |
| Liquid Accounts & Wallets | Accounts |

### Habits to build in

- One Add button. Type "250 chai paytm" and it fills amount, category and account.
- Start with three questions: bank balance, monthly income, biggest bill. Everything else waits.
- Reveal sections as they are used: no loan, no loan screens.
- A Simple and Pro switch for ratios and the P&L (your `test_ui.html` already sketches this).
- Search everything with one shortcut: entries, people, documents, settings.
- Offer Undo after delete instead of only a confirm box.

## UI redesign

Do a visual and layout redraft on a small set of shared components, screen by screen. The current look is tidy but all one green, with many same-sized white boxes and very small text.

### Direction: "Bright khata"

A calm near-white or near-black base, one electric accent, and colour that always means something. The red cloth ledger inspires the signature element: a coral stitched edge on the main balance card.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| Background | #F6F5FB | #0F0E17 | Page |
| Card | #FFFFFF | #1A1927 | Surfaces |
| Text | #17152B | #F2F1FA | Main text |
| Indigo | #4F3FF0 | #8B7DFF | Buttons, selection |
| Mint | #0B8F63 | #3DDC97 | Money in |
| Coral | #D93A55 | #FF6B81 | Money out, debt |
| Amber | #A86400 | #FFB84D | Due soon |

Ship two themes, light and dark, instead of nine.

### Components

- Type: Sora for headings and big amounts, Inter for text, tabular figures, nothing under 12 px. Bundle both locally.
- Cards: 20 px corners, soft shadow, no border in light mode. One large hero card per screen, the rest quiet.
- Buttons: pill primary (48 px tall on phones), tinted secondary, text tertiary. One primary per screen.
- Lists beat card grids for entries, bills and people: icon, name, small detail, amount on the right.
- Phones: bottom bar with the five tabs and a raised Add button; forms open as bottom sheets.
- Remove the permanent demo banner and repeated header icons; they take about a quarter of the phone screen.

### Motion

| Moment | Animation | Length |
| --- | --- | --- |
| Press | Scale to 97% | 100 ms |
| Balance changes | Digits count up | 600 ms |
| Sheet opens | Slide up with slight spring | 250 ms |
| Bill paid | Tick draws, row slides away | 400 ms |
| Goal reached | Short confetti, once | 900 ms |

Use the `motion` library, and respect the reduce-motion setting. Never animate while someone is typing an amount.

## Features and roadmap

Add features only after the numbers are trustworthy. Each phase ends with a test you can run.

| Phase | Work | Done when |
| --- | --- | --- |
| 0. Safety | Loader fix, disable sync, rebuild decoy, correct README | Lock and unlock keeps every record |
| 1. One truth | Money engine, tests, safe delete | Every screen shows the same figure for the same thing |
| 2. Connected | Dues, recurring, auto-links for EMI and SIP | Paying an EMI moves cash, loan and bill together |
| 3. New look | Tokens, components, five tabs, onboarding | A new person logs a first entry within a minute |
| 4. More power | The list below | Each ships with tests |

Worth adding in phase 4, in this order:

1. Money calendar and 90-day cash forecast, including "can I afford this?".
2. Automatic encrypted backup to a chosen folder, with a monthly restore check.
3. Bank statement and UPI parsing that learns your categories; Android SMS reading later, as it needs sensitive permissions and has store restrictions.
4. Monthly review: what changed, what is due, one action.
5. Subscription finder from repeated charges.
6. Tax year summary: capital gains by lot and deduction proofs linked to documents.
7. Emergency access sheet for family: accounts, policies, nominees, loans.
8. Biometric unlock and Hindi and Gujarati languages.

## Prompts for your coding agent

Give one prompt at a time, review the diff, and commit before the next.

Add this rule above every prompt:

```
Change only what this task needs. Write a failing test first, then the fix.
Run the type check and tests. Never delete user records in bulk.
Tell me what you did not verify.
```

Phase 0:

```
In src/context/VaultContext.tsx, loadVaultData never calls setGoals, setAssets
or setLiabilities. Add a test that saves one of each, reloads, and expects all
three, then fix it. Next, hide P2P sync behind a disabled flag, including
auto-reconnect. Do not redesign anything.
```

Phase 1:

```
Create src/domain/moneyEngine.ts as pure functions: balances, spendable, net
worth with history, savings rate, debt to income. Spendable must subtract
others' money, card dues, planned bills due before next income, and goal
earmarks, without counting an EMI twice. Move Dashboard, Accounts, Reports,
Health Score and Vault Hub to it. Test each figure with fixed data.
```

Phase 2:

```
Propose, before coding, a Due model that replaces planned expenses and absorbs
loan EMIs, SIP dates, premiums, document expiry and IOU due dates. Include the
migration for existing vaults and what Pay does for each link type.
```

Phase 3:

```
Build design tokens and Button, Card, Sheet, ListRow, Amount and TabBar
components using the table in the redesign plan. Redo only the Home screen,
light and dark, at 390 px and 1440 px, and show me screenshots before touching
other screens.
```
