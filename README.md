# GrowLedger — Count it. Grow it.

**The personal finance ledger that tracks every rupee and grows your wealth — accounts, investments, loans and udhar, all in one place.**

Offline by default. The only network use is the optional update check. Zero telemetry, zero ads, and client-side **AES-256-GCM** encrypted at rest. Built with care by **Krish Patel** under the MIT License.

---

## Highlights in v2.0.0
- **Calm Money UI & 3 Curated Palettes**: *Pine*, *Neel (Indigo)*, and *Gulal (Plum)* in both **Light & Dark** modes, with high-contrast bare-eye readability.
- **Essentials & Pro Lens**: Start simple with daily spending and bank balances, or switch to Pro Mode for SIPs, Loans, Calculators, and Tax Reports.
- **Global Floating `+ Quick Add` & `Ctrl+K` Command Palette**:
  - Instant math evaluation right inside Search (`150+150 = 300`) and Quick Add Amount (`450+120`).
  - Top 4 frequent categories + searchable dropdown, last-used account memory, custom UI date picker & dropdowns, and collapsible Notes/Tags/Attachments.
- **Built-In Standard Basic Calculator + Persistent Financial Calculators**: Basic Calculator with saved tape + SIP, Loan Schedule, Step-Up SIP, Lumpsum, SWP, and FIRE calculators that remember your numbers across tabs.
- **AES-256-GCM Encrypted Auto-Backup on Close**: Desktop & Android save local encrypted snapshots on exit; Browser auto-downloads an encrypted `.growledger` file before closing the tab (unlocks with your Master Vault Password).
- **Skippable 3-Step Onboarding Quick Tour**: Appears once for every newly created vault.

---

## Downloads (v2.0.0)
Pre-built installers are published automatically via GitHub Releases:
- **Android**: `.apk`
- **Windows**: Setup `.exe` & Portable `.exe`
- **Linux**: `.AppImage`, `.deb`, `.tar.gz`
- **macOS**: `.dmg` & `.zip`
- **Web / PWA**: `growledger-v2.0.0.zip`

---

## Local Development

```bash
npm install
npm run dev        # Start Vite dev server
npm test           # Run Vitest unit & round-trip tests
npm run build      # TypeScript check + Vite production + PWA build
```

## License
MIT © Krish Patel
