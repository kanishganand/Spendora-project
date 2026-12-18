import crypto from 'crypto';
import type { Category, FeedbackEntry, Transaction } from '../src/types/finance.ts';

function isoDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function monthDate(monthsAgo: number, day: number): string {
  const d = new Date();
  d.setDate(1);
  d.setHours(12, 0, 0, 0);
  d.setMonth(d.getMonth() - monthsAgo);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, maxDay));
  return d.toISOString().slice(0, 10);
}

export function createDefaultCategories(): Category[] {
  return [
    { id: crypto.randomUUID(), name: 'Salary', type: 'income', monthlyBudget: 0, isDefault: true },
    { id: crypto.randomUUID(), name: 'Freelance & Consulting', type: 'income', monthlyBudget: 0, isDefault: true },
    { id: crypto.randomUUID(), name: 'Dividends & Interest', type: 'income', monthlyBudget: 0, isDefault: true },
    { id: crypto.randomUUID(), name: 'Rental Income', type: 'income', monthlyBudget: 0, isDefault: true },
    { id: crypto.randomUUID(), name: 'Other Income', type: 'income', monthlyBudget: 0, isDefault: true },

    { id: crypto.randomUUID(), name: 'Rent & Housing', type: 'expense', monthlyBudget: 28000, isDefault: true },
    { id: crypto.randomUUID(), name: 'Food & Dining', type: 'expense', monthlyBudget: 12000, isDefault: true },
    { id: crypto.randomUUID(), name: 'Groceries', type: 'expense', monthlyBudget: 9500, isDefault: true },
    { id: crypto.randomUUID(), name: 'SIP & Investments', type: 'expense', monthlyBudget: 25000, isDefault: true },
    { id: crypto.randomUUID(), name: 'Utilities & Bills', type: 'expense', monthlyBudget: 6000, isDefault: true },
    { id: crypto.randomUUID(), name: 'Transport & Fuel', type: 'expense', monthlyBudget: 7000, isDefault: true },
    { id: crypto.randomUUID(), name: 'Shopping & Lifestyle', type: 'expense', monthlyBudget: 10000, isDefault: true },
    { id: crypto.randomUUID(), name: 'Health & Insurance', type: 'expense', monthlyBudget: 5000, isDefault: true },
    { id: crypto.randomUUID(), name: 'Entertainment', type: 'expense', monthlyBudget: 4000, isDefault: true },
    { id: crypto.randomUUID(), name: 'Tax & PPF (80C)', type: 'expense', monthlyBudget: 12500, isDefault: true },
  ];
}

export function createSampleTransactions(): Transaction[] {
  const tx = (
    title: string,
    amount: number,
    type: 'income' | 'expense',
    category: string,
    paymentMethod: Transaction['paymentMethod'],
    date: string,
    merchant: string,
    notes = ''
  ): Transaction => ({
    id: crypto.randomUUID(),
    title,
    amount,
    type,
    category,
    paymentMethod,
    date,
    merchant,
    notes,
    createdAt: new Date(`${date}T10:30:00Z`).toISOString(),
  });

  const rows: Transaction[] = [];

  // 6 months of realistic Indian salary & recurring household cashflow
  for (let m = 5; m >= 0; m--) {
    const salaryVariance = m === 0 ? 132000 : m === 2 ? 128000 : 125000;
    rows.push(
      tx('Monthly Salary Credit', salaryVariance, 'income', 'Salary', 'Net Banking', monthDate(m, 1), 'Infosys Technologies Ltd', 'NEFT payroll credit')
    );

    if (m % 2 === 0 || m === 0) {
      rows.push(
        tx(
          m === 0 ? 'UI Architecture Consulting' : 'Product Advisory Sprint',
          m === 0 ? 28500 : 22000,
          'income',
          'Freelance & Consulting',
          'Net Banking',
          monthDate(m, 11),
          'Kora Digital Labs',
          'Invoice settled via IMPS'
        )
      );
    }

    rows.push(
      tx('Indiranagar 2BHK Rent', 26500, 'expense', 'Rent & Housing', 'Net Banking', monthDate(m, 3), 'Ramesh Nair (Owner)', 'Monthly apartment rent'),
      tx('Nifty 50 & Midcap SIP', 24000, 'expense', 'SIP & Investments', 'Net Banking', monthDate(m, 5), 'Zerodha Coin', 'Automated monthly mutual fund SIP'),
      tx('BESCOM Electricity & Water', m === 1 ? 3920 : 3240, 'expense', 'Utilities & Bills', 'UPI (GPay / PhonePe)', monthDate(m, 7), 'BESCOM Online', 'Monthly utility billing'),
      tx('JioFiber + Airtel Postpaid', 1848, 'expense', 'Utilities & Bills', 'UPI (GPay / PhonePe)', monthDate(m, 8), 'Jio / Airtel', 'Broadband + mobile combo'),
      tx('BigBasket Monthly Pantry', 5680 + (m % 3) * 420, 'expense', 'Groceries', 'UPI (GPay / PhonePe)', monthDate(m, 6), 'BigBasket', 'Rice, dal, oil, dairy & staples'),
      tx('HPCL / IndianOil Fuel', 3600 + (m % 2) * 550, 'expense', 'Transport & Fuel', 'Credit Card', monthDate(m, 12), 'IndianOil Station', 'Petrol refill'),
      tx('Section 80C PPF Deposit', 10000, 'expense', 'Tax & PPF (80C)', 'Net Banking', monthDate(m, 14), 'SBI PPF Account', 'Tax-saving contribution')
    );

    // Older months dining/shopping/entertainment entries for trend charts
    if (m > 0) {
      rows.push(
        tx('Swiggy & Zomato Orders', 6800 + (m % 3) * 1450, 'expense', 'Food & Dining', 'UPI (GPay / PhonePe)', monthDate(m, 15), 'Swiggy / Zomato', 'Weekday dinners and coffee'),
        tx('Blinkit Fresh Vegetables', 2950 + (m % 2) * 600, 'expense', 'Groceries', 'UPI (GPay / PhonePe)', monthDate(m, 18), 'Blinkit', 'Top-up grocery orders'),
        tx('Amazon India Essentials', 4400 + (m % 3) * 1850, 'expense', 'Shopping & Lifestyle', 'Credit Card', monthDate(m, 19), 'Amazon.in', 'Home & work electronics'),
        tx('Metro & Uber Commute', 2450 + (m % 2) * 320, 'expense', 'Transport & Fuel', 'UPI (GPay / PhonePe)', monthDate(m, 20), 'Namma Metro / Uber', 'Office transit'),
        tx('PVR & Weekend Outing', 2600 + (m % 2) * 800, 'expense', 'Entertainment', 'Credit Card', monthDate(m, 22), 'BookMyShow', 'Movie tickets & snacks'),
        tx('HDFC Ergo Health Premium', 3850, 'expense', 'Health & Insurance', 'Debit Card', monthDate(m, 24), 'HDFC Ergo', 'Monthly family cover')
      );
    }
  }

  // Current month detailed transactions (triggers realistic budget alerts!)
  rows.push(
    tx('Nifty 50 Quarterly Dividend', 4250, 'income', 'Dividends & Interest', 'Net Banking', isoDaysAgo(4), 'HDFC Bank Demat', 'Quarterly equity dividend'),
    tx('HDFC FD Interest Credit', 3180, 'income', 'Dividends & Interest', 'Net Banking', isoDaysAgo(9), 'HDFC Bank', 'Short-term FD interest'),
    tx('Swiggy Dinner — Truffles', 1240, 'expense', 'Food & Dining', 'UPI (GPay / PhonePe)', isoDaysAgo(1), 'Swiggy', 'Team celebration dinner'),
    tx('Third Wave Coffee & Lunch', 890, 'expense', 'Food & Dining', 'UPI (GPay / PhonePe)', isoDaysAgo(2), 'Third Wave Coffee', 'Client coffee meeting'),
    tx('Zomato Weekend Family Meal', 2680, 'expense', 'Food & Dining', 'Credit Card', isoDaysAgo(3), 'Zomato', 'Weekend biryani order'),
    tx('MTR & Darshini Breakfasts', 1940, 'expense', 'Food & Dining', 'UPI (GPay / PhonePe)', isoDaysAgo(5), 'MTR Bengaluru', 'Local dining'),
    tx('Barbeque Nation Outing', 4150, 'expense', 'Food & Dining', 'Credit Card', isoDaysAgo(6), 'Barbeque Nation', 'Birthday dinner'),
    tx('Chai Point & Office Snacks', 1620, 'expense', 'Food & Dining', 'UPI (GPay / PhonePe)', isoDaysAgo(7), 'Chai Point', 'Monthly tea & snacks'),
    tx('Blinkit Fresh Produce', 2480, 'expense', 'Groceries', 'UPI (GPay / PhonePe)', isoDaysAgo(2), 'Blinkit', 'Fruits, curd, veggies'),
    tx('Myntra Workwear Order', 5890, 'expense', 'Shopping & Lifestyle', 'Credit Card', isoDaysAgo(3), 'Myntra', 'Linen shirts & trousers'),
    tx('Amazon Desk Monitor Lamp', 3299, 'expense', 'Shopping & Lifestyle', 'Credit Card', isoDaysAgo(8), 'Amazon.in', 'Home office upgrade'),
    tx('Apollo Pharmacy Refill', 1120, 'expense', 'Health & Insurance', 'UPI (GPay / PhonePe)', isoDaysAgo(4), 'Apollo Pharmacy', 'Vitamins & medicines'),
    tx('HDFC Ergo Health Premium', 3850, 'expense', 'Health & Insurance', 'Debit Card', isoDaysAgo(6), 'HDFC Ergo', 'Monthly cover installment'),
    tx('Uber Airport & Office Rides', 2840, 'expense', 'Transport & Fuel', 'UPI (GPay / PhonePe)', isoDaysAgo(5), 'Uber India', 'Kempegowda commute'),
    tx('PVR IMAX Tickets', 1780, 'expense', 'Entertainment', 'Credit Card', isoDaysAgo(3), 'BookMyShow', 'Weekend movie'),
    tx('Spotify + Netflix Annualised', 1149, 'expense', 'Entertainment', 'Credit Card', isoDaysAgo(7), 'Netflix India', 'Streaming subscriptions'),
    tx('Local Bakery & Auto Cash', 760, 'expense', 'Food & Dining', 'Cash', isoDaysAgo(1), 'Local Merchant', 'Miscellaneous cash spend')
  );

  // Deduplicate accidental future dates by clamping to today
  const today = new Date().toISOString().slice(0, 10);
  return rows
    .map((r) => ({ ...r, date: r.date > today ? today : r.date }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.createdAt < b.createdAt ? 1 : -1));
}

export function createInitialFeedback(): FeedbackEntry[] {
  return [
    {
      id: 'fb-seed-1',
      authorName: 'Meenakshi Sundaram',
      authorRole: 'Product Manager',
      city: 'Chennai',
      rating: 5,
      message:
        'Finally a clean expense tracker that understands Indian rupees, UPI habits, and SIPs without throwing loan ads at me. The budget alert caught our dining spike in week two.',
      published: true,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6).toISOString(),
    },
    {
      id: 'fb-seed-2',
      authorName: 'Rohan Deshmukh',
      authorRole: 'Chartered Accountant',
      city: 'Pune',
      rating: 5,
      message:
        'The CSV export opens cleanly in Excel with ₹ formatting intact, and the Section 80C category tracking makes year-end tax prep noticeably faster for my clients.',
      published: true,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12).toISOString(),
    },
    {
      id: 'fb-seed-3',
      authorName: 'Ananya Krishnan',
      authorRole: 'Software Engineer',
      city: 'Bengaluru',
      rating: 4,
      message:
        'Really like the black and electric yellow interface. Would love automatic SMS parsing in the Django backend phase, otherwise the manual entry flow is super fast.',
      published: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    },
    {
      id: 'fb-seed-4',
      authorName: 'Karthik Rajendran',
      authorRole: 'Independent Consultant',
      city: 'Coimbatore',
      rating: 5,
      message:
        'Tracking freelance invoices separately from salaried cashflow gave me a clear emergency runway picture in minutes. Great work by Kanishganand and team.',
      published: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
    },
    {
      id: 'fb-seed-5',
      authorName: 'Priya Nair',
      authorRole: 'Architect',
      city: 'Kochi',
      rating: 5,
      message:
        'Minimal, uncluttered, and easy to explain to my parents. Monthly printable reports are genuinely useful during our family finance check-ins.',
      published: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    },
  ];
}
