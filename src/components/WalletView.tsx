import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Gift,
  Headphones,
  History,
  QrCode,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import {
  calculateFirstDepositBonus,
  FIRST_DEPOSIT_BONUS_TIERS,
  getPresetBonusAmount,
} from '../lib/bonuses';
import { PublicSettings, PublicUser, WalletTransaction } from '../types';
import { DepositCheckoutModal, DepositPaymentMethod } from './DepositCheckoutModal';
import { WithdrawPanel } from './WithdrawPanel';

interface WalletViewProps {
  user: PublicUser;
  settings: PublicSettings;
  initialMode?: 'deposit' | 'withdraw';
  incomingTx?: WalletTransaction | null;
  onBalanceUpdate: (newBalance: number, updatedUser?: PublicUser) => void;
  onBackToGame?: () => void;
  onOpenSupport?: () => void;
  onOpenInvite?: () => void;
}

type OnlineMethod = Exclude<DepositPaymentMethod, 'Crypto'>;
type DepositTab = 'online' | 'crypto';

const ONLINE_METHODS: {
  id: OnlineMethod;
  label: string;
  channelTitle: string;
  accentHex: string;
}[] = [
  { id: 'JazzCash', label: 'JazzCash', channelTitle: 'JazzCash QR', accentHex: '#F5B942' },
  { id: 'EasyPaisa', label: 'Easypaisa', channelTitle: 'Easypaisa QR', accentHex: '#00C86B' },
  { id: 'SadaPay', label: 'SadaPay', channelTitle: 'SadaPay QR', accentHex: '#00D4A8' },
  { id: 'NayaPay', label: 'NayaPay', channelTitle: 'NayaPay QR', accentHex: '#FF6B00' },
];

const PKR_PRESETS_BASE = [100, 150, 500, 1000, 3000, 5000, 10000, 25000, 30000, 50000, 100000];
const CRYPTO_USD_PRESETS = [1, 5, 10, 25, 50, 100, 500, 1000];

const TRENDING_COINS: {
  id: string;
  label: string;
  network: string;
  symbol: string;
  color: string;
  hot?: boolean;
}[] = [
  { id: 'USDT TRC20', label: 'USDT', network: 'TRC20', symbol: '₮', color: '#26A17B', hot: true },
  { id: 'USDT BEP20', label: 'USDT', network: 'BEP20', symbol: '₮', color: '#26A17B', hot: true },
  { id: 'USDT ERC20', label: 'USDT', network: 'ERC20', symbol: '₮', color: '#26A17B' },
  { id: 'BTC (Bitcoin)', label: 'BTC', network: 'Bitcoin', symbol: '₿', color: '#F7931A', hot: true },
  { id: 'ETH (Ethereum)', label: 'ETH', network: 'Ethereum', symbol: 'Ξ', color: '#627EEA' },
  { id: 'SOL (Solana)', label: 'SOL', network: 'Solana', symbol: '◎', color: '#9945FF', hot: true },
  { id: 'BNB (BSC)', label: 'BNB', network: 'BSC', symbol: 'B', color: '#F3BA2F' },
  { id: 'TON (Toncoin)', label: 'TON', network: 'Toncoin', symbol: '◆', color: '#0098EA' },
  { id: 'TRX (Tron)', label: 'TRX', network: 'Tron', symbol: 'T', color: '#EF0027' },
  { id: 'Binance Pay', label: 'Binance', network: 'Pay ID', symbol: 'P', color: '#F0B90B', hot: true },
];

function MethodLogoSquare({ id }: { id: DepositPaymentMethod }) {
  if (id === 'JazzCash') {
    return (
      <span className="w-8 h-8 rounded-lg bg-white text-[#D6001C] flex flex-col items-center justify-center shrink-0 font-display font-black leading-none shadow-sm">
        <span className="text-[11px] tracking-tight">JC</span>
        <span className="w-4 h-0.5 rounded-full bg-[#F5B942] mt-0.5" />
      </span>
    );
  }
  if (id === 'EasyPaisa') {
    return (
      <span className="w-8 h-8 rounded-lg bg-white text-[#00A859] flex flex-col items-center justify-center shrink-0 font-display font-black leading-none shadow-sm">
        <span className="text-base leading-none font-black">e</span>
      </span>
    );
  }
  if (id === 'SadaPay') {
    return (
      <span className="w-8 h-8 rounded-lg bg-[#00D4A8] text-[#052B23] flex flex-col items-center justify-center shrink-0 font-display font-black leading-none shadow-sm">
        <span className="text-[11px] tracking-tight">SP</span>
        <span className="w-4 h-0.5 rounded-full bg-[#FF6B6B] mt-0.5" />
      </span>
    );
  }
  if (id === 'NayaPay') {
    return (
      <span className="w-8 h-8 rounded-lg bg-[#FF6B00] text-white flex flex-col items-center justify-center shrink-0 font-display font-black leading-none shadow-sm">
        <span className="text-[11px] tracking-tight">NP</span>
        <span className="w-4 h-0.5 rounded-full bg-white mt-0.5" />
      </span>
    );
  }
  return (
    <span className="w-8 h-8 rounded-lg bg-[#26A17B] text-white flex flex-col items-center justify-center shrink-0 font-display font-black leading-none shadow-sm">
      <span className="text-sm leading-none">₮</span>
      <span className="text-[6px] font-mono tracking-wider mt-0.5">USDT</span>
    </span>
  );
}

export function WalletView({
  user,
  settings,
  initialMode = 'deposit',
  incomingTx,
  onBalanceUpdate,
  onBackToGame,
  onOpenSupport,
  onOpenInvite,
}: WalletViewProps) {
  const { minLimit, maxLimit } = settings;
  const [mode, setMode] = useState<'deposit' | 'withdraw'>(initialMode);
  const [depositTab, setDepositTab] = useState<DepositTab>('online');
  const [onlineMethod, setOnlineMethod] = useState<OnlineMethod>('EasyPaisa');
  const [selectedCoin, setSelectedCoin] = useState<string>(() =>
    settings.cryptoNetwork && TRENDING_COINS.some((c) => c.id === settings.cryptoNetwork)
      ? settings.cryptoNetwork
      : TRENDING_COINS[0].id
  );
  const [copiedCryptoAddr, setCopiedCryptoAddr] = useState(false);
  const [submittingCrypto, setSubmittingCrypto] = useState(false);
  const [amount, setAmount] = useState('');
  const [payerNumber, setPayerNumber] = useState('');
  const [cryptoTxId, setCryptoTxId] = useState('');
  const [promoOpen, setPromoOpen] = useState(false);
  const [showRecordsDrawer, setShowRecordsDrawer] = useState(false);
  const [refreshingBalance, setRefreshingBalance] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Checkout Modal State (exact 2-step flow from video)
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [submittedTx, setSubmittedTx] = useState<WalletTransaction | null>(null);
  const [confirmingOrder, setConfirmingOrder] = useState(false);
  const [checkingResult, setCheckingResult] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);

  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);

  const isCrypto = depositTab === 'crypto';
  const activeMethod: DepositPaymentMethod = isCrypto ? 'Crypto' : onlineMethod;
  const cryptoRate = Number(settings.cryptoUsdRate) > 0 ? Number(settings.cryptoUsdRate) : 280;

  const presets = useMemo(() => {
    if (isCrypto) return CRYPTO_USD_PRESETS;
    const filtered = PKR_PRESETS_BASE.filter((p) => p >= minLimit && p <= maxLimit);
    return filtered.length > 0 ? filtered.slice(0, 8) : [minLimit, maxLimit];
  }, [isCrypto, minLimit, maxLimit]);

  const activeAccount = useMemo(() => {
    if (activeMethod === 'JazzCash') {
      return {
        label: 'JazzCash',
        channelTitle: 'JazzCash QR',
        name: settings.jazzCashName || '',
        number: settings.jazzCashNumber || '',
        qrUrl: settings.jazzCashQrUrl || '',
      };
    }
    if (activeMethod === 'EasyPaisa') {
      return {
        label: 'Easypaisa',
        channelTitle: 'Easypaisa QR',
        name: settings.easyPaisaName || '',
        number: settings.easyPaisaNumber || '',
        qrUrl: settings.easyPaisaQrUrl || '',
      };
    }
    if (activeMethod === 'SadaPay') {
      return {
        label: 'SadaPay',
        channelTitle: 'SadaPay QR',
        name: settings.sadaPayName || '',
        number: settings.sadaPayNumber || '',
        qrUrl: settings.sadaPayQrUrl || '',
      };
    }
    if (activeMethod === 'NayaPay') {
      return {
        label: 'NayaPay',
        channelTitle: 'NayaPay QR',
        name: settings.nayaPayName || '',
        number: settings.nayaPayNumber || '',
        qrUrl: settings.nayaPayQrUrl || '',
      };
    }
    return {
      label: 'Crypto',
      channelTitle: selectedCoin,
      name: selectedCoin,
      number: settings.cryptoWalletAddress || '',
      qrUrl: '',
    };
  }, [activeMethod, selectedCoin, settings]);

  const loadTransactions = async () => {
    try {
      const res = await apiRequest<{ transactions: WalletTransaction[] }>(
        '/api/wallet/transactions'
      );
      setTransactions(res.transactions || []);
      return res.transactions || [];
    } catch {
      return [];
    } finally {
      setLoadingTx(false);
    }
  };

  useEffect(() => {
    void loadTransactions();
  }, []);

  // Live WebSocket updates for deposit status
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
    setSubmittedTx((cur) => (cur && cur.id === incomingTx.id ? incomingTx : cur));
  }, [incomingTx, user.id]);

  const handleRefreshBalance = async () => {
    if (refreshingBalance) return;
    setRefreshingBalance(true);
    try {
      const res = await apiRequest<{ user?: PublicUser }>('/api/auth/me');
      if (res?.user) onBalanceUpdate(res.user.balance, res.user);
      await loadTransactions();
    } catch {
      // ignore transient error
    } finally {
      setTimeout(() => setRefreshingBalance(false), 350);
    }
  };

  const parsedAmount = Number(amount);
  const parsedPkrEquivalent = isCrypto
    ? Math.round(parsedAmount * cryptoRate * 100) / 100
    : parsedAmount;

  const hasAmountInput = amount.trim() !== '';
  const isAmountValid =
    hasAmountInput &&
    Number.isFinite(parsedAmount) &&
    (isCrypto
      ? parsedAmount >= 1 && parsedAmount <= 1000
      : parsedAmount >= minLimit && parsedAmount <= maxLimit);

  const isAmountOutOfRange = hasAmountInput && !isAmountValid;

  const cleanPayer = payerNumber.trim();
  const isPayerValid = isCrypto
    ? cleanPayer.replace(/[^a-zA-Z0-9]/g, '').length >= 6
    : cleanPayer.replace(/\D/g, '').length >= 10 && cleanPayer.replace(/\D/g, '').length <= 13;

  const canDepositNow = isAmountValid && isPayerValid;

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setPayerNumber(text.trim());
        setFeedback(null);
      }
    } catch {
      setFeedback({
        kind: 'err',
        text: 'Clipboard access blocked — please type or paste manually.',
      });
    }
  };

  const handleCopyCryptoAddress = async () => {
    const addr = (settings.cryptoWalletAddress || '').trim();
    if (!addr) return;
    try {
      await navigator.clipboard.writeText(addr);
      setCopiedCryptoAddr(true);
      setTimeout(() => setCopiedCryptoAddr(false), 2000);
    } catch {
      setFeedback({
        kind: 'err',
        text: 'Clipboard blocked — please copy the wallet address manually.',
      });
    }
  };

  const handlePasteTxId = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setCryptoTxId(text.trim());
        setFeedback(null);
      }
    } catch {
      setFeedback({
        kind: 'err',
        text: 'Clipboard access blocked — please paste TxID manually.',
      });
    }
  };

  const handleDirectCryptoDeposit = async () => {
    if (submittingCrypto) return;
    setSubmittingCrypto(true);
    setFeedback(null);
    try {
      const refText = cryptoTxId.trim()
        ? `${selectedCoin} · $${parsedAmount} · ${cryptoTxId.trim()}`
        : `${selectedCoin} · $${parsedAmount} · Address Deposit`;
      const res = await apiRequest<{
        transaction: WalletTransaction;
        balance: number;
        user?: PublicUser;
      }>('/api/wallet/deposit', {
        method: 'POST',
        body: JSON.stringify({
          amount: parsedPkrEquivalent,
          usdAmount: parsedAmount,
          method: 'Crypto',
          channel: selectedCoin,
          accountName: (user.name || selectedCoin).trim(),
          accountNumber: cleanPayer,
          reference: refText,
        }),
      });
      onBalanceUpdate(res.balance, res.user);
      setTransactions((prev) => [
        res.transaction,
        ...prev.filter((t) => t.id !== res.transaction.id),
      ]);
      setAmount('');
      setCryptoTxId('');
      setFeedback({
        kind: 'ok',
        text: `${selectedCoin} deposit request ($${parsedAmount}) submitted! Status will update to Successful once verified.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not submit crypto deposit request.',
      });
    } finally {
      setSubmittingCrypto(false);
    }
  };

  const handleOpenCheckout = () => {
    setFeedback(null);
    if (!isAmountValid) {
      setFeedback({
        kind: 'err',
        text: isCrypto
          ? 'Limit $1–$1,000 USD.'
          : `Limit Rs ${minLimit.toLocaleString('en-PK')}–${maxLimit.toLocaleString('en-PK')}.`,
      });
      return;
    }
    if (!isPayerValid) {
      setFeedback({
        kind: 'err',
        text: isCrypto
          ? 'Enter your valid crypto wallet address or Pay ID.'
          : 'Enter your 11-digit mobile wallet number (e.g. 03001234567).',
      });
      return;
    }
    if (isCrypto) {
      void handleDirectCryptoDeposit();
      return;
    }
    const generated = `210${Date.now().toString().slice(-12)}${Math.floor(10 + Math.random() * 89)}`;
    setOrderNumber(generated);
    setSubmittedTx(null);
    setCheckMessage(null);
    setCheckoutOpen(true);
  };

  const handleConfirmAccount = async (confirmedPayer: string) => {
    if (confirmingOrder || submittedTx) return;
    setConfirmingOrder(true);
    setCheckMessage(null);
    try {
      setPayerNumber(confirmedPayer);
      const res = await apiRequest<{
        transaction: WalletTransaction;
        balance: number;
        user?: PublicUser;
      }>('/api/wallet/deposit', {
        method: 'POST',
        body: JSON.stringify({
          amount: parsedPkrEquivalent,
          usdAmount: isCrypto ? parsedAmount : undefined,
          method: activeMethod,
          channel: activeAccount.channelTitle,
          accountName: (user.name || activeAccount.label).trim(),
          accountNumber: confirmedPayer,
          reference: isCrypto
            ? cryptoTxId.trim() || `${activeAccount.channelTitle} · #${orderNumber.slice(-6)}`
            : `${activeAccount.channelTitle} · #${orderNumber.slice(-6)}`,
        }),
      });
      onBalanceUpdate(res.balance, res.user);
      setSubmittedTx(res.transaction);
      setTransactions((prev) => [
        res.transaction,
        ...prev.filter((t) => t.id !== res.transaction.id),
      ]);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not create deposit order.',
      });
      setCheckoutOpen(false);
    } finally {
      setConfirmingOrder(false);
    }
  };

  const handleCheckResult = async () => {
    if (checkingResult) return;
    setCheckingResult(true);
    setCheckMessage(null);
    try {
      const [meRes, latestTxs] = await Promise.all([
        apiRequest<{ user?: PublicUser }>('/api/auth/me').catch(() => null),
        loadTransactions(),
      ]);
      if (meRes?.user) {
        onBalanceUpdate(meRes.user.balance, meRes.user);
      }
      if (submittedTx) {
        const updated = latestTxs.find((t) => t.id === submittedTx.id);
        if (updated) {
          setSubmittedTx(updated);
          if (updated.status === 'pending') {
            setCheckMessage(
              'Order received! Waiting for Admin verification — balance updates live once marked Successful.'
            );
          }
        }
      }
    } finally {
      setCheckingResult(false);
    }
  };

  const handleDoneCheckout = () => {
    setCheckoutOpen(false);
    setSubmittedTx(null);
    setCheckMessage(null);
    setAmount('');
    setCryptoTxId('');
    void loadTransactions();
  };

  const depositRecords = transactions.filter((t) => t.type === 'deposit');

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
    <div className="min-h-screen bg-[#0D0D10] text-white pb-28">
      {/* Top Header */}
      <div className="sticky top-0 z-20 bg-[#141418]/95 backdrop-blur border-b border-white/[0.07]">
        <div className="max-w-lg mx-auto h-13 px-3 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => (onBackToGame ? onBackToGame() : undefined)}
              aria-label="Back"
              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="font-display text-base font-bold text-white truncate">Deposit</h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMode('withdraw');
                setFeedback(null);
              }}
              className="h-8 px-2.5 rounded-full bg-[#22232A] border border-white/10 hover:border-[#F5B942]/50 text-[11px] font-bold text-neutral-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowUpRight className="w-3.5 h-3.5 text-[#F5B942]" />
              Withdraw
            </button>
            {onOpenSupport && (
              <button
                type="button"
                onClick={onOpenSupport}
                aria-label="Support"
                className="w-8 h-8 rounded-full bg-[#22232A] border border-white/10 hover:border-white/25 flex items-center justify-center text-neutral-200 cursor-pointer"
              >
                <Headphones className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRecordsDrawer(true)}
              aria-label="Deposit Records"
              className="relative w-8 h-8 rounded-full bg-[#22232A] border border-white/10 hover:border-white/25 flex items-center justify-center text-neutral-200 cursor-pointer"
            >
              <History className="w-4 h-4" />
              {depositRecords.some((t) => t.status === 'pending') && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#FF8C1A] border-2 border-[#141418]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-lg mx-auto px-3 sm:px-4 pt-3.5 space-y-4">
        {/* Live Balance Row */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-neutral-400">Balance</span>
            <span className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-[#4ADE80]" />
            </span>
            <span className="font-mono text-lg font-black text-[#F5B942] tabular-nums">
              {user.balance.toLocaleString('en-PK', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={handleRefreshBalance}
            aria-label="Refresh balance"
            className="w-8 h-8 rounded-full bg-[#1C1D22] border border-white/10 hover:border-[#F5B942]/50 flex items-center justify-center text-neutral-300 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingBalance ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Two Primary Tabs: Online deposit | Crypto */}
        <div className="grid grid-cols-2 border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              setDepositTab('online');
              setAmount('');
              setFeedback(null);
            }}
            className={`relative py-3 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              depositTab === 'online' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
            }`}
          >
            <span className="w-5 h-5 rounded-md bg-white/10 flex items-center justify-center">
              <QrCode className="w-3.5 h-3.5 text-[#F5B942]" />
            </span>
            <span>Online deposit</span>
            <span className="px-1.5 py-0.5 rounded bg-[#E56A00] text-[9px] font-black text-white leading-none">
              QR
            </span>
            {depositTab === 'online' && (
              <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-[#FF8C1A]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setDepositTab('crypto');
              setAmount('');
              setFeedback(null);
            }}
            className={`relative py-3 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              depositTab === 'crypto' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-[#26A17B] flex items-center justify-center text-[11px] font-black text-white">
              ₮
            </span>
            <span>Crypto</span>
            <span className="px-1.5 py-0.5 rounded bg-[#26A17B] text-[9px] font-black text-white leading-none">
              $1–1K
            </span>
            {depositTab === 'crypto' && (
              <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-[#26A17B]" />
            )}
          </button>
        </div>

        {/* Payment Method Section */}
        {depositTab === 'online' ? (
          <div className="space-y-3">
            <div className="text-xs font-bold text-neutral-300">Payment method</div>
            <div className="grid grid-cols-2 gap-2.5">
              {ONLINE_METHODS.map((m) => {
                const selected = onlineMethod === m.id;
                const hasQr =
                  m.id === 'JazzCash'
                    ? Boolean(settings.jazzCashQrUrl)
                    : m.id === 'EasyPaisa'
                    ? Boolean(settings.easyPaisaQrUrl)
                    : m.id === 'SadaPay'
                    ? Boolean(settings.sadaPayQrUrl)
                    : Boolean(settings.nayaPayQrUrl);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setOnlineMethod(m.id);
                      setFeedback(null);
                    }}
                    className={`relative h-14 px-3 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer text-left ${
                      selected
                        ? 'bg-[#1D1C19] border-white shadow-[0_0_0_1px_rgba(255,255,255,0.5)]'
                        : 'bg-[#18191D] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <MethodLogoSquare id={m.id} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{m.label}</div>
                      <div className="text-[10px] text-neutral-400 flex items-center gap-1">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            hasQr ? 'bg-[#4ADE80]' : 'bg-amber-400'
                          }`}
                        />
                        <span>QR Code</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* QR-ONLY Channel Box for Selected Wallet */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#1C1D22] border border-white px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-[#F5B942]" />
                    {activeAccount.channelTitle}
                  </div>
                  <div className="text-[11px] text-neutral-400 font-mono mt-0.5">
                    Rs {minLimit.toLocaleString('en-PK')}–{maxLimit.toLocaleString('en-PK')}
                  </div>
                </div>
                <span className="text-[10px] font-bold text-[#4ADE80]">
                  {activeAccount.qrUrl ? '● QR Live' : '● Ready'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-neutral-300">Trending coins</div>
              <span className="text-[10px] font-semibold text-emerald-300">
                Address Only · No QR
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {TRENDING_COINS.map((coin) => {
                const selected = selectedCoin === coin.id;
                return (
                  <button
                    key={coin.id}
                    type="button"
                    onClick={() => {
                      setSelectedCoin(coin.id);
                      setFeedback(null);
                    }}
                    className={`relative h-12 px-2.5 rounded-xl border flex items-center gap-2 transition-all cursor-pointer text-left ${
                      selected
                        ? 'bg-[#16221E] border-[#26A17B] shadow-[0_0_0_1px_rgba(38,161,123,0.45)]'
                        : 'bg-[#18191D] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-black shrink-0"
                      style={{ backgroundColor: coin.color }}
                    >
                      {coin.symbol}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate leading-tight flex items-center gap-1">
                        <span>{coin.label}</span>
                        {coin.hot && (
                          <span className="text-[8px] font-black px-1 py-0.5 rounded bg-[#F5B942]/20 text-[#F5B942] leading-none">
                            HOT
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-neutral-400 truncate leading-tight mt-0.5">
                        {coin.network}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Deposit Wallet Address Box (Address Only) */}
            <div className="rounded-xl bg-[#16221E] border border-[#26A17B]/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Wallet className="w-4 h-4 text-[#4ADE80] shrink-0" />
                  <span className="text-xs font-bold text-white truncate">
                    {selectedCoin} Deposit Address
                  </span>
                </div>
                <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                  $1 = Rs {cryptoRate}
                </span>
              </div>

              <div className="rounded-lg bg-[#0F1714] border border-white/10 p-2.5 flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-white break-all select-all min-w-0">
                  {settings.cryptoWalletAddress || 'Admin has not set wallet address yet.'}
                </span>
                {settings.cryptoWalletAddress && (
                  <button
                    type="button"
                    onClick={handleCopyCryptoAddress}
                    className="h-8 px-2.5 rounded-lg bg-[#26A17B] hover:bg-[#1f8a69] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedCryptoAddr ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                )}
              </div>

              <p className="text-[11px] text-neutral-300 leading-snug">
                Copy this address, send <strong className="text-white">{selectedCoin}</strong> ($1–$1,000 USD), then paste your sending address below.
              </p>
            </div>
          </div>
        )}

        {/* Deposit Amount Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-neutral-300">Deposit amount</span>
            <span className="font-mono text-[11px] text-neutral-400">
              {isCrypto
                ? 'Limit $1–$1,000 USD'
                : `Limit Rs ${minLimit.toLocaleString('en-PK')}–${maxLimit.toLocaleString('en-PK')}`}
            </span>
          </div>

          <div
            className={`h-12 rounded-xl bg-[#16171B] border px-3.5 flex items-center gap-2 transition-colors ${
              isAmountOutOfRange
                ? 'border-rose-500'
                : isAmountValid
                ? 'border-[#4ADE80]'
                : 'border-white/15 focus-within:border-[#F5B942]'
            }`}
          >
            <span className="font-bold text-sm text-neutral-300 shrink-0">
              {isCrypto ? '$' : 'Rs'}
            </span>
            <input
              type="number"
              min={isCrypto ? 1 : minLimit}
              max={isCrypto ? 1000 : maxLimit}
              step={isCrypto ? '0.01' : '1'}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setFeedback(null);
              }}
              placeholder={
                isCrypto
                  ? 'Min $1 – Max $1,000 USD'
                  : `Min ${minLimit.toLocaleString('en-PK')}–Max ${maxLimit.toLocaleString('en-PK')}`
              }
              className="flex-1 bg-transparent font-mono text-base font-bold text-white placeholder:text-neutral-500 placeholder:text-xs placeholder:font-sans focus:outline-none min-w-0"
            />
            {amount && (
              <button
                type="button"
                onClick={() => setAmount('')}
                aria-label="Clear amount"
                className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-neutral-300 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {isAmountOutOfRange && (
            <div className="text-[11px] font-semibold text-rose-400 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {isCrypto
                ? 'Limit $1–$1,000 USD'
                : `Limit Rs ${minLimit.toLocaleString('en-PK')}–${maxLimit.toLocaleString('en-PK')}`}
            </div>
          )}

          {isAmountValid && (
            <div className="space-y-1.5">
              <div className="text-xs text-neutral-300 font-medium">
                {isCrypto ? (
                  <>
                    You will receive ≈{' '}
                    <span className="font-mono font-bold text-[#4ADE80]">
                      {formatPKR(parsedPkrEquivalent, true)}
                    </span>{' '}
                    <span className="text-neutral-500">($1 = Rs {cryptoRate})</span>
                  </>
                ) : (
                  <>
                    Exact QR Deposit:{' '}
                    <span className="font-mono font-bold text-[#4ADE80]">
                      {formatPKR(parsedAmount)}
                    </span>{' '}
                    <span className="text-neutral-500">via {activeAccount.channelTitle}</span>
                  </>
                )}
              </div>

              {!user.firstDepositBonusClaimed && !user.hasDeposited && (() => {
                const bonusCalc = calculateFirstDepositBonus(parsedPkrEquivalent);
                if (bonusCalc.bonusAmount <= 0) return null;
                return (
                  <div className="rounded-xl bg-[#261E0D] border border-[#F5B942]/45 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <span className="text-amber-200 font-semibold flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-[#F5B942] shrink-0" />
                      First Deposit Bonus
                    </span>
                    <span className="font-mono font-bold text-[#4ADE80] shrink-0">
                      +Rs {bonusCalc.bonusAmount.toLocaleString('en-PK')} → {formatPKR(bonusCalc.totalCredit, true)}
                    </span>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* First Deposit Bonus Tiers Card (One-time only) */}
        {!user.firstDepositBonusClaimed && !user.hasDeposited ? (
          <div className="rounded-xl bg-[#181611] border border-[#F5B942]/35 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#F5B942] flex items-center gap-1.5">
                <Gift className="w-4 h-4 shrink-0" />
                First Deposit Bonus (One-Time Only)
              </span>
              <span className="text-[10px] font-bold text-amber-200">Up to Rs 1,800</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {FIRST_DEPOSIT_BONUS_TIERS.map((tier) => {
                const activeTier =
                  isAmountValid &&
                  calculateFirstDepositBonus(parsedPkrEquivalent).matchedMinAmount === tier.minAmount;
                return (
                  <div
                    key={tier.minAmount}
                    className={`rounded-lg px-1.5 py-1 text-center border ${
                      activeTier
                        ? 'bg-[#2E2510] border-[#F5B942] text-white'
                        : 'bg-[#121216] border-white/10 text-neutral-300'
                    }`}
                  >
                    <div className="font-mono text-[10px] font-bold text-[#F5B942] leading-tight">
                      {tier.label}
                    </div>
                    <div className="font-mono text-[9px] text-neutral-400 leading-tight">
                      {tier.minAmount.toLocaleString('en-PK')}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[10px] text-neutral-400 leading-snug">
              Sirf pehle Successful deposit par bonus milega (Rs 100 se Rs 25,000 tak). Uske baad deposits par koi bonus nahi hoga.
            </p>
          </div>
        ) : (
          <div className="rounded-xl bg-[#141519] border border-white/10 px-3 py-2 flex items-center gap-2 text-[11px] text-neutral-400">
            <Gift className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
            <span>First-time deposit bonus already used — next deposits carry no bonus.</span>
          </div>
        )}

        {/* Quick Amount Grid */}
        <div className="grid grid-cols-4 gap-x-2 gap-y-3 pt-1">
          {presets.map((preset) => {
            const active = parsedAmount === preset;
            const eligibleForBonus = !user.firstDepositBonusClaimed && !user.hasDeposited;
            const pkrValue = isCrypto ? preset * cryptoRate : preset;
            const bonusAmt = eligibleForBonus
              ? isCrypto
                ? calculateFirstDepositBonus(pkrValue).bonusAmount
                : getPresetBonusAmount(preset)
              : null;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setAmount(String(preset));
                  setFeedback(null);
                }}
                className={`relative h-13 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                  active
                    ? 'bg-[#26231A] border-[#F5B942] text-[#F5B942]'
                    : 'bg-[#18191D] border-white/10 hover:border-white/25 text-white'
                }`}
              >
                {bonusAmt && bonusAmt > 0 ? (
                  <span className="absolute -top-2 right-1 px-1.5 py-0.5 rounded-md bg-[#E5092F] text-[9px] font-black font-mono text-white leading-none shadow-sm whitespace-nowrap">
                    +{bonusAmt.toLocaleString('en-PK')}
                  </span>
                ) : null}
                <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums">
                  {isCrypto ? `$${preset}` : preset.toLocaleString('en-PK')}
                </span>
                <span className="text-[9px] text-neutral-400 font-semibold leading-none mt-0.5">
                  {isCrypto ? 'USD' : 'QR'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Share Friend Shortcut */}
        {onOpenInvite && (
          <button
            type="button"
            onClick={onOpenInvite}
            className="w-full rounded-xl bg-gradient-to-r from-[#1A2218] to-[#171C22] border border-[#4ADE80]/30 hover:border-[#4ADE80]/60 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#4ADE80]/15 flex items-center justify-center text-[#4ADE80] shrink-0">
                <UserPlus className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  Share Friend · Earn Rs 600+ Bonus
                </div>
                <div className="text-[10px] text-neutral-400 truncate">
                  Level-up bonus on friend&apos;s first link signup deposit (min Rs 600)
                </div>
              </div>
            </div>
            <span className="text-[11px] font-bold text-[#4ADE80] shrink-0">Invite →</span>
          </button>
        )}

        {/* QR Deposit Guide Accordion (Online QR Only — Timer shown on checkout page) */}
        {!isCrypto && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setPromoOpen((v) => !v)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#18191D] border border-white/10 flex items-center justify-between text-xs font-semibold text-neutral-200 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#4ADE80]" />
                {activeAccount.channelTitle} — Scan &amp; Pay Only
              </span>
              {promoOpen ? (
                <ChevronUp className="w-4 h-4 text-neutral-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-neutral-400" />
              )}
            </button>

            {promoOpen && (
              <div className="rounded-xl bg-[#14151A] border border-white/10 p-3.5 text-xs text-neutral-300 space-y-1.5 leading-relaxed">
                <p>1. Enter amount and your {activeAccount.label} number below.</p>
                <p>2. Tap <strong>Deposit Now</strong> to open the live QR payment screen.</p>
                <p>3. Save the QR code, scan inside your {activeAccount.label} app, and pay the exact amount.</p>
                <p>4. Tap <strong>Check payment result</strong> — once Admin marks it Successful, your balance updates live.</p>
              </div>
            )}
          </div>
        )}

        {/* Payer Mobile / Crypto Address Input */}
        <div className="space-y-2 pt-1">
          <div className="text-xs text-center text-neutral-400 font-medium">
            Enter payer info for proper crediting
          </div>
          <label className="block text-xs font-bold text-neutral-200">
            <span className="text-rose-400">*</span>{' '}
            {isCrypto ? 'Your wallet address / Pay ID' : "Payer's mobile wallet number"}
          </label>
          <div className="h-12 rounded-xl bg-[#16171B] border border-white/15 focus-within:border-[#F5B942] px-3 flex items-center gap-2">
            <input
              type="text"
              value={payerNumber}
              onChange={(e) => {
                setPayerNumber(e.target.value);
                setFeedback(null);
              }}
              placeholder={
                isCrypto ? 'T... / 0x... / Binance Pay ID' : '11-digit wallet number (03XXXXXXXXX)'
              }
              className="flex-1 bg-transparent font-mono text-sm text-white placeholder:text-neutral-500 placeholder:font-sans placeholder:text-xs focus:outline-none min-w-0"
            />
            <button
              type="button"
              onClick={handlePaste}
              className="h-8 px-2.5 rounded-lg bg-[#25262E] hover:bg-[#32343F] text-[11px] font-bold text-neutral-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-[#F5B942]" />
              Paste
            </button>
          </div>

          {isCrypto && (
            <div className="space-y-1 pt-1">
              <label className="block text-[11px] font-semibold text-neutral-400">
                Transaction Hash / TxID (optional)
              </label>
              <div className="h-10 rounded-xl bg-[#16171B] border border-white/10 focus-within:border-[#26A17B] px-3 flex items-center gap-2">
                <input
                  type="text"
                  value={cryptoTxId}
                  onChange={(e) => setCryptoTxId(e.target.value)}
                  placeholder="Paste TxID after sending"
                  className="flex-1 bg-transparent font-mono text-xs text-white placeholder:text-neutral-500 focus:outline-none min-w-0"
                />
                <button
                  type="button"
                  onClick={handlePasteTxId}
                  className="h-7 px-2 rounded-lg bg-[#25262E] hover:bg-[#32343F] text-[10px] font-bold text-neutral-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ClipboardPaste className="w-3 h-3 text-[#4ADE80]" />
                  Paste
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Inline Feedback */}
        {feedback && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border ${
              feedback.kind === 'err'
                ? 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* 24/7 Online & Processing Time Notice */}
        <div className="rounded-xl bg-[#15161B] border border-white/10 px-3.5 py-3 text-center space-y-1">
          <div className="text-xs font-bold text-white">24/7 online</div>
          <div className="text-[11px] font-mono text-white">
            1m · 24h · 72h · 7 week
          </div>
          <p className="text-[11px] text-white leading-relaxed pt-0.5">
            We will complete your deposit and withdrawal and send them to you shortly.
          </p>
        </div>
      </div>

      {/* Sticky Bottom Deposit Now Button */}
      <div className="fixed bottom-0 left-0 right-0 z-20 bg-[#141418]/95 backdrop-blur border-t border-white/10 px-3 sm:px-4 py-3">
        <div className="max-w-lg mx-auto">
          <button
            type="button"
            disabled={submittingCrypto}
            onClick={handleOpenCheckout}
            className={`w-full h-12 rounded-xl font-display font-extrabold text-sm transition-all cursor-pointer disabled:opacity-60 ${
              canDepositNow
                ? 'bg-gradient-to-r from-[#FF8C1A] to-[#F5B942] hover:brightness-110 text-[#111214] shadow-[0_6px_22px_rgba(245,185,66,0.3)]'
                : 'bg-[#2C2D34] text-neutral-400 hover:bg-[#34363E]'
            }`}
          >
            {submittingCrypto ? 'Submitting...' : 'Deposit Now'}
          </button>
        </div>
      </div>

      {/* Deposit Records Drawer */}
      {showRecordsDrawer && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[82vh] bg-[#16171C] border border-white/10 rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#F5B942]" />
                Deposit Records ({depositRecords.length})
              </div>
              <button
                type="button"
                onClick={() => setShowRecordsDrawer(false)}
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {loadingTx ? (
                <p className="text-xs text-neutral-400 text-center py-8">Loading records...</p>
              ) : depositRecords.length === 0 ? (
                <p className="text-xs text-neutral-400 text-center py-8">No deposit requests yet.</p>
              ) : (
                depositRecords.map((tx) => (
                  <div
                    key={tx.id}
                    className="rounded-xl bg-[#1D1E25] border border-white/10 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {tx.method} · {formatPKR(tx.amount)}
                      </div>
                      {tx.bonusAmount && tx.bonusAmount > 0 && tx.method !== 'First Deposit Bonus' && tx.method !== 'Invite Bonus' && (
                        <div className="text-[10px] font-bold text-[#4ADE80] mt-0.5">
                          +{formatPKR(tx.bonusAmount)} First Deposit Bonus
                        </div>
                      )}
                      <div className="text-[11px] font-mono text-neutral-400 truncate mt-0.5">
                        {tx.reference || tx.accountNumber}
                      </div>
                      <div className="text-[10px] text-neutral-500 mt-0.5">
                        {new Date(tx.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                        tx.status === 'approved'
                          ? 'bg-emerald-500/15 text-[#4ADE80] border border-emerald-500/30'
                          : tx.status === 'rejected'
                          ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {tx.status === 'approved'
                        ? 'Successful'
                        : tx.status === 'rejected'
                        ? 'Failed'
                        : 'Pending'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Exact 2-Step QR Payment Checkout Modal */}
      <DepositCheckoutModal
        open={checkoutOpen}
        method={activeMethod}
        methodLabel={activeAccount.label}
        merchantName={activeAccount.name}
        merchantNumber={activeAccount.number}
        qrUrl={activeAccount.qrUrl}
        cryptoNetwork={settings.cryptoNetwork}
        amount={parsedAmount || 0}
        pkrAmount={parsedPkrEquivalent || 0}
        isCrypto={isCrypto}
        orderNumber={orderNumber}
        initialPayerNumber={payerNumber}
        submittedTx={submittedTx}
        confirming={confirmingOrder}
        checking={checkingResult}
        checkMessage={checkMessage}
        onClose={() => setCheckoutOpen(false)}
        onConfirmAccount={handleConfirmAccount}
        onCheckResult={handleCheckResult}
        onDone={handleDoneCheckout}
      />
    </div>
  );
}
