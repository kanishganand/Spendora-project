export type TransactionType = 'income' | 'expense';

export type PaymentMethod =
  | 'UPI (GPay / PhonePe)'
  | 'Credit Card'
  | 'Debit Card'
  | 'Net Banking'
  | 'Cash';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: 'user' | 'owner';
  plan: 'Free' | 'Pro' | 'Household';
  currency: 'INR';
  monthlyAlertThreshold: number;
  createdAt: string;
  isDemo?: boolean;
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  monthlyBudget: number;
  isDefault?: boolean;
}

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  paymentMethod: PaymentMethod;
  date: string; // YYYY-MM-DD
  merchant?: string;
  notes?: string;
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  authorName: string;
  authorRole?: string;
  city?: string;
  rating: number; // 1..5
  message: string;
  published: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface PublicFeedbackEntry {
  id: string;
  authorName: string;
  authorRole?: string;
  city?: string;
  rating: number;
  message: string;
  createdAt: string;
}

export interface AdminStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
  ownerEmail: string;
  isAdminAuthenticated: boolean;
}

export interface BudgetAlert {
  id: string;
  category: string;
  spent: number;
  budget: number;
  percent: number;
  severity: 'warning' | 'exceeded';
  message: string;
}

export interface SmartRecommendation {
  id: string;
  title: string;
  summary: string;
  impactLabel: string;
  category: string;
  priority: 'high' | 'medium' | 'positive';
}
