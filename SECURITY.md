# Security Policy

## Reporting a Vulnerability

If you discover a security or privacy vulnerability in KhataGHAR, please report it responsibly by emailing **support@khataghar.org** or opening a private GitHub Security Advisory instead of a public issue.

## Cryptographic & Network Guarantees

- **At-rest encryption:** Vault records are encrypted locally using AES-256-GCM with keys derived via PBKDF2-SHA256 (600,000 iterations, random 16-byte salt per vault, non-extractable `CryptoKey`).
- **Offline by default:** Fonts are bundled locally. No analytics, telemetry, or cloud database is used.
- **Optional update checks:** Release checks against `api.github.com` are opt-in and disabled by default.
- **Device sync:** Cloud-relay P2P sync is disabled; use encrypted `.khataghar` backup files for transferring vaults between devices.
