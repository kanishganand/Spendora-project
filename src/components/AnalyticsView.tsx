import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import type { Category, Transaction } from '../types/finance.ts';
import {
  computeCategoryBreakdown,
  computeMonthlySummaries,
  computePaymentBreakdown,
  getRecentMonthKeys,
} from '../utils/analytics.ts';
import {
  downloadTransactionsCSV,
  formatINR,
  formatINRCompact,
  formatMonthLabel,
  getCurrentMonthKey,
  getMonthKey,
} from '../utils/currency.ts';

interface AnalyticsViewProps {
  transactions: Transaction[];
  categories: Category[];
}

const CHART_COLORS = ['#FACC15', '#22C55E', '#E4E4E7', '#F59E0B', '#F43F5E', '#71717A', '#A1A1AA', '#52525B'];

export function AnalyticsView({ transactions, categories }: AnalyticsViewProps) {
  const monthOptions = useMemo(() => getRecentMonthKeys(6).reverse(), []);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());

  const monthlySummaries = useMemo(() => computeMonthlySummaries(transactions, 6), [transactions]);
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(transactions, categories, selectedMonth),
    [transactions, categories, selectedMonth]
  );
  const paymentBreakdown = useMemo(
    () => computePaymentBreakdown(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const selectedMonthTxns = useMemo(
    () => transactions.filter((t) => getMonthKey(t.date) === selectedMonth),
    [transactions, selectedMonth]
  );

  const totalMonthIncome = selectedMonthTxns
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalMonthExpense = selectedMonthTxns
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const netMonthSavings = totalMonthIncome - totalMonthExpense;

  const avgExpense6m =
    monthlySummaries.reduce((acc, m) => acc + m.expense, 0) /
    Math.max(1, monthlySummaries.filter((m) => m.expense > 0).length);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center no-print">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Analytics &amp; Reports</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Monthly comparisons, category distribution, payment splits, and exportable statements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Select month for breakdown"
            className="rounded-lg border border-[#27272A] bg-[#141417] px-3 py-2 text-xs font-medium text-white focus:border-[#FACC15] focus:outline-none"
          >
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => downloadTransactionsCSV(selectedMonthTxns, `spendora-${selectedMonth}`)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272A] bg-[#141417] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[#FACC15]/50 hover:text-[#FACC15] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FACC15] px-3.5 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#EAB308] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print PDF Report
          </button>
        </div>
      </div>

      {/* Month Summary Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5 print-surface">
          <p className="text-xs text-zinc-400">Income ({formatMonthLabel(selectedMonth)})</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {formatINR(totalMonthIncome)}
          </p>
        </div>
        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5 print-surface">
          <p className="text-xs text-zinc-400">Expenses ({formatMonthLabel(selectedMonth)})</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-rose-400 tabular-nums">
            {formatINR(totalMonthExpense)}
          </p>
        </div>
        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5 print-surface">
          <p className="text-xs text-zinc-400">Net Savings</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#FACC15] tabular-nums">
            {formatINR(netMonthSavings)}
          </p>
        </div>
        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5 print-surface">
          <p className="text-xs text-zinc-400">6-Month Avg Burn</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatINR(avgExpense6m)}
          </p>
        </div>
      </div>

      {/* Bar + Area Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-6 print-surface">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Income vs Expenses (6 Months)</h2>
              <p className="text-xs text-zinc-500">Monthly cashflow comparison in ₹</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span>■ Income</span>
              <span className="text-[#FACC15]">■ Expense</span>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySummaries} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                <XAxis dataKey="label" stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#71717A"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => formatINRCompact(Number(v))}
                />
                <Tooltip
                  cursor={{ fill: '#1C1C21' }}
                  contentStyle={{
                    backgroundColor: '#09090B',
                    borderColor: '#27272A',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#FAFAFA',
                  }}
                  formatter={(value) => formatINR(Number(value))}
                />
                <Bar dataKey="income" name="Income" fill="#22C55E" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="expense" name="Expense" fill="#FACC15" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-6 print-surface">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-white">Net Savings Trend</h2>
            <p className="text-xs text-zinc-500">Surplus retained each month after expenses</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySummaries}>
                <defs>
                  <linearGradient id="savingsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FACC15" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#FACC15" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                <XAxis dataKey="label" stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#71717A"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => formatINRCompact(Number(v))}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#09090B',
                    borderColor: '#27272A',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#FAFAFA',
                  }}
                  formatter={(value) => formatINR(Number(value))}
                />
                <Area
                  type="monotone"
                  dataKey="savings"
                  name="Net Savings"
                  stroke="#FACC15"
                  strokeWidth={2.5}
                  fill="url(#savingsFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Donut + Payment Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-6 lg:col-span-7 print-surface">
          <h2 className="text-sm font-semibold text-white">
            Category Distribution — {formatMonthLabel(selectedMonth)}
          </h2>
          {categoryBreakdown.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-500">
              No expense entries recorded for {formatMonthLabel(selectedMonth)}.
            </p>
          ) : (
            <div className="mt-5 grid items-center gap-6 md:grid-cols-2">
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="spent"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {categoryBreakdown.map((entry, idx) => (
                        <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#09090B',
                        borderColor: '#27272A',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#FAFAFA',
                      }}
                      formatter={(value) => formatINR(Number(value))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-[#27272A]">
                {categoryBreakdown.slice(0, 7).map((item, idx) => (
                  <div key={item.category} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="truncate text-zinc-200">{item.category}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                      <span className="text-zinc-500">{item.share}%</span>
                      <span className="text-white">{formatINR(item.spent)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#27272A] bg-[#141417] p-6 lg:col-span-5 print-surface">
          <h2 className="text-sm font-semibold text-white">Payment Mode Breakdown</h2>
          <p className="mt-0.5 text-xs text-zinc-500">Outflows by UPI, cards, net banking, and cash</p>
          {paymentBreakdown.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-500">No payments logged this month.</p>
          ) : (
            <div className="mt-5 space-y-4">
              {paymentBreakdown.map((pm) => (
                <div key={pm.method}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-200">
                      {pm.method} <span className="text-zinc-500">· {pm.count} txns</span>
                    </span>
                    <span className="font-mono text-white tabular-nums">
                      {formatINR(pm.amount)} ({pm.share}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#27272A]">
                    <div
                      className="h-full rounded-full bg-[#FACC15]"
                      style={{ width: `${pm.share}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Printable Report Header Note */}
      <div className="rounded-xl border border-[#27272A] bg-[#141417] p-5 no-print">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-semibold text-white">Export full ledger history</h3>
            <p className="text-xs text-zinc-400">
              Download all {transactions.length} transactions across every month as a spreadsheet-ready CSV file.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadTransactionsCSV(transactions, 'spendora-full-ledger')}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#27272A] px-4 py-2 text-xs font-medium text-white hover:border-[#FACC15]/60 hover:text-[#FACC15] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export All CSV
          </button>
        </div>
      </div>
    </div>
  );
}
