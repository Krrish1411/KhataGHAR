import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useVault } from '../context/VaultContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useConfirm } from '../context/DialogContext';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { AnimatedNumber } from '../components/common/AnimatedNumber';
import { AssetModal } from '../components/assets/AssetModal';
import { ValuationModal } from '../components/assets/ValuationModal';
import { AssetDetailModal } from '../components/assets/AssetDetailModal';
import { LiabilityModal } from '../components/liabilities/LiabilityModal';
import { DebtSimulatorModal } from '../components/assets/DebtSimulatorModal';
import { AmortizationScheduleModal } from '../components/liabilities/AmortizationScheduleModal';
import { formatCurrency, formatCompactCurrency, formatPercent } from '../utils/formatters';
import { formatReadableDate } from '../utils/dates';
import type { Asset, Liability, AssetType } from '../types';
import {
  Landmark,
  CreditCard,
  Plus,
  TrendingUp,
  TrendingDown,
  Edit2,
  Trash2,
  History,
  Calendar,
  Layers,
  Zap,
  Users,
  Eye,
  EyeOff,
  ChevronRight,
  ArrowRight,
  Archive,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';

const ASSET_CLASS_COLORS: Record<AssetType, string> = {
  property: '#12855a',
  vehicle: '#0284c7',
  gold: '#d97706',
  mutual_fund: '#059669',
  stock: '#16a34a',
  fd_rd: '#4f46e5',
  epf_ppf_nps: '#7c3aed',
  insurance: '#0d9488',
  chit_fund: '#ea580c',
  other: '#64748b',
};

export const AssetsLiabilitiesView: React.FC = () => {
  const { assets, liabilities, peopleLedger, activeVault, deleteAsset, deleteLiability, updateVaultSettings } = useVault();
  const { isPrivacyMode } = usePrivacy();
  const confirm = useConfirm();

  const [activeTab, setActiveTab] = useState<'assets' | 'liabilities'>('assets');
  const [assetStatusFilter, setAssetStatusFilter] = useState<'active' | 'settled'>('active');
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [assetToEdit, setAssetToEdit] = useState<Asset | undefined>(undefined);
  const [valuationAsset, setValuationAsset] = useState<Asset | null>(null);
  const [detailAsset, setDetailAsset] = useState<Asset | null>(null);

  const [isLiabilityModalOpen, setIsLiabilityModalOpen] = useState(false);
  const [liabilityToEdit, setLiabilityToEdit] = useState<Liability | undefined>(undefined);
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [selectedLoanForSchedule, setSelectedLoanForSchedule] = useState<Liability | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [selectedLiabilityId, setSelectedLiabilityId] = useState<string | null>(null);

  const baseCurrency = activeVault?.currency || 'INR';
  const numberFormat = activeVault?.numberFormat || 'indian';

  // Helper to identify liquidated / settled asset positions
  const isAssetSettled = useCallback((a: Asset): boolean => {
    const tranches = a.tranches || [];
    const sellTranches = tranches.filter((t) => t.type === 'sell');
    const buyTranches = tranches.filter((t) => t.type !== 'sell');
    const soldUnitsSum = sellTranches.reduce((sum, t) => sum + (t.units || 0), 0);
    const buyUnitsSum = buyTranches.reduce((sum, t) => sum + (t.units || 0), 0);
    const totalUnits =
      a.totalUnits !== undefined
        ? a.totalUnits
        : buyUnitsSum > 0
        ? Math.max(0, buyUnitsSum - soldUnitsSum)
        : 0;

    return (
      (a.currentValue <= 0 || (totalUnits === 0 && (buyTranches.length > 0 || a.purchasePrice === 0))) &&
      sellTranches.length > 0
    );
  }, []);

  const { activeAssets, settledAssets } = useMemo(() => {
    const active: Asset[] = [];
    const settled: Asset[] = [];
    assets.forEach((a) => {
      if (isAssetSettled(a)) {
        settled.push(a);
      } else {
        active.push(a);
      }
    });
    return { activeAssets: active, settledAssets: settled };
  }, [assets, isAssetSettled]);

  // Compute custodial holdings in assets
  const assetHeldMap = useMemo(() => {
    const map = new Map<string, { totalHeld: number; contacts: string[] }>();
    peopleLedger
      .filter((p) => p.type === 'holding' && p.status !== 'closed' && (p.heldInType === 'asset' || p.linkedAssetId))
      .forEach((p) => {
        if (!p.linkedAssetId) return;
        const settled = (p.settlements || []).reduce((sum, s) => sum + s.amount, 0);
        const rem = Math.max(0, p.amount - settled);
        if (rem > 0) {
          const current = map.get(p.linkedAssetId) || { totalHeld: 0, contacts: [] };
          current.totalHeld += rem;
          if (!current.contacts.includes(p.contactName)) {
            current.contacts.push(p.contactName);
          }
          map.set(p.linkedAssetId, current);
        }
      });
    return map;
  }, [peopleLedger]);

  // Total sums
  const totalAssetsValue = useMemo(() => {
    return activeAssets.reduce((sum, a) => sum + a.currentValue, 0);
  }, [activeAssets]);

  const totalCustodialAssets = useMemo(() => {
    let sum = 0;
    activeAssets.forEach((a) => {
      const heldInfo = assetHeldMap.get(a.id);
      const held = (heldInfo ? heldInfo.totalHeld : 0) || (a.custodialAmount || 0);
      sum += held;
    });
    return sum;
  }, [activeAssets, assetHeldMap]);

  const totalLiabilitiesBalance = useMemo(() => {
    return liabilities.reduce((sum, l) => sum + l.outstandingBalance, 0);
  }, [liabilities]);

  const totalMonthlyEMIs = useMemo(() => {
    return liabilities.reduce((sum, l) => sum + (l.emiAmount || 0), 0);
  }, [liabilities]);

  // Asset breakdown for distribution bar
  const assetChartData = useMemo(() => {
    const map = new Map<string, number>();
    activeAssets.forEach((a) => {
      const typeLabel = a.type.replace('_', ' ').toUpperCase();
      map.set(typeLabel, (map.get(typeLabel) || 0) + a.currentValue);
    });

    return Array.from(map.entries()).map(([name, value]) => ({
      name,
      value,
      color: ASSET_CLASS_COLORS[name.toLowerCase().replace(' ', '_') as AssetType] || '#12855a',
    }));
  }, [activeAssets]);

  const handleDeleteAsset = async (id: string, name: string) => {
    const ok = await confirm({
      title: 'Delete Asset',
      description: `Delete asset "${name}" and its valuation history?`,
      confirmText: 'Delete Asset',
      variant: 'danger',
    });
    if (ok) {
      await deleteAsset(id);
    }
  };

  const handleDeleteLiability = async (id: string, name: string) => {
    const ok = await confirm({
      title: 'Delete Liability',
      description: `Delete liability "${name}"?`,
      confirmText: 'Delete Liability',
      variant: 'danger',
    });
    if (ok) {
      await deleteLiability(id);
    }
  };

  // Keyboard navigation & shortcuts for selected asset / liability card
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      if (activeTab === 'assets' && selectedAssetId) {
        const idx = assets.findIndex((a) => a.id === selectedAssetId);
        if (idx === -1) return;

        if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'j') {
          e.preventDefault();
          const nextIdx = Math.min(assets.length - 1, idx + 1);
          setSelectedAssetId(assets[nextIdx].id);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'k') {
          e.preventDefault();
          const prevIdx = Math.max(0, idx - 1);
          setSelectedAssetId(assets[prevIdx].id);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          setAssetToEdit(assets[idx]);
          setIsAssetModalOpen(true);
        } else if (e.key === 'Escape') {
          setSelectedAssetId(null);
        }
      } else if (activeTab === 'liabilities' && selectedLiabilityId) {
        const idx = liabilities.findIndex((l) => l.id === selectedLiabilityId);
        if (idx === -1) return;

        if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'j') {
          e.preventDefault();
          const nextIdx = Math.min(liabilities.length - 1, idx + 1);
          setSelectedLiabilityId(liabilities[nextIdx].id);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'k') {
          e.preventDefault();
          const prevIdx = Math.max(0, idx - 1);
          setSelectedLiabilityId(liabilities[prevIdx].id);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          setLiabilityToEdit(liabilities[idx]);
          setIsLiabilityModalOpen(true);
        } else if (e.key === 'Escape') {
          setSelectedLiabilityId(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, selectedAssetId, selectedLiabilityId, assets, liabilities]);

  return (
    <div className="space-y-5 w-full max-w-[1600px] mx-auto px-1 sm:px-2 pb-14 anim-fade">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200/60 dark:border-pine-800/40 grid place-items-center text-pine-600">
              <Landmark className="w-4 h-4" />
            </span>
            <h1 className="font-display font-extrabold text-[22px] sm:text-[24px] tracking-tight text-ink">
              Asset Portfolio & Debt
            </h1>
          </div>
          <p className="text-sm text-muted mt-1">
            Track physical assets, equity holdings, EPF/PPF, and institutional loans with live amortization
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsSimulatorOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-mari-400/50 bg-mari-100/70 dark:bg-mari-950/40 hover:bg-mari-100 text-mari-800 dark:text-mari-200 active:scale-[0.97] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Zap className="w-3.5 h-3.5 text-mari-600" />
            <span>Payoff Simulator</span>
          </button>

          <button
            onClick={() => {
              setAssetToEdit(undefined);
              setIsAssetModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl border border-line bg-card hover:bg-moss active:scale-[0.97] text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Plus className="w-3.5 h-3.5 text-pine-600" />
            <span>Add Asset</span>
          </button>

          <button
            onClick={() => {
              setLiabilityToEdit(undefined);
              setIsLiabilityModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-pine-700 hover:bg-pine-600 active:scale-[0.97] text-white text-xs font-bold shadow-sm shadow-pine-900/20 flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Loan / Debt</span>
          </button>
        </div>
      </div>

      {/* Summary Cards (PaisaBook Styled) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-line bg-card p-4 sm:p-5 shadow-sm lift">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wider text-pine-700 dark:text-pine-400">
              Total Asset Portfolio
            </div>
            {totalCustodialAssets > 0 && (
              <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-md">
                🛡️ {formatCompactCurrency(totalCustodialAssets, baseCurrency, numberFormat, isPrivacyMode)} Custodial
              </span>
            )}
          </div>
          <div className="font-display font-extrabold text-[26px] num text-pine-700 dark:text-pine-400 mt-1">
            <AnimatedNumber
              value={totalAssetsValue}
              currency={baseCurrency}
              numberFormat={numberFormat}
              isPrivacyMode={isPrivacyMode}
            />
          </div>
          <div className="text-xs text-muted mt-0.5 flex items-center justify-between">
            <span>{assets.length} Assets Registered</span>
            {totalCustodialAssets > 0 && (
              <span className="text-xs font-bold text-pine-600 dark:text-pine-400">
                Your Equity: {formatCompactCurrency(Math.max(0, totalAssetsValue - totalCustodialAssets), baseCurrency, numberFormat, isPrivacyMode)}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 sm:p-5 shadow-sm lift">
          <div className="text-xs font-bold uppercase tracking-wider text-flare-600">
            Outstanding Debt
          </div>
          <div className="font-display font-extrabold text-[26px] num text-flare-600 mt-1">
            <AnimatedNumber
              value={totalLiabilitiesBalance}
              currency={baseCurrency}
              numberFormat={numberFormat}
              isPrivacyMode={isPrivacyMode}
            />
          </div>
          <div className="text-xs text-muted mt-0.5">{liabilities.length} Active Loans / Debts</div>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4 sm:p-5 shadow-sm lift">
          <div className="text-xs font-bold uppercase tracking-wider text-mari-600">
            Monthly EMI Burden
          </div>
          <div className="font-display font-extrabold text-[26px] num text-ink mt-1">
            <AnimatedNumber
              value={totalMonthlyEMIs}
              currency={baseCurrency}
              numberFormat={numberFormat}
              isPrivacyMode={isPrivacyMode}
            />
          </div>
          <div className="text-xs text-muted mt-0.5">Fixed Outflow Every Month</div>
        </div>
      </div>

      {/* Navigation Segmented Tabs */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-moss/80 rounded-xl border border-line max-w-xs">
        <button
          onClick={() => setActiveTab('assets')}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'assets'
              ? 'bg-card text-ink shadow-xs border border-line'
              : 'text-muted hover:text-ink'
          }`}
        >
          Assets ({assets.length})
        </button>

        <button
          onClick={() => setActiveTab('liabilities')}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'liabilities'
              ? 'bg-card text-ink shadow-xs border border-line'
              : 'text-muted hover:text-ink'
          }`}
        >
          Liabilities ({liabilities.length})
        </button>
      </div>

      {/* TAB 1: Assets View */}
      {activeTab === 'assets' && (
        <div className="space-y-4">
          {/* Status Sub-Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-moss border border-line self-start">
              <button
                onClick={() => setAssetStatusFilter('active')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  assetStatusFilter === 'active'
                    ? 'bg-card text-ink shadow-xs border border-line'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Active Holdings ({activeAssets.length})
              </button>
              <button
                onClick={() => setAssetStatusFilter('settled')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  assetStatusFilter === 'settled'
                    ? 'bg-card text-ink shadow-xs border border-line'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Settled Archive ({settledAssets.length})
              </button>
            </div>

            {assetStatusFilter === 'active' && settledAssets.length > 0 && (
              <button
                onClick={() => setAssetStatusFilter('settled')}
                className="text-xs text-pine-700 dark:text-pine-400 hover:underline flex items-center gap-1 font-medium cursor-pointer self-start sm:self-auto"
              >
                <span>Hiding {settledAssets.length} liquidated asset(s) to reduce clutter</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* VIEW A: Active Assets */}
          {assetStatusFilter === 'active' && (
            <>
              {activeAssets.length === 0 ? (
                <Card className="text-center py-12 text-xs space-y-3 lift">
                  <div className="w-12 h-12 rounded-2xl bg-pine-50 dark:bg-pine-950/40 border border-pine-200/60 dark:border-pine-800/40 grid place-items-center mx-auto text-pine-600">
                    <Landmark className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-ink">
                      {settledAssets.length > 0
                        ? 'All registered assets are fully liquidated'
                        : 'No assets logged yet'}
                    </h3>
                    <p className="text-sm text-muted mt-1 max-w-sm mx-auto">
                      {settledAssets.length > 0
                        ? `You have ${settledAssets.length} liquidated position(s) preserved in your Settled Archive.`
                        : 'Add your home, vehicles, gold, mutual funds, PF, or stocks to see your true net worth.'}
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    {settledAssets.length > 0 && (
                      <button
                        onClick={() => setAssetStatusFilter('settled')}
                        className="px-3.5 py-2 rounded-xl border border-line bg-card hover:bg-moss text-ink text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5 text-pine-600" />
                        <span>View Settled Archive ({settledAssets.length})</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setAssetToEdit(undefined);
                        setIsAssetModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-pine-700 hover:bg-pine-600 text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add New Asset</span>
                    </button>
                  </div>
                </Card>
              ) : (
                <>
                  {/* Asset Allocation Bar */}
                  {assetChartData.length > 0 && (
                    <div className="rounded-2xl border border-line bg-card p-4 sm:p-5 space-y-3.5 shadow-sm lift">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display font-bold text-xs uppercase tracking-wider text-ink">
                            Asset Class Portfolio Distribution
                          </h3>
                          <p className="text-sm text-muted mt-0.5">
                            Breakdown across physical real estate, equity, fixed deposits, and retirement vehicles
                          </p>
                        </div>
                        <span className="text-xs font-mono font-bold text-ink tabular-nums">
                          {activeAssets.length} Active Holdings
                        </span>
                      </div>

                      {/* Multi-segment bar */}
                      <div className="w-full h-3 rounded-full overflow-hidden flex bg-moss p-0.5 gap-0.5">
                        {assetChartData.map((seg, idx) => {
                          const pct = totalAssetsValue > 0 ? (seg.value / totalAssetsValue) * 100 : 0;
                          if (pct <= 0) return null;
                          return (
                            <div
                              key={idx}
                              title={`${seg.name}: ${formatPercent(pct)}`}
                              style={{
                                width: `${pct}%`,
                                backgroundColor: seg.color,
                              }}
                              className="h-full rounded-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                            />
                          );
                        })}
                      </div>

                      {/* Legend Chips */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {assetChartData.map((seg, idx) => {
                          const pct = totalAssetsValue > 0 ? (seg.value / totalAssetsValue) * 100 : 0;
                          return (
                            <div
                              key={idx}
                              className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-moss border border-line text-xs"
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: seg.color }}
                              />
                              <span className="font-semibold text-ink">{seg.name}</span>
                              <span className="font-mono text-muted text-xs tabular-nums">
                                {formatPercent(pct)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Asset Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {activeAssets.map((asset) => {
                      const gain = asset.purchasePrice ? asset.currentValue - asset.purchasePrice : 0;
                      const gainPct =
                        asset.purchasePrice && asset.purchasePrice > 0
                          ? (gain / asset.purchasePrice) * 100
                          : 0;

                      const heldInfo = assetHeldMap.get(asset.id);
                      const heldAmount = (heldInfo ? heldInfo.totalHeld : 0) || (asset.custodialAmount || 0);
                      const contacts = heldInfo?.contacts.length
                        ? heldInfo.contacts.join(', ')
                        : (asset.custodialContactName || 'Others');
                      const trueEquity = Math.max(0, asset.currentValue - heldAmount);

                      return (
                        <div
                          key={asset.id}
                          onClick={() => setSelectedAssetId(selectedAssetId === asset.id ? null : asset.id)}
                          className={`rounded-2xl border p-4 sm:p-5 space-y-3 shadow-sm lift flex flex-col justify-between transition-all cursor-pointer ${
                            selectedAssetId === asset.id || assetToEdit?.id === asset.id || detailAsset?.id === asset.id
                              ? 'border-pine-500 ring-2 ring-pine-500 bg-pine-50/20 dark:bg-pine-950/20 shadow-md scale-[1.01]'
                              : 'border-line bg-card hover:border-pine-300'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3
                                  onClick={() => setDetailAsset(asset)}
                                  className="font-display font-bold text-sm text-ink truncate cursor-pointer hover:text-pine-600 transition-colors"
                                  title="Click to view SIP installments and unit details"
                                >
                                  {asset.name}
                                </h3>
                                <div className="flex items-center gap-1 mt-1 flex-wrap">
                                  <Badge tone="pine" size="xs" className="capitalize">
                                    {asset.type.replace('_', ' ')}
                                  </Badge>
                                  {asset.tranches && asset.tranches.length > 0 && (
                                    <Badge tone="sky" size="xs">
                                      SIP • {asset.tranches.length} lots
                                    </Badge>
                                  )}
                                  {asset.totalUnits && asset.totalUnits > 0 && (
                                    <span className="text-xs font-mono text-muted">
                                      {asset.totalUnits.toFixed(2)} units
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5">
                                <button
                                  onClick={() => {
                                    setAssetToEdit(asset);
                                    setIsAssetModalOpen(true);
                                  }}
                                  title="Edit asset details"
                                  className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-moss cursor-pointer transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteAsset(asset.id, asset.name)}
                                  title="Delete asset"
                                  className="p-1.5 rounded-lg text-muted hover:text-flare-600 hover:bg-moss cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="mt-3 space-y-1">
                              <span className="text-xs text-muted font-bold uppercase tracking-wider block">
                                Current Market Value
                              </span>
                              <div className="font-display font-extrabold text-xl sm:text-2xl num text-ink tracking-tight">
                                <AnimatedNumber
                                  value={asset.currentValue}
                                  currency={asset.currency}
                                  numberFormat={numberFormat}
                                  isPrivacyMode={isPrivacyMode}
                                />
                              </div>

                              {asset.purchasePrice && asset.purchasePrice > 0 && (
                                <div className="flex items-center gap-1.5 text-xs pt-1 flex-wrap">
                                  <span
                                    className={`font-semibold flex items-center ${
                                      gain >= 0 ? 'text-pine-600' : 'text-flare-600'
                                    }`}
                                  >
                                    {gain >= 0 ? (
                                      <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                                    ) : (
                                      <TrendingDown className="w-3.5 h-3.5 mr-0.5" />
                                    )}
                                    {formatPercent(gainPct)}
                                  </span>
                                  <span className="text-muted font-normal">
                                    (Cost:{' '}
                                    {formatCompactCurrency(
                                      asset.purchasePrice,
                                      asset.currency,
                                      numberFormat,
                                      isPrivacyMode
                                    )}
                                    )
                                  </span>
                                </div>
                              )}

                              {heldAmount > 0 && (
                                <div className="mt-3 p-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/60 space-y-1.5 text-xs">
                                  <div className="flex items-center justify-between text-sky-800 dark:text-sky-300 font-bold">
                                    <span className="flex items-center gap-1">
                                      <ShieldCheck className="w-3.5 h-3.5 text-sky-500" />
                                      <span>Custodial Holding</span>
                                    </span>
                                    <span className="font-mono">
                                      {formatCurrency(heldAmount, asset.currency, numberFormat)}
                                    </span>
                                  </div>
                                  <div className="text-xs text-muted dark:text-muted">
                                    Held on behalf of <span className="font-semibold text-ink">{contacts}</span>
                                  </div>
                                  <div className="pt-1.5 border-t border-sky-200/60 dark:border-sky-800/40 flex items-center justify-between text-ink font-semibold">
                                    <span className="text-xs text-muted">Your True Equity:</span>
                                    <span className="font-mono font-bold text-pine-600 dark:text-pine-400">
                                      {formatCurrency(trueEquity, asset.currency, numberFormat)}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Card Footer Actions */}
                          <div className="pt-2.5 border-t border-line flex items-center justify-between">
                            <button
                              onClick={() => setDetailAsset(asset)}
                              className="text-xs text-pine-600 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Layers className="w-3 h-3" />
                              <span>{asset.tranches && asset.tranches.length > 0 ? `${asset.tranches.length} Lots & Tranches` : 'Lots & Details'}</span>
                            </button>

                            <button
                              onClick={() => setValuationAsset(asset)}
                              className="px-2.5 py-1 rounded-lg bg-moss hover:bg-pine-50 text-pine-700 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <History className="w-3 h-3 text-pine-600" />
                              <span>Update Value</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {/* VIEW B: Settled Archive (Liquidated Positions) */}
          {assetStatusFilter === 'settled' && (
            <>
              {settledAssets.length === 0 ? (
                <Card className="text-center py-12 text-xs space-y-3 lift">
                  <div className="w-12 h-12 rounded-2xl bg-moss border border-line grid place-items-center mx-auto text-muted">
                    <Archive className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-ink">No liquidated assets in archive</h3>
                    <p className="text-sm text-muted mt-1 max-w-sm mx-auto">
                      Whenever you sell or redeem 100% of an asset holding, it is archived here with complete capital gain and tax lot history.
                    </p>
                  </div>
                  <button
                    onClick={() => setAssetStatusFilter('active')}
                    className="px-3.5 py-1.5 rounded-xl border border-line hover:bg-moss text-xs font-semibold text-ink inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Back to Active Holdings</span>
                  </button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {settledAssets.map((asset) => {
                    const tranches = asset.tranches || [];
                    const sellTranches = tranches.filter((t) => t.type === 'sell');
                    const buyTranches = tranches.filter((t) => t.type !== 'sell');
                    const totalInvested =
                      buyTranches.reduce((sum, t) => sum + (t.amount || 0), 0) || asset.purchasePrice || 0;
                    const soldProceeds = sellTranches.reduce((sum, t) => sum + (t.amount || 0), 0);
                    const totalRealizedGain = sellTranches.reduce((sum, t) => sum + (t.realizedGain || 0), 0);
                    const gainPct = totalInvested > 0 ? (totalRealizedGain / totalInvested) * 100 : 0;
                    const lastSellDate = sellTranches.length > 0 ? sellTranches[sellTranches.length - 1].date : '';

                    return (
                      <div
                        key={asset.id}
                        className="rounded-2xl border border-line bg-card p-4 sm:p-5 space-y-3 shadow-sm lift flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3
                                onClick={() => setDetailAsset(asset)}
                                className="font-display font-bold text-sm text-ink truncate cursor-pointer hover:text-pine-600 transition-colors"
                                title="Click to view liquidation tranches and tax records"
                              >
                                {asset.name}
                              </h3>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <Badge tone="gray" size="xs" className="capitalize">
                                  {asset.type.replace('_', ' ')}
                                </Badge>
                                <Badge tone="pine" size="xs" icon={<CheckCircle2 className="w-3 h-3" />}>
                                  100% Liquidated
                                </Badge>
                                <span className="text-xs text-muted font-mono">
                                  {sellTranches.length} {sellTranches.length === 1 ? 'sale' : 'sales'}
                                </span>
                              </div>
                            </div>

                            <button
                              onClick={() => handleDeleteAsset(asset.id, asset.name)}
                              title="Delete from archive"
                              className="p-1.5 rounded-lg text-muted hover:text-flare-600 hover:bg-moss cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-line/60 mt-3 text-xs">
                            <div>
                              <span className="text-xs text-muted font-bold uppercase block">
                                Sale Proceeds
                              </span>
                              <span className="font-mono font-bold text-ink text-sm block mt-0.5">
                                {formatCurrency(soldProceeds, asset.currency, numberFormat, isPrivacyMode)}
                              </span>
                            </div>

                            <div>
                              <span className="text-xs text-muted font-bold uppercase block">
                                Net Realized Gain
                              </span>
                              <span
                                className={`font-mono font-bold text-sm block mt-0.5 ${
                                  totalRealizedGain >= 0 ? 'text-pine-600' : 'text-flare-600'
                                }`}
                              >
                                {totalRealizedGain >= 0 ? '+' : ''}
                                {formatCurrency(totalRealizedGain, asset.currency, numberFormat, isPrivacyMode)}
                                <span className="text-xs font-normal ml-1">
                                  ({formatPercent(gainPct)})
                                </span>
                              </span>
                            </div>
                          </div>

                          {lastSellDate && (
                            <div className="text-xs text-muted pt-2 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              <span>Liquidated on {formatReadableDate(lastSellDate)}</span>
                            </div>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-line flex items-center justify-between">
                          <button
                            onClick={() => setDetailAsset(asset)}
                            className="text-xs text-pine-600 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            <span>View Redemption History</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: Liabilities View */}
      {activeTab === 'liabilities' && (
        <div className="space-y-4">
          {liabilities.length === 0 ? (
            <Card className="text-center py-12 text-xs space-y-3 lift">
              <div className="w-12 h-12 rounded-2xl bg-flare-100/70 border border-flare-500/30 grid place-items-center mx-auto text-flare-600">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-bold text-sm text-ink">No formal loans recorded</h3>
                <p className="text-sm text-muted mt-1 max-w-sm mx-auto">
                  Track home loans, car loans, education loans, and EMI schedules with interest calculators.
                </p>
              </div>
              <button
                onClick={() => {
                  setLiabilityToEdit(undefined);
                  setIsLiabilityModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-pine-700 text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Loan / Mortgage</span>
              </button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {liabilities.map((loan) => (
                <div
                  key={loan.id}
                  onClick={() => setSelectedLiabilityId(selectedLiabilityId === loan.id ? null : loan.id)}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 shadow-sm lift transition-all cursor-pointer ${
                    selectedLiabilityId === loan.id || liabilityToEdit?.id === loan.id
                      ? 'border-amber-500 ring-2 ring-amber-500 bg-amber-50/20 dark:bg-amber-950/20 shadow-md scale-[1.01]'
                      : 'border-line bg-card hover:border-amber-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-display font-bold text-sm text-ink">{loan.name}</h3>
                        {loan.category && (
                          <Badge tone="sky" size="xs">
                            {loan.category}
                          </Badge>
                        )}
                        {loan.interestRate === 0 && (
                          <Badge tone="pine" size="xs">
                            0% APR
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted mt-0.5">
                        <span>{loan.lender}</span>
                        <span>•</span>
                        <span className="capitalize">{loan.category || loan.type.replace('_', ' ')}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={() => {
                          setLiabilityToEdit(loan);
                          setIsLiabilityModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-muted hover:text-ink transition-colors cursor-pointer"
                        title="Edit Liability"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteLiability(loan.id, loan.name)}
                        className="p-1.5 rounded-lg text-muted hover:text-flare-600 transition-colors cursor-pointer"
                        title="Delete Liability"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Balances */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-xs text-muted font-bold uppercase tracking-wider block">
                        Outstanding Balance
                      </span>
                      <div className="font-display font-extrabold text-xl num text-flare-600 mt-0.5">
                        <AnimatedNumber
                          value={loan.outstandingBalance}
                          currency={loan.currency}
                          numberFormat={numberFormat}
                          isPrivacyMode={isPrivacyMode}
                        />
                      </div>
                    </div>

                    <div>
                      <span className="text-xs text-muted font-bold uppercase tracking-wider block">
                        Monthly EMI
                      </span>
                      <div className="font-display font-extrabold text-xl num text-ink mt-0.5">
                        <AnimatedNumber
                          value={loan.emiAmount}
                          currency={loan.currency}
                          numberFormat={numberFormat}
                          isPrivacyMode={isPrivacyMode}
                        />
                      </div>
                    </div>
                  </div>

                  {/* EMI Principal Progress Bar */}
                  {loan.principalAmount > 0 && (
                    (() => {
                      const paidPct = Math.max(0, Math.min(100, Math.round(((loan.principalAmount - loan.outstandingBalance) / loan.principalAmount) * 100)));
                      return (
                        <div className="space-y-1 pt-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-muted">Principal Repaid</span>
                            <span className="font-mono font-bold text-pine-text">{paidPct}% paid</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-card2 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-pine-600 transition-all duration-300"
                              style={{ width: `${paidPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()
                  )}

                  {/* Loan Details */}
                  <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-line text-xs">
                    <div>
                      <span className="text-muted block text-xs uppercase font-bold">Rate</span>
                      <span className="font-semibold text-ink">{loan.interestRate}% p.a.</span>
                    </div>

                    <div>
                      <span className="text-muted block text-xs uppercase font-bold">Tenure</span>
                      <span className="font-semibold text-ink">
                        {loan.tenureRemainingMonths ? `${loan.tenureRemainingMonths} mo` : '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-muted block text-xs uppercase font-bold">Next Due</span>
                      <span className="font-semibold text-mari-600">
                        {loan.nextDueDate ? formatReadableDate(loan.nextDueDate) : '—'}
                      </span>
                    </div>
                  </div>

                  {/* Amortization Schedule & Benchmark CTA */}
                  <div className="pt-2 border-t border-line/60 flex items-center justify-between gap-2">
                    {loan.interestType === 'floating' ? (
                      <span className="text-xs text-pine-600 font-semibold flex items-center gap-1 truncate">
                        <Zap className="w-3 h-3 shrink-0" />
                        <span>Repo {loan.benchmarkRate || 6.5}% + {loan.spread || 2.05}%</span>
                      </span>
                    ) : (
                      <span className="text-xs text-muted font-medium">Fixed Rate</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedLoanForSchedule(loan)}
                      className="px-2.5 py-1 rounded-xl bg-card border border-line hover:border-pine-300 hover:bg-moss text-xs font-semibold text-ink flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Calendar className="w-3 h-3 text-pine-600" />
                      <span>Repayment Schedule</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Personal Borrowings (from People Ledger) */}
          {(() => {
            const showPersonal = activeVault?.showPersonalBorrowingsInLiabilities !== false;
            const openBorrowings = peopleLedger.filter((e) => e.type === 'borrowed' && e.status !== 'closed');
            const totalPersonalBorrowed = openBorrowings.reduce((sum, e) => {
              const settled = (e.settlements || []).reduce((s, x) => s + x.amount, 0);
              return sum + Math.max(0, e.amount - settled);
            }, 0);
            return (
              <div className="rounded-2xl border border-violet-200/60 dark:border-violet-800/50 bg-violet-50/30 dark:bg-violet-950/10 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-violet-200/60 dark:border-violet-800/50">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-violet-600" />
                    <h3 className="font-bold text-sm text-ink">Personal Borrowings (Udhar Taken)</h3>
                    <span className="px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 text-xs font-bold">
                      {openBorrowings.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {showPersonal && totalPersonalBorrowed > 0 && (
                      <span className="text-xs font-bold text-flare-600">
                        {formatCurrency(totalPersonalBorrowed, activeVault?.currency || 'INR', activeVault?.numberFormat || 'indian', false)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => updateVaultSettings({ showPersonalBorrowingsInLiabilities: !showPersonal })}
                      className="p-1.5 rounded-lg text-muted hover:text-violet-600 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-all cursor-pointer"
                      title={showPersonal ? 'Hide Personal Borrowings' : 'Show Personal Borrowings'}
                    >
                      {showPersonal ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                {!showPersonal ? (
                  <div className="px-4 py-3 text-xs text-muted italic">Personal borrowings hidden. Click 👁 to show.</div>
                ) : openBorrowings.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-muted">
                    No open personal borrowings. Records from the People Ledger (Borrowed type) will appear here.
                  </div>
                ) : (
                  <div className="divide-y divide-violet-100 dark:divide-violet-900/30">
                    {openBorrowings.map((entry) => {
                      const settled = (entry.settlements || []).reduce((s, x) => s + x.amount, 0);
                      const remaining = Math.max(0, entry.amount - settled);
                      const pct = entry.amount > 0 ? Math.round((settled / entry.amount) * 100) : 0;
                      return (
                        <div key={entry.id} className="flex items-center gap-3 px-4 py-3">
                          <div className="w-7 h-7 rounded-full bg-violet-100 dark:bg-violet-900/50 flex items-center justify-center shrink-0 text-violet-700 dark:text-violet-300 font-bold text-xs">
                            {entry.contactName.charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-xs text-ink truncate">{entry.contactName}</div>
                            <div className="text-xs text-muted">
                              {formatReadableDate(entry.date)}
                              {entry.dueDate && <span className="ml-1.5 text-flare-500">due {formatReadableDate(entry.dueDate)}</span>}
                            </div>
                            {settled > 0 && (
                              <div className="mt-1 h-1 rounded-full bg-violet-100 dark:bg-violet-900/50 overflow-hidden w-20">
                                <div className="h-full bg-violet-500 rounded-full" style={{ width: `${pct}%` }} />
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-bold text-xs text-flare-600">
                              {formatCurrency(remaining, activeVault?.currency || 'INR', activeVault?.numberFormat || 'indian', isPrivacyMode)}
                            </div>
                            {settled > 0 && (
                              <div className="text-xs text-muted">
                                {pct}% settled
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-between px-4 py-2.5 bg-violet-100/60 dark:bg-violet-900/30">
                      <span className="text-xs font-bold text-violet-700 dark:text-violet-300">Total Remaining</span>
                      <span className="text-xs font-bold text-flare-600">
                        {formatCurrency(totalPersonalBorrowed, activeVault?.currency || 'INR', activeVault?.numberFormat || 'indian', isPrivacyMode)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Asset Modal */}
      {isAssetModalOpen && (
        <AssetModal
          isOpen={isAssetModalOpen}
          onClose={() => setIsAssetModalOpen(false)}
          assetToEdit={assetToEdit}
        />
      )}

      {/* Valuation Modal */}
      {valuationAsset && (
        <ValuationModal
          isOpen={Boolean(valuationAsset)}
          onClose={() => setValuationAsset(null)}
          asset={valuationAsset}
        />
      )}

      {/* Liability Modal */}
      {isLiabilityModalOpen && (
        <LiabilityModal
          isOpen={isLiabilityModalOpen}
          onClose={() => setIsLiabilityModalOpen(false)}
          liabilityToEdit={liabilityToEdit}
        />
      )}

      {/* Debt Payoff & Opportunity Simulator */}
      {isSimulatorOpen && (
        <DebtSimulatorModal
          isOpen={isSimulatorOpen}
          onClose={() => setIsSimulatorOpen(false)}
          liabilities={liabilities}
          baseCurrency={baseCurrency}
          numberFormat={numberFormat}
        />
      )}

      {/* Asset Detail & SIP Lots Modal */}
      {detailAsset && (
        <AssetDetailModal
          isOpen={Boolean(detailAsset)}
          onClose={() => setDetailAsset(null)}
          asset={assets.find((a) => a.id === detailAsset.id) || detailAsset}
          onEditAsset={(ast) => {
            setDetailAsset(null);
            setAssetToEdit(ast);
            setIsAssetModalOpen(true);
          }}
        />
      )}

      {/* Amortization Schedule Modal */}
      {selectedLoanForSchedule && (
        <AmortizationScheduleModal
          isOpen={Boolean(selectedLoanForSchedule)}
          onClose={() => setSelectedLoanForSchedule(null)}
          liability={selectedLoanForSchedule}
          baseCurrency={baseCurrency}
          numberFormat={numberFormat}
        />
      )}
    </div>
  );
};
