import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Download,
  Lightbulb,
  ListOrdered,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Pencil,
  PieChart,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../services/api.ts';
import type { Category, Transaction, UserProfile } from '../types/finance.ts';
import {
  computeBudgetAlerts,
  computeMonthlySummaries,
  computeSmartRecommendations,
} from '../utils/analytics.ts';
import {
  downloadJsonFile,
  downloadTransactionsCSV,
  formatDisplayDate,
  formatINR,
  formatMonthLabel,
  getCurrentMonthKey,
  getMonthKey,
} from '../utils/currency.ts';
import { AnalyticsView } from './AnalyticsView.tsx';
import { BudgetsView } from './BudgetsView.tsx';
import { TransactionModal } from './TransactionModal.tsx';

type Tab = 'overview' | 'transactions' | 'budgets' | 'analytics' | 'insights' | 'feedback' | 'account';

interface DashboardProps {
  user: UserProfile;
  categories: Category[];
  transactions: Transaction[];
  onRefreshData: () => Promise<void>;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => Promise<void>;
  onBackHome: () => void;
  onOpenOwnerConsole: () => void;
}

export function Dashboard({
  user,
  categories,
  transactions,
  onRefreshData,
  onUserUpdated,
  onLogout,
  onBackHome,
  onOpenOwnerConsole,
}: DashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [actionError, setActionError] = useState('');

  // Ledger filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'amount_desc' | 'amount_asc'>('date_desc');

  // Feedback tab state
  const [fbRating, setFbRating] = useState(5);
  const [fbRole, setFbRole] = useState('');
  const [fbCity, setFbCity] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [fbStatus, setFbStatus] = useState('');
  const [fbBusy, setFbBusy] = useState(false);

  // Account state
  const [nameDraft, setNameDraft] = useState(user.fullName);
  const [accountMsg, setAccountMsg] = useState('');

  const currentMonth = getCurrentMonthKey();

  const monthlySummaries = useMemo(() => computeMonthlySummaries(transactions, 6), [transactions]);
  const currentSummary = monthlySummaries[monthlySummaries.length - 1] || {
    income: 0,
    expense: 0,
    savings: 0,
    savingsRate: 0,
  };

  const totalBalance = useMemo(
    () => transactions.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0),
    [transactions]
  );

  const alerts = useMemo(
    () => computeBudgetAlerts(transactions, categories, user.monthlyAlertThreshold, currentMonth),
    [transactions, categories, user.monthlyAlertThreshold, currentMonth]
  );

  const recommendations = useMemo(
    () => computeSmartRecommendations(transactions, categories, alerts),
    [transactions, categories, alerts]
  );

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    for (const t of transactions) set.add(getMonthKey(t.date));
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (methodFilter !== 'all' && t.paymentMethod !== methodFilter) return false;
        if (monthFilter !== 'all' && getMonthKey(t.date) !== monthFilter) return false;
        if (q) {
          const hay = `${t.title} ${t.category} ${t.merchant || ''} ${t.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'amount_desc') return b.amount - a.amount;
        if (sortBy === 'amount_asc') return a.amount - b.amount;
        return a.date < b.date ? 1 : a.date > b.date ? -1 : a.createdAt < b.createdAt ? 1 : -1;
      });
  }, [transactions, search, typeFilter, categoryFilter, methodFilter, monthFilter, sortBy]);

  const handleSaveTx = async (payload: Omit<Transaction, 'id' | 'createdAt'>, editingId?: string) => {
    setActionError('');
    if (editingId) {
      await api.updateTransaction(editingId, payload);
    } else {
      await api.createTransaction(payload);
    }
    await onRefreshData();
  };

  const handleDeleteTx = async (id: string) => {
    setActionError('');
    try {
      await api.deleteTransaction(id);
      await onRefreshData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete transaction.');
    }
  };

  const handleUpdateBudget = async (id: string, monthlyBudget: number) => {
    await api.updateCategoryBudget(id, monthlyBudget);
    await onRefreshData();
  };

  const handleCreateCategory = async (payload: {
    name: string;
    type: 'income' | 'expense';
    monthlyBudget: number;
  }) => {
    await api.createCategory(payload);
    await onRefreshData();
  };

  const handleDeleteCategory = async (id: string) => {
    setActionError('');
    try {
      await api.deleteCategory(id);
      await onRefreshData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete category.');
    }
  };

  const handleUpdateThreshold = async (monthlyAlertThreshold: number) => {
    const updated = await api.updateSettings({ monthlyAlertThreshold });
    onUserUpdated(updated);
  };

  const handleDashboardFeedback = async (e: FormEvent) => {
    e.preventDefault();
    setFbBusy(true);
    setFbStatus('');
    try {
      const res = await api.submitFeedback({
        authorName: user.fullName,
        authorRole: fbRole,
        city: fbCity,
        rating: fbRating,
        message: fbMessage,
      });
      setFbStatus(res.message);
      setFbMessage('');
      setFbRole('');
      setFbCity('');
      setFbRating(5);
    } catch (err) {
      setFbStatus(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setFbBusy(false);
    }
  };

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    setAccountMsg('');
    try {
      const updated = await api.updateSettings({ fullName: nameDraft });
      onUserUpdated(updated);
      setAccountMsg('Profile updated.');
    } catch (err) {
      setAccountMsg(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleExportJson = async () => {
    const data = await api.exportJsonBackup();
    downloadJsonFile(data);
  };

  const handleLoadSample = async () => {
    await api.loadSampleData();
    await onRefreshData();
    setAccountMsg('6 months of Indian sample transactions loaded.');
  };

  const navItems: { id: Tab; label: string; icon: typeof Wallet }[] = [
    { id: 'overview', label: 'Overview', icon: Wallet },
    { id: 'transactions', label: 'Transactions', icon: ListOrdered },
    { id: 'budgets', label: 'Budgets', icon: PieChart },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'insights', label: 'Smart Tips', icon: Lightbulb },
    { id: 'feedback', label: 'Feedback', icon: MessageSquare },
    { id: 'account', label: 'Account', icon: Settings },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-5">
      <div>
        <button
          type="button"
          onClick={onBackHome}
          className="font-display text-lg font-bold tracking-tight text-white"
        >
          SPENDORA
        </button>
        <p className="mt-1 text-xs text-zinc-500">
          {user.fullName} · {user.isDemo ? 'Demo Sandbox' : user.plan}
        </p>

        <nav className="mt-7 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#FACC15] text-[#09090B]'
                    : 'text-zinc-400 hover:bg-[#1C1C21] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
                {item.id === 'budgets' && alerts.length > 0 && (
                  <span
                    className={`ml-auto font-mono text-[11px] tabular-nums ${
                      active ? 'text-[#09090B]' : 'text-amber-400'
                    }`}
                  >
                    {alerts.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-[#27272A] pt-4">
        <button
          type="button"
          onClick={onOpenOwnerConsole}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-[#1C1C21] hover:text-[#FACC15]"
        >
          <Lock className="h-3.5 w-3.5" />
          Owner Console
        </button>
        <button
          type="button"
          onClick={onBackHome}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-[#1C1C21] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Website
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-[#1C1C21] hover:text-rose-400"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#09090B] text-[#FAFAFA]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#27272A] bg-[#0E0E11] lg:block no-print">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="w-64 border-r border-[#27272A] bg-[#0E0E11]">{renderSidebarContent()}</div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-black/70"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#27272A] bg-[#09090B]/95 px-5 backdrop-blur-md lg:px-8 no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#27272A] text-zinc-300 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-zinc-500">
                SPENDORA / <span className="capitalize text-zinc-200">{activeTab}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-xs text-zinc-500 sm:inline">
              {formatMonthLabel(currentMonth)}
            </span>
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FACC15] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#EAB308] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Transaction
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-5 lg:p-8">
          {actionError && (
            <div className="mb-5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
              {actionError}
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-white">
                  Welcome back, {user.fullName.split(' ')[0]}
                </h1>
                <p className="mt-1 text-xs text-zinc-400">
                  Your Indian Rupee (₹) snapshot for {formatMonthLabel(currentMonth)}.
                </p>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5">
                  <p className="text-xs text-zinc-400">Total Balance</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                    {formatINR(totalBalance)}
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-500">All-time net cashflow</p>
                </div>

                <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5">
                  <p className="text-xs text-zinc-400">Monthly Income</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                    {formatINR(currentSummary.income)}
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-500">{formatMonthLabel(currentMonth)}</p>
                </div>

                <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5">
                  <p className="text-xs text-zinc-400">Monthly Expenses</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-rose-400 tabular-nums">
                    {formatINR(currentSummary.expense)}
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-500">{formatMonthLabel(currentMonth)}</p>
                </div>

                <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5">
                  <p className="text-xs text-zinc-400">Net Savings</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#FACC15] tabular-nums">
                    {formatINR(currentSummary.savings)}
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                    Savings rate: {currentSummary.savingsRate}%
                  </p>
                </div>
              </div>

              {/* Automatic Budget Alerts */}
              {alerts.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-[#141417] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                      <AlertTriangle className="h-4 w-4" />
                      Automatic Budget Alerts ({alerts.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('budgets')}
                      className="text-xs font-medium text-[#FACC15] hover:text-[#EAB308]"
                    >
                      Adjust limits
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-[#27272A]">
                    {alerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <span className="text-zinc-200">{alert.message}</span>
                        <span
                          className={`font-medium ${
                            alert.severity === 'exceeded' ? 'text-rose-400' : 'text-amber-400'
                          }`}
                        >
                          {alert.severity === 'exceeded' ? 'Exceeded' : 'Approaching limit'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Transactions + Smart Recommendations */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-xl border border-[#27272A] bg-[#141417] lg:col-span-7">
                  <div className="flex items-center justify-between border-b border-[#27272A] px-5 py-4">
                    <h2 className="text-sm font-semibold text-white">Recent Transactions</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('transactions')}
                      className="text-xs font-medium text-[#FACC15] hover:text-[#EAB308]"
                    >
                      View all ({transactions.length})
                    </button>
                  </div>
                  {transactions.length === 0 ? (
                    <div className="p-10 text-center">
                      <p className="text-sm text-zinc-300">No transactions yet.</p>
                      <button
                        type="button"
                        onClick={handleLoadSample}
                        className="mt-3 rounded-lg border border-[#27272A] px-4 py-2 text-xs font-medium text-[#FACC15] hover:border-[#FACC15]/60"
                      >
                        Load 6 months of Indian sample data
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#27272A]">
                      {transactions.slice(0, 7).map((tx) => (
                        <div key={tx.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-zinc-100">{tx.title}</p>
                            <p className="truncate text-xs text-zinc-500">
                              {tx.category} · {tx.paymentMethod} · {formatDisplayDate(tx.date)}
                            </p>
                          </div>
                          <span
                            className={`font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                              tx.type === 'income' ? 'text-emerald-400' : 'text-zinc-200'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : '-'}
                            {formatINR(tx.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5 lg:col-span-5">
                  <div className="flex items-center justify-between border-b border-[#27272A] pb-3.5">
                    <h2 className="text-sm font-semibold text-white">Smart Recommendations</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('insights')}
                      className="text-xs font-medium text-[#FACC15] hover:text-[#EAB308]"
                    >
                      See all
                    </button>
                  </div>
                  <div className="mt-3 space-y-4">
                    {recommendations.slice(0, 3).map((rec) => (
                      <div key={rec.id} className="border-b border-[#27272A] pb-4 last:border-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-zinc-400">{rec.category}</span>
                          <span
                            className={`font-mono font-medium tabular-nums ${
                              rec.priority === 'positive'
                                ? 'text-emerald-400'
                                : rec.priority === 'high'
                                ? 'text-[#FACC15]'
                                : 'text-zinc-300'
                            }`}
                          >
                            {rec.impactLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-white">{rec.title}</p>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-400">{rec.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TRANSACTIONS CRUD TAB */}
          {activeTab === 'transactions' && (
            <div className="space-y-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-white">Transactions</h1>
                  <p className="mt-1 text-xs text-zinc-400 tabular-nums">
                    Showing {filteredTransactions.length} of {transactions.length} entries
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadTransactionsCSV(filteredTransactions, 'spendora-filtered')}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#27272A] bg-[#141417] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[#FACC15]/50 hover:text-[#FACC15] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Filtered CSV
                </button>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="grid gap-3 rounded-xl border border-[#27272A] bg-[#141417] p-4 md:grid-cols-6">
                <div className="relative md:col-span-2">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, merchant, notes..."
                    className="w-full rounded-lg border border-[#27272A] bg-[#09090B] py-2 pl-9 pr-3 text-xs text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'all' | 'income' | 'expense')}
                  aria-label="Filter by type"
                  className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value="all">All Types</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                  className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  aria-label="Filter by month"
                  className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value="all">All Months</option>
                  {monthOptions.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'date_desc' | 'amount_desc' | 'amount_asc')}
                  aria-label="Sort transactions"
                  className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value="date_desc">Newest First</option>
                  <option value="amount_desc">Highest Amount</option>
                  <option value="amount_asc">Lowest Amount</option>
                </select>
              </div>

              {/* Payment Method Quick Filter */}
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'UPI (GPay / PhonePe)', 'Credit Card', 'Debit Card', 'Net Banking', 'Cash'] as const).map(
                  (pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setMethodFilter(pm)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        methodFilter === pm
                          ? 'border-[#FACC15] bg-[#FACC15]/10 text-[#FACC15]'
                          : 'border-[#27272A] bg-[#141417] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {pm === 'all' ? 'All Methods' : pm}
                    </button>
                  )
                )}
              </div>

              {/* Transaction Table */}
              <div className="overflow-hidden rounded-xl border border-[#27272A] bg-[#141417]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead className="border-b border-[#27272A] bg-[#0E0E11] text-zinc-400">
                      <tr>
                        <th className="px-5 py-3 font-medium">Date</th>
                        <th className="px-5 py-3 font-medium">Description</th>
                        <th className="px-5 py-3 font-medium">Category</th>
                        <th className="px-5 py-3 font-medium">Payment</th>
                        <th className="px-5 py-3 text-right font-medium">Amount</th>
                        <th className="px-5 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#27272A]">
                      {filteredTransactions.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-12 text-center text-sm text-zinc-500">
                            No transactions match your current filters.
                          </td>
                        </tr>
                      ) : (
                        filteredTransactions.map((tx) => (
                          <tr key={tx.id} className="transition-colors hover:bg-[#1C1C21]/70">
                            <td className="px-5 py-3.5 font-mono text-zinc-400 tabular-nums whitespace-nowrap">
                              {formatDisplayDate(tx.date)}
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="font-medium text-zinc-100">{tx.title}</p>
                              {(tx.merchant || tx.notes) && (
                                <p className="truncate max-w-xs text-[11px] text-zinc-500">
                                  {tx.merchant}
                                  {tx.merchant && tx.notes ? ' · ' : ''}
                                  {tx.notes}
                                </p>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-zinc-300 whitespace-nowrap">{tx.category}</td>
                            <td className="px-5 py-3.5 text-zinc-400 whitespace-nowrap">{tx.paymentMethod}</td>
                            <td
                              className={`px-5 py-3.5 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                                tx.type === 'income' ? 'text-emerald-400' : 'text-zinc-100'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatINR(tx.amount)}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTx(tx);
                                    setTxModalOpen(true);
                                  }}
                                  aria-label={`Edit ${tx.title}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272A] text-zinc-400 hover:border-[#FACC15]/50 hover:text-[#FACC15]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTx(tx.id)}
                                  aria-label={`Delete ${tx.title}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272A] text-zinc-400 hover:border-rose-500/50 hover:text-rose-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* BUDGETS TAB */}
          {activeTab === 'budgets' && (
            <BudgetsView
              categories={categories}
              transactions={transactions}
              alertThreshold={user.monthlyAlertThreshold}
              onUpdateBudget={handleUpdateBudget}
              onCreateCategory={handleCreateCategory}
              onDeleteCategory={handleDeleteCategory}
              onUpdateThreshold={handleUpdateThreshold}
            />
          )}

          {/* ANALYTICS TAB */}
          {activeTab === 'analytics' && <AnalyticsView transactions={transactions} categories={categories} />}

          {/* SMART RECOMMENDATIONS TAB */}
          {activeTab === 'insights' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-white">Smart Recommendations</h1>
                <p className="mt-1 text-xs text-zinc-400">
                  Data-backed suggestions derived directly from your Indian Rupee spending trends and Section 80C progress.
                </p>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                {recommendations.map((rec) => (
                  <div key={rec.id} className="rounded-xl border border-[#27272A] bg-[#141417] p-6">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-zinc-400">{rec.category}</span>
                      <span
                        className={`font-mono font-medium tabular-nums ${
                          rec.priority === 'positive'
                            ? 'text-emerald-400'
                            : rec.priority === 'high'
                            ? 'text-[#FACC15]'
                            : 'text-zinc-300'
                        }`}
                      >
                        {rec.impactLabel}
                      </span>
                    </div>
                    <h2 className="mt-3 text-lg font-semibold text-white">{rec.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">{rec.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PRIVATE FEEDBACK TAB */}
          {activeTab === 'feedback' && (
            <div className="max-w-xl space-y-5">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-white">Send Private Feedback</h1>
                <p className="mt-1 text-xs text-zinc-400">
                  Your rating and notes are sent exclusively to the founder (Kanishganand Anandan) and remain
                  private unless manually approved for public display.
                </p>
              </div>

              {fbStatus && (
                <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{fbStatus}</span>
                </div>
              )}

              <form onSubmit={handleDashboardFeedback} className="space-y-4 rounded-xl border border-[#27272A] bg-[#141417] p-6">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-300">Rating</span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setFbRating(value)}
                        aria-label={`Rate ${value} star`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#27272A] bg-[#09090B]"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            value <= fbRating ? 'fill-[#FACC15] text-[#FACC15]' : 'text-zinc-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={fbRole}
                    onChange={(e) => setFbRole(e.target.value)}
                    placeholder="Role (optional)"
                    className="rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={fbCity}
                    onChange={(e) => setFbCity(e.target.value)}
                    placeholder="City (optional)"
                    className="rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={fbMessage}
                  onChange={(e) => setFbMessage(e.target.value)}
                  placeholder="Share suggestions, feature requests, or your experience..."
                  className="w-full resize-none rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={fbBusy}
                  className="rounded-lg bg-[#FACC15] px-5 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-[#EAB308] disabled:opacity-60"
                >
                  {fbBusy ? 'Sending...' : 'Submit Private Feedback'}
                </button>
              </form>
            </div>
          )}

          {/* ACCOUNT & DJANGO/MYSQL EXPORT TAB */}
          {activeTab === 'account' && (
            <div className="max-w-2xl space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-white">Account &amp; Data Export</h1>
                <p className="mt-1 text-xs text-zinc-400">
                  Manage your profile and export data in a format ready for Python Django &amp; MySQL migration.
                </p>
              </div>

              {accountMsg && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
                  {accountMsg}
                </div>
              )}

              <form onSubmit={handleSaveName} className="space-y-4 rounded-xl border border-[#27272A] bg-[#141417] p-6">
                <div>
                  <label htmlFor="acc-name" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Full name
                  </label>
                  <input
                    id="acc-name"
                    type="text"
                    required
                    minLength={2}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs text-zinc-400">Email</span>
                  <p className="font-mono text-sm text-zinc-200">{user.email}</p>
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-[#FACC15] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#EAB308]"
                >
                  Update Profile
                </button>
              </form>

              <div className="space-y-4 rounded-xl border border-[#27272A] bg-[#141417] p-6">
                <h2 className="text-sm font-semibold text-white">Data Portability</h2>
                <p className="text-xs leading-relaxed text-zinc-400">
                  Download your complete ledger, categories, and budget limits as structured JSON matching
                  SPENDORA&apos;s Django and MySQL schema blueprint (schema.sql and models.py).
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272A] bg-[#09090B] px-4 py-2 text-xs font-medium text-white hover:border-[#FACC15]/60 hover:text-[#FACC15]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Django JSON Backup
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="rounded-lg border border-[#27272A] bg-[#09090B] px-4 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white"
                  >
                    Reload Indian Sample Data
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <TransactionModal
        isOpen={txModalOpen}
        categories={categories}
        editing={editingTx}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTx}
      />
    </div>
  );
}
