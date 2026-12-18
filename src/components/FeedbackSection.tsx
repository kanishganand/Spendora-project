import { useState, type FormEvent } from 'react';
import { CheckCircle2, Lock, Star } from 'lucide-react';
import { api } from '../services/api.ts';
import type { PublicFeedbackEntry } from '../types/finance.ts';
import { formatDisplayDate } from '../utils/currency.ts';

interface FeedbackSectionProps {
  publishedFeedback: PublicFeedbackEntry[];
  onOpenOwnerConsole: () => void;
}

export function FeedbackSection({ publishedFeedback, onOpenOwnerConsole }: FeedbackSectionProps) {
  const [authorName, setAuthorName] = useState('');
  const [authorRole, setAuthorRole] = useState('');
  const [city, setCity] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await api.submitFeedback({
        authorName,
        authorRole,
        city,
        rating,
        message,
      });
      setSuccessMsg(res.message);
      setAuthorName('');
      setAuthorRole('');
      setCity('');
      setRating(5);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayRating = hoverRating || rating;

  return (
    <section id="feedback" className="border-t border-[#27272A] py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#FACC15]">User Feedback & Ratings</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white md:text-4xl">
              Reviewed privately, published with intent
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              Every submission goes directly to the founder&apos;s private moderation console. Only reviews
              explicitly approved and published by the owner appear below.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenOwnerConsole}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-[#27272A] bg-[#141417] px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#FACC15]/50 hover:text-[#FACC15] whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5" />
            Owner Console
          </button>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Published Reviews List */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#27272A] pb-3">
              <h3 className="text-sm font-semibold text-white">Published Reviews</h3>
              <span className="text-xs text-zinc-400 tabular-nums">
                {publishedFeedback.length} {publishedFeedback.length === 1 ? 'review' : 'reviews'}
              </span>
            </div>

            {publishedFeedback.length === 0 ? (
              <div className="rounded-xl border border-[#27272A] bg-[#141417] p-8 text-center">
                <p className="text-sm text-zinc-300">No reviews have been published yet.</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Be the first to share private feedback with the SPENDORA founder.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#27272A] rounded-xl border border-[#27272A] bg-[#141417]">
                {publishedFeedback.map((item) => (
                  <article key={item.id} className="p-6">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-1" aria-label={`Rated ${item.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star
                            key={idx}
                            className={`h-4 w-4 ${
                              idx < item.rating ? 'fill-[#FACC15] text-[#FACC15]' : 'text-zinc-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-zinc-500 font-mono tabular-nums">
                        {formatDisplayDate(item.createdAt.slice(0, 10))}
                      </span>
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-zinc-200">{item.message}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="font-medium text-white">{item.authorName}</span>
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
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Private Submission Form */}
          <div className="rounded-xl border border-[#27272A] bg-[#141417] p-6 lg:col-span-5">
            <h3 className="text-base font-semibold text-white">Share your feedback</h3>
            <p className="mt-1 text-xs text-zinc-400">
              Your message is stored privately and visible only to the founder unless published.
            </p>

            {successMsg && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">Rating</span>
                <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onMouseEnter={() => setHoverRating(value)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(value)}
                      aria-label={`Rate ${value} star${value > 1 ? 's' : ''}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#27272A] bg-[#09090B] transition-colors hover:border-[#FACC15]/60"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          value <= displayRating ? 'fill-[#FACC15] text-[#FACC15]' : 'text-zinc-600'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 font-mono text-xs text-zinc-400 tabular-nums">{rating}/5</span>
                </div>
              </div>

              <div>
                <label htmlFor="fb-name" className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Your name
                </label>
                <input
                  id="fb-name"
                  type="text"
                  required
                  minLength={2}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="fb-role" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Role (optional)
                  </label>
                  <input
                    id="fb-role"
                    type="text"
                    value={authorRole}
                    onChange={(e) => setAuthorRole(e.target.value)}
                    placeholder="e.g. Designer"
                    className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="fb-city" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    City (optional)
                  </label>
                  <input
                    id="fb-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Chennai"
                    className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fb-msg" className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Feedback
                </label>
                <textarea
                  id="fb-msg"
                  rows={4}
                  required
                  minLength={10}
                  maxLength={1200}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share what works well or what we should improve..."
                  className="w-full resize-none rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#FACC15] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#EAB308] disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Send Private Feedback'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
