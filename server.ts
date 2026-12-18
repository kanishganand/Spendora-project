import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type { Category, PaymentMethod, Transaction, TransactionType } from './src/types/finance.ts';
import { createDefaultCategories, createSampleTransactions } from './server/seed.ts';
import {
  DEMO_USER_ID,
  OWNER_EMAIL,
  getAdminConfigSource,
  hashSecret,
  loadDb,
  sanitizeUser,
  saveDb,
  verifyPlaintextConstantTime,
  verifySecret,
  type StoredUser,
} from './server/store.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Ephemeral fallback avoids committing or hardcoding a static signing secret.
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const USER_COOKIE = 'spendora_session';
const ADMIN_COOKIE = 'spendora_admin';
const USER_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
const ADMIN_TTL_SEC = 60 * 60 * 4; // 4 hours

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '512kb' }));

const VALID_PAYMENT_METHODS: PaymentMethod[] = [
  'UPI (GPay / PhonePe)',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cash',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

interface SessionPayload {
  sub: string;
  kind: 'user' | 'admin';
  email: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signToken(payload: Omit<SessionPayload, 'iat' | 'exp'>, ttlSec: number): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SessionPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSec,
  };
  const body = base64UrlEncode(JSON.stringify(fullPayload));
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string | undefined | null, expectedKind: 'user' | 'admin'): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as SessionPayload;
    if (!parsed || parsed.kind !== expectedKind) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function setAuthCookie(res: Response, name: string, value: string, maxAgeSec: number): void {
  const cookie = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`;
  res.append('Set-Cookie', cookie);
}

function clearAuthCookie(res: Response, name: string): void {
  const cookie = `${name}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
  res.append('Set-Cookie', cookie);
}

function extractBearer(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token.length > 0 ? token : null;
}

function getAuthenticatedUser(req: Request): StoredUser | null {
  const cookies = parseCookies(req);
  const token = extractBearer(req) || cookies[USER_COOKIE];
  const payload = verifyToken(token, 'user');
  if (!payload) return null;
  const db = loadDb();
  return db.users.find((u) => u.id === payload.sub) || null;
}

function isAdminAuthenticated(req: Request): boolean {
  const cookies = parseCookies(req);
  const adminHeader = req.headers['x-spendora-admin-token'];
  const headerToken = typeof adminHeader === 'string' && adminHeader.trim() ? adminHeader.trim() : null;
  const token = headerToken || cookies[ADMIN_COOKIE];
  const payload = verifyToken(token, 'admin');
  return Boolean(payload);
}

// Same-origin / CSRF header check on mutating routes authenticated via cookies
function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'SPENDORA') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to reject
    }
  }
  res.status(403).json({ error: 'Cross-origin request blocked.' });
}

// Lightweight in-memory rate limiter for auth and admin routes
const attemptBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(keyPrefix: string, maxAttempts: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const bucket = attemptBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      attemptBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxAttempts) {
      res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function requireUser(req: Request, res: Response, next: NextFunction): void {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  (req as Request & { currentUser: StoredUser }).currentUser = user;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!isAdminAuthenticated(req)) {
    res.status(403).json({ error: 'Owner authentication required.' });
    return;
  }
  next();
}

app.use('/api', verifyCsrf);

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', currency: 'INR', backendReady: 'django-mysql-compatible' });
});

// ========================
// AUTH ROUTES (DRF-style)
// ========================
app.post('/api/auth/register', rateLimit('register', 20, 60_000), (req, res) => {
  const fullName = cleanStr(req.body?.fullName, 80);
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const loadSample = Boolean(req.body?.loadSample);

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!EMAIL_REGEX.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }

  const db = loadDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    fullName,
    email,
    role: email === OWNER_EMAIL ? 'owner' : 'user',
    plan: 'Free',
    currency: 'INR',
    monthlyAlertThreshold: 75,
    createdAt: new Date().toISOString(),
    isDemo: false,
    passwordHash: hashSecret(password),
    categories: createDefaultCategories(),
    transactions: loadSample ? createSampleTransactions() : [],
  };

  db.users.push(newUser);
  saveDb(db);

  const token = signToken({ sub: newUser.id, kind: 'user', email: newUser.email }, USER_TTL_SEC);
  setAuthCookie(res, USER_COOKIE, token, USER_TTL_SEC);
  res.status(201).json({ user: sanitizeUser(newUser), token });
});

app.post('/api/auth/login', rateLimit('login', 20, 60_000), (req, res) => {
  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!EMAIL_REGEX.test(email) || password.length === 0) {
    res.status(400).json({ error: 'Please enter a valid email and password.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || user.isDemo || !verifySecret(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signToken({ sub: user.id, kind: 'user', email: user.email }, USER_TTL_SEC);
  setAuthCookie(res, USER_COOKIE, token, USER_TTL_SEC);
  res.json({ user: sanitizeUser(user), token });
});

app.post('/api/auth/demo', rateLimit('demo', 40, 60_000), (_req, res) => {
  const db = loadDb();
  let demo = db.users.find((u) => u.id === DEMO_USER_ID);
  if (!demo) {
    demo = {
      id: DEMO_USER_ID,
      fullName: 'Arjun Mehta',
      email: 'arjun.mehta@example.in',
      role: 'user',
      plan: 'Pro',
      currency: 'INR',
      monthlyAlertThreshold: 75,
      createdAt: new Date().toISOString(),
      isDemo: true,
      passwordHash: hashSecret(crypto.randomBytes(32).toString('hex')),
      categories: createDefaultCategories(),
      transactions: createSampleTransactions(),
    };
    db.users.push(demo);
    saveDb(db);
  }
  const token = signToken({ sub: demo.id, kind: 'user', email: demo.email }, USER_TTL_SEC);
  setAuthCookie(res, USER_COOKIE, token, USER_TTL_SEC);
  res.json({ user: sanitizeUser(demo), token });
});

app.post('/api/auth/logout', (_req, res) => {
  clearAuthCookie(res, USER_COOKIE);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.json({ user: null });
    return;
  }
  res.json({ user: sanitizeUser(user) });
});

app.patch('/api/account/settings', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  const db = loadDb();
  const user = db.users.find((u) => u.id === currentUser.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  if (req.body?.fullName !== undefined) {
    const name = cleanStr(req.body.fullName, 80);
    if (name.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    user.fullName = name;
  }

  if (req.body?.monthlyAlertThreshold !== undefined) {
    const threshold = Number(req.body.monthlyAlertThreshold);
    if (!Number.isFinite(threshold) || threshold < 50 || threshold > 100) {
      res.status(400).json({ error: 'Alert threshold must be between 50% and 100%.' });
      return;
    }
    user.monthlyAlertThreshold = Math.round(threshold);
  }

  if (req.body?.plan !== undefined) {
    const plan = req.body.plan;
    if (plan === 'Free' || plan === 'Pro' || plan === 'Household') {
      user.plan = plan;
    }
  }

  saveDb(db);
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/account/load-sample', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  const db = loadDb();
  const user = db.users.find((u) => u.id === currentUser.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  user.categories = createDefaultCategories();
  user.transactions = createSampleTransactions();
  saveDb(db);
  res.json({ categories: user.categories, transactions: user.transactions });
});

// ========================
// TRANSACTIONS CRUD
// ========================
app.get('/api/transactions', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  res.json({ transactions: currentUser.transactions });
});

app.post('/api/transactions', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  const title = cleanStr(req.body?.title, 120);
  const amount = Number(req.body?.amount);
  const type = req.body?.type as TransactionType;
  const category = cleanStr(req.body?.category, 60);
  const paymentMethod = req.body?.paymentMethod as PaymentMethod;
  const date = cleanStr(req.body?.date, 10);
  const merchant = cleanStr(req.body?.merchant, 100);
  const notes = cleanStr(req.body?.notes, 400);

  if (title.length < 2) {
    res.status(400).json({ error: 'Please enter a transaction title.' });
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) {
    res.status(400).json({ error: 'Amount must be a positive number up to ₹10,00,00,000.' });
    return;
  }
  if (type !== 'income' && type !== 'expense') {
    res.status(400).json({ error: 'Type must be income or expense.' });
    return;
  }
  if (!category) {
    res.status(400).json({ error: 'Please select a category.' });
    return;
  }
  if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
    res.status(400).json({ error: 'Please select a valid payment method.' });
    return;
  }
  if (!DATE_REGEX.test(date)) {
    res.status(400).json({ error: 'Please enter a valid date (YYYY-MM-DD).' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === currentUser.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const created: Transaction = {
    id: crypto.randomUUID(),
    title,
    amount: Math.round(amount * 100) / 100,
    type,
    category,
    paymentMethod,
    date,
    merchant,
    notes,
    createdAt: new Date().toISOString(),
  };

  user.transactions.unshift(created);
  saveDb(db);
  res.status(201).json({ transaction: created });
});

app.put('/api/transactions/:id', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  const txId = cleanStr(req.params.id, 80);

  const title = cleanStr(req.body?.title, 120);
  const amount = Number(req.body?.amount);
  const type = req.body?.type as TransactionType;
  const category = cleanStr(req.body?.category, 60);
  const paymentMethod = req.body?.paymentMethod as PaymentMethod;
  const date = cleanStr(req.body?.date, 10);
  const merchant = cleanStr(req.body?.merchant, 100);
  const notes = cleanStr(req.body?.notes, 400);

  if (title.length < 2) {
    res.status(400).json({ error: 'Please enter a transaction title.' });
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) {
    res.status(400).json({ error: 'Amount must be a positive number.' });
    return;
  }
  if (type !== 'income' && type !== 'expense') {
    res.status(400).json({ error: 'Invalid transaction type.' });
    return;
  }
  if (!category || !VALID_PAYMENT_METHODS.includes(paymentMethod) || !DATE_REGEX.test(date)) {
    res.status(400).json({ error: 'Please check category, payment method, and date.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === currentUser.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const idx = user.transactions.findIndex((t) => t.id === txId);
  if (idx === -1) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }

  const updated: Transaction = {
    ...user.transactions[idx],
    title,
    amount: Math.round(amount * 100) / 100,
    type,
    category,
    paymentMethod,
    date,
    merchant,
    notes,
  };
  user.transactions[idx] = updated;
  saveDb(db);
  res.json({ transaction: updated });
});

app.delete('/api/transactions/:id', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  const txId = cleanStr(req.params.id, 80);

  const db = loadDb();
  const user = db.users.find((u) => u.id === currentUser.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const before = user.transactions.length;
  user.transactions = user.transactions.filter((t) => t.id !== txId);
  if (user.transactions.length === before) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }
  saveDb(db);
  res.json({ deleted: true, id: txId });
});

// ========================
// CATEGORIES & BUDGETS
// ========================
app.get('/api/categories', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  res.json({ categories: currentUser.categories });
});

app.post('/api/categories', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  const name = cleanStr(req.body?.name, 50);
  const type = req.body?.type as TransactionType;
  const monthlyBudget = Number(req.body?.monthlyBudget ?? 0);

  if (name.length < 2) {
    res.status(400).json({ error: 'Category name must be at least 2 characters.' });
    return;
  }
  if (type !== 'income' && type !== 'expense') {
    res.status(400).json({ error: 'Invalid category type.' });
    return;
  }
  if (!Number.isFinite(monthlyBudget) || monthlyBudget < 0 || monthlyBudget > 10_000_000) {
    res.status(400).json({ error: 'Budget must be a non-negative number.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === currentUser.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (user.categories.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.type === type)) {
    res.status(409).json({ error: 'That category already exists.' });
    return;
  }

  const category: Category = {
    id: crypto.randomUUID(),
    name,
    type,
    monthlyBudget: type === 'expense' ? Math.round(monthlyBudget) : 0,
    isDefault: false,
  };
  user.categories.push(category);
  saveDb(db);
  res.status(201).json({ category });
});

app.patch('/api/categories/:id', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  const catId = cleanStr(req.params.id, 80);
  const monthlyBudget = Number(req.body?.monthlyBudget);

  if (!Number.isFinite(monthlyBudget) || monthlyBudget < 0 || monthlyBudget > 10_000_000) {
    res.status(400).json({ error: 'Budget must be a valid amount in ₹.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === currentUser.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const cat = user.categories.find((c) => c.id === catId);
  if (!cat) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }

  cat.monthlyBudget = cat.type === 'expense' ? Math.round(monthlyBudget) : 0;
  saveDb(db);
  res.json({ category: cat });
});

app.delete('/api/categories/:id', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  const catId = cleanStr(req.params.id, 80);

  const db = loadDb();
  const user = db.users.find((u) => u.id === currentUser.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const idx = user.categories.findIndex((c) => c.id === catId);
  if (idx === -1) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  if (user.categories[idx].isDefault) {
    res.status(400).json({ error: 'Default categories cannot be deleted. You can set their budget to ₹0.' });
    return;
  }

  user.categories.splice(idx, 1);
  saveDb(db);
  res.json({ deleted: true, id: catId });
});

// Django fixture-style JSON export of current user data
app.get('/api/account/export', requireUser, (req, res) => {
  const currentUser = (req as Request & { currentUser: StoredUser }).currentUser;
  res.json({
    schema: 'spendora.django.mysql.v1',
    exportedAt: new Date().toISOString(),
    user: sanitizeUser(currentUser),
    categories: currentUser.categories,
    transactions: currentUser.transactions,
  });
});

// ========================
// PUBLIC & PRIVATE FEEDBACK
// ========================
// Public route returns ONLY feedback explicitly published by the owner
app.get('/api/feedback/published', (_req, res) => {
  const db = loadDb();
  const published = db.feedback
    .filter((item) => item.published === true)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map(({ id, authorName, authorRole, city, rating, message, createdAt }) => ({
      id,
      authorName,
      authorRole,
      city,
      rating,
      message,
      createdAt,
    }));
  res.json({ feedback: published });
});

// Public submission ALWAYS saves as private (published: false) for owner review
app.post('/api/feedback', rateLimit('feedback', 15, 60_000), (req, res) => {
  const authorName = cleanStr(req.body?.authorName, 80);
  const authorRole = cleanStr(req.body?.authorRole, 80);
  const city = cleanStr(req.body?.city, 60);
  const message = cleanStr(req.body?.message, 1200);
  const rating = Number(req.body?.rating);

  if (authorName.length < 2) {
    res.status(400).json({ error: 'Please enter your name.' });
    return;
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'Please choose a star rating from 1 to 5.' });
    return;
  }
  if (message.length < 10) {
    res.status(400).json({ error: 'Please write at least 10 characters of feedback.' });
    return;
  }

  const db = loadDb();
  const entry = {
    id: crypto.randomUUID(),
    authorName,
    authorRole: authorRole || undefined,
    city: city || undefined,
    rating,
    message,
    published: false, // Server-enforced: strictly private until owner publishes
    createdAt: new Date().toISOString(),
  };

  db.feedback.unshift(entry);
  saveDb(db);

  res.status(201).json({
    ok: true,
    message: 'Thank you. Your feedback has been submitted privately to the founder for review.',
  });
});

// ========================
// OWNER / ADMIN CONSOLE
// ========================
app.get('/api/admin/status', (req, res) => {
  const db = loadDb();
  const source = getAdminConfigSource(db);
  res.json({
    configured: source !== 'unclaimed',
    source,
    ownerEmail: OWNER_EMAIL,
    isAdminAuthenticated: isAdminAuthenticated(req),
  });
});

// One-time owner password claim route when ADMIN_PASSCODE env var is unset
app.post('/api/admin/claim', rateLimit('admin-claim', 10, 60_000), (req, res) => {
  const db = loadDb();
  const source = getAdminConfigSource(db);
  if (source !== 'unclaimed') {
    res.status(409).json({ error: 'Owner password is already configured. Please sign in.' });
    return;
  }

  const email = cleanStr(req.body?.email, 160).toLowerCase();
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

  if (email !== OWNER_EMAIL) {
    res.status(403).json({ error: `Only the designated owner email (${OWNER_EMAIL}) can claim this console.` });
    return;
  }
  if (passcode.length < 8 || passcode.length > 128) {
    res.status(400).json({ error: 'Owner password must be at least 8 characters long.' });
    return;
  }

  db.adminCredentialHash = hashSecret(passcode);
  db.adminClaimedAt = new Date().toISOString();
  saveDb(db);

  const token = signToken({ sub: OWNER_EMAIL, kind: 'admin', email: OWNER_EMAIL }, ADMIN_TTL_SEC);
  setAuthCookie(res, ADMIN_COOKIE, token, ADMIN_TTL_SEC);
  res.status(201).json({ ok: true, ownerEmail: OWNER_EMAIL, adminToken: token });
});

app.post('/api/admin/login', rateLimit('admin-login', 15, 60_000), (req, res) => {
  const db = loadDb();
  const source = getAdminConfigSource(db);
  if (source === 'unclaimed') {
    res.status(409).json({ error: 'Owner password has not been set yet. Please complete first-run setup.' });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  if (!passcode) {
    res.status(400).json({ error: 'Please enter the owner password.' });
    return;
  }

  const valid =
    source === 'env'
      ? verifyPlaintextConstantTime(passcode, (process.env.ADMIN_PASSCODE || '').trim())
      : Boolean(db.adminCredentialHash && verifySecret(passcode, db.adminCredentialHash));

  if (!valid) {
    res.status(401).json({ error: 'Incorrect owner password.' });
    return;
  }

  const token = signToken({ sub: OWNER_EMAIL, kind: 'admin', email: OWNER_EMAIL }, ADMIN_TTL_SEC);
  setAuthCookie(res, ADMIN_COOKIE, token, ADMIN_TTL_SEC);
  res.json({ ok: true, ownerEmail: OWNER_EMAIL, adminToken: token });
});

app.post('/api/admin/logout', (_req, res) => {
  clearAuthCookie(res, ADMIN_COOKIE);
  res.json({ ok: true });
});

app.get('/api/admin/feedback', requireAdmin, (_req, res) => {
  const db = loadDb();
  const sorted = [...db.feedback].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  res.json({ feedback: sorted });
});

app.patch('/api/admin/feedback/:id', requireAdmin, (req, res) => {
  const id = cleanStr(req.params.id, 80);
  const published = req.body?.published;
  if (typeof published !== 'boolean') {
    res.status(400).json({ error: 'published must be a boolean.' });
    return;
  }

  const db = loadDb();
  const item = db.feedback.find((f) => f.id === id);
  if (!item) {
    res.status(404).json({ error: 'Feedback entry not found.' });
    return;
  }

  item.published = published;
  item.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ entry: item });
});

app.delete('/api/admin/feedback/:id', requireAdmin, (req, res) => {
  const id = cleanStr(req.params.id, 80);
  const db = loadDb();
  const before = db.feedback.length;
  db.feedback = db.feedback.filter((f) => f.id !== id);
  if (db.feedback.length === before) {
    res.status(404).json({ error: 'Feedback entry not found.' });
    return;
  }
  saveDb(db);
  res.json({ deleted: true, id });
});

// ========================
// VITE / STATIC SERVING
// ========================
async function startServer() {
  // Ensure initial DB file exists on boot
  loadDb();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SPENDORA server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SPENDORA server:', err);
  process.exit(1);
});
