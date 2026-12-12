import React, { Suspense, lazy } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PrivacyProvider } from './context/PrivacyContext';
import { DialogProvider } from './context/DialogContext';
import { LensProvider, useLens } from './context/LensContext';
import { VaultProvider } from './context/VaultContext';
import { AppLayout } from './components/layout/AppLayout';
import { LockScreen } from './components/security/LockScreen';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { PageSkeleton } from './ui/Skeleton';
import { ToastProvider } from './ui/Toast';
import { ConfirmSheetProvider } from './ui/ConfirmSheet';

// Eager Home view for instant unlock; lazy-load all secondary views
import { DashboardView } from './views/DashboardView';
import { SimpleHomeView } from './views/SimpleHomeView';

const HomeRoute: React.FC = () => {
  const { lens } = useLens();
  return lens === 'simple' ? <SimpleHomeView /> : <DashboardView />;
};

const AccountsView = lazy(() => import('./views/AccountsView').then((m) => ({ default: m.AccountsView })));
const TransactionsView = lazy(() => import('./views/TransactionsView').then((m) => ({ default: m.TransactionsView })));
const PeopleLedgerView = lazy(() => import('./views/PeopleLedgerView').then((m) => ({ default: m.PeopleLedgerView })));
const BudgetsGoalsView = lazy(() => import('./views/BudgetsGoalsView').then((m) => ({ default: m.BudgetsGoalsView })));
const PlansView = lazy(() => import('./views/PlansView').then((m) => ({ default: m.PlansView })));
const AssetsLiabilitiesView = lazy(() => import('./views/AssetsLiabilitiesView').then((m) => ({ default: m.AssetsLiabilitiesView })));
const ReportsView = lazy(() => import('./views/ReportsView').then((m) => ({ default: m.ReportsView })));
const HealthScoreView = lazy(() => import('./views/HealthScoreView').then((m) => ({ default: m.HealthScoreView })));
const ImportView = lazy(() => import('./views/ImportView').then((m) => ({ default: m.ImportView })));
const DocumentsView = lazy(() => import('./views/DocumentsView').then((m) => ({ default: m.DocumentsView })));
const NotesView = lazy(() => import('./views/NotesView').then((m) => ({ default: m.NotesView })));
const FamilyOverviewView = lazy(() => import('./views/FamilyOverviewView').then((m) => ({ default: m.FamilyOverviewView })));
const SettingsView = lazy(() => import('./views/SettingsView').then((m) => ({ default: m.SettingsView })));
const CalculatorsView = lazy(() => import('./views/CalculatorsView').then((m) => ({ default: m.CalculatorsView })));
const SecurityPrivacyView = lazy(() => import('./views/SecurityPrivacyView').then((m) => ({ default: m.SecurityPrivacyView })));
const MonthlyReviewView = lazy(() => import('./views/MonthlyReviewView').then((m) => ({ default: m.MonthlyReviewView })));

const AuthenticatedApp: React.FC = () => {
  const { isUnlocked, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-pine border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-muted font-mono tracking-wider">
            Opening your private money book…
          </span>
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    return <LockScreen />;
  }

  return (
    <VaultProvider>
      <ErrorBoundary>
        <HashRouter>
          <Suspense fallback={<PageSkeleton />}>
            <Routes>
              <Route path="/" element={<AppLayout />}>
                <Route index element={<HomeRoute />} />
                <Route path="accounts" element={<AccountsView />} />
                <Route path="transactions" element={<TransactionsView />} />
                <Route path="people" element={<PeopleLedgerView />} />
                <Route path="plans" element={<PlansView />} />
                <Route path="budgets" element={<BudgetsGoalsView />} />
                <Route path="assets" element={<AssetsLiabilitiesView />} />
                <Route path="reports" element={<ReportsView />} />
                <Route path="calculators" element={<CalculatorsView />} />
                <Route path="health-score" element={<HealthScoreView />} />
                <Route path="notes" element={<NotesView />} />
                <Route path="import" element={<ImportView />} />
                <Route path="documents" element={<DocumentsView />} />
                <Route path="family" element={<FamilyOverviewView />} />
                <Route path="settings" element={<SettingsView />} />
                <Route path="security-privacy" element={<SecurityPrivacyView />} />
                <Route path="monthly-review" element={<MonthlyReviewView />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </HashRouter>
      </ErrorBoundary>
    </VaultProvider>
  );
};

export function App() {
  return (
    <ThemeProvider>
      <LensProvider>
        <AuthProvider>
          <PrivacyProvider>
            <DialogProvider>
              <ToastProvider>
                <ConfirmSheetProvider>
                  <AuthenticatedApp />
                </ConfirmSheetProvider>
              </ToastProvider>
            </DialogProvider>
          </PrivacyProvider>
        </AuthProvider>
      </LensProvider>
    </ThemeProvider>
  );
}

export default App;
