import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Category, PaymentMethod, Transaction, TransactionType } from '../types/finance.ts';
import { getTodayISO } from '../utils/currency.ts';

interface TransactionModalProps {
  isOpen: boolean;
  categories: Category[];
  editing: Transaction | null;
  onClose: () => void;
  onSave: (payload: Omit<Transaction, 'id' | 'createdAt'>, editingId?: string) => Promise<void>;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI (GPay / PhonePe)',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cash',
];

export function TransactionModal({
  isOpen,
  categories,
  editing,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI (GPay / PhonePe)');
  const [date, setDate] = useState(getTodayISO());
  const [merchant, setMerchant] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const availableCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editing) {
      setType(editing.type);
      setTitle(editing.title);
      setAmount(String(editing.amount));
      setCategory(editing.category);
      setPaymentMethod(editing.paymentMethod);
      setDate(editing.date);
      setMerchant(editing.merchant || '');
      setNotes(editing.notes || '');
    } else {
      setType('expense');
      setTitle('');
      setAmount('');
      const firstExpense = categories.find((c) => c.type === 'expense');
      setCategory(firstExpense?.name || 'Food & Dining');
      setPaymentMethod('UPI (GPay / PhonePe)');
      setDate(getTodayISO());
      setMerchant('');
      setNotes('');
    }
  }, [isOpen, editing, categories]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.name === category)) {
      setCategory(matching[0]?.name || (nextType === 'income' ? 'Salary' : 'Other'));
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid positive amount in ₹.');
      return;
    }
    setSubmitting(true);
    try {
      await onSave(
        {
          title: title.trim(),
          amount: parsedAmount,
          type,
          category,
          paymentMethod,
          date,
          merchant: merchant.trim(),
          notes: notes.trim(),
        },
        editing?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-[#27272A] bg-[#141417] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close transaction dialog"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#1C1C21] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 id="tx-modal-title" className="text-lg font-semibold text-white">
          {editing ? 'Edit transaction' : 'Add transaction'}
        </h2>
        <p className="mt-1 text-xs text-zinc-400">Record income or expense amounts in Indian Rupees (₹).</p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 rounded-lg border border-[#27272A] bg-[#09090B] p-1">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                type === 'expense' ? 'bg-rose-500/20 text-rose-300' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                type === 'income' ? 'bg-emerald-500/20 text-emerald-300' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Income
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-title" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Title
              </label>
              <input
                id="tx-title"
                type="text"
                required
                minLength={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={type === 'income' ? 'e.g. Monthly Salary' : 'e.g. Swiggy Dinner'}
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tx-amount" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Amount (₹)
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 font-mono text-sm text-white placeholder-zinc-500 tabular-nums focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-category" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Category
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              >
                {availableCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-date" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-method" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Payment method
              </label>
              <select
                id="tx-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-merchant" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Merchant / source (optional)
              </label>
              <input
                id="tx-merchant"
                type="text"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="e.g. BigBasket, Zerodha"
                className="w-full rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Notes (optional)
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional description or reference"
              className="w-full resize-none rounded-lg border border-[#27272A] bg-[#09090B] px-3.5 py-2 text-sm text-white placeholder-zinc-500 focus:border-[#FACC15] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#27272A] px-4 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#FACC15] px-5 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#EAB308] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
