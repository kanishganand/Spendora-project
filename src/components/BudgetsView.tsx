import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import type { Category, Transaction, TransactionType } from '../types/finance.ts';
import { formatINR, getCurrentMonthKey, getMonthKey } from '../utils/currency.ts';

interface BudgetsViewProps {
  categories: Category[];
  transactions: Transaction[];
  alertThreshold: number;
  onUpdateBudget: (id: string, monthlyBudget: number) => Promise<void>;
  onCreateCategory: (payload: { name: string; type: TransactionType; monthlyBudget: number }) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onUpdateThreshold: (threshold: number) => Promise<void>;
}

export function BudgetsView({
  categories,
  transactions,
  alertThreshold,
  onUpdateBudget,
  onCreateCategory,
  onDeleteCategory,
  onUpdateThreshold,
}: BudgetsViewProps) {
  const currentMonth = getCurrentMonthKey();
  const [draftBudgets, setDraftBudgets] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [thresholdDraft, setThresholdDraft] = useState(String(alertThreshold));

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<TransactionType>('expense');
  const [newBudget, setNewBudget] = useState('5000');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const spentMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'expense' || getMonthKey(t.date) !== currentMonth) continue;
      map.set(t.category, (map.get(t.category) || 0) + t.amount);
    }
    return map;
  }, [transactions, currentMonth]);

  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const incomeCategories = categories.filter((c) => c.type === 'income');

  const totalBudget = expenseCategories.reduce((sum, c) => sum + c.monthlyBudget, 0);
  const totalSpent = expenseCategories.reduce((sum, c) => sum + (spentMap.get(c.name) || 0), 0);

  const handleSaveBudget = async (cat: Category) => {
    const raw = draftBudgets[cat.id];
    const value = raw !== undefined ? Number(raw) : cat.monthlyBudget;
    if (!Number.isFinite(value) || value < 0) {
      setError('Budget must be ₹0 or greater.');
      return;
    }
    setError('');
    setSavingId(cat.id);
    try {
      await onUpdateBudget(cat.id, value);
      setFeedback(`Updated ${cat.name} budget to ${formatINR(value)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update budget.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await onCreateCategory({
        name: newName.trim(),
        type: newType,
        monthlyBudget: newType === 'expense' ? Number(newBudget) || 0 : 0,
      });
      setNewName('');
      setNewBudget('5000');
      setFeedback('Category added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add category.');
    }
  };

  const handleSaveThreshold = async () => {
    const val = Number(thresholdDraft);
    if (!Number.isFinite(val) || val < 50 || val > 100) {
      setError('Alert threshold must be between 50% and 100%.');
      return;
    }
    setError('');
    try {
      await onUpdateThreshold(val);
      setFeedback(`Automatic budget alerts set to warn at ${Math.round(val)}% utilization.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update threshold.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Budgets &amp; Categories</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Configure monthly ₹ limits and automatic alerts across all spending categories.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#27272A] bg-[#141417] px-3.5 py-2">
          <label htmlFor="alert-threshold" className="text-xs text-zinc-400 whitespace-nowrap">
            Alert at
          </label>
          <input
            id="alert-threshold"
            type="number"
            min="50"
            max="100"
            value={thresholdDraft}
            onChange={(e) => setThresholdDraft(e.target.value)}
            className="w-16 rounded border border-[#27272A] bg-[#09090B] px-2 py-1 font-mono text-xs text-white tabular-nums focus:border-[#FACC15] focus:outline-none"
          />
          <span className="text-xs text-zinc-400">%</span>
          <button
            type="button"
            onClick={handleSaveThreshold}
            className="rounded-md bg-[#FACC15] px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:bg-[#EAB308]"
          >
            Save
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {feedback}
        </div>
      )}

      {/* Totals strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5">
          <p className="text-xs text-zinc-400">Total Monthly Budget</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatINR(totalBudget)}
          </p>
        </div>
        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5">
          <p className="text-xs text-zinc-400">Spent This Month</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#FACC15] tabular-nums">
            {formatINR(totalSpent)}
          </p>
        </div>
        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5">
          <p className="text-xs text-zinc-400">Remaining Headroom</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              totalBudget - totalSpent >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatINR(totalBudget - totalSpent)}
          </p>
        </div>
      </div>

      {/* Expense Budgets List */}
      <div className="rounded-xl border border-[#27272A] bg-[#141417]">
        <div className="border-b border-[#27272A] px-6 py-4">
          <h2 className="text-sm font-semibold text-white">Expense Category Limits</h2>
        </div>
        <div className="divide-y divide-[#27272A]">
          {expenseCategories.map((cat) => {
            const spent = Math.round(spentMap.get(cat.name) || 0);
            const pct = cat.monthlyBudget > 0 ? Math.round((spent / cat.monthlyBudget) * 100) : 0;
            const isExceeded = cat.monthlyBudget > 0 && pct >= 100;
            const isWarning = cat.monthlyBudget > 0 && pct >= alertThreshold && pct < 100;
            const draftVal = draftBudgets[cat.id] ?? String(cat.monthlyBudget);

            return (
              <div key={cat.id} className="p-5">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-sm font-semibold text-white">{cat.name}</span>
                      {cat.monthlyBudget > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            isExceeded
                              ? 'text-rose-400'
                              : isWarning
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {isExceeded || isWarning ? (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          {isExceeded
                            ? `Over budget by ${formatINR(spent - cat.monthlyBudget)}`
                            : isWarning
                            ? `Near limit (${pct}%)`
                            : `On track (${pct}%)`}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-xs text-zinc-400 tabular-nums">
                      Spent {formatINR(spent)} of {formatINR(cat.monthlyBudget)}
                    </p>
                    <div className="mt-2.5 h-2 w-full max-w-md overflow-hidden rounded-full bg-[#27272A]">
                      <div
                        className={`h-full rounded-full ${
                          isExceeded ? 'bg-rose-500' : isWarning ? 'bg-amber-400' : 'bg-[#FACC15]'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-zinc-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={draftVal}
                      onChange={(e) => setDraftBudgets((prev) => ({ ...prev, [cat.id]: e.target.value }))}
                      aria-label={`Monthly budget for ${cat.name}`}
                      className="w-28 rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-1.5 font-mono text-xs text-white tabular-nums focus:border-[#FACC15] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={savingId === cat.id}
                      onClick={() => handleSaveBudget(cat)}
                      className="rounded-lg border border-[#27272A] bg-[#1C1C21] px-3 py-1.5 text-xs font-medium text-white hover:border-[#FACC15]/60 hover:text-[#FACC15] disabled:opacity-50"
                    >
                      {savingId === cat.id ? 'Saving...' : 'Update'}
                    </button>
                    {!cat.isDefault && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        aria-label={`Delete ${cat.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272A] text-zinc-400 hover:border-rose-500/50 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Custom Category & Income Categories */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleAddCategory} className="rounded-xl border border-[#27272A] bg-[#141417] p-6">
          <h2 className="text-sm font-semibold text-white">Add custom category</h2>
          <p className="mt-1 text-xs text-zinc-400">Create specialized buckets like Weddings, Travel, or Bonus.</p>
          <div className="mt-4 space-y-3">
            <input
              type="text"
              required
              minLength={2}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Category name"
              className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as TransactionType)}
                className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              {newType === 'expense' && (
                <input
                  type="number"
                  min="0"
                  value={newBudget}
                  onChange={(e) => setNewBudget(e.target.value)}
                  placeholder="Monthly ₹ limit"
                  className="rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#FACC15] focus:outline-none"
                />
              )}
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FACC15] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#EAB308]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Category
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-6">
          <h2 className="text-sm font-semibold text-white">Income categories</h2>
          <p className="mt-1 text-xs text-zinc-400">Used to classify inflows on your dashboard and reports.</p>
          <div className="mt-4 divide-y divide-[#27272A]">
            {incomeCategories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-zinc-200">{cat.name}</span>
                {cat.isDefault ? (
                  <span className="text-xs text-zinc-500">Default</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDeleteCategory(cat.id)}
                    aria-label={`Delete ${cat.name}`}
                    className="text-zinc-400 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
