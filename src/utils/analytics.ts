import type { BudgetAlert, Category, SmartRecommendation, Transaction } from '../types/finance.ts';
import { formatINR, getCurrentMonthKey, getMonthKey } from './currency.ts';

export interface MonthlySummary {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
  savingsRate: number;
}

export interface CategoryBreakdownItem {
  category: string;
  spent: number;
  budget: number;
  share: number;
}

export interface PaymentBreakdownItem {
  method: string;
  amount: number;
  count: number;
  share: number;
}

export function getRecentMonthKeys(count = 6): string[] {
  const keys: string[] = [];
  const d = new Date();
  d.setDate(1);
  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(d.getFullYear(), d.getMonth() - i, 1);
    keys.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

function shortMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
}

export function computeMonthlySummaries(transactions: Transaction[], months = 6): MonthlySummary[] {
  const keys = getRecentMonthKeys(months);
  const buckets = new Map<string, { income: number; expense: number }>();
  for (const key of keys) {
    buckets.set(key, { income: 0, expense: 0 });
  }

  for (const t of transactions) {
    const key = getMonthKey(t.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (t.type === 'income') bucket.income += t.amount;
    else bucket.expense += t.amount;
  }

  return keys.map((key) => {
    const { income, expense } = buckets.get(key)!;
    const savings = income - expense;
    const savingsRate = income > 0 ? Math.round((savings / income) * 100) : 0;
    return {
      monthKey: key,
      label: shortMonthLabel(key),
      income: Math.round(income),
      expense: Math.round(expense),
      savings: Math.round(savings),
      savingsRate,
    };
  });
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKey = getCurrentMonthKey()
): CategoryBreakdownItem[] {
  const spentMap = new Map<string, number>();
  let totalExpense = 0;

  for (const t of transactions) {
    if (t.type !== 'expense' || getMonthKey(t.date) !== monthKey) continue;
    spentMap.set(t.category, (spentMap.get(t.category) || 0) + t.amount);
    totalExpense += t.amount;
  }

  const budgetMap = new Map<string, number>();
  for (const c of categories) {
    if (c.type === 'expense') budgetMap.set(c.name, c.monthlyBudget);
  }

  const allCats = new Set([...spentMap.keys()]);
  return Array.from(allCats)
    .map((category) => {
      const spent = Math.round(spentMap.get(category) || 0);
      const budget = budgetMap.get(category) || 0;
      const share = totalExpense > 0 ? Math.round((spent / totalExpense) * 100) : 0;
      return { category, spent, budget, share };
    })
    .sort((a, b) => b.spent - a.spent);
}

export function computePaymentBreakdown(transactions: Transaction[], monthKey?: string): PaymentBreakdownItem[] {
  const map = new Map<string, { amount: number; count: number }>();
  let total = 0;

  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    if (monthKey && getMonthKey(t.date) !== monthKey) continue;
    const entry = map.get(t.paymentMethod) || { amount: 0, count: 0 };
    entry.amount += t.amount;
    entry.count += 1;
    map.set(t.paymentMethod, entry);
    total += t.amount;
  }

  return Array.from(map.entries())
    .map(([method, data]) => ({
      method,
      amount: Math.round(data.amount),
      count: data.count,
      share: total > 0 ? Math.round((data.amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function computeBudgetAlerts(
  transactions: Transaction[],
  categories: Category[],
  thresholdPercent = 75,
  monthKey = getCurrentMonthKey()
): BudgetAlert[] {
  const spentByCat = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== 'expense' || getMonthKey(t.date) !== monthKey) continue;
    spentByCat.set(t.category, (spentByCat.get(t.category) || 0) + t.amount);
  }

  const alerts: BudgetAlert[] = [];
  for (const cat of categories) {
    if (cat.type !== 'expense' || cat.monthlyBudget <= 0) continue;
    const spent = Math.round(spentByCat.get(cat.name) || 0);
    const percent = Math.round((spent / cat.monthlyBudget) * 100);
    if (percent >= 100) {
      alerts.push({
        id: `alert-${cat.id}`,
        category: cat.name,
        spent,
        budget: cat.monthlyBudget,
        percent,
        severity: 'exceeded',
        message: `${cat.name} exceeded monthly budget by ${formatINR(spent - cat.monthlyBudget)} (${percent}% used).`,
      });
    } else if (percent >= thresholdPercent) {
      alerts.push({
        id: `alert-${cat.id}`,
        category: cat.name,
        spent,
        budget: cat.monthlyBudget,
        percent,
        severity: 'warning',
        message: `${cat.name} reached ${percent}% of your ${formatINR(cat.monthlyBudget)} budget (${formatINR(cat.monthlyBudget - spent)} left).`,
      });
    }
  }

  return alerts.sort((a, b) => b.percent - a.percent);
}

export function computeSmartRecommendations(
  transactions: Transaction[],
  categories: Category[],
  alerts: BudgetAlert[]
): SmartRecommendation[] {
  const monthKey = getCurrentMonthKey();
  const summaries = computeMonthlySummaries(transactions, 3);
  const current = summaries[summaries.length - 1];
  const previous = summaries[summaries.length - 2];

  const recs: SmartRecommendation[] = [];

  if (transactions.length === 0) {
    return [
      {
        id: 'rec-start',
        title: 'Log your first month of cashflow',
        summary: 'Record salary credits and recurring bills like rent, SIPs, and UPI spends to unlock personalized rupee insights.',
        impactLabel: 'Action required',
        category: 'Getting Started',
        priority: 'medium',
      },
    ];
  }

  // 1. Over-budget dining / lifestyle alert
  const exceeded = alerts.filter((a) => a.severity === 'exceeded');
  if (exceeded.length > 0) {
    const top = exceeded[0];
    const save15 = Math.round(top.spent * 0.15);
    recs.push({
      id: 'rec-exceeded',
      title: `Trim ${top.category} spend next month`,
      summary: `You spent ${formatINR(top.spent)} against a ${formatINR(top.budget)} limit. Trimming just 15% frees ${formatINR(save15)} every month.`,
      impactLabel: `Save ${formatINR(save15 * 12)}/yr`,
      category: top.category,
      priority: 'high',
    });
  }

  // 2. Savings rate & 50/30/20 Indian SIP check
  if (current.income > 0) {
    const savingsRate = current.savingsRate;
    const targetSavings = Math.round(current.income * 0.25);
    if (savingsRate >= 25) {
      const investable = Math.max(0, Math.round(current.savings * 0.6));
      recs.push({
        id: 'rec-sip',
        title: 'Strong savings surplus detected',
        summary: `You retained ${savingsRate}% (${formatINR(current.savings)}) this month. Routing ${formatINR(investable)} into an index fund SIP accelerates compounding.`,
        impactLabel: `${savingsRate}% savings rate`,
        category: 'Wealth Building',
        priority: 'positive',
      });
    } else {
      const gap = Math.max(0, targetSavings - current.savings);
      recs.push({
        id: 'rec-gap',
        title: 'Boost monthly savings toward 25%',
        summary: `Current savings rate is ${savingsRate}%. Redirecting ${formatINR(gap)} from discretionary categories brings you to the 25% benchmark.`,
        impactLabel: `Gap ${formatINR(gap)}/mo`,
        category: 'Savings Plan',
        priority: 'high',
      });
    }
  }

  // 3. Section 80C / PPF annual tracker
  const currentYear = monthKey.slice(0, 4);
  const tax80CSpent = transactions
    .filter((t) => t.type === 'expense' && t.category.toLowerCase().includes('80c') && t.date.startsWith(currentYear))
    .reduce((sum, t) => sum + t.amount, 0);
  const limit80C = 150000;
  if (tax80CSpent > 0 && tax80CSpent < limit80C) {
    const remaining = limit80C - tax80CSpent;
    recs.push({
      id: 'rec-80c',
      title: 'Section 80C deduction headroom available',
      summary: `You have logged ${formatINR(tax80CSpent)} in Tax & PPF (80C) this year. ${formatINR(remaining)} remains under the ₹1,50,000 cap (Old Regime).`,
      impactLabel: `${formatINR(remaining)} headroom`,
      category: 'Tax Planning',
      priority: 'medium',
    });
  }

  // 4. Month-over-month spending change
  if (previous && previous.expense > 0 && current.expense > 0) {
    const diff = current.expense - previous.expense;
    const pct = Math.round((Math.abs(diff) / previous.expense) * 100);
    if (diff > 0 && pct >= 8) {
      recs.push({
        id: 'rec-mom',
        title: `Monthly spending is up ${pct}% vs last month`,
        summary: `Outflows moved from ${formatINR(previous.expense)} to ${formatINR(current.expense)}. Audit one-off shopping or dining charges before month-end.`,
        impactLabel: `+${formatINR(diff)} MoM`,
        category: 'Trend Watch',
        priority: 'high',
      });
    } else if (diff < 0 && pct >= 5) {
      recs.push({
        id: 'rec-mom-good',
        title: `Expenses reduced by ${pct}% this month`,
        summary: `You spent ${formatINR(Math.abs(diff))} less than last month (${formatINR(previous.expense)} down to ${formatINR(current.expense)}).`,
        impactLabel: `Saved ${formatINR(Math.abs(diff))}`,
        category: 'Trend Watch',
        priority: 'positive',
      });
    }
  }

  // 5. Emergency fund estimate (based on average monthly expense)
  const avgExpense =
    summaries.reduce((acc, s) => acc + s.expense, 0) / Math.max(1, summaries.filter((s) => s.expense > 0).length);
  if (avgExpense > 0) {
    const sixMonthCorpus = Math.round(avgExpense * 6);
    recs.push({
      id: 'rec-emergency',
      title: '6-month emergency fund target',
      summary: `Based on your average monthly burn of ${formatINR(avgExpense)}, keep ${formatINR(sixMonthCorpus)} liquid in a savings account or liquid mutual fund.`,
      impactLabel: `Target ${formatINR(sixMonthCorpus)}`,
      category: 'Safety Net',
      priority: 'medium',
    });
  }

  return recs.slice(0, 5);
}
