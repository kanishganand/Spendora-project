import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, LogOut, ShieldCheck, Star, Trash2, X } from 'lucide-react';
import { api } from '../services/api.ts';
import type { AdminStatus, FeedbackEntry } from '../types/finance.ts';
import { formatDisplayDate } from '../utils/currency.ts';

interface OwnerConsoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublishedChanged: () => void;
}

export function OwnerConsoleModal({ isOpen, onClose, onPublishedChanged }: OwnerConsoleModalProps) {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('kanishganandanandan@gmail.com');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [entries, setEntries] = useState<FeedbackEntry[]>([]);
  const [filter, setFilter] = useState<'all' | 'private' | 'published'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadConsole = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const adminStatus = await api.getAdminStatus();
      setStatus(adminStatus);
      setEmail(adminStatus.ownerEmail);
      if (adminStatus.isAdminAuthenticated) {
        const list = await api.getAdminFeedback();
        setEntries(list);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Owner Console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadConsole();
    }
  }, [isOpen, loadConsole]);

  if (!isOpen) return null;

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (passcode.length < 8) {
      setError('Please choose a password of at least 8 characters.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await api.claimAdmin({ email, passcode });
      setPasscode('');
      setConfirmPasscode('');
      await loadConsole();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to set owner password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.loginAdmin(passcode);
      setPasscode('');
      await loadConsole();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect owner password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await api.logoutAdmin();
    setEntries([]);
    await loadConsole();
  };

  const handleTogglePublish = async (entry: FeedbackEntry) => {
    setBusyId(entry.id);
    setError('');
    try {
      const updated = await api.setFeedbackPublished(entry.id, !entry.published);
      setEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      onPublishedChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update visibility.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError('');
    try {
      await api.deleteFeedback(id);
      setEntries((prev) => prev.filter((item) => item.id !== id));
      onPublishedChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete feedback.');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = entries.filter((item) => {
    if (filter === 'private') return !item.published;
    if (filter === 'published') return item.published;
    return true;
  });

  const publishedCount = entries.filter((e) => e.published).length;
  const privateCount = entries.length - publishedCount;
  const avgRating =
    entries.length > 0 ? (entries.reduce((sum, e) => sum + e.rating, 0) / entries.length).toFixed(1) : '0.0';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-console-title"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#27272A] bg-[#141417] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#27272A] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#FACC15]" />
            <div>
              <h2 id="owner-console-title" className="text-base font-semibold text-white">
                Owner Feedback Console
              </h2>
              <p className="text-xs text-zinc-400">
                Private moderation for {status?.ownerEmail || 'kanishganandanandan@gmail.com'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {status?.isAdminAuthenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272A] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Lock
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close owner console"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#1C1C21] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-3 py-6">
              <div className="h-16 animate-pulse rounded-xl bg-[#1C1C21]" />
              <div className="h-24 animate-pulse rounded-xl bg-[#1C1C21]" />
            </div>
          ) : !status?.isAdminAuthenticated ? (
            <div className="mx-auto max-w-md py-4">
              {status?.source === 'unclaimed' ? (
                <form onSubmit={handleClaim} className="space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white">First-run owner password setup</h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      Set your private owner password once to lock feedback moderation exclusively to you.
                      You can also configure <span className="font-mono text-zinc-200">ADMIN_PASSCODE</span> in
                      your environment secrets.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="owner-email" className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Owner email
                    </label>
                    <input
                      id="owner-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="owner-new-pass" className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Create owner password
                    </label>
                    <input
                      id="owner-new-pass"
                      type="password"
                      required
                      minLength={8}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="owner-confirm-pass" className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Confirm owner password
                    </label>
                    <input
                      id="owner-confirm-pass"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FACC15] px-4 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-[#EAB308] disabled:opacity-60"
                  >
                    <Lock className="h-4 w-4" />
                    {submitting ? 'Securing console...' : 'Claim Owner Console'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white">Unlock private feedback</h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      Enter your owner password to inspect private user ratings and choose which entries to
                      publish publicly on SPENDORA.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="owner-pass" className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Owner password
                    </label>
                    <input
                      id="owner-pass"
                      type="password"
                      required
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="Enter owner password"
                      className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FACC15] px-4 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-[#EAB308] disabled:opacity-60"
                  >
                    <Lock className="h-4 w-4" />
                    {submitting ? 'Verifying...' : 'Sign In as Owner'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
                  <p className="text-xs text-zinc-400">Total received</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                    {entries.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
                  <p className="text-xs text-zinc-400">Private (hidden)</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#FACC15] tabular-nums">
                    {privateCount}
                  </p>
                </div>
                <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
                  <p className="text-xs text-zinc-400">Published</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                    {publishedCount}
                  </p>
                </div>
                <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
                  <p className="text-xs text-zinc-400">Avg rating</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                    {avgRating} / 5
                  </p>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-lg border border-[#27272A] bg-[#09090B] p-1">
                  {(
                    [
                      ['all', `All (${entries.length})`],
                      ['private', `Private (${privateCount})`],
                      ['published', `Published (${publishedCount})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        filter === key ? 'bg-[#1C1C21] text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-zinc-500">Changes update the public landing page immediately.</span>
              </div>

              {/* Moderation Rows */}
              {filtered.length === 0 ? (
                <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-10 text-center text-sm text-zinc-400">
                  No feedback entries match this filter.
                </div>
              ) : (
                <div className="divide-y divide-[#27272A] rounded-xl border border-[#27272A] bg-[#09090B]">
                  {filtered.map((item) => (
                    <div key={item.id} className="p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                            <span className="text-sm font-semibold text-white">{item.authorName}</span>
                            {item.authorRole && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.authorRole}</span>
                              </>
                            )}
                            {item.city && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.city}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatDisplayDate(item.createdAt.slice(0, 10))}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 pt-0.5">
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <Star
                                key={idx}
                                className={`h-3.5 w-3.5 ${
                                  idx < item.rating ? 'fill-[#FACC15] text-[#FACC15]' : 'text-zinc-700'
                                }`}
                              />
                            ))}
                            <span
                              className={`ml-2 text-xs font-medium ${
                                item.published ? 'text-emerald-400' : 'text-[#FACC15]'
                              }`}
                            >
                              {item.published ? 'Published publicly' : 'Private — visible only to you'}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleTogglePublish(item)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
                              item.published
                                ? 'border border-[#27272A] bg-[#141417] text-zinc-200 hover:border-zinc-500'
                                : 'bg-[#FACC15] text-[#09090B] hover:bg-[#EAB308]'
                            }`}
                          >
                            {item.published ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" />
                                Unpublish
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                Publish
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleDelete(item.id)}
                            aria-label={`Delete feedback from ${item.authorName}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272A] bg-[#141417] text-zinc-400 transition-colors hover:border-rose-500/50 hover:text-rose-400 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-zinc-300">{item.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
