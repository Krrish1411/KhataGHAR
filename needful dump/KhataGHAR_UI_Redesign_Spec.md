# KhataGHAR — UI/UX Redesign Spec v2
**Direction: “Calm Money”** — warm paper, deep pine, one marigold signal.
Cool, minimal, eye-catching *without* shouting. Evolves your existing PaisaBook/pine identity instead of throwing it away.

> Open `KhataGHAR_Redesign_Preview.html` in a browser to see this spec rendered live (light/dark, Essentials/Pro toggle, motion demos, quick-add sheet).

---

## 1. Design principles

1. **One hero, quiet everything else.** Exactly one gradient hero card per screen. All other cards are flat warm surfaces with hairlines. Hierarchy comes from contrast of *restraint*, not more color.
2. **Color = meaning.** Pine = money/positive. Marigold = needs attention (the ONLY accent for CTAs/alerts). Flare rose = debt/outflow. Sky = people/custody. Never decorative color.
3. **Numbers are the UI.** Tabular mono numerals, right-aligned, count-up on change. A finance app is read like a scoreboard.
4. **Motion explains, never decorates.** 150–400 ms, one easing family, staggered entrances, morphing containers. Everything obeys `prefers-reduced-motion`.
5. **Touch-first, keyboard-fast.** 44 px targets, bottom sheets on mobile; `Ctrl+K` + single-key shortcuts on desktop.
6. **Essentials by default, Pro one toggle away.**

---

## 2. Color system

### 2.1 Semantic tokens (the ONLY colors components may use)

| Token | Light | Dark (Midnight Pine) | Use |
|---|---|---|---|
| `--bg` | `#F4F1E8` warm paper | `#0A0F0C` | app background |
| `--card` | `#FFFDF7` | `#121A15` | card surface |
| `--card-2` | `#F7F4EA` | `#182420` | inset/nested surface |
| `--ink` | `#17251D` | `#E9F2EC` | primary text |
| `--muted` | `#5D6F63` | `#8FA396` | secondary text (≥4.5:1) |
| `--line` | `#E4E0D0` | `#22312A` | hairlines, borders |
| `--pine-600` | `#12855A` | `#3FA87C` | primary actions, positive |
| `--pine-700` | `#0E5138` | `#2E8A63` | pressed / headings on light |
| `--pine-soft` | `#E3EFE6` | `#143024` | positive chips/backgrounds |
| `--mari-500` | `#E8940A` | `#F3B33C` | attention accent, badges |
| `--mari-soft` | `#FCEFD3` | `#3A2C10` | warning chips |
| `--flare-500` | `#D6455D` | `#F08A9B` | debt, expense, destructive |
| `--flare-soft` | `#FBE3E7` | `#3A1A20` | negative chips |
| `--sky-500` | `#388DCB` | `#7CC0EE` | people, custody, info |
| `--sky-soft` | `#E2F0F9` | `#132C3E` | people chips |

**Hero gradient (both modes):** `linear-gradient(135deg, #0E5138 0%, #0B3D2E 55%, #07271E 100%)` + animated sheen (5.5 s loop, 6% white) + optional 2% noise texture. Hero text `#EAF5EE`, hero accent `#F3C76F` (marigold-300).

### 2.2 Rules
- **Ban** raw `slate/amber/emerald/rose/indigo/...` utilities in app code (ESLint `no-restricted-syntax` on className literals, or a stylelint pass). Everything maps to tokens above. This single purge makes every theme work.
- **Themes: 10 → 4.** `Paper` (light), `Midnight` (dark), `Sand` (warm light alt), `OLED` (true black). Keep the theme engine; delete the other six palettes. Optional later: accent picker (pine/marigold/sky) that only swaps `--pine-*` action colors.
- Dark mode is **green-black, not blue-black** — it's your brand's differentiator. Keep it.
- Charts: pine gradient area fill (25%→0%), flare for expense series, mari for budgets, sky for people. Grid lines = `--line` at 50%. No default recharts blue anywhere.

---

## 3. Typography

**Two self-hosted variable fonts, nothing else:**
- **Display:** Bricolage Grotesque (600–800) — headings, hero number, brand. It has personality; keep it.
- **Body + UI:** IBM Plex Sans (400–700).
- **Numbers:** IBM Plex Mono (500–600) *or* Plex Sans with `font-variant-numeric: tabular-nums` — pick ONE and use it for every amount, always.
- Delete Plus Jakarta Sans + JetBrains Mono (redundant weight).
- Self-host woff2, `font-display: swap`, precache in PWA. (Fixes the privacy leak + offline brand collapse in one move.)

**Scale (px / weight / tracking):**
| Role | Size | Weight | Notes |
|---|---|---|---|
| Hero amount | 40–48 | 700 display, mono digits | `letter-spacing: -0.02em`, count-up 600 ms |
| Screen title | 24 | 700 display | |
| Card title | 15 | 700 display | |
| Stat value | 24–28 | 600 mono | tabular |
| Body | 14 | 400 | line-height 1.55 |
| Label/caps | 11 | 600 | `tracking 0.08em`, `--muted` |
| Tx amount | 14–15 | 600 mono | signed, colored by meaning |

---

## 4. Shape, spacing, elevation

- **Radius:** cards `20px`, inner surfaces `14px`, buttons `12px`, chips/full `999px`, sheets `24px 24px 0 0`, modals `24px`.
- **Spacing:** 4px base grid. Card padding 20 (mobile 16). Section gap 24. Screen gutter 16 mobile / 32 desktop. Max content width 1200.
- **Elevation (light):** resting `0 1px 2px rgba(23,37,29,.05), 0 12px 32px -20px rgba(23,37,29,.28)`; hover adds `translateY(-2px)` + border→pine-300. **Dark:** no shadows — 1px `--line` border + `inset 0 1px 0 rgba(255,255,255,.03)` highlight.
- Hairline-first: borders do the work; shadows are a whisper. This is what makes it read *minimal* instead of *flat*.

---

## 5. Component specs

### Button
- Sizes: `sm 32 / md 40 / lg 48` height; mobile primary actions always ≥44.
- **Primary:** pine-600 bg, white text, `inset 0 1px 0 rgba(255,255,255,.14)` top highlight, hover pine-700 + lift 1px, press `scale(.97)`.
- **Attention (rare!):** mari-500 bg, ink-dark text (`#241A05`) — only for "Pay now / Fix this / Due" CTAs.
- Secondary: card bg + line border, hover pine border. Ghost: text-only. Danger: flare-soft bg + flare-500 text (destructive confirm = solid flare).
- Loading: label fades, spinner morphs in place — **width never jumps**.
- Focus: 2px pine ring, 2px offset, on `:focus-visible` only.

### Card / StatCard
- Card: `--card`, 1px `--line`, r20, padding 20. Interactive cards: hover lift + border tint; press scale .99.
- StatCard: caps label → mono value (count-up) → delta chip (`▲ 2.4%` pine-soft / `▼` flare-soft) → 28px sparkline bottom-right. **Rewrite StatCard to tokens only** (it's currently hardcoded slate — the single highest-leak component).
- Hero card: gradient + sheen + noise, white text, embedded 64px sparkline (white 30%), meta row of small stats separated by hairlines.

### Transaction row (the most-seen component — give it love)
- 56px height, 40px round icon tile (category color at 12% opacity bg + solid icon), title 14/600, sub 12 muted (account · category · time), right-aligned signed mono amount (+pine / −ink / transfer sky arrows).
- Hover: bg `--card-2`; **swipe left = delete (flare), right = edit (pine)** on mobile with haptic tick; desktop row-end icon buttons.
- Delete → **undo toast 5 s**, no confirm dialog (reversal is already safe in the ledger).
- List entrance: stagger 40 ms fadeUp, max first 8 rows.

### Chips / Badges
- 24px, r-full, 11px/600, soft-bg + strong-text pairs from §2. Status dots 6px. Overdue = flare, due-soon = mari, paid = pine, pending = muted.

### Inputs & the QuickAdd sheet
- Inputs: 44px, `--card-2` bg, 1px line, r12, focus pine border + ring; labels above (11 caps), never placeholder-only.
- **QuickAdd v2 = amount-first:**
  1. Sheet opens on a **big mono amount display + custom keypad** (₹ pre-filled, backspace, `+`/`−` mini-ops). Mode = segmented pill row (Spend / Earn / Move / Invest / Udhar) — 5, not 7 (redeem lives inside Invest, debt inside a "Loans" context entry).
  2. Smart defaults: last-used account + predicted category (time/merchant history). Category = horizontal scroll of icon chips, not a dropdown.
  3. "Add details" expander → date, note, splits, attachments, links. **Hidden by default.**
  4. Save = full-width pine button pinned above keypad; success = sheet slides down + amount "flies" to the affected stat + count-up.
- Frequent-entry chips above keypad: `Chai ₹20 · Milk ₹32 · Metro ₹40` (from history) — one tap completes an entry.

### Navigation
- **Mobile (Essentials):** bottom nav 5 = Home · Money · ➕ FAB · People · More. FAB 56px pine with `+`, morphs into the sheet (container-transform feel: FAB expands to sheet origin). "Grow" (assets/goals/plans) lives in More for Essentials, promoted in Pro.
- **Desktop:** sidebar 240px, groups collapsed to 5 hubs with expand-on-hover flyouts in Essentials; Pro shows your current 16 items grouped. Sidebar footer: vault switcher + lock button.
- **Ctrl+K palette:** search everything + run any action; recent items first. `?` opens shortcut map (already built).
- Top bar: screen title left; right = privacy eye, search pill (`Search ⌘K`), sync status dot, avatar/vault chip.

### Feedback
- Toasts: bottom-center mobile / bottom-right desktop, card bg, icon + text + optional Undo, 5 s, slide+fade. **Replace all 35 `alert()`/`confirm()`** via existing DialogContext.
- Skeletons: shimmer blocks matching card geometry while decrypting (replace the lone spinner).
- Empty states: one-line illustration (inline SVG, pine line-art), headline, single CTA. ("No entries yet — add your first ₹" → opens QuickAdd).
- Error boundary card: calm copy, "Your data is safe", Reload / Export backup buttons.

### Signature micro-moments (the "cool" factor, cheap to build)
1. **Count-up everywhere** (you have AnimatedNumber — extend to all stats).
2. **Goal complete:** ring closes → 6-particle pine/marigold tick burst → badge "Funded 🎉". One-time, subtle.
3. **Mark bill paid:** checkbox draws itself (SVG stroke-dashoffset), row compresses away, next occurrence slides in.
4. **Privacy mode:** amounts blur with 200ms ease + eye icon swaps; long-press anywhere on hero toggles it.
5. **Pull-to-refresh on Home = reconcile** with a satisfying "verified ✓" pulse on balances.
6. **Hero sheen** every ~6 s (already exists — keep, slow it down).
7. **View transitions:** card → detail modal uses View Transitions API where supported (progressive enhancement, fallback fade).

---

## 6. Motion system

| Token | Value | Use |
|---|---|---|
| `--dur-1` | 150 ms | hover, press, chips |
| `--dur-2` | 240 ms | cards, toasts, tabs |
| `--dur-3` | 400 ms | sheets, modals, page |
| `--ease-out` | `cubic-bezier(0.22, 0.9, 0.3, 1)` | entrances (your existing curve — standardize it) |
| `--ease-inout` | `cubic-bezier(0.65, 0, 0.35, 1)` | moves/morphs |
| stagger | 40 ms/item, cap 8 | lists, stat rows |
| count-up | 600 ms easeOutCubic | all amounts |

Rules: enter = fade + 8px rise; exit = fade + 4px fall (faster than enter); never animate layout height directly (use transform/opacity, `grid-template-rows` trick where needed); **`@media (prefers-reduced-motion: reduce)` → duration 0, count-up instant, sheen off.** Fix the 89 dead `duration-120`/`shadow-2xs` classes by defining real tokens.

---

## 7. Screen blueprints

### Home (Essentials)
1. Greeting row: "Good evening, Krrish" + date; privacy eye + search.
2. **Hero:** Net worth (count-up) · delta chip · sparkline · meta row (Accounts ₹ · Invested ₹ · Debt ₹). Tap → net-worth detail. Toggle in settings: hero = Net worth / Spendable.
3. Stat trio: Spendable (after goals+due bills) · This month spend (vs last, flare spark) · Goals saved (sky ring).
4. Quick actions: 5 icon chips (Spend/Earn/Move/Invest/Udhar).
5. **One insight card** (highest severity from your insights engine) with action button — rotate daily, dismissible.
6. Two-column (desktop) / stacked (mobile): Recent entries (5 + "View all") | Right rail: Due soon (pay inline) · Budget top-3 rings · People balance.
7. Pro-only extras (hidden in Essentials): health-score dial, allocation bars, runway, cashflow chart.

### Money (Accounts + Entries merged hub)
- Top: account cards horizontal scroll (name, type icon, mono balance, spark).
- Below: unified entries list w/ filter chips (All/Spend/Earn/Move/Invest/Udhar), month switcher, search. Virtualized.
- Account detail: balance hero, statement-style list, reconcile button, linked docs/notes chips.

### Grow (Assets · Debt · Goals · Plans)
- Tabbed hub. Asset cards: value, invested, return chip, unit count; detail = tranche timeline + NAV update + yield.
- Debt cards: outstanding, EMI due chip, progress bar (paid vs original), "Simulate prepayment" CTA (your killer feature — surface it!).
- Goals: ring cards + "Add money" (linked transfer). Plans: calendar-ish list with pay buttons.

### People
- Contact cards: avatar initial, net position chip (owes you / you owe), last activity. Detail = entry timeline + settle sheet + reminder button.

### More
- Grid of feature tiles (Reports, Documents, Notes, Calculators, Health, Import, Family, Settings, Security). Essentials users discover Pro here — each tile gets a one-line plain-language description ("See where every rupee went").

### Onboarding (rewrite)
3 steps, progress dots: ① Name your vault + currency (big friendly inputs) → ② Password with live strength meter + "why we can't reset it" honest note → ③ First account + "Explore with demo data" toggle. Ends on Home with a 3-tip coach-mark tour (dismissible). Lock screen: centered vault mark, PIN dots with shake-on-error, duress flows unchanged visually.

---

## 8. Accessibility checklist (non-negotiable)
- Remove `user-scalable=no, maximum-scale=1` from index.html.
- Contrast ≥4.5:1 body / ≥3:1 large & UI (mari-500 text on white fails — use mari-700 `#97600A` for text on light).
- Focus-visible rings everywhere; modal focus trap + `Esc` + return-focus (audit Modal.tsx).
- `aria-live=polite` on count-up containers (announce final value once, not every frame); privacy mode announces "amounts hidden".
- Hit areas ≥44px; swipe actions always have button equivalents.
- Reduced motion honored globally.
- Amounts readable by screen readers as "rupees forty-eight lakh…", via `aria-label` with formatted words (Indian format).

---

## 9. Implementation order (maps to Roadmap Phase 2–3)

1. **Token purge + theme reduction** (2–3 d): define §2 tokens in `index.css`, rewrite `tailwind.config.js` (drop brand/navy legacy, add `dur`/`ease`/`shadow` tokens), sed-replace slate/hardcoded classes per view, rewrite StatCard. *Everything else builds on this.*
2. **Fonts** (0.5 d): self-host 2 woff2, delete CDN links.
3. **Primitives** (3–4 d): Button/Card/Input/Badge/Toast/Skeleton per §5; DialogContext replaces all alerts; ErrorBoundary.
4. **Home + QuickAdd v2** (4–5 d): hero, stat trio, insight card, amount-first sheet, frequent chips.
5. **Nav IA + Essentials/Pro + Ctrl+K** (3–4 d).
6. **Lists & rows** (3 d): TxRow, swipe, virtualization, stagger.
7. **Remaining screens** (5–7 d): Money/Grow/People/More/onboarding per §7.
8. **Micro-moments + a11y pass** (2–3 d).

**Tailwind config starter:**
```js
// tailwind.config.js (v2 core)
theme: { extend: {
  colors: {
    bg:'var(--bg)', card:'var(--card)', card2:'var(--card-2)',
    ink:'var(--ink)', muted:'var(--muted)', line:'var(--line)',
    pine:{DEFAULT:'var(--pine-600)',strong:'var(--pine-700)',soft:'var(--pine-soft)'},
    mari:{DEFAULT:'var(--mari-500)',soft:'var(--mari-soft)'},
    flare:{DEFAULT:'var(--flare-500)',soft:'var(--flare-soft)'},
    sky:{DEFAULT:'var(--sky-500)',soft:'var(--sky-soft)'},
  },
  fontFamily: { display:['"Bricolage Grotesque"','system-ui'], body:['"IBM Plex Sans"','system-ui'], mono:['"IBM Plex Mono"','monospace'] },
  borderRadius: { card:'20px', inner:'14px', btn:'12px', sheet:'24px' },
  transitionDuration: { 1:'150ms', 2:'240ms', 3:'400ms' },
  transitionTimingFunction: { out:'cubic-bezier(0.22,0.9,0.3,1)', inout:'cubic-bezier(0.65,0,0.35,1)' },
  boxShadow: { card:'0 1px 2px rgba(23,37,29,.05), 0 12px 32px -20px rgba(23,37,29,.28)' },
}}
```

---

## 10. What to delete (simplicity is subtraction)
- 6 of 10 themes · 3 of 5 font families · the obfuscator · `test_ui.html` from root (ship it as the real Essentials mode instead) · 7-mode QuickAdd tabs (→5) · 16-item default nav (→5 hubs) · every native `alert()` · every `as any` in money code · the "zero network" README claim (replace with the honest one).

**North star:** a first-time user records an expense in <10 seconds without a tutorial; a power user never touches the mouse. Same app, two lenses.