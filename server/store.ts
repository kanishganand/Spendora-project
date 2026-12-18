import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Category, FeedbackEntry, Transaction, UserProfile } from '../src/types/finance.ts';
import { createDefaultCategories, createInitialFeedback, createSampleTransactions } from './seed.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  categories: Category[];
  transactions: Transaction[];
}

export interface DatabaseSchema {
  version: number;
  adminCredentialHash: string | null;
  adminClaimedAt: string | null;
  users: StoredUser[];
  feedback: FeedbackEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.resolve(DATA_DIR, 'spendora-db.json');

export const DEMO_USER_ID = 'demo-arjun-mehta';
export const DEMO_USER_EMAIL = 'arjun.mehta@example.in';
export const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'kanishganandanandan@gmail.com').trim().toLowerCase();

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(secret: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, hex] = storedHash.split(':');
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  const actual = crypto.scryptSync(secret, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function verifyPlaintextConstantTime(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function buildInitialDb(): DatabaseSchema {
  // Demo user is only accessible via the explicit sandbox demo endpoint (no hardcoded login password).
  const unreachableHash = hashSecret(crypto.randomBytes(32).toString('hex'));

  const demoUser: StoredUser = {
    id: DEMO_USER_ID,
    fullName: 'Arjun Mehta',
    email: DEMO_USER_EMAIL,
    role: 'user',
    plan: 'Pro',
    currency: 'INR',
    monthlyAlertThreshold: 75,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 180).toISOString(),
    isDemo: true,
    passwordHash: unreachableHash,
    categories: createDefaultCategories(),
    transactions: createSampleTransactions(),
  };

  return {
    version: 1,
    adminCredentialHash: null,
    adminClaimedAt: null,
    users: [demoUser],
    feedback: createInitialFeedback(),
  };
}

let cachedDb: DatabaseSchema | null = null;

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;

  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.feedback)) {
        cachedDb = parsed;
        return cachedDb;
      }
    }
  } catch (err) {
    console.error('Failed to read local store, reinitializing:', err);
  }

  cachedDb = buildInitialDb();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, DB_FILE);
  cachedDb = db;
}

export function sanitizeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.email.toLowerCase() === OWNER_EMAIL ? 'owner' : user.role,
    plan: user.plan,
    currency: 'INR',
    monthlyAlertThreshold: user.monthlyAlertThreshold,
    createdAt: user.createdAt,
    isDemo: Boolean(user.isDemo),
  };
}

export function getAdminConfigSource(db: DatabaseSchema): 'env' | 'claimed' | 'unclaimed' {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) return 'env';
  if (db.adminCredentialHash) return 'claimed';
  return 'unclaimed';
}
