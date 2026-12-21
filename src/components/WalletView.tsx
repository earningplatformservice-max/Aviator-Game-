import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, Copy, Wallet } from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { PublicSettings, PublicUser, WalletTransaction } from '../types';

interface WalletViewProps {
  user: PublicUser;
  settings: PublicSettings;
  initialMode?: 'deposit' | 'withdraw';
  onBalanceUpdate: (newBalance: number, updatedUser?: PublicUser) => void;
}

const METHODS: ('JazzCash' | 'EasyPaisa' | 'Bank Transfer')[] = [
  'JazzCash',
  'EasyPaisa',
  'Bank Transfer',
];

export function WalletView({
  user,
  settings,
  initialMode = 'deposit',
  onBalanceUpdate,
}: WalletViewProps) {
  const { minLimit, maxLimit } = settings;
  const [mode, setMode] = useState<'deposit' | 'withdraw'>(initialMode);
  const [method, setMethod] = useState<'JazzCash' | 'EasyPaisa' | 'Bank Transfer'>('JazzCash');
  const [amount, setAmount] = useState(String(Math.max(100, minLimit)));
  const [accountName, setAccountName] = useState(user.name || '');
  const [accountNumber, setAccountNumber] = useState('');
  const [reference, setReference] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const presets = [100, 500, 1000, 5000, 10000, 25000].filter(
    (p) => p >= minLimit && p <= maxLimit
  );

  const loadTransactions = async () => {
    try {
      const res = await apiRequest<{ transactions: WalletTransaction[] }>(
        '/api/wallet/transactions'
      );
      setTransactions(res.transactions);
    } catch {
      // keep empty
    } finally {
      setLoadingTx(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
  };

  const activeAdminAccount =
    method === 'EasyPaisa'
      ? { label: 'EasyPaisa', name: settings.easyPaisaName, number: settings.easyPaisaNumber }
      : { label: 'JazzCash', name: settings.jazzCashName, number: settings.jazzCashNumber };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num < minLimit || num > maxLimit) {
      setFeedback({
        kind: 'err',
        text: `Amount must be between ${formatPKR(minLimit)} and ${formatPKR(maxLimit)}.`,
      });
      return;
    }
    if (!accountName.trim() || accountName.trim().length < 2) {
      setFeedback({ kind: 'err', text: 'Enter the account holder name.' });
      return;
    }
    if (!accountNumber.trim() || accountNumber.replace(/\D/g, '').length < 8) {
      setFeedback({ kind: 'err', text: 'Enter a valid JazzCash / EasyPaisa account number.' });
      return;
    }
    if (mode === 'withdraw' && (!user.hasDeposited || user.totalDeposited <= 0)) {
      setFeedback({
        kind: 'err',
        text: 'Deposit at least once before withdrawing. Only deposited and earned balance can be withdrawn.',
      });
      return;
    }
    if (mode === 'withdraw' && num > user.balance) {
      setFeedback({ kind: 'err', text: 'Insufficient balance for this withdrawal.' });
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'deposit' ? '/api/wallet/deposit' : '/api/wallet/withdraw';
      const res = await apiRequest<{
        transaction: WalletTransaction;
        balance: number;
        user?: PublicUser;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          amount: num,
          method,
          accountName: accountName.trim(),
          accountNumber: accountNumber.trim(),
          reference: reference.trim(),
        }),
      });
      onBalanceUpdate(res.balance, res.user);
      setTransactions((prev) => [res.transaction, ...prev]);
      setReference('');
      setFeedback({
        kind: 'ok',
        text:
          res.transaction.status === 'approved'
            ? `${mode === 'deposit' ? 'Deposit' : 'Withdrawal'} of ${formatPKR(num)} completed.`
            : `${mode === 'deposit' ? 'Deposit' : 'Withdrawal'} request sent to Admin (${method} · ${accountName.trim()} · ${accountNumber.trim()}).`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Request failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#2A2C30]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Wallet · JazzCash & EasyPaisa
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            Pakistani PKR limits: {formatPKR(minLimit)} min – {formatPKR(maxLimit)} max per request
          </p>
        </div>
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#1B1C1E] border border-[#2A2C30]">
          <Wallet className="w-5 h-5 text-[#28B800]" />
          <div>
            <div className="text-[11px] text-neutral-400">
              {user.hasDeposited || user.balance > 0 ? 'Deposited & Earned Balance' : 'No Deposit Yet'}
            </div>
            <div className="font-mono text-2xl font-bold text-[#4ADE80] tabular-nums">
              {formatPKR(user.balance, true)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] gap-6 items-start">
        {/* Deposit / Withdraw Request Form */}
        <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#111214] border border-[#2A2C30] mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('deposit');
                setFeedback(null);
              }}
              className={`h-10 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'deposit'
                  ? 'bg-[#28B800] text-white'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              Deposit Request
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('withdraw');
                setFeedback(null);
              }}
              className={`h-10 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'withdraw'
                  ? 'bg-[#E5092F] text-white'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Withdraw Request
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Payment Method Buttons */}
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-2">
                Select Pakistani Account
              </label>
              <div className="grid grid-cols-3 gap-2">
                {METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`h-10 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      method === m
                        ? m === 'JazzCash'
                          ? 'bg-[#DC2626] border-[#F87171] text-white'
                          : m === 'EasyPaisa'
                          ? 'bg-[#16A34A] border-[#4ADE80] text-white'
                          : 'bg-[#2563EB] border-[#60A5FA] text-white'
                        : 'bg-[#111214] border-[#2A2C30] text-neutral-300 hover:border-neutral-500'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Admin Receiving Account Info on Deposit */}
            {mode === 'deposit' && (
              <div className="rounded-xl bg-[#111214] border border-[#2A2C30] p-3.5 text-xs space-y-2.5">
                {method === 'Bank Transfer' ? (
                  settings.jazzCashNumber || settings.easyPaisaNumber ? (
                    <div className="space-y-2.5">
                      <div className="text-neutral-400 font-medium">
                        Admin receiving accounts (send payment and submit your request):
                      </div>
                      {settings.jazzCashNumber && (
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#2A2C30]">
                          <div>
                            <div className="text-rose-400 font-semibold">
                              JazzCash{settings.jazzCashName ? ` · ${settings.jazzCashName}` : ''}
                            </div>
                            <div className="font-mono text-sm text-[#4ADE80] font-bold">
                              {settings.jazzCashNumber}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('jc-num', settings.jazzCashNumber)}
                            className="h-8 px-3 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-white font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {copiedKey === 'jc-num' ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      )}
                      {settings.easyPaisaNumber && (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#2A2C30]">
                          <div>
                            <div className="text-[#4ADE80] font-semibold">
                              EasyPaisa{settings.easyPaisaName ? ` · ${settings.easyPaisaName}` : ''}
                            </div>
                            <div className="font-mono text-sm text-[#4ADE80] font-bold">
                              {settings.easyPaisaNumber}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('ep-num', settings.easyPaisaNumber)}
                            className="h-8 px-3 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-white font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {copiedKey === 'ep-num' ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-neutral-400">
                      Admin has not added a payment number yet. You can still submit your deposit request with your own account name and number below.
                    </div>
                  )
                ) : activeAdminAccount.number ? (
                  <>
                    <div className="text-neutral-400 font-medium">
                      Send {activeAdminAccount.label} payment to:
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        {activeAdminAccount.name && (
                          <div className="text-white font-semibold">{activeAdminAccount.name}</div>
                        )}
                        <div className="font-mono text-sm text-[#4ADE80] font-bold">
                          {activeAdminAccount.number}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText('admin-num', activeAdminAccount.number)}
                        className="h-8 px-3 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-white font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {copiedKey === 'admin-num' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="text-neutral-400">
                    Admin has not added a {activeAdminAccount.label} number yet. You can still submit your deposit request with your own account name and number below.
                  </div>
                )}
              </div>
            )}

            {/* Amount */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-neutral-300">
                  Amount (PKR)
                </label>
                <span className="text-xs font-mono text-neutral-400 tabular-nums">
                  {minLimit.toLocaleString('en-PK')} – {maxLimit.toLocaleString('en-PK')} PKR
                </span>
              </div>
              <input
                type="number"
                required
                min={minLimit}
                max={maxLimit}
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setFeedback(null);
                }}
                className="w-full h-11 px-4 rounded-xl bg-[#111214] border border-[#2A2C30] font-mono text-lg font-bold text-white tabular-nums focus:outline-none focus:border-[#28B800]"
              />
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mt-2">
                {presets.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setAmount(String(p));
                      setFeedback(null);
                    }}
                    className={`h-8 rounded-lg text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      Number(amount) === p
                        ? 'bg-[#2C2D30] text-white border border-neutral-500'
                        : 'bg-[#111214] text-neutral-300 border border-[#2A2C30] hover:border-neutral-500'
                    }`}
                  >
                    {p >= 1000 ? `${p / 1000}k` : p}
                  </button>
                ))}
              </div>
            </div>

            {/* Required Account Holder Name + Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Account Holder Name *
                </label>
                <input
                  type="text"
                  required
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="e.g. Ali Hassan"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#111214] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#28B800]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  {method} Number *
                </label>
                <input
                  type="tel"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="03001234567"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#111214] border border-[#2A2C30] text-sm font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#28B800]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                {mode === 'deposit' ? 'Transaction ID / TID (optional)' : 'Note (optional)'}
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder={mode === 'deposit' ? 'e.g. 0987654321' : 'Optional note'}
                className="w-full h-11 px-3.5 rounded-xl bg-[#111214] border border-[#2A2C30] text-sm font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#28B800]"
              />
            </div>

            {feedback && (
              <div
                className={`px-3.5 py-2.5 rounded-xl text-sm ${
                  feedback.kind === 'ok'
                    ? 'bg-[#28B800]/15 border border-[#28B800]/40 text-lime-200'
                    : 'bg-[#E5092F]/15 border border-[#E5092F]/40 text-rose-200'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {mode === 'withdraw' && !user.hasDeposited && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200">
                Withdrawal unlocks after your first approved deposit. Deposit once via JazzCash or EasyPaisa — only your deposited and earned balance can be withdrawn.
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (mode === 'withdraw' && !user.hasDeposited)}
              className={`w-full h-12 rounded-xl font-display font-bold text-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                mode === 'deposit'
                  ? 'bg-[#28B800] hover:bg-[#24A600] text-white'
                  : 'bg-[#E5092F] hover:bg-[#C8082A] text-white'
              }`}
            >
              {submitting
                ? 'Sending Request...'
                : mode === 'deposit'
                ? `Send Deposit Request · ${formatPKR(Number(amount) || 0)}`
                : `Send Withdraw Request · ${formatPKR(Number(amount) || 0)}`}
            </button>
          </form>
        </div>

        {/* Transaction History */}
        <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-white">
              Your Requests & History
            </h2>
            <span className="text-xs text-neutral-400 font-mono tabular-nums">
              {transactions.length} records
            </span>
          </div>

          {loadingTx ? (
            <p className="text-sm text-neutral-400 py-8 text-center">Loading history...</p>
          ) : transactions.length === 0 ? (
            <p className="text-sm text-neutral-500 py-10 text-center">
              No JazzCash or EasyPaisa requests yet.
            </p>
          ) : (
            <div className="divide-y divide-[#2A2C30] max-h-[500px] overflow-y-auto pr-1">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3 flex items-start justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white flex items-center gap-2">
                      <span className="capitalize">{tx.type}</span>
                      <span aria-hidden="true" className="text-neutral-600">·</span>
                      <span className="text-xs text-neutral-300 font-normal">
                        {tx.method}
                      </span>
                    </div>
                    <div className="text-xs text-neutral-300 mt-0.5 truncate">
                      {tx.accountName} · <span className="font-mono">{tx.accountNumber}</span>
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5 font-mono truncate">
                      {tx.reference} ·{' '}
                      {new Date(tx.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono font-bold tabular-nums ${
                        tx.type === 'deposit' ? 'text-[#4ADE80]' : 'text-rose-400'
                      }`}
                    >
                      {tx.type === 'deposit' ? '+' : '−'}
                      {formatPKR(tx.amount)}
                    </div>
                    <div
                      className={`text-[11px] capitalize font-medium ${
                        tx.status === 'approved'
                          ? 'text-[#4ADE80]'
                          : tx.status === 'rejected'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {tx.status}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
