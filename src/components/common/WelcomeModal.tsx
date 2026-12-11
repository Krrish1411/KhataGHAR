import React, { useState, useEffect } from 'react';
import { useVault } from '../../context/VaultContext';
import {
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Plus,
  Search,
  Wallet,
  TrendingUp,
  Users,
  Calculator,
  X,
  CheckCircle2,
} from 'lucide-react';

interface WelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TOTAL_STEPS = 3;

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ isOpen, onClose }) => {
  const { activeVault, loadDemoData } = useVault();
  const [step, setStep] = useState(0);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);

  const handleDismiss = () => {
    try {
      localStorage.setItem('khataghar_welcome_seen', 'true');
      if (activeVault?.id) {
        localStorage.setItem(`growledger_welcome_seen_${activeVault.id}`, 'true');
      }
    } catch {
      // ignore
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLoadDemo = async () => {
    setIsLoadingDemo(true);
    try {
      await loadDemoData();
      handleDismiss();
    } finally {
      setIsLoadingDemo(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-md anim-fade"
      role="dialog"
      aria-modal="true"
      aria-label="GrowLedger Quick Tour"
    >
      <div className="relative w-full max-w-xl rounded-3xl bg-card border border-line shadow-2xl overflow-hidden flex flex-col max-h-[88vh] anim-pop">
        {/* Top Progress Bar */}
        <div className="h-1.5 w-full bg-card2">
          <div
            className="h-full bg-pine-600 transition-all duration-300 ease-out"
            style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
          />
        </div>

        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-pine-soft border border-pine/20 grid place-items-center text-pine-text shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-black text-lg sm:text-xl text-ink tracking-tight">
                  GrowLedger Quick Tour
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-card2 border border-line text-xs font-mono font-bold text-muted">
                  {step + 1}/{TOTAL_STEPS}
                </span>
              </div>
              <p className="text-sm text-muted">
                Count it. Grow it. — 15-second walkthrough
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDismiss}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-muted hover:text-ink hover:bg-card2 transition-colors cursor-pointer"
            >
              Skip Tour
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="p-1.5 rounded-xl text-muted hover:text-ink hover:bg-card2 transition-colors cursor-pointer"
              aria-label="Skip and close tour"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Step Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {step === 0 && (
            <div className="space-y-4 anim-fade-up">
              <div>
                <h3 className="font-display font-extrabold text-lg text-ink">
                  1. Your Private Money Book
                </h3>
                <p className="text-sm text-muted mt-1 leading-relaxed">
                  Everything you record stays encrypted on your own device — zero cloud servers, zero ads, and zero bank SMS scraping.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl border border-line bg-card2 space-y-1.5">
                  <Wallet className="w-5 h-5 text-pine-text" />
                  <div className="text-sm font-bold text-ink">Accounts &amp; Cash</div>
                  <p className="text-xs text-muted leading-relaxed">
                    Track bank balances, wallets, cash, and credit cards in one place.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-line bg-card2 space-y-1.5">
                  <TrendingUp className="w-5 h-5 text-pine-text" />
                  <div className="text-sm font-bold text-ink">Assets &amp; Loans</div>
                  <p className="text-xs text-muted leading-relaxed">
                    Follow mutual fund SIPs, gold, property, and loan EMIs without fake expense loss.
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-line bg-card2 space-y-1.5">
                  <Users className="w-5 h-5 text-pine-text" />
                  <div className="text-sm font-bold text-ink">People &amp; Udhar</div>
                  <p className="text-xs text-muted leading-relaxed">
                    Keep clear records of money lent, borrowed, or held for family.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4 anim-fade-up">
              <div>
                <h3 className="font-display font-extrabold text-lg text-ink">
                  2. Log Anything in 2 Seconds
                </h3>
                <p className="text-sm text-muted mt-1 leading-relaxed">
                  You don&apos;t need to be a finance expert. Use these two shortcuts anywhere in the app:
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3.5 rounded-2xl border border-line bg-card2">
                  <span className="w-9 h-9 rounded-xl bg-pine-700 text-white grid place-items-center shrink-0">
                    <Plus className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-ink">Floating + Quick Add</div>
                    <p className="text-sm text-muted mt-0.5">
                      Pick from your top 4 frequent categories, type math like <code className="font-mono font-bold text-ink">450+120</code> in Amount, and save in 2 taps.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl border border-line bg-card2">
                  <span className="w-9 h-9 rounded-xl bg-pine-soft text-pine-text border border-pine/20 grid place-items-center shrink-0">
                    <Search className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-ink">Command Palette (Ctrl + K)</div>
                    <p className="text-sm text-muted mt-0.5">
                      Jump to any page, search contacts/entries, or calculate expressions like <code className="font-mono font-bold text-ink">150+150</code> instantly.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl border border-line bg-card2">
                  <span className="w-9 h-9 rounded-xl bg-pine-soft text-pine-text border border-pine/20 grid place-items-center shrink-0">
                    <Calculator className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-ink">Built-in Calculators &amp; Auto-Backup</div>
                    <p className="text-sm text-muted mt-0.5">
                      Basic &amp; SIP/Loan calculators remember your numbers across tabs, and encrypted <code className="font-mono font-bold text-ink">.growledger</code> backups auto-save on close.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 anim-fade-up">
              <div>
                <h3 className="font-display font-extrabold text-lg text-ink">
                  3. Ready to Start?
                </h3>
                <p className="text-sm text-muted mt-1 leading-relaxed">
                  Start clean with your own accounts, or load our 12-month sample dataset to explore every chart and feature first.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="p-4 rounded-2xl border-2 border-pine-600 bg-pine-soft/40 hover:bg-pine-soft/70 text-left space-y-1.5 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-sm font-extrabold text-pine-text">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Start Fresh Vault</span>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    Go straight to your clean dashboard and add your first bank account or spend.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={handleLoadDemo}
                  disabled={isLoadingDemo}
                  className="p-4 rounded-2xl border border-line bg-card2 hover:border-pine/50 text-left space-y-1.5 transition-all cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                    <Sparkles className="w-4 h-4 text-pine-text" />
                    <span>{isLoadingDemo ? 'Loading Demo…' : 'Load Sample Demo Data'}</span>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    Populate 12 months of realistic accounts, SIPs, assets, loans, and udhar to test everything.
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="px-6 py-4 border-t border-line bg-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setStep(i)}
                aria-label={`Step ${i + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  step === i ? 'w-6 bg-pine-600' : 'w-2 bg-line hover:bg-muted'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-4 py-2 rounded-xl border border-line bg-card2 hover:bg-moss text-xs font-bold text-ink flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            {step < TOTAL_STEPS - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="px-5 py-2 rounded-xl bg-pine-700 hover:bg-pine-600 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDismiss}
                className="px-5 py-2 rounded-xl bg-pine-700 hover:bg-pine-600 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
