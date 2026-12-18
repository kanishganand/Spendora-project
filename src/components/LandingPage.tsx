import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Check,
  Database,
  Download,
  Lock,
  TrendingUp,
} from 'lucide-react';
import type { PublicFeedbackEntry, UserProfile } from '../types/finance.ts';
import { formatINR } from '../utils/currency.ts';
import { FeedbackSection } from './FeedbackSection.tsx';

interface LandingPageProps {
  user: UserProfile | null;
  publishedFeedback: PublicFeedbackEntry[];
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onEnterDashboard: () => void;
  onTryDemo: () => void;
  onOpenOwnerConsole: () => void;
}

const FOUNDER_PHOTO_URL = '/assets/aistudio/file_000000003c4c82108a972a7a54c83a6f_2_a99e664c.jpg';

export function LandingPage({
  user,
  publishedFeedback,
  onOpenAuth,
  onEnterDashboard,
  onTryDemo,
  onOpenOwnerConsole,
}: LandingPageProps) {
  const [annualBilling, setAnnualBilling] = useState(true);
  const [photoFailed, setPhotoFailed] = useState(false);

  const plans = [
    {
      name: 'Personal',
      audience: 'For salaried individuals starting out',
      priceMonthly: 0,
      priceAnnual: 0,
      cta: 'Start Free',
      highlight: false,
      limits: [
        'Unlimited ₹ income and expense entries',
        '15 built-in Indian categories',
        'Monthly budget tracking & alerts',
        'CSV ledger export (Excel ready)',
      ],
    },
    {
      name: 'Pro',
      audience: 'For active savers and freelancers',
      priceMonthly: 299,
      priceAnnual: 239,
      cta: 'Choose Pro',
      highlight: true,
      limits: [
        'Everything in Personal',
        'Custom income & expense categories',
        '6-month MoM trend charts & breakdown',
        'Printable PDF reports & 80C tracker',
      ],
    },
    {
      name: 'Household',
      audience: 'For couples and joint family budgets',
      priceMonthly: 599,
      priceAnnual: 479,
      cta: 'Choose Household',
      highlight: false,
      limits: [
        'Everything in Pro',
        'Up to 4 member ledger views',
        'Shared rent, utilities & SIP goals',
        'JSON backup ready for Django & MySQL',
      ],
    },
  ];

  const previewRows = [
    { label: 'Monthly Salary Credit', meta: 'Salary · Net Banking', amount: 132000, type: 'income' },
    { label: 'Nifty 50 & Midcap SIP', meta: 'SIP & Investments · Zerodha Coin', amount: 24000, type: 'expense' },
    { label: 'Indiranagar 2BHK Rent', meta: 'Rent & Housing · Net Banking', amount: 26500, type: 'expense' },
    { label: 'Swiggy & Dining Out', meta: 'Food & Dining · UPI (GPay)', amount: 13280, type: 'expense' },
  ];

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#27272A] bg-[#09090B]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SPENDORA
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400">
            <a href="#features" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#analytics" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Analytics
            </a>
            <a href="#pricing" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#feedback" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Feedback
            </a>
            <a href="#founder" className="transition-colors hover:text-white whitespace-nowrap shrink-0">
              Founder
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={user ? onEnterDashboard : () => onOpenAuth('login')}
              className="rounded-lg bg-[#FACC15] px-4 py-2 text-xs font-semibold text-[#09090B] transition-colors hover:bg-[#EAB308] whitespace-nowrap shrink-0"
            >
              {user ? 'Open Dashboard' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-6 pb-20 pt-16 lg:pb-24 lg:pt-20">
          <div className="grid items-stretch gap-12 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-medium text-[#FACC15]">
                Personal Finance Management · Indian Rupees (₹)
              </p>
              <h1 className="mt-4 text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
                Control every rupee with clarity and discipline.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400">
                Track salary credits, UPI spends, rent, mutual fund SIPs, and Section 80C savings in one
                minimalist workspace—built with budget alerts, interactive analytics, and downloadable reports.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={user ? onEnterDashboard : () => onOpenAuth('register')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#FACC15] px-6 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#EAB308] whitespace-nowrap"
                >
                  {user ? 'Go to Dashboard' : 'Create Free Account'}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onTryDemo}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#27272A] bg-[#141417] px-5 py-3 text-sm font-medium text-zinc-200 transition-colors hover:border-[#FACC15]/50 hover:text-[#FACC15] whitespace-nowrap"
                >
                  Explore Demo Workspace
                </button>
              </div>
              <p className="mt-5 text-xs text-zinc-500">
                Zero ads · No loan spam · Architecture ready for Python Django &amp; MySQL
              </p>
            </div>

            {/* Crisp Interactive Snapshot Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#27272A] bg-[#141417] p-6 lg:col-span-6">
              <div className="flex items-start justify-between border-b border-[#27272A] pb-5">
                <div>
                  <p className="text-xs text-zinc-400">Net monthly balance</p>
                  <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {formatINR(74242)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-zinc-400">Savings rate</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-[#FACC15] tabular-nums">44%</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 py-5 border-b border-[#27272A]">
                <div>
                  <p className="text-xs text-zinc-500">Monthly income</p>
                  <p className="mt-1 font-mono text-lg font-medium text-emerald-400 tabular-nums">
                    {formatINR(167930)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Monthly expenses</p>
                  <p className="mt-1 font-mono text-lg font-medium text-rose-400 tabular-nums">
                    {formatINR(93688)}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-[#27272A] py-2">
                {previewRows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">{row.label}</p>
                      <p className="truncate text-xs text-zinc-500">{row.meta}</p>
                    </div>
                    <span
                      className={`font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                        row.type === 'income' ? 'text-emerald-400' : 'text-zinc-200'
                      }`}
                    >
                      {row.type === 'income' ? '+' : '-'}
                      {formatINR(row.amount)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300">
                Budget Alert: Food &amp; Dining exceeded ₹12,000 monthly limit by ₹1,280.
              </div>
            </div>
          </div>

          {/* Full-width 4-column proof strip below hero split */}
          <div className="mt-14 grid grid-cols-2 gap-6 border-t border-[#27272A] pt-10 lg:grid-cols-4">
            <div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">₹</p>
              <p className="mt-1 text-xs text-zinc-400">Authentic Indian lakh &amp; crore grouping</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">15+</p>
              <p className="mt-1 text-xs text-zinc-400">Pre-configured Indian categories &amp; 80C</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">6 mo</p>
              <p className="mt-1 text-xs text-zinc-400">Monthly cashflow comparison &amp; trends</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">CSV / PDF</p>
              <p className="mt-1 text-xs text-zinc-400">Instant Excel-safe &amp; printable reports</p>
            </div>
          </div>
        </section>

        {/* Features Asymmetric Bento Grid */}
        <section id="features" className="border-t border-[#27272A] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#FACC15]">Core Capabilities</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white md:text-4xl">
                Built around real Indian spending habits
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                No cluttered widgets or unnecessary noise. Every screen answers three questions: where your
                money came from, where it went, and what to adjust next month.
              </p>
            </div>

            <div className="mt-12 grid gap-5 lg:grid-cols-3">
              <div className="rounded-2xl border border-[#27272A] bg-[#141417] p-7 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#FACC15]">01</span>
                  <TrendingUp className="h-5 w-5 text-zinc-400" />
                </div>
                <h3 className="mt-5 text-xl font-semibold text-white">
                  Complete income &amp; expense CRUD ledger
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">
                  Add, edit, or delete transactions in seconds across UPI (GPay / PhonePe), credit cards,
                  debit cards, net banking, and cash. Search by merchant or notes, and filter by month,
                  category, or payment mode with instant summary recalculation.
                </p>
              </div>

              <div className="rounded-2xl border border-[#27272A] bg-[#141417] p-7">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#FACC15]">02</span>
                  <Bell className="h-5 w-5 text-zinc-400" />
                </div>
                <h3 className="mt-5 text-xl font-semibold text-white">Automatic budget alerts</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Set monthly ₹ limits per category and customize your warning threshold (e.g., 75%). Clear
                  status labels flag categories approaching or exceeding budget immediately.
                </p>
              </div>

              <div className="rounded-2xl border border-[#27272A] bg-[#141417] p-7">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#FACC15]">03</span>
                  <Download className="h-5 w-5 text-zinc-400" />
                </div>
                <h3 className="mt-5 text-xl font-semibold text-white">Downloadable reports</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Export UTF-8 CSV sheets that preserve ₹ formatting in Excel, or print a clean monthly
                  financial statement to PDF for personal review or tax filing.
                </p>
              </div>

              <div className="rounded-2xl border border-[#27272A] bg-[#141417] p-7 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#FACC15]">04</span>
                  <Database className="h-5 w-5 text-zinc-400" />
                </div>
                <h3 className="mt-5 text-xl font-semibold text-white">
                  Structured for future Python Django &amp; MySQL deployment
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">
                  All frontend calls flow through a single REST adapter layer matching Django REST Framework
                  endpoints, paired with relational MySQL 8.0 schema and Django model blueprints plus one-click
                  JSON data export.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Analytics Spotlight */}
        <section id="analytics" className="border-t border-[#27272A] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[#FACC15]">Interactive Analytics</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
                  Spot spending spikes before month-end
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-zinc-400">
                  Compare income, expenses, and net savings across six consecutive months. Inspect category
                  shares, payment method splits, and automatic rupee-saving recommendations computed directly
                  from your real transactions.
                </p>
                <ul className="mt-6 space-y-3 text-sm text-zinc-300">
                  <li className="flex items-center gap-2.5">
                    <BarChart3 className="h-4 w-4 text-[#FACC15] shrink-0" />
                    Monthly cashflow comparison and savings curve
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                    Section 80C / PPF annual cap tracking (₹1,50,000)
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                    Six-month emergency corpus estimate in ₹
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={user ? onEnterDashboard : onTryDemo}
                  className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#FACC15] hover:text-[#EAB308]"
                >
                  Open live analytics demo
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>

              <div className="rounded-2xl border border-[#27272A] bg-[#141417] p-6 lg:col-span-7">
                <div className="flex items-center justify-between border-b border-[#27272A] pb-4">
                  <h3 className="text-sm font-semibold text-white">Category budget health</h3>
                  <span className="text-xs text-zinc-500">Current month</span>
                </div>
                <div className="mt-5 space-y-5">
                  {[
                    { name: 'Food & Dining', spent: 13280, budget: 12000, status: 'Over budget (+₹1,280)', tone: 'bg-rose-500' },
                    { name: 'Shopping & Lifestyle', spent: 9189, budget: 10000, status: 'Near limit (92%)', tone: 'bg-amber-400' },
                    { name: 'SIP & Investments', spent: 24000, budget: 25000, status: 'On track (96% invested)', tone: 'bg-[#FACC15]' },
                    { name: 'Groceries', spent: 8160, budget: 9500, status: 'On track (86%)', tone: 'bg-emerald-400' },
                    { name: 'Utilities & Bills', spent: 5088, budget: 6000, status: 'On track (85%)', tone: 'bg-emerald-400' },
                  ].map((item) => {
                    const pct = Math.min(100, Math.round((item.spent / item.budget) * 100));
                    return (
                      <div key={item.name}>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-zinc-200">{item.name}</span>
                          <div className="flex items-center gap-3 font-mono tabular-nums">
                            <span className="text-zinc-400">{item.status}</span>
                            <span className="text-white">
                              {formatINR(item.spent)} / {formatINR(item.budget)}
                            </span>
                          </div>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#27272A]">
                          <div className={`h-full rounded-full ${item.tone}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="border-t border-[#27272A] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-medium text-[#FACC15]">Transparent INR Pricing</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white md:text-4xl">
                  Simple plans for every stage
                </h2>
              </div>

              <div className="inline-flex self-start rounded-lg border border-[#27272A] bg-[#141417] p-1">
                <button
                  type="button"
                  onClick={() => setAnnualBilling(false)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    !annualBilling ? 'bg-[#1C1C21] text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setAnnualBilling(true)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    annualBilling ? 'bg-[#FACC15] text-[#09090B]' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Annual (Save 20%)
                </button>
              </div>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {plans.map((plan) => {
                const price = annualBilling ? plan.priceAnnual : plan.priceMonthly;
                return (
                  <div
                    key={plan.name}
                    className={`flex flex-col justify-between rounded-2xl border p-7 ${
                      plan.highlight
                        ? 'border-[#FACC15] bg-[#141417]'
                        : 'border-[#27272A] bg-[#141417]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
                        {plan.highlight && (
                          <span className="text-xs font-medium text-[#FACC15]">Most chosen</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">{plan.audience}</p>
                      <div className="mt-6 flex items-baseline gap-1.5">
                        <span className="font-mono text-4xl font-semibold text-white tabular-nums">
                          {formatINR(price)}
                        </span>
                        <span className="text-xs text-zinc-400">/ month</span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        {price === 0
                          ? 'Free forever'
                          : annualBilling
                          ? `Billed annually (${formatINR(price * 12)}/yr)`
                          : 'Billed monthly, cancel anytime'}
                      </p>

                      <ul className="mt-7 space-y-3 border-t border-[#27272A] pt-6 text-sm text-zinc-300">
                        {plan.limits.map((limit) => (
                          <li key={limit} className="flex items-start gap-2.5">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                            <span>{limit}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={user ? onEnterDashboard : () => onOpenAuth('register')}
                      className={`mt-8 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                        plan.highlight
                          ? 'bg-[#FACC15] text-[#09090B] hover:bg-[#EAB308]'
                          : 'border border-[#27272A] bg-[#09090B] text-white hover:border-[#FACC15]/60 hover:text-[#FACC15]'
                      }`}
                    >
                      {plan.cta}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Feedback & Ratings Section (Private by default; owner moderates publishing) */}
        <FeedbackSection
          publishedFeedback={publishedFeedback}
          onOpenOwnerConsole={onOpenOwnerConsole}
        />

        {/* Premium Founder & CEO Section */}
        <section id="founder" className="border-t border-[#27272A] bg-[#0E0E11] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid items-stretch gap-10 rounded-2xl border border-[#27272A] bg-[#141417] p-6 sm:p-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-5">
                <div className="relative h-full min-h-[340px] w-full overflow-hidden rounded-xl border border-[#27272A] bg-[#09090B]">
                  {!photoFailed ? (
                    <img
                      src={FOUNDER_PHOTO_URL}
                      alt="Kanishganand Anandan — Founder & CEO of Spendora"
                      referrerPolicy="no-referrer"
                      onError={() => setPhotoFailed(true)}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[#09090B] p-6 text-center">
                      <span className="font-display text-3xl font-semibold text-[#FACC15]">KA</span>
                      <span className="mt-2 text-xs text-zinc-400">Kanishganand Anandan</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col justify-center lg:col-span-7">
                <p className="text-xs font-medium text-[#FACC15]">Leadership</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Kanishganand Anandan
                </h2>
                <p className="mt-2 text-sm font-medium text-zinc-300">Founder &amp; CEO – Spendora</p>
                <div className="my-6 h-px w-16 bg-[#FACC15]" />
                <p className="max-w-xl text-base leading-relaxed text-zinc-300">
                  I built SPENDORA to give Indian students, professionals, and households a calm, transparent
                  financial ledger free from clutter, dark patterns, or unwanted credit pitches. From daily
                  UPI spends to long-term SIPs and tax-saving budgets, our mission is to make disciplined
                  money management effortless in Indian Rupees.
                </p>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400">
                  Every piece of user feedback submitted on this platform comes straight to me so the
                  roadmap stays shaped by the people who rely on SPENDORA every month.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                  <span>Chennai &amp; Bengaluru, India</span>
                  <span aria-hidden="true">·</span>
                  <span>Direct feedback reviewed personally</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#27272A] bg-[#09090B] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div>
            <span className="font-display text-base font-bold tracking-tight text-white">SPENDORA</span>
            <p className="mt-1 text-xs text-zinc-500">
              Smart Financial Expense Tracking &amp; Management System · Built for India (₹)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-400">
            <a href="#features" className="hover:text-white">
              Features
            </a>
            <a href="#pricing" className="hover:text-white">
              Pricing
            </a>
            <a href="#feedback" className="hover:text-white">
              Feedback
            </a>
            <a href="#founder" className="hover:text-white">
              Founder
            </a>
            <button
              type="button"
              onClick={onOpenOwnerConsole}
              className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-[#FACC15]"
            >
              <Lock className="h-3 w-3" />
              Owner Console
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
