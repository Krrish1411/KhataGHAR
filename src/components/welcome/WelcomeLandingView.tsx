import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme, type CuratedPalette } from '../../context/ThemeContext';
import { TypewriterHeadline, AssembleBlock, ScrollProgressBar } from './AnimatedWelcomeEffects';
import { createVault } from '../../services/storage';
import { generateDemoDataset } from '../../services/demoData';
import { encryptData, deriveKey } from '../../services/crypto';
import { db } from '../../db';
import { OnboardingModal } from '../security/OnboardingModal';
import { importVaultEncrypted, importPlainSnapshot } from '../../services/backup';
import type { EncryptedRecord } from '../../types';
import {
  Shield,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Lock,
  TrendingUp,
  Eye,
  EyeOff,
  Zap,
  X,
  IndianRupee,
  ChevronRight,
  ShieldCheck,
  FileSpreadsheet,
  Users,
  PieChart,
  Wallet,
  Coins,
  Scale,
  Moon,
  Sun,
  KeyRound,
  Download,
  Upload,
  ArrowLeft,
  ArrowLeftRight,
  ExternalLink,
  Smartphone,
  Monitor,
  Cpu,
  Apple,
  Globe,
  Fingerprint,
  Copy,
  Check,
  Radio,
  Sliders,
  Crown,
  Mail,
  RotateCcw,
  Play,
  Pause,
} from 'lucide-react';
import { APP_VERSION } from '../../types';
import { AnimatedNumber } from '../common/AnimatedNumber';

interface WelcomeLandingViewProps {
  onBackToLock?: () => void;
  canGoBackToLock?: boolean;
}

export const WelcomeLandingView: React.FC<WelcomeLandingViewProps> = ({
  onBackToLock,
  canGoBackToLock = false,
}) => {
  const { setSessionCredentials, refreshVaultList, allVaults } = useAuth();
  const { effectiveTheme, setMode, palette, setPalette } = useTheme();

  const isDark = effectiveTheme === 'dark';

  const handleToggleTheme = () => {
    setMode(isDark ? 'light' : 'dark');
  };

  const containerRef = useRef<HTMLDivElement>(null);

  // Smooth scroll helper that accounts for sticky header offset
  const scrollToSection = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el && containerRef.current) {
      const headerHeight = 72;
      const elRect = el.getBoundingClientRect();
      const containerRect = containerRef.current.getBoundingClientRect();
      const targetScrollTop =
        containerRef.current.scrollTop + (elRect.top - containerRect.top) - headerHeight;
      containerRef.current.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: 'smooth',
      });
    } else if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isRestoreOpen, setIsRestoreOpen] = useState(false);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [demoError, setDemoError] = useState('');

  // Restore Modal state
  const [backupFileText, setBackupFileText] = useState('');
  const [backupFileName, setBackupFileName] = useState('');
  const [backupSecret, setBackupSecret] = useState('');
  const [confirmBackupSecret, setConfirmBackupSecret] = useState('');
  const [showRestoreSecret, setShowRestoreSecret] = useState(false);
  const [isFileEncrypted, setIsFileEncrypted] = useState(true);
  const [restoreError, setRestoreError] = useState('');
  const [restoreSuccess, setRestoreSuccess] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);

  // Close modals on Escape key
  useEffect(() => {
    if (!isRestoreOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsRestoreOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isRestoreOpen]);

  // Interactive Simulator State (Financial Dopamine & Engagement)
  const [simTab, setSimTab] = useState<'sip' | 'burn' | 'decoy'>('sip');

  // SIP Simulator State
  const [sipMonthly, setSipMonthly] = useState<number>(10000);
  const [sipRate, setSipRate] = useState<number>(13); // 13% CAGR (Nifty 50 average)
  const [sipYears, setSipYears] = useState<number>(10);

  // Burn Radar Simulator State
  const [monthlyBurn, setMonthlyBurn] = useState<number>(45000);
  const [liquidReserves, setLiquidReserves] = useState<number>(360000);

  // Decoy Vault Simulator State
  const [isDecoyActive, setIsDecoyActive] = useState<boolean>(false);

  // Calculate SIP Future Value
  const monthlyRate = sipRate / 12 / 100;
  const totalMonths = sipYears * 12;
  const totalInvested = sipMonthly * totalMonths;
  const futureValue =
    monthlyRate > 0
      ? sipMonthly * ((Math.pow(1 + monthlyRate, totalMonths) - 1) / monthlyRate) * (1 + monthlyRate)
      : totalInvested;
  const wealthGain = Math.max(0, futureValue - totalInvested);

  const formatRupee = (amt: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Math.round(amt));
  };

  // Calculate Burn Runway
  const runwayMonths = monthlyBurn > 0 ? (liquidReserves / monthlyBurn).toFixed(1) : '∞';

  // Platform Downloads State & PWA prompt
  const [activeDownloadDetail, setActiveDownloadDetail] = useState<'ios' | 'android' | null>(null);
  const [copiedSha, setCopiedSha] = useState(false);
  const [pwaPrompt, setPwaPrompt] = useState<any>(() =>
    typeof window !== 'undefined' ? (window as any).__pwaInstallPrompt || null : null
  );

  const handleToggleDetail = (tab: 'ios' | 'android') => {
    setActiveDownloadDetail((prev) => {
      const next = prev === tab ? null : tab;
      if (next) {
        setTimeout(() => {
          const id = next === 'ios' ? 'ios-guide' : 'apk-security';
          const el = document.getElementById(id);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, 60);
      }
      return next;
    });
  };

  useEffect(() => {
    const handlePwaPrompt = () => {
      setPwaPrompt((window as any).__pwaInstallPrompt || null);
    };
    window.addEventListener('pwa-prompt-available', handlePwaPrompt);
    return () => window.removeEventListener('pwa-prompt-available', handlePwaPrompt);
  }, []);

  const handleInstallPwa = () => {
    if (pwaPrompt) {
      pwaPrompt.prompt();
      pwaPrompt.userChoice.then(() => {
        (window as any).__pwaInstallPrompt = null;
        setPwaPrompt(null);
      });
    } else {
      setIsCreateOpen(true);
    }
  };

  const handleCopySha = () => {
    const cmd = 'sha256sum GrowLedger-1.0.0.apk';
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(cmd)
        .then(() => {
          setCopiedSha(true);
          setTimeout(() => setCopiedSha(false), 2500);
        })
        .catch(() => {});
    }
  };

  // 1-Click Instant Demo Exploration
  const handleExploreDemo = async () => {
    setIsLoadingDemo(true);
    setDemoError('');
    try {
      const demoPassword = 'DemoPassword123!@';

      const existingDemo = allVaults.find((v) => v.isDemo || v.name.toLowerCase().includes('demo'));
      if (existingDemo) {
        const key = await deriveKey(demoPassword, existingDemo.salt);
        setSessionCredentials(existingDemo, key);
        localStorage.setItem('khataghar_welcome_seen', 'true');
        return;
      }

      const demoVaultName = 'Demo Enclave (Krish Patel)';

      const { vault, key } = await createVault({
        name: demoVaultName,
        password: demoPassword,
        currency: 'INR',
        numberFormat: 'indian',
        fyStartMonth: 4,
        isPrimary: allVaults.length === 0,
      });

      vault.isDemo = true;
      await db.vaults.put(vault);

      const demo = generateDemoDataset(vault.id, 'INR');

      const recordsToStore: EncryptedRecord[] = [];
      const encryptList = async (items: any[], type: EncryptedRecord['type']) => {
        for (const item of items) {
          const enc = await encryptData(item, key);
          recordsToStore.push({
            id: item.id,
            vaultId: vault.id,
            type,
            iv: enc.iv,
            ciphertext: enc.ciphertext,
            updatedAt: item.updatedAt || new Date().toISOString(),
          });
        }
      };

      await encryptList(demo.accounts, 'account');
      await encryptList(demo.transactions, 'transaction');
      await encryptList(demo.categories, 'category');
      await encryptList(demo.peopleLedger, 'people');
      await encryptList(demo.budgets, 'budget');
      await encryptList(demo.goals, 'goal');
      await encryptList(demo.assets, 'asset');
      await encryptList(demo.liabilities, 'liability');
      await encryptList(demo.plannedExpenses, 'plan');

      await db.records.bulkPut(recordsToStore);

      await refreshVaultList();
      setSessionCredentials(vault, key);
      localStorage.setItem('khataghar_welcome_seen', 'true');
    } catch (err: any) {
      setDemoError(err?.message || 'Failed to initialize demo data');
    } finally {
      setIsLoadingDemo(false);
    }
  };

  const handleRestoreFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBackupFileName(f.name);
    setRestoreError('');
    setRestoreSuccess('');
    const r = new FileReader();
    r.onload = (evt) => {
      const content = evt.target?.result as string;
      setBackupFileText(content);
      try {
        const parsed = JSON.parse(content);
        if (parsed.format === 'khataghar-portable-snapshot' && !parsed.isEncrypted) {
          setIsFileEncrypted(false);
        } else {
          setIsFileEncrypted(true);
        }
      } catch {
        setIsFileEncrypted(true);
      }
    };
    r.readAsText(f);
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupFileText) return;
    setIsRestoring(true);
    setRestoreError('');
    setRestoreSuccess('');

    try {
      if (!isFileEncrypted) {
        if (!backupSecret) {
          setRestoreError('Please enter a master password to protect this vault on your device.');
          setIsRestoring(false);
          return;
        }
        if (backupSecret.length < 6) {
          setRestoreError('Master password must be at least 6 characters.');
          setIsRestoring(false);
          return;
        }
        if (backupSecret !== confirmBackupSecret) {
          setRestoreError('Master passwords do not match.');
          setIsRestoring(false);
          return;
        }

        const imported = await importPlainSnapshot(backupFileText, backupSecret);
        setRestoreSuccess(`Vault "${imported.vault.name}" restored successfully! Opening…`);
        await refreshVaultList();
        setTimeout(() => {
          setSessionCredentials(imported.vault, imported.key);
          localStorage.setItem('khataghar_welcome_seen', 'true');
          setIsRestoreOpen(false);
          if (onBackToLock) onBackToLock();
        }, 900);
      } else {
        if (!backupSecret) {
          setRestoreError('Please enter your backup passphrase.');
          setIsRestoring(false);
          return;
        }

        const imported = await importVaultEncrypted(backupFileText, backupSecret);
        setRestoreSuccess(`Vault "${imported.vault.name}" decrypted and restored! Opening…`);
        await refreshVaultList();
        setTimeout(() => {
          setSessionCredentials(imported.vault, imported.key);
          localStorage.setItem('khataghar_welcome_seen', 'true');
          setIsRestoreOpen(false);
          if (onBackToLock) onBackToLock();
        }, 900);
      }
    } catch (err: any) {
      setRestoreError(err?.message || 'Restore failed. Check file and passphrase.');
    } finally {
      setIsRestoring(false);
    }
  };

  // 8 Core Pillars
  const pillars = [
    {
      icon: TrendingUp,
      title: 'Smart SIP Lot Merging',
      tag: 'Portfolio',
      color: '#12855a',
      desc: 'Instead of messy separate lines for every ₹5,000 monthly SIP debit, GrowLedger merges them into clean, consolidated mutual fund holding cards.',
      bullets: [
        'Automatic tranche unit aggregation',
        'Weighted average purchase cost tracking',
        'Real-time portfolio revaluation on NAV updates',
        'Instant equity vs debt asset class allocation',
      ],
    },
    {
      icon: EyeOff,
      title: 'Duress PIN & Decoy Vault',
      tag: 'Anti-Extortion',
      color: '#c47a05',
      desc: 'If physically coerced to unlock your device, enter your secret Decoy PIN. The app opens a plausible dummy vault showing small pocket cash and daily tea spends.',
      bullets: [
        'Independent PBKDF2 salt and decoy key derivation',
        'Completely hides real estate, gold, and stock holdings',
        'Zero cryptographic forensic trace of the master safe',
        'Works offline in high-stress physical situations',
      ],
    },
    {
      icon: PieChart,
      title: '8-Month Cashflow Burn Radar',
      tag: 'Security Runway',
      color: '#12855a',
      desc: 'Answers the most critical family security question: "If all household income vanished today, how many months can your family survive on liquid bank reserves?"',
      bullets: [
        'Real-time liquid cash vs fixed burn velocity',
        'Visual runway safety zones (Critical / Secure / Sovereign)',
        'Excludes illiquid assets (jewelry & property) from cash runway',
        'What-if sliders for expense reduction and emergency planning',
      ],
    },
    {
      icon: Scale,
      title: 'Debt Freedom Accelerator',
      tag: 'Liability Strategy',
      color: '#b93550',
      desc: 'Calculates the exact interest and years shaved off your home loan or education debt by making modest prepayments, compared against index fund returns.',
      bullets: [
        'Avalanche (highest interest) vs Snowball payoff projections',
        'Exact interest saved from ₹2,000 extra monthly principal',
        'Opportunity cost comparison against Nifty 50 compounding',
        'Visual debt-free milestone countdown calendar',
      ],
    },
    {
      icon: Coins,
      title: 'True Double-Entry Wealth Accounting',
      tag: 'Mathematical Truth',
      color: '#12855a',
      desc: 'Other apps falsely treat buying ₹50,000 of gold or stocks as an "expense" that artificially decreases your net worth. GrowLedger treats it as an equity transfer.',
      bullets: [
        'Liquid bank balances decrease while Capital Asset equity increases',
        'Zero false drops in your calculated net worth',
        'Precise tracking of physical gold (24K/22K grams & hallmark)',
        'Automated transfer reconciliation between your bank accounts',
      ],
    },
    {
      icon: Users,
      title: 'Custodial Funds ("Not Your Money")',
      tag: 'Trust Ledger',
      color: '#388dcb',
      desc: 'Track money held in trust for parents, siblings, or friends, emergency borrowings, and shared group balances so you never accidentally spend custodial capital.',
      bullets: [
        'Segregated view of personal vs custodial liquidity',
        'Tracks friend-to-friend interest-free emergency loans',
        'Automatic integration into total household liabilities',
        'Generates clean WhatsApp settlement summaries',
      ],
    },
    {
      icon: FileSpreadsheet,
      title: 'Indian Schedule-AL Ready',
      tag: 'Compliance',
      color: '#12855a',
      desc: 'Pre-organizes your real estate properties, EPF/PPF, physical gold jewelry, and demat shares in the exact schedule format required for Indian Income Tax filings.',
      bullets: [
        'Direct mapping to Schedule AL (Assets and Liabilities)',
        'Financial Year (April 1 – March 31) accounting baselines',
        'Crisp PDF and Excel exports ready for your Chartered Accountant',
        'Zero cloud uploads to any third-party tax portals',
      ],
    },
    {
      icon: ShieldCheck,
      title: 'Portable .khataghar Encrypted Backups',
      tag: 'Zero Cloud',
      color: '#06b6d4',
      desc: 'Move your money book between your laptop, phone, and tablet using encrypted .khataghar backup files — zero cloud databases, zero third-party relays.',
      bullets: [
        'AES-256-GCM encrypted backup snapshots with per-record IVs',
        'Zero external servers or relay infrastructure required',
        'Essentials & Pro modes — simple by default, deep when needed',
        'Unified Bills & EMI autopilot keeps balances and reminders in sync',
      ],
    },
  ];

  // Cross-Platform Ecosystem
  const platforms = [
    {
      os: 'Windows',
      icon: Monitor,
      type: '64-bit Setup & Portable .exe',
      ext: '.exe',
      size: '88 MB',
      href: `https://github.com/Krrish1411/GrowLedger/releases/download/v${APP_VERSION}/GrowLedger-Windows-Setup-${APP_VERSION}.exe`,
      badge: 'Production Ready',
      note: 'Instant offline installer with native Chromium sandbox',
      action: 'download',
    },
    {
      os: 'macOS',
      icon: Monitor,
      type: 'Universal DMG (Apple Silicon & Intel)',
      ext: '.dmg',
      size: '95 MB',
      href: 'https://github.com/Krrish1411/GrowLedger/releases/latest',
      badge: 'Universal Binary',
      note: 'Native arm64 + x64 with full macOS shortcut support',
      action: 'download',
    },
    {
      os: 'Linux',
      icon: Cpu,
      type: 'Universal AppImage & Debian .deb',
      ext: '.AppImage',
      size: '90 MB',
      href: `https://github.com/Krrish1411/GrowLedger/releases/download/v${APP_VERSION}/GrowLedger-Linux-${APP_VERSION}-x64.AppImage`,
      badge: 'Self-Contained',
      note: 'Runs on Ubuntu, Fedora, Arch, and Debian out-of-the-box',
      action: 'download',
    },
    {
      os: 'Android',
      icon: Smartphone,
      type: 'Native Arm64 APK Release',
      ext: '.apk',
      size: '6.5 MB',
      href: '#apk-security',
      badge: '0/70 Clean Scan',
      note: 'Encrypted IndexedDB with portable .khataghar backup restore',
      action: 'toggle-android',
    },
    {
      os: 'iOS / iPadOS',
      icon: Apple,
      type: 'Progressive Web App (PWA)',
      ext: 'PWA',
      size: 'Instant',
      href: '#ios-guide',
      badge: 'Safari PWA',
      note: 'Safari > Share > Add to Home Screen for native standalone feel',
      action: 'toggle-ios',
    },
    {
      os: 'Web Browser',
      icon: Globe,
      type: '100% Sandboxed Instant Safe',
      ext: 'PWA',
      size: 'Zero MB',
      href: '#',
      badge: 'Instant Boot',
      note: 'Runs strictly client-side with zero external network tracking',
      action: 'launch-web',
    },
  ];

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 h-full w-full overflow-y-auto overflow-x-hidden scroll-smooth bg-ground text-ink select-text z-50 overscroll-y-auto cursor-default transition-colors duration-200"
      style={{
        paddingBottom: 'max(calc(env(safe-area-inset-bottom, 12px) + 32px), 64px)',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {/* Ambient Liquid Mesh Background Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden select-none z-0">
        <div
          className="absolute -top-[15%] -left-[10%] h-[350px] w-[350px] sm:h-[550px] sm:w-[650px] rounded-full blur-[80px] sm:blur-[130px] opacity-25 dark:opacity-20 animate-pulse"
          style={{
            background: 'radial-gradient(circle, #12855a 0%, transparent 70%)',
            animationDuration: '9s',
          }}
        />
        <div
          className="absolute -top-[10%] -right-[10%] h-[350px] w-[350px] sm:h-[600px] sm:w-[700px] rounded-full blur-[80px] sm:blur-[140px] opacity-20 dark:opacity-15"
          style={{
            background: 'radial-gradient(circle, rgba(14, 81, 56, 0.4) 0%, rgba(56, 141, 203, 0.2) 50%, transparent 70%)',
          }}
        />
        <div
          className="absolute bottom-[-15%] left-[20%] h-[350px] w-[350px] sm:h-[500px] sm:w-[700px] rounded-full blur-[90px] sm:blur-[150px] opacity-20 dark:opacity-15"
          style={{
            background: 'radial-gradient(circle, rgba(232, 148, 10, 0.3) 0%, rgba(18, 133, 90, 0.18) 50%, transparent 70%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
            backgroundSize: '32px 32px',
          }}
        />
      </div>

      {/* Top Header Navigation Bar (Mobile Native Optimized with Safe Area) */}
      <header
        className="sticky top-0 z-50 w-full border-b border-line bg-card/95 backdrop-blur-xl select-none transition-colors shadow-xs"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <ScrollProgressBar containerRef={containerRef} />
        <div className="w-full flex items-center justify-between px-3 sm:px-8 md:px-12 py-2 sm:py-3 gap-1.5 sm:gap-2">
          {/* Brand Logo & Version Badge */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="relative flex items-center justify-center shrink-0">
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl bg-pine-700 text-white shadow-xs">
                <IndianRupee className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.5]" />
              </div>
              <div className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-card animate-pulse" />
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-display text-base sm:text-2xl font-black tracking-tight text-ink whitespace-nowrap">
                GrowLedger
              </span>
              <span className="hidden sm:inline-flex rounded-full border border-line bg-moss px-2 py-0.5 text-xs font-mono font-bold tracking-wide text-pine-600 dark:text-pine-400 whitespace-nowrap">
                v{APP_VERSION} Sovereign
              </span>
              <a
                href="https://github.com/Krrish1411/GrowLedger"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden lg:inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
                title="100% Free & Open Source on GitHub (MIT License)"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Open Source</span>
              </a>
              <span className="sm:hidden rounded-full border border-line bg-moss px-1.5 py-0.5 text-xs font-mono font-bold text-pine-600 dark:text-pine-400">
                v{APP_VERSION}
              </span>
            </div>
          </div>

          {/* Center Navigation Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-5">
            <a
              href="#interactive-demo"
              onClick={(e) => scrollToSection(e, 'interactive-demo')}
              className="text-xs font-bold text-muted hover:text-pine-600 dark:hover:text-pine-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              Live Sandbox
            </a>
            <a
              href="#pillars"
              onClick={(e) => scrollToSection(e, 'pillars')}
              className="text-xs font-bold text-muted hover:text-pine-600 dark:hover:text-pine-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              Capabilities
            </a>
            <a
              href="#comparison"
              onClick={(e) => scrollToSection(e, 'comparison')}
              className="text-xs font-bold text-muted hover:text-pine-600 dark:hover:text-pine-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              Why GrowLedger
            </a>
            <a
              href="#downloads"
              onClick={(e) => scrollToSection(e, 'downloads')}
              className="text-xs font-bold text-muted hover:text-pine-600 dark:hover:text-pine-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              Downloads
            </a>
            <a
              href="https://github.com/Krrish1411/GrowLedger"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-muted hover:text-pine-600 dark:hover:text-pine-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Source Code</span>
              <ExternalLink size={11} />
            </a>
            <a
              href="#philosophy"
              onClick={(e) => scrollToSection(e, 'philosophy')}
              className="text-xs font-bold text-muted hover:text-pine-600 dark:hover:text-pine-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              Philosophy
            </a>
          </nav>

          {/* Right Action Items: Palette Dots + Dark Mode Toggle + GitHub + Restore + Create */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">

            {/* Calm Money v3 Palette Dots */}
            <div className="hidden xl:flex items-center gap-1 px-1">
              {(
                [
                  { id: 'pine', color: '#12855A', label: 'Pine' },
                  { id: 'neel', color: '#4F46E5', label: 'Neel' },
                  { id: 'gulal', color: '#A21D6B', label: 'Gulal' },
                ] as Array<{ id: CuratedPalette; color: string; label: string }>
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPalette(p.id)}
                  title={`${p.label} theme`}
                  aria-label={`${p.label} theme`}
                  className={`w-4 h-4 rounded-full border border-card cursor-pointer transition-transform ${
                    palette === p.id ? 'ring-2 ring-ink scale-110' : 'ring-1 ring-line opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: p.color }}
                />
              ))}
            </div>
            {/* Dark / Light Mode Toggle */}
            <button
              onClick={handleToggleTheme}
              className="flex items-center justify-center gap-1 rounded-xl border border-line bg-card p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-bold text-ink transition-all hover:bg-moss active:scale-95 shadow-xs cursor-pointer shrink-0"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme mode"
            >
              {isDark ? (
                <>
                  <Sun size={14} className="text-amber-400 shrink-0" />
                  <span className="hidden md:inline uppercase tracking-wider font-extrabold text-xs">Light</span>
                </>
              ) : (
                <>
                  <Moon size={14} className="text-pine-600 shrink-0" />
                  <span className="hidden md:inline uppercase tracking-wider font-extrabold text-xs">Dark</span>
                </>
              )}
            </button>

            {/* GitHub Repository Star Link */}
            <a
              href="https://github.com/Krrish1411/GrowLedger"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-card p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-bold text-ink transition-all hover:bg-moss active:scale-95 shadow-xs cursor-pointer shrink-0"
              title="View full source code & star on GitHub"
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
              </svg>
              <span className="hidden md:inline font-bold">GitHub</span>
            </a>

            {/* Restore Old Vault Header Button */}
            <button
              onClick={() => {
                setRestoreError('');
                setRestoreSuccess('');
                setBackupFileText('');
                setBackupFileName('');
                setBackupSecret('');
                setConfirmBackupSecret('');
                setShowRestoreSecret(false);
                setIsFileEncrypted(true);
                setIsRestoreOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-card p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-bold text-ink transition-all hover:bg-moss active:scale-95 shadow-xs cursor-pointer shrink-0"
              title="Restore existing vault from .khataghar backup or snapshot"
            >
              <Upload size={14} className="text-pine-600 shrink-0" />
              <span className="hidden sm:inline font-bold">Restore Vault</span>
            </button>

            {/* Official Buy Me a Coffee Button */}
            <a
              href="https://buymeacoffee.com/Krrish1411"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-bold shadow-xs transition-all hover:scale-[1.03] active:scale-[0.97] border border-black/80 shrink-0 cursor-pointer whitespace-nowrap"
              style={{
                background: '#FFDD00',
                color: '#000000',
              }}
              title="Support independent development on Buy Me a Coffee"
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M20 8h-1V6c0-1.1-.9-2-2-2H3c-1.1 0-2 .9-2 2v10c0 2.2 1.8 4 4 4h10c2.2 0 4-1.8 4-4v-2h1c1.7 0 3-1.3 3-3s-1.3-3-3-3zm-3 8c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V6h14v10zm3-4h-1v-2h1c.6 0 1 .4 1 1s-.4 1-1 1z" fill="#000000"/>
                <path d="M6 9h2v4H6zm4 0h2v4h-2zm4 0h2v4h-2z" fill="#ffffff"/>
              </svg>
              <span className="hidden sm:inline font-bold tracking-tight text-xs sm:text-xs">Buy me a coffee</span>
            </a>

            {/* If user can go back to Lock Screen (clean single-line button) */}
            {canGoBackToLock && onBackToLock && (
              <button
                onClick={onBackToLock}
                className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl border border-line bg-card hover:bg-moss text-xs font-bold text-ink whitespace-nowrap shrink-0 transition-all cursor-pointer shadow-xs"
                title="Back to Vault Lock"
              >
                <ArrowLeft size={13} className="shrink-0" />
                <span className="hidden xs:inline">Back to Lock</span>
                <span className="xs:hidden">Lock</span>
              </button>
            )}

            {/* Primary Action Button */}
            <button
              onClick={() => setIsCreateOpen(true)}
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-xl bg-pine-700 hover:bg-pine-600 text-white px-2.5 sm:px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-all shadow-sm shadow-pine-900/20 active:scale-95 cursor-pointer"
            >
              <KeyRound size={13} className="shrink-0" />
              <span className="hidden sm:inline">Create Master Vault</span>
              <span className="sm:hidden">Create</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative z-10 mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 py-5 sm:py-12 space-y-10 sm:space-y-20">
        
        {/* HERO SECTION: Live Typing + Assembling Cards */}
        <section className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center pt-1 sm:pt-2">

          {/* Left Column: Authoritative Message & Psychological Hooks */}
          <AssembleBlock direction="left" className="lg:col-span-6 space-y-4 sm:space-y-5 text-left">

            {/* Trust Pill */}
            <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-line bg-card px-3 py-1 sm:px-3.5 sm:py-1.5 shadow-xs max-w-full">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="sm:hidden text-xs font-bold tracking-tight text-ink truncate">
                100% Free &amp; Open Source · Offline AES-256
              </span>
              <span className="hidden sm:inline text-xs sm:text-sm font-bold tracking-wide text-ink">
                100% Free &amp; Open Source (MIT) · Zero Telemetry · Offline AES-256-GCM
              </span>
            </div>

            {/* Live Typewriter Headline */}
            <TypewriterHeadline
              text="GrowLedger."
              accentText="Count it. Grow it."
              className="font-display text-2xl sm:text-4xl lg:text-[46px] font-black tracking-tight leading-[1.15] text-ink min-h-[2.4em] sm:min-h-[2.3em]"
            />

            {/* Sub-headline */}
            <p className="text-sm sm:text-lg text-ink font-normal leading-relaxed max-w-xl">
              The personal finance ledger that tracks every rupee and grows your wealth — accounts, investments, loans and udhar, all in one place.{' '}
              <strong className="text-ink font-bold">
                100% Free &amp; Open Source (MIT) — Encrypted on-device with zero subscriptions and zero telemetry.
              </strong>
            </p>

            {/* Psychological Reassurance Banner (Overwhelm Mitigation) */}
            <div className="rounded-2xl border border-line bg-card p-3.5 sm:p-4 shadow-sm transition-all duration-300 hover:border-pine-500 group">
              <div className="flex items-start gap-2.5 sm:gap-3">
                <div className="p-2 sm:p-2.5 rounded-xl bg-pine-50 dark:bg-pine-950/60 text-pine-600 dark:text-pine-400 shrink-0 group-hover:scale-105 transition-transform">
                  <Sparkles size={18} className="sm:w-5 sm:h-5" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-ink">
                    Full Financial Power, Zero Overwhelm
                  </h4>
                  <p className="mt-0.5 sm:mt-1 text-sm sm:text-sm text-muted leading-relaxed font-normal">
                    Start in Essentials mode with just your bank balance or daily expenses. Switch to Pro whenever you want assets, loans, calculators, Ctrl+K search, and tax reports.
                  </p>
                </div>
              </div>
            </div>

            {demoError && (
              <div className="p-3 rounded-xl bg-flare-100/80 border border-flare-500/30 text-flare-600 text-xs font-semibold">
                {demoError}
              </div>
            )}

            {/* Call to Actions (Full Width Stack on Mobile, Inline on Desktop) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1 flex-wrap">
              <button
                onClick={() => setIsCreateOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-pine-700 hover:bg-pine-600 px-6 sm:px-7 py-3 text-sm sm:text-base font-bold text-white shadow-lg shadow-pine-900/25 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <KeyRound size={17} />
                <span>Create Master Vault</span>
                <ArrowRight size={17} />
              </button>

              <button
                onClick={() => {
                  setRestoreError('');
                  setRestoreSuccess('');
                  setBackupFileText('');
                  setBackupFileName('');
                  setBackupSecret('');
                  setConfirmBackupSecret('');
                  setShowRestoreSecret(false);
                  setIsFileEncrypted(true);
                  setIsRestoreOpen(true);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-pine-500/40 bg-card hover:bg-moss px-4 sm:px-5 py-3 text-sm sm:text-base font-bold text-ink shadow-xs transition-all hover:scale-[1.01] cursor-pointer text-center"
                title="Restore an existing .khataghar backup or snapshot"
              >
                <Upload size={17} className="text-pine-600 dark:text-pine-400" />
                <span>Restore Old Vault</span>
              </button>

              <button
                onClick={handleExploreDemo}
                disabled={isLoadingDemo}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-card hover:bg-moss px-4 sm:px-5 py-3 text-sm sm:text-base font-bold text-ink shadow-xs transition-all hover:scale-[1.01] cursor-pointer text-center"
              >
                <Sparkles size={17} className="text-pine-600 dark:text-pine-400" />
                <span>{isLoadingDemo ? 'Setting Up Demo…' : 'Explore 12-Month Demo'}</span>
              </button>

              <a
                href="#downloads"
                onClick={(e) => scrollToSection(e, 'downloads')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-card hover:bg-moss px-4 sm:px-5 py-3 text-sm sm:text-base font-bold text-ink shadow-xs transition-all hover:scale-[1.01] cursor-pointer text-center"
              >
                <Download size={17} className="text-pine-600 dark:text-pine-400" />
                <span>Download Apps</span>
              </a>
            </div>

            {/* 4 Core Value Pillars Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 pt-3 sm:pt-4 border-t border-line text-center sm:text-left">
              <div className="space-y-0.5">
                <div className="text-xs sm:text-xs font-bold uppercase tracking-wider text-muted">Speed</div>
                <div className="text-xs sm:text-base font-extrabold text-ink">Sub-5ms Boot</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-xs sm:text-xs font-bold uppercase tracking-wider text-muted">Security</div>
                <div className="text-xs sm:text-base font-extrabold text-ink">
                  <span className="sm:hidden">Hardware AES</span>
                  <span className="hidden sm:inline">Hardware AES-256</span>
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-xs sm:text-xs font-bold uppercase tracking-wider text-muted">Pricing</div>
                <div className="text-xs sm:text-base font-extrabold text-pine-600 dark:text-pine-400">
                  <span className="sm:hidden">$0 · Forever</span>
                  <span className="hidden sm:inline">$0 · No Paywalls</span>
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-xs sm:text-xs font-bold uppercase tracking-wider text-muted">License</div>
                <div className="text-xs sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                  <span>MIT Open Source</span>
                </div>
              </div>
            </div>

          </AssembleBlock>

          {/* Right Column: Real App Interactive Preview (Calm Money First Impression) */}
          <AssembleBlock direction="right" delayMs={140} className="lg:col-span-6 scroll-mt-24">
          <div id="interactive-demo">
            <div className="relative rounded-3xl border border-line bg-card p-5 sm:p-6 shadow-card transition-all duration-300 hover:border-pine group">

              {/* Top Window Header */}
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-flare/85" />
                  <div className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-mari/85" />
                  <div className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-pine/85" />
                  <span className="ml-1 sm:ml-2 text-xs sm:text-xs font-bold uppercase tracking-wider text-ink">
                    Inside GrowLedger · Live App Preview
                  </span>
                </div>
                <span className="rounded-full bg-pine-soft px-2.5 py-0.5 text-xs sm:text-xs font-extrabold text-pine-text uppercase tracking-wider">
                  Interactive
                </span>
              </div>

              {/* Core App Feature Tabs */}
              <div className="mt-3.5 flex rounded-xl border border-line bg-card2 p-1 gap-0.5">
                {[
                  { id: 'sip', label: 'Daily Money', short: 'Money', icon: Wallet },
                  { id: 'burn', label: 'Bills, EMI & Budgets', short: 'Bills', icon: TrendingUp },
                  { id: 'decoy', label: 'Udhar & Privacy', short: 'Privacy', icon: EyeOff },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isActive = simTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setSimTab(tab.id as any)}
                      className={`flex flex-1 items-center justify-center gap-1 sm:gap-1.5 rounded-lg py-2 text-xs sm:text-xs font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-card text-ink shadow-xs border border-line'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      <Icon size={13} className={isActive ? 'text-pine-text' : ''} />
                      <span className="sm:hidden">{tab.short}</span>
                      <span className="hidden sm:inline">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Interactive Body */}
              <div className="mt-4 min-h-[370px] flex flex-col justify-between">

                {/* TAB 1: Real Home Hero + 1-Tap Expense Entry + Recent Entries */}
                {simTab === 'sip' && (
                  <div className="space-y-3.5 text-left anim-fade-up">
                    <div className="hero-weave hero-sheen rounded-2xl p-4 sm:p-5 text-[#EAF5EE] space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold uppercase tracking-widest text-[#9DC3AC]">
                            Liquid Cash Balance (Bank + Cash)
                          </div>
                          <div className="font-mono text-2xl sm:text-3xl font-bold mt-0.5 tabular-nums">
                            <AnimatedNumber
                              value={Math.max(0, 1500000 - (sipMonthly - 10000))}
                              decimals={0}
                              durationMs={320}
                            />
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#F3C76F]/20 text-[#F3C76F] text-xs font-bold shrink-0">
                          Net Worth <AnimatedNumber value={100000000} isCompact decimals={1} durationMs={360} />
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-white/15 text-xs">
                        <div>
                          <span className="text-[#9DC3AC] block text-xs uppercase">Spent Today</span>
                          <span className="font-mono font-bold">
                            <AnimatedNumber value={420 + (sipMonthly - 10000)} decimals={0} durationMs={260} />
                          </span>
                        </div>
                        <div>
                          <span className="text-[#9DC3AC] block text-xs uppercase">Bank</span>
                          <span className="font-mono font-bold">
                            <AnimatedNumber value={1460000} isCompact decimals={2} durationMs={300} />
                          </span>
                        </div>
                        <div>
                          <span className="text-[#9DC3AC] block text-xs uppercase">Assets</span>
                          <span className="font-mono font-bold">
                            <AnimatedNumber value={110000000} isCompact decimals={1} durationMs={340} />
                          </span>
                        </div>
                        <div>
                          <span className="text-[#9DC3AC] block text-xs uppercase">Bills Due</span>
                          <span className="font-mono font-bold">
                            <AnimatedNumber value={38249} decimals={0} durationMs={280} />
                          </span>
                        </div>
                      </div>
                      {/* Animated Live Growth Curve */}
                      <div className="pt-2">
                        <svg viewBox="0 0 320 44" className="w-full h-11 overflow-visible" aria-hidden="true">
                          <defs>
                            <linearGradient id="welcomeCurveGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#5CC79A" stopOpacity="0.35" />
                              <stop offset="100%" stopColor="#5CC79A" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <path
                            d="M 0 38 C 40 34, 65 28, 100 30 C 140 32, 175 18, 215 16 C 250 14, 285 6, 320 4 L 320 44 L 0 44 Z"
                            fill="url(#welcomeCurveGrad)"
                          />
                          <path
                            d="M 0 38 C 40 34, 65 28, 100 30 C 140 32, 175 18, 215 16 C 250 14, 285 6, 320 4"
                            fill="none"
                            stroke="#5CC79A"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            className="anim-draw-line"
                          />
                          <circle cx="320" cy="4" r="3.5" fill="#F3C76F" className="animate-pulse" />
                        </svg>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-muted uppercase tracking-wider">
                        Tap to log an entry in 1 second:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: '☕ Chai ₹20', amt: 20 },
                          { label: '🥛 Milk ₹32', amt: 32 },
                          { label: '🚇 Metro ₹40', amt: 40 },
                          { label: '🛒 Groceries ₹450', amt: 450 },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => setSipMonthly((prev) => prev + chip.amt)}
                            className="px-2.5 py-1.5 rounded-full bg-card2 border border-line hover:border-pine text-xs font-bold text-ink transition-all active:scale-95 cursor-pointer"
                          >
                            + {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-line bg-card2/70 divide-y divide-line text-xs">
                      <div className="flex items-center justify-between px-3 py-2">
                        <div>
                          <span className="font-bold text-ink block">BigBasket Groceries</span>
                          <span className="text-sm text-muted">HDFC ••4821 · Household</span>
                        </div>
                        <span className="font-mono font-bold text-ink">−₹2,340</span>
                      </div>
                      <div className="flex items-center justify-between px-3 py-2">
                        <div>
                          <span className="font-bold text-ink block">Salary — TechCorp India</span>
                          <span className="text-sm text-muted">HDFC ••4821 · Income</span>
                        </div>
                        <span className="font-mono font-bold text-pine-text">+₹1,35,000</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: Unified Bills, EMI Autopilot & Budget Progress */}
                {simTab === 'burn' && (
                  <div className="space-y-3 text-left anim-fade-up">
                    <div className="rounded-xl border border-line bg-card2 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-ink">House Rent — December</div>
                          <div className="text-xs text-muted">Due in 3 days · Auto-reminder</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-ink">₹18,000</span>
                          <button
                            type="button"
                            onClick={() => setMonthlyBurn((b) => (b === 45000 ? 45001 : 45000))}
                            className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                              monthlyBurn === 45001
                                ? 'bg-pine-soft text-pine-text'
                                : 'bg-mari-soft text-mari-text hover:bg-mari hover:text-black'
                            }`}
                          >
                            {monthlyBurn === 45001 ? 'Paid ✓' : 'Pay'}
                          </button>
                        </div>
                      </div>

                      <div className="border-t border-line pt-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-ink">Home Loan EMI</div>
                          <div className="text-xs text-muted">Auto-reduces loan principal</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-ink">₹24,500</span>
                          <button
                            type="button"
                            onClick={() => setLiquidReserves((r) => (r === 360000 ? 360001 : 360000))}
                            className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                              liquidReserves === 360001
                                ? 'bg-pine-soft text-pine-text'
                                : 'bg-mari-soft text-mari-text hover:bg-mari hover:text-black'
                            }`}
                          >
                            {liquidReserves === 360001 ? 'Paid ✓' : 'Pay'}
                          </button>
                        </div>
                      </div>

                      <div className="border-t border-line pt-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-ink">Nifty 50 Index SIP</div>
                          <div className="text-xs text-muted">Adds mutual fund units automatically</div>
                        </div>
                        <span className="font-mono text-xs font-bold text-pine-text">₹15,000/mo</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-line bg-card p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-ink">Groceries Budget (December)</span>
                        <span className="font-mono text-xs font-bold text-pine-text">68% used</span>
                      </div>
                      <div className="h-2 rounded-full bg-card2 overflow-hidden">
                        <div className="h-full w-[68%] bg-pine rounded-full" />
                      </div>
                      <div className="text-xs text-muted">
                        ₹6,800 spent of ₹10,000 · ₹2,100 upcoming bills factored in
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: People Udhar & Privacy Blur */}
                {simTab === 'decoy' && (
                  <div className="space-y-3 text-left anim-fade-up">
                    <div className="rounded-xl border border-line bg-card2 p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-ink">Instant Privacy Blur:</span>
                        <button
                          type="button"
                          onClick={() => setIsDecoyActive(!isDecoyActive)}
                          className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                            isDecoyActive
                              ? 'bg-mari text-black'
                              : 'bg-pine text-white'
                          }`}
                        >
                          {isDecoyActive ? '🙈 Amounts Hidden' : '👁️ Hide Amounts'}
                        </button>
                      </div>

                      <div className="rounded-xl border border-line bg-card p-3 space-y-2.5">
                        <div className="flex items-center justify-between border-b border-line pb-2">
                          <div>
                            <span className="text-sm font-bold text-ink block">Rahul owes you (Udhar)</span>
                            <span className="text-sm text-muted">Dinner &amp; movie split · Due 15 Dec</span>
                          </div>
                          <span className={`font-mono text-sm font-bold text-pine-text transition-all ${isDecoyActive ? 'blur-sm select-none' : ''}`}>
                            +₹5,000
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-line pb-2">
                          <div>
                            <span className="text-sm font-bold text-ink block">Family Custody (Held)</span>
                            <span className="text-sm text-muted">Excluded from Available to Spend</span>
                          </div>
                          <span className={`font-mono text-sm font-bold text-skyx-text transition-all ${isDecoyActive ? 'blur-sm select-none' : ''}`}>
                            ₹10,000
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted font-semibold">Total Net Worth</span>
                          <span className={`font-mono font-bold text-ink transition-all ${isDecoyActive ? 'blur-sm select-none' : ''}`}>
                            ₹12,40,000
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-center text-sm text-muted font-semibold">
                      Hide numbers in public with 1 click, or set a secret Decoy PIN in Settings.
                    </p>
                  </div>
                )}

                {/* Bottom Interactive CTA */}
                <div className="pt-3 border-t border-line flex items-center justify-between">
                  <span className="text-xs sm:text-sm font-semibold text-muted">
                    Ready to start your own money book?
                  </span>
                  <button
                    onClick={() => setIsCreateOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-pine-text hover:underline cursor-pointer"
                  >
                    <span>Start Vault</span>
                    <ArrowRight size={13} />
                  </button>
                </div>

              </div>
            </div>
          </div>
          </AssembleBlock>

        </section>

        {/* SECTION 2: Why GrowLedger vs Commercial Cloud Finance Apps */}
        <AssembleBlock direction="up" delayMs={80}>
        <section id="comparison" className="space-y-5 sm:space-y-6 pt-2 sm:pt-4 scroll-mt-24">
          <div className="text-center space-y-1.5 sm:space-y-2">
            <span className="rounded-full bg-pine-50 dark:bg-pine-950/60 border border-pine-200 dark:border-pine-800 px-3 py-0.5 sm:px-3.5 sm:py-1 text-xs sm:text-xs font-extrabold uppercase tracking-wider text-pine-700 dark:text-pine-400">
              Financial Sovereignty
            </span>
            <h2 className="font-display text-xl sm:text-3xl lg:text-4xl font-black tracking-tight text-ink">
              GrowLedger vs. Commercial Cloud Finance SaaS
            </h2>
            <p className="mx-auto max-w-2xl text-sm sm:text-base text-muted leading-relaxed font-normal">
              Why settle for apps that scrape your private bank SMS, store your family net worth on external servers, and sell your data to loan telemarketers?
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {/* The Old Way: Commercial Cloud Apps */}
            <div className="rounded-2xl border border-red-500/25 bg-card p-4 sm:p-7 shadow-sm space-y-3.5 sm:space-y-4 transition-all duration-300 hover:shadow-lg hover:border-red-500/50">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-base font-bold uppercase tracking-wider text-red-500">
                  Commercial Cloud Apps (Cred, Walnut, Axio)
                </span>
                <span className="text-lg sm:text-xl">⚠️</span>
              </div>
              <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-ink/80">
                <li className="flex items-start gap-2.5">
                  <span className="text-red-500 font-bold shrink-0">✕</span>
                  <span><strong>Aggressive SMS Scraping:</strong> Reads your entire SMS inbox, bank transaction messages, OTPs, and sender history.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-red-500 font-bold shrink-0">✕</span>
                  <span><strong>Loan Telemarketer Spam:</strong> Your confidential credit profile and balance are monetized to sell personal loans and credit cards.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-red-500 font-bold shrink-0">✕</span>
                  <span><strong>Cloud Server Leaks:</strong> Account balances, family assets, and spending habits reside on corporate AWS/GCP servers vulnerable to hacks.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-red-500 font-bold shrink-0">✕</span>
                  <span><strong>Flawed Investment Math:</strong> Buying gold or investing in mutual funds is treated as an "expense", artificially lowering your true net worth.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-red-500 font-bold shrink-0">✕</span>
                  <span><strong>Zero Coercion Defense:</strong> No duress decoy features. If forced to unlock your phone, your entire life savings are exposed.</span>
                </li>
              </ul>
            </div>

            {/* The Sovereign Way: GrowLedger */}
            <div className="rounded-2xl border border-emerald-500/35 bg-card p-4 sm:p-7 shadow-sm space-y-3.5 sm:space-y-4 transition-all duration-300 hover:shadow-lg hover:border-emerald-500/60">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-base font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  GrowLedger Sovereign Financial Enclave
                </span>
                <span className="text-lg sm:text-xl">🛡️</span>
              </div>
              <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-ink/80">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span><strong>Zero SMS Permissions:</strong> GrowLedger never asks for SMS, Contacts, or Location access. Your private messages remain unread.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span><strong>Zero Telemarketer Spam:</strong> Impossible for anyone to spam you because we operate zero central databases or user profiles.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span><strong>100% Client-Side AES-256-GCM:</strong> Your ledger is encrypted right on your device. Only your PBKDF2 master key can decrypt it.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span><strong>True Double-Entry Wealth Accounting:</strong> Investment transfers move liquid cash to Capital Assets with full NAV revaluation.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span><strong>Duress Decoy Vault:</strong> Secret Decoy PIN opens an innocent wallet showing only pocket cash, keeping your true assets invisible.</span>
                </li>
              </ul>
            </div>
          </div>
        </section>
        </AssembleBlock>

        {/* SECTION 3: 8 Core Capabilities */}
        <section id="pillars" className="space-y-5 sm:space-y-6 pt-2 sm:pt-4 scroll-mt-24">
          <div className="text-center space-y-1.5 sm:space-y-2">
            <span className="rounded-full bg-pine-50 dark:bg-pine-950/60 border border-pine-200 dark:border-pine-800 px-3 py-0.5 sm:px-3.5 sm:py-1 text-xs sm:text-xs font-extrabold uppercase tracking-wider text-pine-700 dark:text-pine-400">
              Institutional Engineering
            </span>
            <h2 className="font-display text-xl sm:text-3xl lg:text-4xl font-black tracking-tight text-ink">
              Master Every Dimension of Your Wealth
            </h2>
            <p className="mx-auto max-w-2xl text-sm sm:text-base text-muted leading-relaxed font-normal">
              Built from first principles for Indian families, solo builders, and long-term sovereign investors.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {pillars.map((p, idx) => {
              const Icon = p.icon;
              const dirs = ['left', 'up', 'down', 'right'] as const;
              return (
                <AssembleBlock key={idx} direction={dirs[idx % dirs.length]} delayMs={(idx % 4) * 80}>
                <div
                  className="h-full rounded-2xl border border-line bg-card p-4 sm:p-5 shadow-xs transition-all duration-300 hover:shadow-md hover:border-pine-500 flex flex-col justify-between group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="p-2 sm:p-2.5 rounded-xl bg-moss border border-line text-pine-600 dark:text-pine-400 group-hover:bg-pine-700 group-hover:text-white transition-colors">
                        <Icon size={18} />
                      </div>
                      <span className="text-xs font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-moss text-muted">
                        {p.tag}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-ink">
                        {p.title}
                      </h3>
                      <p className="text-sm text-muted font-normal leading-relaxed mt-1.5">
                        {p.desc}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-line space-y-1.5">
                    {p.bullets.map((b, bIdx) => (
                      <div key={bIdx} className="flex items-start gap-1.5 text-xs text-muted">
                        <Check size={12} className="text-pine-600 dark:text-pine-400 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>
                </AssembleBlock>
              );
            })}
          </div>
        </section>

        {/* SECTION 4: Cross-Platform Ecosystem & Downloads Hub */}
        <section id="downloads" className="space-y-5 sm:space-y-6 pt-2 sm:pt-4 scroll-mt-24">
          <div className="text-center space-y-1.5 sm:space-y-2">
            <span className="rounded-full bg-pine-50 dark:bg-pine-950/60 border border-pine-200 dark:border-pine-800 px-3 py-0.5 sm:px-3.5 sm:py-1 text-xs sm:text-xs font-extrabold uppercase tracking-wider text-pine-700 dark:text-pine-400">
              Cross-Platform Ecosystem
            </span>
            <h2 className="font-display text-xl sm:text-3xl lg:text-4xl font-black tracking-tight text-ink">
              Download GrowLedger for Your Devices
            </h2>
            <p className="mx-auto max-w-2xl text-sm sm:text-base text-muted leading-relaxed font-normal">
              Pre-built native binaries with verified SHA-256 checksums, direct arm64 Android APKs, and zero-install PWA support for iOS and Web.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {platforms.map((pl, idx) => {
              const Icon = pl.icon;
              const isIos = pl.action === 'toggle-ios';
              const isAndroid = pl.action === 'toggle-android';
              const isWeb = pl.action === 'launch-web';
              const isIosOpen = activeDownloadDetail === 'ios' && isIos;
              const isAndroidOpen = activeDownloadDetail === 'android' && isAndroid;
              const isOpen = isIosOpen || isAndroidOpen;

              const handleClick = (e: React.MouseEvent) => {
                if (isIos) {
                  e.preventDefault();
                  handleToggleDetail('ios');
                } else if (isAndroid) {
                  e.preventDefault();
                  handleToggleDetail('android');
                } else if (isWeb) {
                  e.preventDefault();
                  setIsCreateOpen(true);
                }
              };

              const dirs = ['left', 'scale', 'right'] as const;
              return (
                <AssembleBlock key={idx} direction={dirs[idx % dirs.length]} delayMs={(idx % 3) * 85}>
                <a
                  href={isIos ? '#ios-guide' : isAndroid ? '#apk-security' : pl.href}
                  onClick={handleClick}
                  target={isIos || isAndroid || isWeb ? undefined : '_blank'}
                  rel={isIos || isAndroid || isWeb ? undefined : 'noopener noreferrer'}
                  className={`flex flex-col justify-between p-4 sm:p-5 rounded-2xl border shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md group cursor-pointer ${
                    isOpen
                      ? 'border-pine-500 ring-2 ring-pine-500/25 bg-moss'
                      : 'border-line bg-card hover:border-pine-500'
                  }`}
                >
                  <div className="space-y-3.5 sm:space-y-4">
                    <div className="flex items-center justify-between">
                      <div
                        className={`h-10 w-10 sm:h-11 sm:w-11 rounded-xl flex items-center justify-center border transition-all ${
                          isOpen
                            ? 'bg-pine-700 text-white border-transparent'
                            : 'border-line bg-moss text-pine-600 dark:text-pine-400 group-hover:bg-pine-700 group-hover:text-white'
                        }`}
                      >
                        <Icon size={20} className="sm:w-[22px] sm:h-[22px]" />
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-mono font-bold transition-colors ${
                          isOpen
                            ? 'border-pine-500 bg-pine-100 dark:bg-pine-950 text-pine-700 dark:text-pine-300'
                            : 'border-line bg-moss text-ink'
                        }`}
                      >
                        {isOpen ? 'Expanded' : pl.badge}
                      </span>
                    </div>

                    <div>
                      <div className="font-display text-base sm:text-lg font-bold text-ink">{pl.os}</div>
                      <div className="text-xs sm:text-sm font-semibold text-ink/80 mt-0.5">{pl.type}</div>
                      <div className="text-xs text-muted mt-1.5 font-medium">{pl.note}</div>
                    </div>
                  </div>

                  <div className="mt-4 sm:mt-5 pt-3 sm:pt-3.5 border-t border-line flex items-center justify-between text-xs sm:text-sm font-bold text-pine-600 dark:text-pine-400">
                    <span>
                      {isIos
                        ? isIosOpen
                          ? 'Hide Safari Guide'
                          : 'View Safari Guide'
                        : isAndroid
                        ? isAndroidOpen
                          ? 'Hide Safety & APK'
                          : 'Safety Proof & Download'
                        : isWeb
                        ? 'Launch Enclave'
                        : `Download ${pl.ext}`}
                    </span>
                    {isIos || isAndroid ? (
                      <ChevronRight
                        size={15}
                        className={`transition-transform duration-200 ${
                          isOpen ? '-rotate-90 text-pine-600 dark:text-pine-400' : 'rotate-90'
                        }`}
                      />
                    ) : isWeb ? (
                      <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
                    ) : (
                      <Download size={15} className="group-hover:translate-y-0.5 transition-transform" />
                    )}
                  </div>
                </a>
                </AssembleBlock>
              );
            })}
          </div>

          {/* DEDICATED SECTION A: iOS / iPadOS Safari PWA Guide */}
          {activeDownloadDetail === 'ios' && (
            <div
              id="ios-guide"
              className="rounded-3xl border border-pine-500/50 bg-card p-4 sm:p-8 shadow-md space-y-4 sm:space-y-6 scroll-mt-24 transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 border-b border-line pb-4 sm:pb-5">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 sm:p-3 rounded-2xl bg-moss border border-line text-ink shrink-0">
                    <Apple size={24} className="sm:w-[26px] sm:h-[26px]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-lg sm:text-2xl font-black tracking-tight text-ink">
                        iOS & iPadOS Installation Guide
                      </h3>
                      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 sm:px-2.5 py-0.5 text-xs sm:text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        Zero App Store Fees
                      </span>
                    </div>
                    <p className="text-sm sm:text-sm font-medium text-muted mt-0.5">
                      Apple restricts independent APK sideloading, but GrowLedger runs as a first-class native Progressive Web App on iPhone and iPad with zero App Store fees.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
                  <button
                    onClick={() => setIsCreateOpen(true)}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-pine-700 hover:bg-pine-600 px-4 py-2 text-xs sm:text-sm font-bold text-white transition-all cursor-pointer shadow-sm"
                  >
                    <span>Launch Web App</span>
                    <ArrowRight size={14} />
                  </button>
                  <button
                    onClick={() => setActiveDownloadDetail(null)}
                    className="p-2 sm:p-2.5 rounded-xl border border-line bg-moss text-muted hover:text-ink hover:bg-line transition-all cursor-pointer"
                    title="Close Guide"
                  >
                    <X size={16} className="sm:w-[18px] sm:h-[18px]" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
                <div className="rounded-2xl border border-line bg-moss/60 p-4 sm:p-5 space-y-2.5 sm:space-y-3 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-pine-700 text-white font-mono text-xs font-black flex items-center justify-center">1</span>
                    <span className="text-xs sm:text-sm font-mono font-bold text-muted">Step One</span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-ink">Open in Safari</div>
                  <p className="text-sm text-muted leading-relaxed">
                    Open GrowLedger inside Apple Safari on your iPhone or iPad.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-moss/60 p-4 sm:p-5 space-y-2.5 sm:space-y-3 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-pine-700 text-white font-mono text-xs font-black flex items-center justify-center">2</span>
                    <span className="text-xs sm:text-sm font-mono font-bold text-muted">Step Two</span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-ink">Tap the Share Icon</div>
                  <p className="text-sm text-muted leading-relaxed">
                    Tap the <strong>Share</strong> button at the bottom of Safari (the square icon with an upward arrow <span className="font-bold text-pine-600">📤</span>).
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-moss/60 p-4 sm:p-5 space-y-2.5 sm:space-y-3 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-pine-700 text-white font-mono text-xs font-black flex items-center justify-center">3</span>
                    <span className="text-xs sm:text-sm font-mono font-bold text-muted">Step Three</span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-ink">Tap "Add to Home Screen"</div>
                  <p className="text-sm text-muted leading-relaxed">
                    Scroll down the share sheet, tap <strong>"Add to Home Screen"</strong> (➕), and tap <strong>"Add"</strong> in the top-right corner.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-ink">
                <div className="flex items-start sm:items-center gap-2.5">
                  <CheckCircle2 size={17} className="text-emerald-500 shrink-0 mt-0.5 sm:mt-0" />
                  <span>
                    <strong>Native Standalone Experience:</strong> Launches with zero Safari address bars, fluid 120Hz scrolling, and local encrypted IndexedDB database persistence right on your iOS device.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* DEDICATED SECTION B: Android APK Safety Center */}
          {activeDownloadDetail === 'android' && (
            <div
              id="apk-security"
              className="rounded-3xl border border-emerald-500/40 bg-card p-4 sm:p-8 shadow-md space-y-4 sm:space-y-6 scroll-mt-24 transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5 sm:gap-4 border-b border-line pb-4 sm:pb-5">
                <div className="flex items-start gap-3 sm:gap-3.5">
                  <div className="p-2.5 sm:p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <ShieldCheck size={24} className="sm:w-7 sm:h-7" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <h3 className="font-display text-lg sm:text-2xl font-black tracking-tight text-ink">
                        Android APK Safety Center
                      </h3>
                      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 sm:px-3 py-0.5 text-xs sm:text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        0/70 Clean Scan
                      </span>
                    </div>
                    <p className="text-sm sm:text-sm font-medium text-muted mt-1 max-w-3xl leading-relaxed">
                      Android displays a generic warning (<em>"File might be harmful"</em>) because this APK is compiled directly outside Google Play. Here is undeniable cryptographic, virus-scan, and zero-telemetry proof:
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
                  <a
                    href={`https://github.com/Krrish1411/GrowLedger/releases/download/v${APP_VERSION}/GrowLedger-Android-v${APP_VERSION}.apk`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-all cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Download APK</span>
                  </a>
                  <button
                    onClick={() => setActiveDownloadDetail(null)}
                    className="p-2 sm:p-2.5 rounded-xl border border-line bg-moss text-muted hover:text-ink hover:bg-line transition-all cursor-pointer"
                    title="Close Proof"
                  >
                    <X size={16} className="sm:w-[18px] sm:h-[18px]" />
                  </button>
                </div>
              </div>

              {/* 4 Pillars of Proof */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                {/* Proof 1: VirusTotal */}
                <div className="rounded-2xl border border-line bg-moss/60 p-4 sm:p-5 space-y-2.5 sm:space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-xs font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 size={14} />
                      Antivirus Audit
                    </span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs sm:text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      0/70 Clean
                    </span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-ink">
                    VirusTotal 70+ Security Vendor Verification
                  </div>
                  <p className="text-sm text-muted leading-relaxed">
                    Every released APK is audited against 70+ industry-leading security engines including <strong>Kaspersky, Bitdefender, Microsoft Defender, Google, Avast, and ESET</strong>. Zero malware, zero adware, zero tracking backdoors.
                  </p>
                  <a
                    href="https://www.virustotal.com/gui/home/upload"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-pine-600 dark:text-pine-400 hover:underline pt-0.5"
                  >
                    <span>Verify APK on VirusTotal</span>
                    <ExternalLink size={12} />
                  </a>
                </div>

                {/* Proof 2: Cryptographic SHA-256 Checksum */}
                <div className="rounded-2xl border border-line bg-moss/60 p-4 sm:p-5 space-y-2.5 sm:space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-xs font-mono font-bold uppercase tracking-wider text-pine-600 dark:text-pine-400 flex items-center gap-1.5">
                      <Fingerprint size={14} />
                      Cryptographic Integrity
                    </span>
                    <span className="rounded bg-pine-100 dark:bg-pine-950 px-2 py-0.5 text-xs sm:text-xs font-mono font-bold text-pine-700 dark:text-pine-300">
                      SHA-256
                    </span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-ink">
                    Immutable Hash Verification
                  </div>
                  <p className="text-sm text-muted leading-relaxed">
                    Verify that the APK you downloaded is bit-for-bit identical to the compiled source and has not been intercepted, tampered with, or modified:
                  </p>
                  <div className="flex items-center justify-between rounded-xl border border-line bg-ground px-2.5 py-1.5 font-mono text-xs sm:text-xs text-ink/90 overflow-hidden">
                    <code className="truncate mr-2">sha256sum GrowLedger-1.0.0.apk</code>
                    <button
                      onClick={handleCopySha}
                      className="shrink-0 p-1 text-pine-600 hover:opacity-80 cursor-pointer"
                      title="Copy Verification Command"
                    >
                      {copiedSha ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>

                {/* Proof 3: Zero Invasive Permissions */}
                <div className="rounded-2xl border border-line bg-moss/60 p-4 sm:p-5 space-y-2.5 sm:space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-xs font-mono font-bold uppercase tracking-wider text-blue-500 flex items-center gap-1.5">
                      <Lock size={14} />
                      Zero Invasive Permissions
                    </span>
                    <span className="rounded bg-blue-500/15 px-2 py-0.5 text-xs sm:text-xs font-mono font-bold text-blue-500">
                      Strict Sandbox
                    </span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-ink">
                    Transparent Android Manifest Audit
                  </div>
                  <div className="space-y-1.5 text-xs text-muted">
                    <div className="flex items-center gap-2">
                      <span className="text-red-500 font-bold">✕</span>
                      <span><strong>No Camera</strong> or Video inspection</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-red-500 font-bold">✕</span>
                      <span><strong>No Microphone</strong> or Audio recording</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-red-500 font-bold">✕</span>
                      <span><strong>No GPS / Location</strong> tracking</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-red-500 font-bold">✕</span>
                      <span><strong>No SMS, Contacts, or Phone</strong> access</span>
                    </div>
                    <div className="flex items-center gap-2 text-emerald-600 font-semibold pt-1 border-t border-line">
                      <CheckCircle2 size={13} />
                      <span>Only Local Encrypted Storage (Zero Cloud)</span>
                    </div>
                  </div>
                </div>

                {/* Proof 4: Zero Outbound Telemetry */}
                <div className="rounded-2xl border border-line bg-moss/60 p-4 sm:p-5 space-y-2.5 sm:space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-xs font-mono font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                      <Radio size={14} />
                      Zero Telemetry
                    </span>
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs sm:text-xs font-mono font-bold text-amber-600">
                      Network Verified
                    </span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-ink">
                    Zero Spyware & Zero Tracking Network Proof
                  </div>
                  <p className="text-sm text-muted leading-relaxed">
                    GrowLedger contains zero tracking SDKs, zero advertising networks, and zero analytics pixels. You can verify this independently by monitoring device traffic with Wireshark, Proxyman, or Little Snitch: <strong>zero outbound packets on startup</strong>.
                  </p>
                  <a
                    href="https://github.com/Krrish1411/GrowLedger"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-pine-600 dark:text-pine-400 hover:underline pt-0.5"
                  >
                    <span>Audit Network Logic on GitHub</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>

              {/* 1-Tap Sandboxed PWA Option */}
              <div className="rounded-2xl border border-pine-500/40 bg-moss p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 sm:gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <Globe size={18} className="text-pine-600 dark:text-pine-400 shrink-0" />
                    <span className="font-display text-sm sm:text-base font-black text-ink">
                      Hesitant about installing APKs? Use the 1-Tap Sandboxed PWA Option!
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-ink/80 leading-relaxed">
                    If you prefer not to sideload an APK, you don't have to! You can run GrowLedger directly inside Chrome, Brave, or Firefox. It runs inside the browser's hardware-isolated sandbox with zero device file access, yet gives you the exact same offline IndexedDB database, sub-5ms boot, and full-screen experience.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
                  <button
                    onClick={handleInstallPwa}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-pine-700 hover:bg-pine-600 px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-white transition-all cursor-pointer shadow-sm"
                  >
                    <span>{pwaPrompt ? 'Install PWA App' : 'Open Sovereign Web App'}</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* OPEN SOURCE REPOSITORY & DEVELOPER HUB */}
          <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/5 p-5 sm:p-7 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
                  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                    <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
                  </svg>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-base sm:text-lg font-black text-ink">
                      100% Free & Open Source Codebase
                    </h3>
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      MIT License
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-ink/80 leading-relaxed max-w-2xl">
                    Every line of GrowLedger is open source and freely verifiable. No hidden telemetry, no tracking analytics, no proprietary telemetry backdoors. You can audit every file, contribute improvements, or fork and self-host.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
                <a
                  href="https://github.com/Krrish1411/GrowLedger"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#24292e] hover:bg-[#1b1f23] text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-md transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0 text-amber-400" viewBox="0 0 24 24" fill="currentColor">
                    <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
                  </svg>
                  <span className="text-white font-bold">Star on GitHub</span>
                  <ExternalLink size={13} className="text-white/80" />
                </a>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-muted pt-1 border-t border-emerald-500/20">
              <span>Source Repository: <a href="https://github.com/Krrish1411/GrowLedger" target="_blank" rel="noopener noreferrer" className="text-pine-600 dark:text-pine-400 underline font-bold">github.com/Krrish1411/GrowLedger</a></span>
              <span>·</span>
              <span>Releases & Binaries: <a href="https://github.com/Krrish1411/GrowLedger/releases" target="_blank" rel="noopener noreferrer" className="text-pine-600 dark:text-pine-400 underline font-bold">github.com/Krrish1411/GrowLedger/releases</a></span>
            </div>
          </div>
        </section>

        {/* SECTION 5: The Sovereign Covenant & Independent Funding */}
        <AssembleBlock direction="up" delayMs={60}>
        <section className="pt-2 sm:pt-4">
          <div className="rounded-3xl border border-line bg-card p-4 sm:p-8 shadow-sm space-y-4 sm:space-y-5">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="p-2 sm:p-2.5 rounded-xl bg-amber-500/15 text-amber-500 shrink-0">
                <Crown size={20} className="sm:w-6 sm:h-6" />
              </div>
              <div>
                <h3 className="text-lg sm:text-2xl font-black tracking-tight text-ink">
                  The Sovereign Covenant & Independent Funding
                </h3>
                <p className="text-sm sm:text-sm font-medium text-muted">
                  How GrowLedger stays 100% independent without corporate VC funding or selling your financial data
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 pt-1">
              <div className="rounded-xl border border-emerald-500/40 bg-moss/60 p-4 sm:p-5 space-y-1.5 sm:space-y-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={16} />
                  <span>The Core Ledger is Forever Free</span>
                </div>
                <p className="text-xs sm:text-sm text-ink/80 leading-relaxed">
                  Your daily wealth system — unlimited accounts, double-entry transfers, mutual fund SIPs, physical gold tranches, real estate equity, debt payoff simulators, and AES-256 local encrypted storage — will <strong className="text-ink">never be locked behind a subscription or paywall</strong>.
                </p>
              </div>

              <div className="rounded-xl border border-amber-500/40 bg-moss/60 p-4 sm:p-5 space-y-1.5 sm:space-y-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-600 dark:text-amber-400">
                  <Zap size={16} />
                  <span>Future Optional Pro Power Extensions</span>
                </div>
                <p className="text-xs sm:text-sm text-ink/80 leading-relaxed">
                  To sustainably fund continuous updates and research, future specialized power add-ons (such as custom artisan UI themes and automated enterprise export templates) will be available as optional Pro upgrades. <strong className="text-ink">The core remains sovereign and yours for life.</strong>
                </p>
              </div>
            </div>

            {/* Offline & Device Transfer Notice */}
            <div className="rounded-2xl border border-pine-500/30 bg-pine-soft/40 p-4 sm:p-5 text-xs text-ink/80 leading-relaxed space-y-2">
              <div className="flex items-center gap-2 font-bold text-pine-text text-xs sm:text-sm">
                <ShieldCheck size={16} />
                <span>100% Offline Vaults &amp; Encrypted Backups</span>
              </div>
              <p>
                GrowLedger stores all data locally with zero external cloud servers. Transferring between devices uses encrypted <code className="font-mono font-bold">.khataghar</code> backup files — keeping your keys strictly on your own devices.
              </p>
            </div>
          </div>
        </section>
        </AssembleBlock>

        {/* SECTION 6: Creator Philosophy & Manifesto */}
        <AssembleBlock direction="scale" delayMs={80}>
        <section id="philosophy" className="pt-2 sm:pt-4 scroll-mt-24">
          <div className="rounded-3xl border border-line bg-card p-5 sm:p-10 shadow-sm space-y-5 sm:space-y-6 transition-all duration-300 hover:border-pine-500">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-pine-700 text-white flex items-center justify-center font-black text-base sm:text-xl shadow-md shrink-0 font-display">
                KP
              </div>
              <div>
                <h3 className="text-lg sm:text-2xl font-black tracking-tight text-ink font-display">
                  Why I Built GrowLedger
                </h3>
                <p className="text-sm sm:text-sm font-semibold text-muted">
                  By Krish Patel · Founder & Solo Architect
                </p>
              </div>
            </div>

            <div className="space-y-3 sm:space-y-4 text-xs sm:text-base leading-relaxed text-ink/80 font-normal">
              <p>
                Modern personal finance apps have betrayed their users. What should be simple, private bookkeeping has been transformed into corporate tracking surveillance engines designed to scrape confidential bank SMS, harvest your transaction histories, and sell you high-interest personal loans.
              </p>
              <p>
                GrowLedger was born out of an uncompromising conviction: <strong className="text-ink font-bold">your money, your debts, your gold, and your family wealth belong to you alone.</strong>
              </p>
              <p>
                There are no cloud databases. There are no tracking pixels or advertising algorithms. GrowLedger is 100% open source under the permissive MIT License. Full source code is completely public on GitHub for anyone to audit, fork, or improve. GrowLedger writes directly to local encrypted storage on your machine, and portable <code className="font-mono font-bold">.khataghar</code> backups let you move safely between your own devices anytime.
              </p>
              <p className="pt-2 text-xs sm:text-base italic text-ink font-semibold border-l-4 border-pine-600 pl-3 sm:pl-4">
                "GrowLedger is designed to run for decades without requiring a single remote server to stay online. Thank you for choosing sovereign personal computing."
              </p>
            </div>

            {/* Creator Actions & Contact */}
            <div className="pt-4 sm:pt-6 border-t border-line flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 flex-wrap">
                {/* Buy Me a Coffee */}
                <a
                  href="https://buymeacoffee.com/Krrish1411"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 sm:py-2 text-xs sm:text-sm font-bold shadow-xs transition-all hover:scale-[1.03] active:scale-[0.97] border border-black/80 cursor-pointer"
                  style={{
                    background: '#FFDD00',
                    color: '#000000',
                  }}
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M20 8h-1V6c0-1.1-.9-2-2-2H3c-1.1 0-2 .9-2 2v10c0 2.2 1.8 4 4 4h10c2.2 0 4-1.8 4-4v-2h1c1.7 0 3-1.3 3-3s-1.3-3-3-3zm-3 8c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V6h14v10zm3-4h-1v-2h1c.6 0 1 .4 1 1s-.4 1-1 1z" fill="#000000"/>
                    <path d="M6 9h2v4H6zm4 0h2v4h-2zm4 0h2v4h-2z" fill="#ffffff"/>
                  </svg>
                  <span>Buy me a coffee</span>
                </a>

                <a
                  href="https://github.com/Krrish1411/GrowLedger"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-moss px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-bold text-ink transition-colors hover:bg-line cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
                  </svg>
                  <span>GitHub Repository</span>
                </a>

                <button
                  onClick={() => setIsRestoreOpen(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-moss px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-bold text-ink transition-colors hover:bg-line cursor-pointer"
                >
                  <Upload size={14} className="text-pine-600" />
                  <span>Restore .khataghar Backup</span>
                </button>
              </div>

              <button
                onClick={() => setIsCreateOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-pine-700 hover:bg-pine-600 px-6 py-3 sm:py-2.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-pine-900/20 transition-all hover:scale-[1.02] cursor-pointer"
              >
                <span>Launch GrowLedger Now</span>
                <ArrowRight size={15} />
              </button>
            </div>

          </div>
        </section>
        </AssembleBlock>

      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-line bg-card py-6 sm:py-8 text-center text-xs sm:text-sm font-semibold text-muted">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
            <span className="font-bold text-ink">GrowLedger v{APP_VERSION}</span>
            <span>·</span>
            <span>Created by <strong className="text-pine-600 dark:text-pine-400 font-bold">Krish Patel</strong></span>
            <span>·</span>
            <span className="rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 text-xs font-bold">100% Open Source (MIT)</span>
          </div>
          <div className="flex items-center gap-3 text-xs sm:text-xs flex-wrap justify-center sm:justify-end">
            <a href="https://github.com/Krrish1411/GrowLedger" target="_blank" rel="noopener noreferrer" className="hover:text-pine-600 transition-colors underline font-medium">Source Code (GitHub)</a>
            <span>·</span>
            <a href="https://github.com/Krrish1411/GrowLedger/releases" target="_blank" rel="noopener noreferrer" className="hover:text-pine-600 transition-colors underline font-medium">Releases</a>
            <span>·</span>
            <a href="https://github.com/Krrish1411/GrowLedger/blob/main/LICENSE" target="_blank" rel="noopener noreferrer" className="hover:text-pine-600 transition-colors underline font-medium">MIT License</a>
            <span>·</span>
            <a href="https://github.com/Krrish1411/GrowLedger/issues" target="_blank" rel="noopener noreferrer" className="hover:text-pine-600 transition-colors underline font-medium">Issues & Feedback</a>
          </div>
        </div>
      </footer>

      {/* Onboarding / Vault Creation Modal */}
      {isCreateOpen && (
        <OnboardingModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          isInitialSetup={allVaults.length === 0}
        />
      )}

      {/* Restore Backup Modal */}
      {isRestoreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm anim-fade"
          role="dialog"
          onClick={() => {
            if (!isRestoring) setIsRestoreOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-md rounded-3xl bg-card border border-line shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-ink flex items-center gap-2">
                <Upload className="w-4 h-4 text-pine-600" />
                <span>Restore Vault from Backup</span>
              </h3>
              <button
                onClick={() => {
                  if (!isRestoring) setIsRestoreOpen(false);
                }}
                className="p-1 rounded-lg text-muted hover:text-ink hover:bg-moss cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {restoreError && (
              <div className="p-3 rounded-xl bg-flare-100/80 border border-flare-500/30 text-flare-600 text-xs font-semibold">
                {restoreError}
              </div>
            )}

            {restoreSuccess && (
              <div className="p-3 rounded-xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200 text-pine-700 dark:text-pine-300 text-xs font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-pine-600 shrink-0" />
                <span>{restoreSuccess}</span>
              </div>
            )}

            <form onSubmit={handleRestoreSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Select .khataghar or .json backup file
                </label>
                <input
                  type="file"
                  accept=".khataghar,.json"
                  onChange={handleRestoreFileSelected}
                  className="block w-full text-xs text-muted file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-moss file:text-ink hover:file:bg-pine-50 cursor-pointer"
                  required
                />
                {backupFileName && (
                  <p className="mt-1 text-xs text-pine-600 font-semibold flex items-center gap-1">
                    <CheckCircle2 size={12} />
                    <span>Loaded: {backupFileName}</span>
                  </p>
                )}
              </div>

              {backupFileText && (
                <>
                  {!isFileEncrypted ? (
                    <div className="space-y-3 pt-1">
                      <div className="p-3 rounded-xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200/60 dark:border-pine-800/40 text-xs text-pine-800 dark:text-pine-300 flex items-start gap-2">
                        <ShieldCheck className="w-4 h-4 text-pine-600 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <div className="font-bold">Unencrypted Snapshot Detected</div>
                          <p className="text-ink/80 leading-relaxed">
                            GrowLedger strictly encrypts all financial data at rest with AES-256. Choose a master password to encrypt and protect this restored vault on this device.
                          </p>
                        </div>
                      </div>

                      <div className="relative">
                        <label className="block text-xs font-semibold text-ink mb-1">
                          Create Vault Master Password
                        </label>
                        <input
                          type={showRestoreSecret ? 'text' : 'password'}
                          placeholder="Choose master password (min 6 chars)…"
                          value={backupSecret}
                          onChange={(e) => setBackupSecret(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-ground text-ink text-xs focus:ring-2 focus:ring-pine-500 outline-none pr-10"
                          autoFocus
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowRestoreSecret(!showRestoreSecret)}
                          className="absolute right-3 top-7 text-muted hover:text-ink cursor-pointer"
                          title={showRestoreSecret ? "Hide password" : "Show password"}
                        >
                          {showRestoreSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-ink mb-1">
                          Confirm Master Password
                        </label>
                        <input
                          type={showRestoreSecret ? 'text' : 'password'}
                          placeholder="Re-enter master password…"
                          value={confirmBackupSecret}
                          onChange={(e) => setConfirmBackupSecret(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-ground text-ink text-xs focus:ring-2 focus:ring-pine-500 outline-none"
                          required
                        />
                        {confirmBackupSecret && (
                          <div className="mt-1 text-xs flex items-center gap-1">
                            {backupSecret === confirmBackupSecret ? (
                              <span className="text-pine-600 flex items-center gap-1 font-semibold">
                                <CheckCircle2 className="w-3 h-3" /> Passwords match
                              </span>
                            ) : (
                              <span className="text-flare-600 font-semibold">
                                Passwords do not match
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 pt-1">
                      <div className="p-3 rounded-xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200/60 dark:border-pine-800/40 text-xs text-pine-800 dark:text-pine-300 flex items-start gap-2">
                        <Lock className="w-4 h-4 text-pine-600 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <div className="font-bold">Password-Protected Backup Detected</div>
                          <p className="text-ink/80 leading-relaxed">
                            Enter the password or recovery passphrase used when exporting this backup file.
                          </p>
                        </div>
                      </div>

                      <div className="relative">
                        <label className="block text-xs font-semibold text-ink mb-1">
                          Backup Passphrase
                        </label>
                        <input
                          type={showRestoreSecret ? 'text' : 'password'}
                          placeholder="Enter backup passphrase…"
                          value={backupSecret}
                          onChange={(e) => setBackupSecret(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-ground text-ink text-xs focus:ring-2 focus:ring-pine-500 outline-none pr-10"
                          autoFocus
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowRestoreSecret(!showRestoreSecret)}
                          className="absolute right-3 top-7 text-muted hover:text-ink cursor-pointer"
                          title={showRestoreSecret ? "Hide password" : "Show password"}
                        >
                          {showRestoreSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => setIsRestoreOpen(false)}
                  disabled={isRestoring}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-muted hover:text-ink hover:bg-moss cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isRestoring ||
                    !backupFileText ||
                    (isFileEncrypted
                      ? !backupSecret
                      : !backupSecret || backupSecret !== confirmBackupSecret || backupSecret.length < 6)
                  }
                  className="px-4 py-2 rounded-xl bg-pine-700 hover:bg-pine-600 disabled:opacity-50 text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  {isRestoring ? 'Restoring…' : isFileEncrypted ? 'Decrypt & Open Vault' : 'Encrypt & Open Vault'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
