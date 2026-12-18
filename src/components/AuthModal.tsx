import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Lock, X } from 'lucide-react';
import { api } from '../services/api.ts';
import type { UserProfile } from '../types/finance.ts';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
}

export function AuthModal({ isOpen, initialMode = 'login', onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadSample, setLoadSample] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError('');
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user =
        mode === 'register'
          ? await api.register({ fullName, email, password, loadSample })
          : await api.login({ email, password });
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setSubmitting(true);
    try {
      const user = await api.loginDemo();
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open demo workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#27272A] bg-[#141417] p-7 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign-in dialog"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-[#1C1C21] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-6">
          <p className="text-xs font-medium text-[#FACC15]">SPENDORA Account</p>
          <h2 id="auth-modal-title" className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
            {mode === 'login' ? 'Welcome back' : 'Create your ledger'}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {mode === 'login'
              ? 'Sign in to access your rupee dashboard, budgets, and reports.'
              : 'Private account secured with salted server-side password hashing.'}
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 rounded-lg bg-[#09090B] p-1 border border-[#27272A]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'login' ? 'bg-[#1C1C21] text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'register' ? 'bg-[#1C1C21] text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Karthik Subramanian"
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.in"
              className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
              className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-zinc-400">
              <input
                type="checkbox"
                checked={loadSample}
                onChange={(e) => setLoadSample(e.target.checked)}
                className="h-4 w-4 rounded border-[#27272A] bg-[#09090B] accent-[#FACC15]"
              />
              Preload 6 months of Indian sample transactions (₹)
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FACC15] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#EAB308] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In Securely'
              : 'Create Free Account'}
          </button>
        </form>

        <div className="mt-5 border-t border-[#27272A] pt-5">
          <button
            type="button"
            disabled={submitting}
            onClick={handleDemo}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#27272A] bg-[#1C1C21] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-[#FACC15]/60 hover:text-[#FACC15] disabled:opacity-60"
          >
            Explore Sample Demo Workspace
            <ArrowRight className="h-4 w-4" />
          </button>
          <p className="mt-2.5 text-center text-[11px] text-zinc-500">
            Instant sandbox pre-seeded with realistic Indian salary, UPI, rent, and SIP data.
          </p>
        </div>
      </div>
    </div>
  );
}
