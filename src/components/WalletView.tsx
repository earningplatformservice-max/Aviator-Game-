import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  History,
  QrCode,
  RefreshCw,
  Smartphone,
  ZoomIn,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { PublicSettings, PublicUser, WalletTransaction } from '../types';
import { ImageLightbox } from './ProofImageModal';
import { WithdrawPanel } from './WithdrawPanel';

interface WalletViewProps {
  user: PublicUser;
  settings: PublicSettings;
  initialMode?: 'deposit' | 'withdraw';
  incomingTx?: WalletTransaction | null;
  onBalanceUpdate: (newBalance: number, updatedUser?: PublicUser) => void;
  onBackToGame?: () => void;
  onOpenSupport?: () => void;
}

type PaymentMethod = 'QR Code' | 'JazzCash' | 'EasyPaisa' | 'SadaPay' | 'NayaPay' | 'Crypto';
type PaymentChannel = 'qr' | 'number';
type DepositStep = 'amount' | 'pay' | 'done';

function PakistanFlagIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 rounded-full shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#01411C" />
      <path d="M0 12a12 12 0 0 0 6.2 10.5V1.5A12 12 0 0 0 0 12Z" fill="#FFFFFF" />
      <path
        d="M15.4 7.7a4.6 4.6 0 1 0 3.1 6.7 3.8 3.8 0 1 1-3.1-6.7Z"
        fill="#FFFFFF"
      />
      <path
        d="M17.3 9.1l.4 1.2h1.2l-1 .7.4 1.2-1-.7-1 .7.4-1.2-1-.7h1.2l.4-1.2Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function MethodBadge({ id }: { id: PaymentMethod }) {
  if (id === 'QR Code') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#0A66E8] text-white flex items-center justify-center shrink-0">
        <QrCode className="w-5 h-5" />
      </span>
    );
  }
  if (id === 'JazzCash') {
    return (
      <span className="w-9 h-9 rounded-lg bg-white text-[#D6001C] flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
        <span className="text-[11px] tracking-tight">JC</span>
        <span className="w-5 h-1 rounded-full bg-[#F5B942] mt-0.5" />
      </span>
    );
  }
  if (id === 'SadaPay') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#00D4A8] text-[#052B23] flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
        <span className="text-[11px] tracking-tight">SP</span>
        <span className="w-5 h-1 rounded-full bg-[#FF6B6B] mt-0.5" />
      </span>
    );
  }
  if (id === 'NayaPay') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#FF6B00] text-white flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
        <span className="text-[11px] tracking-tight">NP</span>
        <span className="w-5 h-1 rounded-full bg-white mt-0.5" />
      </span>
    );
  }
  if (id === 'Crypto') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#26A17B] text-white flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
        <span className="text-[14px] leading-none">₮</span>
        <span className="text-[7px] tracking-wider font-mono mt-0.5">USDT</span>
      </span>
    );
  }
  return (
    <span className="w-9 h-9 rounded-lg bg-white text-[#00A859] flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
      <span className="text-[11px] tracking-tight">EP</span>
      <span className="w-5 h-1 rounded-full bg-[#00A859] mt-0.5" />
    </span>
  );
}

const DEPOSIT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'QR Code', label: 'QR Wallet' },
  { id: 'JazzCash', label: 'JazzCash' },
  { id: 'EasyPaisa', label: 'Easypaisa' },
  { id: 'SadaPay', label: 'SadaPay' },
  { id: 'NayaPay', label: 'NayaPay' },
  { id: 'Crypto', label: 'Crypto ($)' },
];

const CRYPTO_USD_PRESETS = [1, 5, 10, 25, 50, 100, 500, 1000];

const CHANNELS: { id: PaymentChannel; label: string; hint: string }[] = [
  { id: 'qr', label: 'QR Scan', hint: 'Scan & pay' },
  { id: 'number', label: 'Account No.', hint: 'Copy number' },
];

const BASE_PRESETS = [100, 150, 500, 1000, 3000, 5000, 10000, 25000, 30000, 50000, 100000];

export function WalletView({
  user,
  settings,
  initialMode = 'deposit',
  incomingTx,
  onBalanceUpdate,
  onBackToGame,
  onOpenSupport,
}: WalletViewProps) {
  const { minLimit, maxLimit } = settings;
  const [mode, setMode] = useState<'deposit' | 'withdraw'>(initialMode);
  const [depositStep, setDepositStep] = useState<DepositStep>('amount');
  const [method, setMethod] = useState<PaymentMethod>('QR Code');
  const [channel, setChannel] = useState<PaymentChannel>('qr');
  const [amount, setAmount] = useState('');
  const [showMobileHistory, setShowMobileHistory] = useState(false);
  const [refreshingBalance, setRefreshingBalance] = useState(false);

  // Deposit sender fields (Step 2)
  const [accountName, setAccountName] = useState(user.name || '');
  const [accountNumber, setAccountNumber] = useState('');
  const [reference, setReference] = useState('');

  // Post-submit confirmation
  const [lastSubmittedTx, setLastSubmittedTx] = useState<WalletTransaction | null>(null);

  // Shared state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);

  const isCrypto = method === 'Crypto';
  const cryptoRate = Number(settings.cryptoUsdRate) > 0 ? Number(settings.cryptoUsdRate) : 280;
  const presets = isCrypto
    ? CRYPTO_USD_PRESETS
    : BASE_PRESETS.filter((p) => p >= minLimit && p <= maxLimit).slice(0, 8);
  const limitText = isCrypto
    ? '$1~$1,000 USD'
    : `Rs ${minLimit.toLocaleString('en-PK')}~${maxLimit.toLocaleString('en-PK')}`;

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

  // Live WebSocket updates for this user's requests
  useEffect(() => {
    if (!incomingTx || incomingTx.userId !== user.id) return;
    setTransactions((prev) => {
      const idx = prev.findIndex((t) => t.id === incomingTx.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = incomingTx;
        return next;
      }
      return [incomingTx, ...prev];
    });
    setLastSubmittedTx((cur) => (cur && cur.id === incomingTx.id ? incomingTx : cur));
  }, [incomingTx, user.id]);

  const handleRefreshBalance = async () => {
    if (refreshingBalance) return;
    setRefreshingBalance(true);
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/auth/me');
      onBalanceUpdate(res.user.balance, res.user);
      await loadTransactions();
    } catch {
      // ignore transient error
    } finally {
      setTimeout(() => setRefreshingBalance(false), 350);
    }
  };

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
  };

  const activeAccount =
    method === 'EasyPaisa'
      ? {
          title: 'Easypaisa',
          subtitle: settings.easyPaisaName || '',
          number: settings.easyPaisaNumber || '',
          qrUrl: settings.easyPaisaQrUrl || '',
          accentClass: 'text-[#4ADE80]',
        }
      : method === 'JazzCash'
      ? {
          title: 'JazzCash',
          subtitle: settings.jazzCashName || '',
          number: settings.jazzCashNumber || '',
          qrUrl: settings.jazzCashQrUrl || '',
          accentClass: 'text-rose-400',
        }
      : method === 'SadaPay'
      ? {
          title: 'SadaPay',
          subtitle: settings.sadaPayName || '',
          number: settings.sadaPayNumber || '',
          qrUrl: settings.sadaPayQrUrl || '',
          accentClass: 'text-[#00D4A8]',
        }
      : method === 'NayaPay'
      ? {
          title: 'NayaPay',
          subtitle: settings.nayaPayName || '',
          number: settings.nayaPayNumber || '',
          qrUrl: settings.nayaPayQrUrl || '',
          accentClass: 'text-[#FF8A33]',
        }
      : method === 'Crypto'
      ? {
          title: `Crypto (${settings.cryptoNetwork || 'USDT TRC20'})`,
          subtitle: settings.cryptoNetwork || 'USDT TRC20',
          number: settings.cryptoWalletAddress || '',
          qrUrl: settings.cryptoQrUrl || '',
          accentClass: 'text-[#26A17B]',
        }
      : {
          title: 'QR Wallet',
          subtitle:
            settings.jazzCashName ||
            settings.easyPaisaName ||
            settings.sadaPayName ||
            settings.nayaPayName ||
            '',
          number:
            settings.jazzCashNumber ||
            settings.easyPaisaNumber ||
            settings.sadaPayNumber ||
            settings.nayaPayNumber ||
            '',
          qrUrl:
            settings.jazzCashQrUrl ||
            settings.easyPaisaQrUrl ||
            settings.sadaPayQrUrl ||
            settings.nayaPayQrUrl ||
            settings.bankQrUrl ||
            '',
          accentClass: 'text-sky-400',
        };

  const parsedAmount = Number(amount);
  const parsedPkrEquivalent = isCrypto ? Math.round(parsedAmount * cryptoRate * 100) / 100 : parsedAmount;
  const isAmountValid =
    amount.trim() !== '' &&
    Number.isFinite(parsedAmount) &&
    (isCrypto
      ? parsedAmount >= 1 && parsedAmount <= 1000
      : parsedAmount >= minLimit && parsedAmount <= maxLimit);

  const handleHeaderBack = () => {
    if (mode === 'deposit' && depositStep === 'pay') {
      setDepositStep('amount');
      setFeedback(null);
      return;
    }
    if (showMobileHistory) {
      setShowMobileHistory(false);
      return;
    }
    if (onBackToGame) onBackToGame();
  };

  const handleContinueToPayment = () => {
    setFeedback(null);
    if (!isAmountValid) {
      setFeedback({
        kind: 'err',
        text: isCrypto
          ? 'Crypto deposit limit is $1 to $1,000 USD.'
          : `Please enter an amount between Rs ${minLimit.toLocaleString('en-PK')} and Rs ${maxLimit.toLocaleString('en-PK')}.`,
      });
      return;
    }
    setDepositStep('pay');
  };

  const handleSubmitDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!isAmountValid) {
      setFeedback({
        kind: 'err',
        text: isCrypto
          ? 'Crypto deposit limit is $1 to $1,000 USD.'
          : `Amount must be between Rs ${minLimit.toLocaleString('en-PK')} and Rs ${maxLimit.toLocaleString('en-PK')}.`,
      });
      return;
    }
    if (!accountName.trim() || accountName.trim().length < 2) {
      setFeedback({ kind: 'err', text: isCrypto ? 'Enter your wallet label or name.' : 'Enter the account holder name you paid from.' });
      return;
    }
    if (isCrypto) {
      if (!accountNumber.trim() || accountNumber.replace(/[^a-zA-Z0-9]/g, '').length < 6) {
        setFeedback({ kind: 'err', text: 'Enter your sender crypto wallet address or Pay ID.' });
        return;
      }
    } else if (!accountNumber.trim() || accountNumber.replace(/\D/g, '').length < 8) {
      setFeedback({ kind: 'err', text: 'Enter a valid account / mobile number.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        transaction: WalletTransaction;
        balance: number;
        user?: PublicUser;
      }>('/api/wallet/deposit', {
        method: 'POST',
        body: JSON.stringify({
          amount: parsedPkrEquivalent,
          usdAmount: isCrypto ? parsedAmount : undefined,
          method,
          accountName: accountName.trim(),
          accountNumber: accountNumber.trim(),
          reference: reference.trim(),
        }),
      });
      onBalanceUpdate(res.balance, res.user);
      setTransactions((prev) => [
        res.transaction,
        ...prev.filter((t) => t.id !== res.transaction.id),
      ]);
      setLastSubmittedTx(res.transaction);
      setReference('');
      setDepositStep('done');
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Deposit submission failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const startAnotherDeposit = () => {
    setFeedback(null);
    setAmount('');
    setDepositStep('amount');
    setLastSubmittedTx(null);
  };

  const historyList = (
    <div className="rounded-2xl bg-[#1A1A1E] border border-[#2C2C32] p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-[#2C2C32]">
        <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-[#F5B942]" />
          Deposit &amp; Withdraw History
        </h2>
        <span className="text-xs font-mono text-neutral-400 tabular-nums">
          {transactions.length} records
        </span>
      </div>

      {loadingTx ? (
        <p className="text-xs text-neutral-400 py-8 text-center">Loading history...</p>
      ) : transactions.length === 0 ? (
        <p className="text-xs text-neutral-500 py-8 text-center">
          No deposit or withdrawal requests yet.
        </p>
      ) : (
        <div className="divide-y divide-[#28282E] max-h-[520px] overflow-y-auto pr-1">
          {transactions.map((tx) => (
            <div key={tx.id} className="py-3 flex items-start justify-between gap-3 text-sm">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="min-w-0">
                  <div className="font-semibold text-white flex items-center gap-1.5 text-xs sm:text-sm">
                    <span className="capitalize">{tx.type}</span>
                    <span aria-hidden="true" className="text-neutral-600">·</span>
                    <span className="text-xs text-neutral-300 font-normal truncate">
                      {tx.method}
                    </span>
                  </div>
                  <div className="text-xs text-neutral-400 mt-0.5 truncate">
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
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`font-mono font-bold text-xs sm:text-sm tabular-nums ${
                    tx.type === 'deposit' ? 'text-[#F5B942]' : 'text-rose-400'
                  }`}
                >
                  {tx.type === 'deposit' ? '+' : '−'}Rs {tx.amount.toLocaleString('en-PK')}
                </div>
                <div
                  className={`text-[11px] capitalize font-semibold mt-0.5 ${
                    tx.status === 'approved'
                      ? 'text-[#4ADE80]'
                      : tx.status === 'rejected'
                      ? 'text-rose-400'
                      : 'text-[#F5B942]'
                  }`}
                >
                  {tx.status === 'pending' ? 'Pending' : tx.status}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (mode === 'withdraw') {
    return (
      <WithdrawPanel
        user={user}
        settings={settings}
        transactions={transactions}
        loadingTx={loadingTx}
        refreshingBalance={refreshingBalance}
        onRefreshBalance={handleRefreshBalance}
        onBack={() => {
          if (initialMode === 'withdraw' && onBackToGame) {
            onBackToGame();
          } else {
            setMode('deposit');
            setFeedback(null);
          }
        }}
        onSwitchToDeposit={() => {
          setMode('deposit');
          setFeedback(null);
        }}
        onOpenSupport={onOpenSupport}
        onBalanceUpdate={onBalanceUpdate}
        onTransactionCreated={(tx) =>
          setTransactions((prev) => [tx, ...prev.filter((t) => t.id !== tx.id)])
        }
      />
    );
  }

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-[#121214] text-white">
      {/* Compact Dark Deposit Top Bar (matching reference layout) */}
      <div className="sticky top-12 z-20 h-12 bg-[#161619]/95 backdrop-blur border-b border-[#26262C] px-3 sm:px-5 flex items-center justify-between">
        <button
          type="button"
          onClick={handleHeaderBack}
          aria-label="Back"
          className="w-9 h-9 rounded-lg hover:bg-white/5 flex items-center justify-center text-neutral-200 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
          {mode === 'deposit' ? 'Deposit' : 'Withdraw'}
        </h1>

        <button
          type="button"
          onClick={() => setShowMobileHistory((v) => !v)}
          aria-label="Toggle History"
          title="Request History"
          className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
            showMobileHistory
              ? 'bg-[#F5B942]/20 text-[#F5B942]'
              : 'hover:bg-white/5 text-neutral-200'
          }`}
        >
          <History className="w-5 h-5" />
        </button>
      </div>

      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-5 items-start">
        {/* LEFT COLUMN: Deposit / Withdraw Flow */}
        <div className="space-y-4">
          {/* Balance Strip (Pakistan flag + gold balance + refresh icon) */}
          <div className="flex items-center gap-2.5">
            <span className="text-sm text-neutral-300 font-medium">Balance</span>
            <div className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-[#1C1C20] border border-[#2C2C32]">
              <PakistanFlagIcon />
              <span className="font-mono text-sm font-bold text-[#F5B942] tabular-nums">
                {user.balance.toLocaleString('en-PK', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              <button
                type="button"
                onClick={handleRefreshBalance}
                aria-label="Refresh balance"
                title="Refresh balance"
                className="w-5 h-5 rounded-full bg-[#2A2A31] hover:bg-[#383842] flex items-center justify-center text-neutral-200 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3 h-3 ${refreshingBalance ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>

          {/* Mobile History Drawer when tapped */}
          {showMobileHistory && <div className="lg:hidden">{historyList}</div>}

          {/* Underline Mode Tabs (matching "Online deposit" tab style) */}
          <div className="flex items-center gap-6 border-b border-[#27272D]">
            <button
              type="button"
              onClick={() => {
                setMode('deposit');
                setFeedback(null);
              }}
              className="pb-2.5 inline-flex items-center gap-2 text-sm font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 text-white border-white"
            >
              <Smartphone className="w-4 h-4 text-[#F5B942]" />
              Online deposit
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('withdraw');
                setFeedback(null);
              }}
              className="pb-2.5 inline-flex items-center gap-2 text-sm font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 text-neutral-400 border-transparent hover:text-neutral-200"
            >
              <ArrowUpRight className="w-4 h-4 text-[#F5B942]" />
              Withdraw
            </button>
          </div>

          {/* ===================================================== */}
          {/* ONLINE DEPOSIT: STEP 1 (Screenshot-Inspired Selector)  */}
          {/* ===================================================== */}
          {mode === 'deposit' && depositStep === 'amount' && (
            <div className="space-y-4">
              {/* Payment Method Grid (QR Wallet, JazzCash, Easypaisa, SadaPay, NayaPay) */}
              <div className="space-y-2.5">
                <h2 className="text-sm font-bold text-white">Payment method</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {DEPOSIT_METHODS.map((m) => {
                    const active = method === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMethod(m.id);
                          setFeedback(null);
                        }}
                        className={`min-h-[54px] px-2.5 py-2 rounded-lg border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#212126] border-white text-white'
                            : 'bg-[#1A1A1E] border-[#2E2E35] text-neutral-200 hover:border-neutral-500'
                        }`}
                      >
                        <MethodBadge id={m.id} />
                        <span className="text-sm font-semibold truncate">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Horizontal Channel Sub-Cards */}
              <div className="grid grid-cols-2 gap-2">
                {CHANNELS.map((ch) => {
                  const active = channel === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setChannel(ch.id)}
                      className={`min-h-[58px] px-2 py-2 rounded-lg border text-center flex flex-col items-center justify-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#212126] border-white text-white'
                          : 'bg-[#1A1A1E] border-[#2E2E35] text-neutral-300 hover:border-neutral-500'
                      }`}
                    >
                      <span className="text-xs font-bold truncate max-w-full">
                        {ch.label}
                      </span>
                      <span className="text-[10px] font-mono text-neutral-400 mt-0.5 truncate max-w-full tabular-nums">
                        {limitText}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Deposit Amount Header + Gold Notice Box */}
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label
                    htmlFor="deposit-amount-input"
                    className="text-sm font-bold text-white whitespace-nowrap shrink-0"
                  >
                    Deposit amount
                  </label>
                  <div className="flex-1 rounded-md border border-[#6E5622] bg-[#241E11] px-2.5 py-1.5 text-[11px] text-[#E6C775] leading-snug">
                    {isCrypto
                      ? `Crypto limit: $1 to $1,000 USD · Live rate $1 = Rs ${cryptoRate}`
                      : 'Send payment via QR or account number, then enter your sender details and TID.'}
                  </div>
                </div>

                {/* Amount Input Box (USD for Crypto, PKR for local wallets) */}
                <div
                  className={`h-13 rounded-lg border px-3.5 flex items-center gap-2.5 transition-colors ${
                    isAmountValid
                      ? 'bg-[#1B1F19] border-[#F5B942]'
                      : 'bg-[#22191A] border-[#7D3A3A]'
                  }`}
                >
                  <span className="text-sm font-bold text-white shrink-0">
                    {isCrypto ? '$' : 'Rs'}
                  </span>
                  <input
                    id="deposit-amount-input"
                    type="number"
                    inputMode="decimal"
                    step={isCrypto ? '0.01' : '1'}
                    min={isCrypto ? 1 : minLimit}
                    max={isCrypto ? 1000 : maxLimit}
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      setFeedback(null);
                    }}
                    placeholder={
                      isCrypto
                        ? 'Min $1 ~ Max $1,000 USD'
                        : `Min ${minLimit.toLocaleString('en-PK')}~Max ${maxLimit.toLocaleString('en-PK')}`
                    }
                    className="w-full bg-transparent font-mono text-base font-bold text-white placeholder:text-neutral-500 placeholder:font-normal focus:outline-none tabular-nums"
                  />
                  {isCrypto && isAmountValid && (
                    <span className="text-xs font-mono text-[#26A17B] font-bold whitespace-nowrap shrink-0">
                      ≈ Rs {parsedPkrEquivalent.toLocaleString('en-PK')}
                    </span>
                  )}
                </div>

                {/* 4x2 Quick Amount Grid */}
                <div className="grid grid-cols-4 gap-2 pt-0.5">
                  {presets.map((p) => {
                    const selected = Number(amount) === p && amount !== '';
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setAmount(String(p));
                          setFeedback(null);
                        }}
                        className={`min-h-[54px] rounded-lg border px-1 py-1.5 flex flex-col items-center justify-center transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#2B2415] border-[#F5B942] text-white'
                            : 'bg-[#1E1E22] border-[#2C2C33] text-white hover:border-neutral-500'
                        }`}
                      >
                        <span className="font-mono text-sm font-bold tabular-nums leading-tight">
                          {isCrypto ? `$${p}` : p.toLocaleString('en-PK')}
                        </span>
                        <span className="font-mono text-[10px] text-[#F5B942] mt-0.5 leading-tight">
                          {isCrypto ? 'USD' : 'PKR'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {feedback && (
                <div className="px-3.5 py-2.5 rounded-lg bg-[#E5092F]/15 border border-[#E5092F]/40 text-xs text-rose-200">
                  {feedback.text}
                </div>
              )}

              {/* Primary Bottom CTA */}
              <button
                type="button"
                onClick={handleContinueToPayment}
                className={`w-full h-12 rounded-lg font-display font-bold text-sm transition-colors cursor-pointer ${
                  isAmountValid
                    ? 'bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] hover:brightness-110 shadow-[0_6px_18px_rgba(245,185,66,0.25)]'
                    : 'bg-[#6D6D72] text-[#1B1B1E] hover:bg-[#7A7A80]'
                }`}
              >
                Deposit Now
              </button>
            </div>
          )}

          {/* ===================================================== */}
          {/* ONLINE DEPOSIT: STEP 2 (QR + Account + Screenshot)     */}
          {/* ===================================================== */}
          {mode === 'deposit' && depositStep === 'pay' && (
            <form onSubmit={handleSubmitDeposit} className="space-y-4">
              {/* Summary Strip */}
              <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MethodBadge id={method} />
                  <div className="min-w-0">
                    <div className="text-xs text-neutral-400 truncate">
                      {activeAccount.title} · {CHANNELS.find((c) => c.id === channel)?.label}
                    </div>
                    <div className="font-mono text-lg font-bold text-[#F5B942] tabular-nums">
                      {isCrypto
                        ? `$${parsedAmount.toFixed(2)} USD (≈ Rs ${parsedPkrEquivalent.toLocaleString('en-PK')})`
                        : `Rs ${parsedAmount.toLocaleString('en-PK')}`}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDepositStep('amount');
                    setFeedback(null);
                  }}
                  className="h-8 px-3 rounded-lg bg-[#28282F] hover:bg-[#34343D] text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  Change
                </button>
              </div>

              {/* Admin Receiving QR & Account Details */}
              <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 space-y-4">
                <div className="text-xs font-bold text-[#F5B942]">
                  {isCrypto
                    ? `Step 2: Send $${parsedAmount.toFixed(2)} USD to ${activeAccount.title}`
                    : `Step 2: Send Rs ${parsedAmount.toLocaleString('en-PK')} to ${activeAccount.title}`}
                </div>

                {activeAccount.qrUrl ? (
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          src: activeAccount.qrUrl!,
                          title: `${activeAccount.title} QR Code`,
                        })
                      }
                      className="relative bg-white p-2.5 rounded-xl shrink-0 cursor-pointer"
                      title="Tap to zoom QR code"
                    >
                      <img
                        src={activeAccount.qrUrl}
                        alt={`${activeAccount.title} QR Code`}
                        className="w-40 h-40 object-contain rounded-md"
                      />
                      <span className="absolute bottom-2 right-2 w-7 h-7 rounded-lg bg-black/75 text-white flex items-center justify-center">
                        <ZoomIn className="w-4 h-4" />
                      </span>
                    </button>
                    <div className="space-y-2 text-center sm:text-left w-full">
                      <div className="text-xs font-semibold text-white">
                        Scan QR code to pay Rs {parsedAmount.toLocaleString('en-PK')}
                      </div>
                      <p className="text-[11px] text-neutral-400">
                        Open your JazzCash, Easypaisa, or banking app to scan or save this QR code.
                      </p>
                      <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setLightbox({
                              src: activeAccount.qrUrl!,
                              title: `${activeAccount.title} QR Code`,
                            })
                          }
                          className="h-9 px-3 rounded-lg bg-[#28282F] hover:bg-[#34343D] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                          Zoom QR
                        </button>
                        <a
                          href={activeAccount.qrUrl}
                          download={`${method.toLowerCase().replace(/\s+/g, '-')}-qr.png`}
                          className="h-9 px-3 rounded-lg bg-[#28282F] hover:bg-[#34343D] text-xs font-semibold text-[#F5B942] inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Save QR
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg bg-[#121214] border border-[#2C2C32] px-3.5 py-3 flex items-center gap-2.5 text-xs text-neutral-400">
                    <QrCode className="w-5 h-5 text-neutral-500 shrink-0" />
                    <span>
                      QR code not uploaded by Admin yet — please pay using the account details below.
                    </span>
                  </div>
                )}

                {(activeAccount.subtitle || activeAccount.number) && (
                  <div className="pt-3 border-t border-[#2C2C32] space-y-2.5">
                    {activeAccount.subtitle && (
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] text-neutral-400">Account Name</div>
                          <div className="text-sm font-bold text-white">
                            {activeAccount.subtitle}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText('acc-name', activeAccount.subtitle)}
                          className="h-8 px-3 rounded-lg bg-[#28282F] hover:bg-[#34343D] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {copiedKey === 'acc-name' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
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

                    {activeAccount.number && (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] text-neutral-400">Account / IBAN Number</div>
                          <div className="font-mono text-base font-bold text-[#F5B942] truncate">
                            {activeAccount.number}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText('acc-num', activeAccount.number)}
                          className="h-8 px-3 rounded-lg bg-[#28282F] hover:bg-[#34343D] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {copiedKey === 'acc-num' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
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
                )}
              </div>

              {/* User Payment Proof Form */}
              <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                      {isCrypto ? 'Your Wallet Label / Name *' : 'Your Account Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      placeholder={isCrypto ? 'e.g. Binance Wallet' : 'e.g. Ali Hassan'}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#303038] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5B942]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                      {isCrypto ? 'Sender Wallet Address / Pay ID *' : 'Your Account Number *'}
                    </label>
                    <input
                      type={isCrypto ? 'text' : 'tel'}
                      required
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder={isCrypto ? 'T... / 0x... / Pay ID' : '03001234567'}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#303038] text-sm font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5B942]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                    {isCrypto ? 'TxID / Transaction Hash (optional)' : 'Transaction ID / TID (optional)'}
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder={isCrypto ? 'e.g. 8f2a...b9c1' : 'e.g. 0987654321'}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#303038] text-sm font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5B942]"
                  />
                </div>
              </div>

              {feedback && (
                <div
                  className={`px-3.5 py-2.5 rounded-lg text-xs ${
                    feedback.kind === 'ok'
                      ? 'bg-[#28B800]/15 border border-[#28B800]/40 text-lime-200'
                      : 'bg-[#E5092F]/15 border border-[#E5092F]/40 text-rose-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] hover:brightness-110 disabled:opacity-60 text-[#111214] font-display font-bold text-sm cursor-pointer transition-all"
              >
                {submitting
                  ? 'Submitting Request...'
                  : isCrypto
                  ? `Submit Deposit · $${parsedAmount.toFixed(2)} USD`
                  : `Submit Deposit Request · Rs ${parsedAmount.toLocaleString('en-PK')}`}
              </button>
            </form>
          )}

          {/* ===================================================== */}
          {/* ONLINE DEPOSIT: STEP 3 (Confirmation)                  */}
          {/* ===================================================== */}
          {mode === 'deposit' && depositStep === 'done' && lastSubmittedTx && (
            <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-5 space-y-5">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-[#F5B942]/15 border border-[#F5B942]/45 text-[#F5B942] mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h2 className="font-display text-xl font-bold text-white">
                  {lastSubmittedTx.status === 'approved'
                    ? 'Deposit Approved!'
                    : 'Deposit Request Submitted'}
                </h2>
                <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                  {lastSubmittedTx.status === 'approved'
                    ? `Rs ${lastSubmittedTx.amount.toLocaleString('en-PK')} has been added to your game balance.`
                    : 'Your payment details and TID have been sent to Admin. Balance updates automatically once accepted.'}
                </p>
              </div>

              <div className="rounded-lg bg-[#121214] border border-[#2C2C32] p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Amount</span>
                  <span className="font-mono font-bold text-[#F5B942]">
                    Rs {lastSubmittedTx.amount.toLocaleString('en-PK')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Method</span>
                  <span className="font-semibold text-white">{lastSubmittedTx.method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Sender</span>
                  <span className="text-white text-right">
                    {lastSubmittedTx.accountName} ·{' '}
                    <span className="font-mono">{lastSubmittedTx.accountNumber}</span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Reference</span>
                  <span className="font-mono text-neutral-200">{lastSubmittedTx.reference}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Status</span>
                  <span
                    className={`font-bold capitalize ${
                      lastSubmittedTx.status === 'approved'
                        ? 'text-[#4ADE80]'
                        : lastSubmittedTx.status === 'rejected'
                        ? 'text-rose-400'
                        : 'text-[#F5B942]'
                    }`}
                  >
                    {lastSubmittedTx.status === 'pending'
                      ? 'Waiting for Admin'
                      : lastSubmittedTx.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {onBackToGame && (
                  <button
                    type="button"
                    onClick={onBackToGame}
                    className="h-11 rounded-lg bg-[#E5092F] hover:bg-[#C8082A] text-white font-display font-bold text-sm cursor-pointer"
                  >
                    Back to Game
                  </button>
                )}
                <button
                  type="button"
                  onClick={startAnotherDeposit}
                  className="h-11 rounded-lg bg-[#28282F] hover:bg-[#34343D] text-white font-semibold text-sm cursor-pointer"
                >
                  New Deposit
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (Desktop always visible) */}
        <div className="hidden lg:block">{historyList}</div>
      </div>

      <ImageLightbox
        src={lightbox?.src || null}
        title={lightbox?.title}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
