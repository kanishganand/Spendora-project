import type {
  AdminStatus,
  Category,
  FeedbackEntry,
  PublicFeedbackEntry,
  Transaction,
  UserProfile,
} from '../types/finance.ts';

// Keep auth tokens strictly in JS memory (never localStorage/sessionStorage).
// Primary session persistence uses HttpOnly; Secure; SameSite=None; Partitioned cookies.
let memoryUserToken: string | null = null;
let memoryAdminToken: string | null = null;

// Change this base URL when switching to a Python Django + MySQL backend.
const API_BASE = '/api';

async function request<T>(path: string, options: RequestInit = {}, useAdminToken = false): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SPENDORA',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryUserToken && !useAdminToken) {
    headers.Authorization = `Bearer ${memoryUserToken}`;
  }
  if (memoryAdminToken && useAdminToken) {
    headers['X-Spendora-Admin-Token'] = memoryAdminToken;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  // Auth
  async me(): Promise<UserProfile | null> {
    const data = await request<{ user: UserProfile | null }>('/auth/me');
    return data.user;
  },

  async register(payload: {
    fullName: string;
    email: string;
    password: string;
    loadSample?: boolean;
  }): Promise<UserProfile> {
    const data = await request<{ user: UserProfile; token?: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data.token) memoryUserToken = data.token;
    return data.user;
  },

  async login(payload: { email: string; password: string }): Promise<UserProfile> {
    const data = await request<{ user: UserProfile; token?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data.token) memoryUserToken = data.token;
    return data.user;
  },

  async loginDemo(): Promise<UserProfile> {
    const data = await request<{ user: UserProfile; token?: string }>('/auth/demo', {
      method: 'POST',
    });
    if (data.token) memoryUserToken = data.token;
    return data.user;
  },

  async logout(): Promise<void> {
    await request('/auth/logout', { method: 'POST' });
    memoryUserToken = null;
  },

  async updateSettings(payload: Partial<Pick<UserProfile, 'fullName' | 'monthlyAlertThreshold' | 'plan'>>): Promise<UserProfile> {
    const data = await request<{ user: UserProfile }>('/account/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return data.user;
  },

  async loadSampleData(): Promise<{ categories: Category[]; transactions: Transaction[] }> {
    return request<{ categories: Category[]; transactions: Transaction[] }>('/account/load-sample', {
      method: 'POST',
    });
  },

  async exportJsonBackup(): Promise<unknown> {
    return request('/account/export');
  },

  // Transactions
  async getTransactions(): Promise<Transaction[]> {
    const data = await request<{ transactions: Transaction[] }>('/transactions');
    return data.transactions;
  },

  async createTransaction(payload: Omit<Transaction, 'id' | 'createdAt'>): Promise<Transaction> {
    const data = await request<{ transaction: Transaction }>('/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.transaction;
  },

  async updateTransaction(id: string, payload: Omit<Transaction, 'id' | 'createdAt'>): Promise<Transaction> {
    const data = await request<{ transaction: Transaction }>(`/transactions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return data.transaction;
  },

  async deleteTransaction(id: string): Promise<void> {
    await request(`/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Categories & Budgets
  async getCategories(): Promise<Category[]> {
    const data = await request<{ categories: Category[] }>('/categories');
    return data.categories;
  },

  async createCategory(payload: { name: string; type: 'income' | 'expense'; monthlyBudget: number }): Promise<Category> {
    const data = await request<{ category: Category }>('/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.category;
  },

  async updateCategoryBudget(id: string, monthlyBudget: number): Promise<Category> {
    const data = await request<{ category: Category }>(`/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ monthlyBudget }),
    });
    return data.category;
  },

  async deleteCategory(id: string): Promise<void> {
    await request(`/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Public feedback
  async getPublishedFeedback(): Promise<PublicFeedbackEntry[]> {
    const data = await request<{ feedback: PublicFeedbackEntry[] }>('/feedback/published');
    return data.feedback;
  },

  async submitFeedback(payload: {
    authorName: string;
    authorRole?: string;
    city?: string;
    rating: number;
    message: string;
  }): Promise<{ ok: boolean; message: string }> {
    return request<{ ok: boolean; message: string }>('/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Owner-only private moderation
  async getAdminStatus(): Promise<AdminStatus> {
    return request<AdminStatus>('/admin/status', {}, true);
  },

  async claimAdmin(payload: { email: string; passcode: string }): Promise<{ ok: boolean; ownerEmail: string }> {
    const data = await request<{ ok: boolean; ownerEmail: string; adminToken?: string }>(
      '/admin/claim',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true
    );
    if (data.adminToken) memoryAdminToken = data.adminToken;
    return { ok: data.ok, ownerEmail: data.ownerEmail };
  },

  async loginAdmin(passcode: string): Promise<{ ok: boolean; ownerEmail: string }> {
    const data = await request<{ ok: boolean; ownerEmail: string; adminToken?: string }>(
      '/admin/login',
      {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      },
      true
    );
    if (data.adminToken) memoryAdminToken = data.adminToken;
    return { ok: data.ok, ownerEmail: data.ownerEmail };
  },

  async logoutAdmin(): Promise<void> {
    await request('/admin/logout', { method: 'POST' }, true);
    memoryAdminToken = null;
  },

  async getAdminFeedback(): Promise<FeedbackEntry[]> {
    const data = await request<{ feedback: FeedbackEntry[] }>('/admin/feedback', {}, true);
    return data.feedback;
  },

  async setFeedbackPublished(id: string, published: boolean): Promise<FeedbackEntry> {
    const data = await request<{ entry: FeedbackEntry }>(
      `/admin/feedback/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ published }),
      },
      true
    );
    return data.entry;
  },

  async deleteFeedback(id: string): Promise<void> {
    await request(`/admin/feedback/${encodeURIComponent(id)}`, { method: 'DELETE' }, true);
  },
};
