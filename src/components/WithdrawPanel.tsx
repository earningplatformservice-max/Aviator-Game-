import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardPaste,
  CreditCard,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import {
  PublicSettings,
  PublicUser,
  ReceivingAccount,
  ReceivingMethod,
  WalletTransaction,
} from '../types';

type WithdrawTab = 'request' | 'accounts' | 'records';
type WithdrawChannel = 'quick' | 'normal' | 'bank';

const PAKISTAN_BANKS = [
  'Meezan Bank',
  'HBL (Habib Bank Limited)',
  'UBL (United Bank Limited)',
  'MCB Bank',
  'Allied Bank (ABL)',
  'Bank Alfalah',
  'National Bank of Pakistan (NBP)',
  'The Bank of Punjab (BOP)',
  'Askari Bank',
  'Faysal Bank',
  'HabibMetro Bank',
  'Standard Chartered Pakistan',
  'JS Bank',
  'Soneri Bank',
  'BankIslami Pakistan',
  'MCB Islamic Bank',
  'Dubai Islamic Bank Pakistan',
  'Al Baraka Bank Pakistan',
  'The Bank of Khyber (BOK)',
  'Sindh Bank',
  'Bank Makramah (Summit Bank)',
  'Silkbank',
  'Samba Bank',
  'Zarai Taraqiati Bank (ZTBL)',
  'First Women Bank',
  'Citibank Pakistan',
  'ICBC Pakistan',
  'Bank of China Pakistan',
  'Deutsche Bank Pakistan',
  'Mashreq Bank Pakistan',
  'Raqami Islamic Digital Bank',
  'SadaPay',
  'NayaPay',
  'JazzCash (Mobilink Microfinance)',
  'Easypaisa (Telenor Microfinance)',
  'UPaisa (U Microfinance Bank)',
  'Khushhali Microfinance Bank',
  'FINCA Microfinance Bank',
  'HBL Microfinance Bank',
  'Apna Microfinance Bank',
  'NRSP Microfinance Bank',
  'LOLC Microfinance Bank',
  'Advans Pakistan Microfinance',
  'Other Bank',
];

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

function ReceivingBadge({ method }: { method: ReceivingMethod }) {
  if (method === 'JazzCash') {
    return (
      <span className="w-9 h-9 rounded-lg bg-white text-[#D6001C] flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
        <span className="text-[11px] tracking-tight">JC</span>
        <span className="w-5 h-1 rounded-full bg-[#F5B942] mt-0.5" />
      </span>
    );
  }
  if (method === 'EasyPaisa') {
    return (
      <span className="w-9 h-9 rounded-lg bg-white text-[#00A859] flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
        <span className="text-[11px] tracking-tight">EP</span>
        <span className="w-5 h-1 rounded-full bg-[#00A859] mt-0.5" />
      </span>
    );
  }
  if (method === 'SadaPay') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#00D4A8] text-[#052B23] flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
        <span className="text-[11px] tracking-tight">SP</span>
        <span className="w-5 h-1 rounded-full bg-[#FF6B6B] mt-0.5" />
      </span>
    );
  }
  if (method === 'NayaPay') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#FF6B00] text-white flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
        <span className="text-[11px] tracking-tight">NP</span>
        <span className="w-5 h-1 rounded-full bg-white mt-0.5" />
      </span>
    );
  }
  if (method === 'Crypto') {
    return (
      <span className="w-9 h-9 rounded-lg bg-[#26A17B] text-white flex flex-col items-center justify-center shrink-0 font-display font-black leading-none">
        <span className="text-[14px] leading-none">₮</span>
        <span className="text-[7px] tracking-wider font-mono mt-0.5">USDT</span>
      </span>
    );
  }
  return (
    <span className="w-9 h-9 rounded-lg bg-[#0A66E8] text-white flex items-center justify-center shrink-0">
      <Building2 className="w-5 h-5" />
    </span>
  );
}

const CRYPTO_NETWORKS = [
  'USDT TRC20',
  'USDT BEP20',
  'USDT ERC20',
  'BTC (Bitcoin)',
  'ETH (Ethereum)',
  'SOL (Solana)',
  'BNB (BSC)',
  'TON (Toncoin)',
  'TRX (Tron)',
  'Binance Pay',
];

interface WithdrawPanelProps {
  user: PublicUser;
  settings: PublicSettings;
  transactions: WalletTransaction[];
  loadingTx: boolean;
  refreshingBalance: boolean;
  onRefreshBalance: () => void;
  onBack: () => void;
  onSwitchToDeposit: () => void;
  onOpenSupport?: () => void;
  onBalanceUpdate: (newBalance: number, updatedUser?: PublicUser) => void;
  onTransactionCreated: (tx: WalletTransaction) => void;
}

export function WithdrawPanel({
  user,
  settings,
  transactions,
  loadingTx,
  refreshingBalance,
  onRefreshBalance,
  onBack,
  onSwitchToDeposit,
  onOpenSupport,
  onBalanceUpdate,
  onTransactionCreated,
}: WithdrawPanelProps) {
  const { minLimit, maxLimit } = settings;
  const [tab, setTab] = useState<WithdrawTab>('request');
  const [channel, setChannel] = useState<WithdrawChannel>('normal');

  const [accounts, setAccounts] = useState<ReceivingAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');

  const [amount, setAmount] = useState('');
  const [paymentPin, setPaymentPin] = useState('');
  const [showWithdrawPin, setShowWithdrawPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Modals
  const [showAccountPicker, setShowAccountPicker] = useState(false);
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [draftMethod, setDraftMethod] = useState<ReceivingMethod>('JazzCash');
  const [draftBank, setDraftBank] = useState(PAKISTAN_BANKS[0]);
  const [draftName, setDraftName] = useState(user.name || '');
  const [draftNumber, setDraftNumber] = useState('');
  const [draftDefault, setDraftDefault] = useState(true);
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountModalError, setAccountModalError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [showPinModal, setShowPinModal] = useState(false);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinModalError, setPinModalError] = useState('');

  const loadAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const res = await apiRequest<{ accounts: ReceivingAccount[] }>('/api/wallet/accounts');
      setAccounts(res.accounts);
      setSelectedAccountId((cur) => {
        if (cur && res.accounts.some((a) => a.id === cur)) return cur;
        const def = res.accounts.find((a) => a.isDefault) || res.accounts[0];
        return def ? def.id : '';
      });
    } catch {
      // keep existing
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const withdrawRecords = transactions.filter((t) => t.type === 'withdraw');
  const matchingAccounts =
    channel === 'bank' ? accounts.filter((a) => a.method === 'Bank Transfer') : accounts;

  const activeAccount =
    matchingAccounts.find((a) => a.id === selectedAccountId) ||
    matchingAccounts.find((a) => a.isDefault) ||
    matchingAccounts[0] ||
    null;

  const isCryptoSelected = activeAccount?.method === 'Crypto';
  const cryptoRate = Number(settings.cryptoUsdRate) > 0 ? Number(settings.cryptoUsdRate) : 280;
  const parsedAmount = Number(amount);
  const parsedPkrWithdraw = isCryptoSelected
    ? Math.round(parsedAmount * cryptoRate * 100) / 100
    : parsedAmount;
  const isAmountValid =
    amount.trim() !== '' &&
    Number.isFinite(parsedAmount) &&
    (isCryptoSelected
      ? parsedAmount >= 1 && parsedAmount <= 1000
      : parsedAmount >= minLimit && parsedAmount <= maxLimit);

  const canConfirmWithdraw =
    Boolean(activeAccount) &&
    user.hasDeposited &&
    isAmountValid &&
    parsedPkrWithdraw <= user.balance &&
    (!user.hasPaymentPin || /^\d{4,6}$/.test(paymentPin));

  const openAddAccount = (method: ReceivingMethod) => {
    setDraftMethod(method);
    setDraftBank(method === 'Crypto' ? CRYPTO_NETWORKS[0] : PAKISTAN_BANKS[0]);
    setDraftName(user.name || '');
    setDraftNumber('');
    setDraftDefault(accounts.length === 0);
    setAccountModalError('');
    setShowAccountPicker(false);
    setShowAddAccountModal(true);
  };

  const openPinDialog = () => {
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setPinModalError('');
    setShowPinModal(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountModalError('');
    setSavingAccount(true);
    try {
      const res = await apiRequest<{
        account: ReceivingAccount;
        accounts: ReceivingAccount[];
        user: PublicUser;
      }>('/api/wallet/accounts', {
        method: 'POST',
        body: JSON.stringify({
          method: draftMethod,
          bankName:
            draftMethod === 'Bank Transfer' || draftMethod === 'Crypto' ? draftBank : undefined,
          accountName: draftName.trim(),
          accountNumber: draftNumber.trim(),
          isDefault: draftDefault,
        }),
      });
      setAccounts(res.accounts);
      setSelectedAccountId(res.account.id);
      if (res?.user) onBalanceUpdate(res.user.balance, res.user);
      setShowAddAccountModal(false);
      setFeedback({
        kind: 'ok',
        text: `${res.account.method} receiving account saved.`,
      });
      if (res.account.method === 'Bank Transfer' && channel === 'bank') {
        setTab('request');
      } else if (tab === 'accounts' && accounts.length === 0) {
        setTab('request');
      }
    } catch (err) {
      setAccountModalError(err instanceof Error ? err.message : 'Could not save account.');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleSetDefault = async (accountId: string) => {
    try {
      const res = await apiRequest<{ accounts: ReceivingAccount[]; user: PublicUser }>(
        `/api/wallet/accounts/${accountId}/default`,
        { method: 'POST' }
      );
      setAccounts(res.accounts);
      setSelectedAccountId(accountId);
      if (res?.user) onBalanceUpdate(res.user.balance, res.user);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not update default account.',
      });
    }
  };

  const handleDeleteAccount = async (accountId: string) => {
    try {
      const res = await apiRequest<{ accounts: ReceivingAccount[]; user: PublicUser }>(
        `/api/wallet/accounts/${accountId}`,
        { method: 'DELETE' }
      );
      setAccounts(res.accounts);
      setConfirmDeleteId(null);
      setSelectedAccountId((cur) => {
        if (cur !== accountId && res.accounts.some((a) => a.id === cur)) return cur;
        const next = res.accounts.find((a) => a.isDefault) || res.accounts[0];
        return next ? next.id : '';
      });
      if (res?.user) onBalanceUpdate(res.user.balance, res.user);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not delete account.',
      });
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinModalError('');
    if (!/^\d{4,6}$/.test(newPinInput)) {
      setPinModalError('Payment password must be 4 to 6 digits.');
      return;
    }
    if (newPinInput !== confirmPinInput) {
      setPinModalError('New PIN and confirm PIN do not match.');
      return;
    }
    setSavingPin(true);
    try {
      const res = await apiRequest<{ ok: boolean; user: PublicUser }>('/api/wallet/pin', {
        method: 'POST',
        body: JSON.stringify({
          currentPin: currentPinInput.trim(),
          newPin: newPinInput.trim(),
        }),
      });
      if (res?.user) onBalanceUpdate(res.user.balance, res.user);
      setShowPinModal(false);
      setPaymentPin('');
      setFeedback({
        kind: 'ok',
        text: user.hasPaymentPin
          ? 'Payment password updated.'
          : 'Payment password enabled for withdrawals.',
      });
    } catch (err) {
      setPinModalError(err instanceof Error ? err.message : 'Could not save PIN.');
    } finally {
      setSavingPin(false);
    }
  };

  const handleSubmitWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!activeAccount) {
      setTab('accounts');
      return;
    }
    if (!user.hasDeposited || user.totalDeposited <= 0) {
      setFeedback({
        kind: 'err',
        text: 'Deposit at least once before withdrawing.',
      });
      return;
    }
    if (!isAmountValid) {
      setFeedback({
        kind: 'err',
        text: isCryptoSelected
          ? 'Crypto withdrawal limit is $1 to $1,000 USD.'
          : `Amount must be between Rs ${minLimit.toLocaleString('en-PK')} and Rs ${maxLimit.toLocaleString('en-PK')}.`,
      });
      return;
    }
    if (parsedPkrWithdraw > user.balance) {
      setFeedback({
        kind: 'err',
        text: 'Insufficient balance for this withdrawal.',
      });
      return;
    }
    if (user.hasPaymentPin && !/^\d{4,6}$/.test(paymentPin)) {
      setFeedback({
        kind: 'err',
        text: 'Enter your 4–6 digit payment password.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        transaction: WalletTransaction;
        balance: number;
        user?: PublicUser;
      }>('/api/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify({
          amount: parsedPkrWithdraw,
          usdAmount: isCryptoSelected ? parsedAmount : undefined,
          receivingAccountId: activeAccount.id,
          paymentPin: user.hasPaymentPin ? paymentPin.trim() : undefined,
        }),
      });
      onBalanceUpdate(res.balance, res.user);
      onTransactionCreated(res.transaction);
      setAmount('');
      setPaymentPin('');
      setFeedback({
        kind: 'ok',
        text: `Withdrawal request of ${formatPKR(parsedAmount)} sent to Admin.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Withdrawal failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccountRowClick = () => {
    if (matchingAccounts.length === 0) {
      openAddAccount(channel === 'bank' ? 'Bank Transfer' : 'JazzCash');
    } else {
      setShowAccountPicker(true);
    }
  };

  const countByMethod = (m: ReceivingMethod) => accounts.filter((a) => a.method === m).length;

  const recordsCard = (
    <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4">
      <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-[#2C2C32]">
        <h2 className="font-display text-sm sm:text-base font-bold text-white">
          Withdrawal records
        </h2>
        <span className="text-xs font-mono text-neutral-400 tabular-nums">
          {withdrawRecords.length} records
        </span>
      </div>

      {loadingTx ? (
        <p className="text-xs text-neutral-400 py-8 text-center">Loading records...</p>
      ) : withdrawRecords.length === 0 ? (
        <p className="text-xs text-neutral-500 py-8 text-center">
          No withdrawal requests yet.
        </p>
      ) : (
        <div className="divide-y divide-[#28282E] max-h-[520px] overflow-y-auto pr-1">
          {withdrawRecords.map((tx) => (
            <div key={tx.id} className="py-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-white truncate">
                  {tx.method}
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
              <div className="text-right shrink-0">
                <div className="font-mono text-xs sm:text-sm font-bold text-rose-400 tabular-nums">
                  −Rs {tx.amount.toLocaleString('en-PK')}
                </div>
                <div
                  className={`text-[11px] font-semibold mt-0.5 ${
                    tx.status === 'approved'
                      ? 'text-[#4ADE80]'
                      : tx.status === 'rejected'
                      ? 'text-rose-400'
                      : 'text-[#F5B942]'
                  }`}
                >
                  {tx.status === 'approved'
                    ? 'Successful'
                    : tx.status === 'rejected'
                    ? 'Failed'
                    : 'Pending'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-[#121214] text-white">
      {/* Top Bar matching reference screenshots: < | Request withdrawal | Receiving account | Records | Support */}
      <div className="sticky top-12 z-20 h-12 bg-[#161619]/95 backdrop-blur border-b border-[#26262C] px-2 sm:px-4 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-white/5 flex items-center justify-center text-neutral-200 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <nav className="flex-1 flex items-center gap-4 sm:gap-6 overflow-x-auto h-full px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(
            [
              { id: 'request', label: 'Request withdrawal' },
              { id: 'accounts', label: 'Receiving account' },
              { id: 'records', label: 'Records' },
            ] as { id: WithdrawTab; label: string }[]
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setFeedback(null);
                }}
                className={`h-full inline-flex items-center text-[13px] sm:text-sm font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-white border-white'
                    : 'text-neutral-400 border-transparent hover:text-neutral-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onOpenSupport || onSwitchToDeposit}
          aria-label={onOpenSupport ? 'Support' : 'Deposit'}
          title={onOpenSupport ? 'Live Support' : 'Open Deposit'}
          className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-white/5 flex items-center justify-center text-neutral-200 cursor-pointer shrink-0"
        >
          <Headphones className="w-5 h-5" />
        </button>
      </div>

      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-5 items-start">
        <div className="space-y-4">
          {/* Balance Strip (Pakistan flag + gold balance + refresh) */}
          <div className="flex items-center justify-between gap-3">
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
                  onClick={onRefreshBalance}
                  aria-label="Refresh balance"
                  className="w-5 h-5 rounded-full bg-[#2A2A31] hover:bg-[#383842] flex items-center justify-center text-neutral-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${refreshingBalance ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onSwitchToDeposit}
              className="text-xs font-semibold text-[#F5B942] hover:text-amber-300 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              Deposit
            </button>
          </div>

          {/* ===================================================== */}
          {/* TAB 1: REQUEST WITHDRAWAL (Screenshots 1 & 2)          */}
          {/* ===================================================== */}
          {tab === 'request' && (
            <div className="space-y-4">
              {/* 3 Horizontal Channel Buttons */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setChannel('quick');
                    setFeedback(null);
                  }}
                  className={`min-h-[48px] px-2 rounded-lg border flex items-center justify-center gap-1.5 text-xs sm:text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    channel === 'quick'
                      ? 'bg-[#212126] border-white text-white'
                      : 'bg-[#1A1A1E] border-[#2E2E35] text-neutral-300 hover:border-neutral-500'
                  }`}
                >
                  <Wallet className="w-4 h-4 text-[#3B82F6] shrink-0" />
                  <span className="truncate">Quick wallet</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setChannel('normal');
                    setFeedback(null);
                  }}
                  className={`min-h-[48px] px-2 rounded-lg border flex items-center justify-center text-xs sm:text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    channel === 'normal'
                      ? 'bg-[#212126] border-white text-white'
                      : 'bg-[#1A1A1E] border-[#2E2E35] text-neutral-300 hover:border-neutral-500'
                  }`}
                >
                  <span className="truncate">Normal withdrawal</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setChannel('bank');
                    setFeedback(null);
                  }}
                  className={`min-h-[48px] px-2 rounded-lg border flex items-center justify-center text-xs sm:text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    channel === 'bank'
                      ? 'bg-[#212126] border-white text-white'
                      : 'bg-[#1A1A1E] border-[#2E2E35] text-neutral-300 hover:border-neutral-500'
                  }`}
                >
                  <span className="truncate">Bank transfer</span>
                </button>
              </div>

              {/* Screenshot 1 Style: Quick Wallet Setup Cards */}
              {channel === 'quick' && (
                <div className="space-y-5 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2.5 text-center">
                      <div className="text-xs sm:text-sm text-neutral-200 font-medium">
                        {accounts.length > 0 ? 'Saved receiving account' : 'Already have an account'}
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('accounts')}
                        className="w-full h-11 rounded-lg bg-[#1A1A1E] border border-[#3E3E48] hover:border-white text-sm font-bold text-white cursor-pointer transition-colors"
                      >
                        {accounts.length > 0 ? `Manage (${accounts.length})` : 'Link Now'}
                      </button>
                    </div>

                    <div className="space-y-2.5 text-center">
                      <div className="text-xs sm:text-sm text-neutral-200 font-medium">
                        {user.hasPaymentPin ? 'Payment password active' : 'Set payment password first'}
                      </div>
                      <button
                        type="button"
                        onClick={openPinDialog}
                        className="w-full h-11 rounded-lg bg-white hover:bg-neutral-200 text-[#121214] text-sm font-bold cursor-pointer transition-colors"
                      >
                        {user.hasPaymentPin ? 'Update PIN' : 'Set PIN now'}
                      </button>
                    </div>
                  </div>

                  <p className="text-center text-xs text-neutral-400 leading-relaxed max-w-md mx-auto">
                    Link your JazzCash, Easypaisa, or Bank account and protect every payout with a
                    server-verified payment password. Limits:{' '}
                    <span className="text-[#F5B942] font-mono font-bold tabular-nums">
                      Rs {minLimit.toLocaleString('en-PK')}–{maxLimit.toLocaleString('en-PK')}
                    </span>
                  </p>

                  {activeAccount && (
                    <div className="rounded-xl bg-[#1A1A1E] border border-[#2E2E36] p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ReceivingBadge method={activeAccount.method} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {activeAccount.bankName || activeAccount.method} ·{' '}
                            {activeAccount.accountName}
                          </div>
                          <div className="font-mono text-xs text-[#F5B942] truncate">
                            {activeAccount.accountNumber}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setChannel('normal')}
                        className="h-9 px-3.5 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Withdraw
                      </button>
                    </div>
                  )}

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
                </div>
              )}

              {/* Screenshot 2 Style: Normal Withdrawal & Bank Transfer Form */}
              {(channel === 'normal' || channel === 'bank') && (
                <form onSubmit={handleSubmitWithdraw} className="space-y-4">
                  {/* Add / Select Withdrawal Account Row */}
                  <button
                    type="button"
                    onClick={handleAccountRowClick}
                    className="w-full min-h-[54px] px-3.5 py-2.5 rounded-lg bg-[#1A1A1E] border border-[#2E2E35] hover:border-neutral-400 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                  >
                    {activeAccount ? (
                      <div className="flex items-center gap-3 min-w-0">
                        <ReceivingBadge method={activeAccount.method} />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-white truncate">
                            {activeAccount.bankName || activeAccount.method} ·{' '}
                            {activeAccount.accountName}
                          </div>
                          <div className="font-mono text-xs text-[#F5B942] truncate">
                            {activeAccount.accountNumber}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 text-neutral-300">
                        <CreditCard className="w-5 h-5 text-white shrink-0" />
                        <span className="text-sm font-medium">
                          {loadingAccounts
                            ? 'Loading accounts...'
                            : channel === 'bank'
                            ? 'Add bank withdrawal account'
                            : 'Add withdrawal account'}
                        </span>
                      </div>
                    )}
                    <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0" />
                  </button>

                  {/* Withdrawal Amount Field */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="withdraw-amount-input"
                        className="text-sm font-bold text-white"
                      >
                        {isCryptoSelected ? 'Withdrawal Amount (USD)' : 'Withdrawal Amount'}
                      </label>
                      {activeAccount && (
                        isCryptoSelected ? (
                          user.balance >= cryptoRate && (
                            <button
                              type="button"
                              onClick={() => {
                                const maxUsd = Math.min(1000, Math.floor((user.balance / cryptoRate) * 100) / 100);
                                setAmount(String(maxUsd));
                                setFeedback(null);
                              }}
                              className="text-xs font-semibold text-[#26A17B] hover:text-emerald-300 cursor-pointer"
                            >
                              Max ${Math.min(1000, Math.floor((user.balance / cryptoRate) * 100) / 100).toFixed(2)}
                            </button>
                          )
                        ) : (
                          user.balance >= minLimit && (
                            <button
                              type="button"
                              onClick={() => {
                                const maxNow = Math.min(maxLimit, Math.floor(user.balance));
                                setAmount(String(maxNow));
                                setFeedback(null);
                              }}
                              className="text-xs font-semibold text-[#F5B942] hover:text-amber-300 cursor-pointer"
                            >
                              Max Rs {Math.min(maxLimit, Math.floor(user.balance)).toLocaleString('en-PK')}
                            </button>
                          )
                        )
                      )}
                    </div>

                    <div
                      className={`h-12 rounded-lg border px-3.5 flex items-center gap-2.5 transition-colors ${
                        !activeAccount
                          ? 'bg-[#1A1A1E] border-[#36363E]'
                          : isAmountValid
                          ? 'bg-[#1B1F19] border-[#F5B942]'
                          : 'bg-[#1A1A1E] border-[#4A4A54]'
                      }`}
                    >
                      <span className="text-sm font-bold text-white shrink-0">
                        {isCryptoSelected ? '$' : 'Rs'}
                      </span>
                      <input
                        id="withdraw-amount-input"
                        type="number"
                        inputMode="decimal"
                        step={isCryptoSelected ? '0.01' : '1'}
                        min={isCryptoSelected ? 1 : minLimit}
                        max={isCryptoSelected ? 1000 : maxLimit}
                        disabled={!activeAccount}
                        value={amount}
                        onChange={(e) => {
                          setAmount(e.target.value);
                          setFeedback(null);
                        }}
                        placeholder={
                          !activeAccount
                            ? 'Add a withdrawal account before withdrawing'
                            : isCryptoSelected
                            ? 'Min $1 ~ Max $1,000 USD'
                            : `Min ${minLimit.toLocaleString('en-PK')}~Max ${maxLimit.toLocaleString('en-PK')}`
                        }
                        className="w-full bg-transparent font-mono text-sm sm:text-base font-bold text-white placeholder:text-neutral-500 placeholder:font-normal focus:outline-none disabled:cursor-not-allowed tabular-nums"
                      />
                      {isCryptoSelected && isAmountValid && (
                        <span className="text-xs font-mono text-[#26A17B] font-bold whitespace-nowrap shrink-0">
                          ≈ Rs {parsedPkrWithdraw.toLocaleString('en-PK')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Optional Server-Verified Payment Password */}
                  {user.hasPaymentPin && activeAccount && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="withdraw-pin-input"
                        className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5 text-[#F5B942]" />
                        Payment Password (PIN)
                      </label>
                      <div className="h-11 rounded-lg bg-[#1A1A1E] border border-[#36363E] focus-within:border-[#F5B942] px-3.5 flex items-center gap-2">
                        <input
                          id="withdraw-pin-input"
                          type={showWithdrawPin ? 'text' : 'password'}
                          inputMode="numeric"
                          maxLength={6}
                          value={paymentPin}
                          onChange={(e) => setPaymentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="Enter 4–6 digit PIN"
                          className="w-full bg-transparent font-mono text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowWithdrawPin((v) => !v)}
                          aria-label={showWithdrawPin ? 'Hide PIN' : 'Show PIN'}
                          className="text-neutral-400 hover:text-white cursor-pointer"
                        >
                          {showWithdrawPin ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {!user.hasDeposited && (
                    <div className="px-3.5 py-2.5 rounded-lg bg-[#241E11] border border-[#6E5622] text-xs text-[#E6C775] flex items-center justify-between gap-2">
                      <span>Withdrawal unlocks after your first successful deposit.</span>
                      <button
                        type="button"
                        onClick={onSwitchToDeposit}
                        className="font-bold text-[#F5B942] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Deposit
                      </button>
                    </div>
                  )}

                  {feedback && (
                    <div
                      className={`px-3.5 py-2.5 rounded-lg text-xs flex items-center gap-2 ${
                        feedback.kind === 'ok'
                          ? 'bg-[#28B800]/15 border border-[#28B800]/40 text-lime-200'
                          : 'bg-[#E5092F]/15 border border-[#E5092F]/40 text-rose-200'
                      }`}
                    >
                      {feedback.kind === 'ok' && (
                        <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                      )}
                      <span>{feedback.text}</span>
                    </div>
                  )}

                  {/* Full-width Confirm Withdrawal CTA */}
                  <button
                    type="submit"
                    disabled={submitting || !canConfirmWithdraw}
                    className={`w-full h-12 rounded-lg font-display font-bold text-sm transition-colors ${
                      canConfirmWithdraw && !submitting
                        ? 'bg-gradient-to-r from-[#F5B942] to-[#E29B1A] hover:brightness-110 text-[#111214] cursor-pointer shadow-[0_6px_18px_rgba(245,185,66,0.22)]'
                        : 'bg-[#6D6D72] text-[#1A1A1D] cursor-not-allowed'
                    }`}
                  >
                    {submitting ? 'Submitting...' : 'Confirm withdrawal'}
                  </button>
                </form>
              )}

              {/* 24/7 Online & Processing Time Notice */}
              <div className="mt-4 rounded-xl bg-[#15161B] border border-white/10 px-3.5 py-3 text-center space-y-1">
                <div className="text-xs font-bold text-white">24/7 online</div>
                <div className="text-[11px] font-mono text-white">
                  1m · 24h · 72h · 7 week
                </div>
                <p className="text-[11px] text-white leading-relaxed pt-0.5">
                  We will complete your deposit and withdrawal and send them to you shortly.
                </p>
              </div>
            </div>
          )}

          {/* ===================================================== */}
          {/* TAB 2: RECEIVING ACCOUNT (Screenshot 3)                */}
          {/* ===================================================== */}
          {tab === 'accounts' && (
            <div className="space-y-4">
              {/* Count + Refresh bar */}
              <div className="rounded-lg bg-[#1A1A1E] border border-[#2C2C32] px-3.5 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-white">
                  <span>Receiving account</span>
                  <span className="font-mono text-xs text-neutral-400 tabular-nums">
                    ({accounts.length}/10)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={loadAccounts}
                  aria-label="Refresh accounts"
                  className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-neutral-300 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingAccounts ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {/* Vertical Add Method Rows (matching Screenshot 3) */}
              <div className="space-y-2.5">
                {(
                  [
                    { method: 'JazzCash', label: 'JazzCash' },
                    { method: 'EasyPaisa', label: 'Easypaisa' },
                    { method: 'SadaPay', label: 'SadaPay' },
                    { method: 'NayaPay', label: 'NayaPay' },
                    { method: 'Bank Transfer', label: 'Bank Transfer' },
                    { method: 'Crypto', label: 'Crypto ($1–$1,000 USD)' },
                  ] as { method: ReceivingMethod; label: string }[]
                ).map((row) => {
                  const count = countByMethod(row.method);
                  return (
                    <button
                      key={row.method}
                      type="button"
                      onClick={() => openAddAccount(row.method)}
                      className="w-full min-h-[58px] px-3.5 py-2.5 rounded-xl bg-[#1A1A1E] border border-[#2E2E35] hover:border-white flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ReceivingBadge method={row.method} />
                        <span className="text-sm font-semibold text-white truncate">
                          {row.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-300 shrink-0">
                        <span>{count > 0 ? `${count} saved · Add` : 'Add'}</span>
                        <ChevronRight className="w-4 h-4 text-neutral-400" />
                      </div>
                    </button>
                  );
                })}

                {/* Real Security Row: Payment Password */}
                <button
                  type="button"
                  onClick={openPinDialog}
                  className="w-full min-h-[58px] px-3.5 py-2.5 rounded-xl bg-[#1A1A1E] border border-[#2E2E35] hover:border-[#F5B942] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-lg bg-[#2A2416] text-[#F5B942] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        Payment Password (PIN)
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        {user.hasPaymentPin
                          ? 'Active — required on withdrawals'
                          : 'Optional extra lock for payouts'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0">
                    <span className={user.hasPaymentPin ? 'text-[#4ADE80]' : 'text-[#F5B942]'}>
                      {user.hasPaymentPin ? 'Change' : 'Set PIN'}
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </div>
                </button>
              </div>

              {/* Saved Accounts List */}
              {accounts.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <div className="text-xs font-semibold text-neutral-400">
                    Saved accounts
                  </div>
                  {accounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="rounded-xl bg-[#1A1A1E] border border-[#2E2E35] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <ReceivingBadge method={acc.method} />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white flex items-center gap-1.5 truncate">
                              <span>{acc.bankName || acc.method}</span>
                              {acc.isDefault && (
                                <span className="text-[11px] font-semibold text-[#F5B942]">
                                  · Default
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-neutral-300 truncate">
                              {acc.accountName}
                            </div>
                            <div className="font-mono text-xs text-[#F5B942] truncate">
                              {acc.accountNumber}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAccountId(acc.id);
                            setChannel(acc.method === 'Bank Transfer' ? 'bank' : 'normal');
                            setTab('request');
                          }}
                          className="h-8 px-3 rounded-lg bg-[#282830] hover:bg-[#34343E] text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Use
                        </button>
                      </div>

                      <div className="pt-2 border-t border-[#28282E] flex items-center justify-between gap-2 text-xs">
                        {!acc.isDefault ? (
                          <button
                            type="button"
                            onClick={() => handleSetDefault(acc.id)}
                            className="inline-flex items-center gap-1 text-neutral-300 hover:text-[#F5B942] cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                            Set default
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#4ADE80]">
                            <Check className="w-3.5 h-3.5" />
                            Primary payout account
                          </span>
                        )}

                        {confirmDeleteId === acc.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDeleteAccount(acc.id)}
                              className="text-rose-400 font-bold hover:text-rose-300 cursor-pointer"
                            >
                              Confirm delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-neutral-400 hover:text-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(acc.id)}
                            className="inline-flex items-center gap-1 text-neutral-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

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
            </div>
          )}

          {/* ===================================================== */}
          {/* TAB 3: WITHDRAWAL RECORDS                              */}
          {/* ===================================================== */}
          {tab === 'records' && recordsCard}
        </div>

        {/* Desktop Right Column */}
        <div className="hidden lg:block">{recordsCard}</div>
      </div>

      {/* Modal: Account Picker */}
      {showAccountPicker && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[#1A1A1E] border border-[#2E2E35] p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#28282E]">
              <h3 className="font-display text-base font-bold text-white">
                Select receiving account
              </h3>
              <button
                type="button"
                onClick={() => setShowAccountPicker(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {matchingAccounts.map((acc) => {
                const selected = activeAccount?.id === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setSelectedAccountId(acc.id);
                      setShowAccountPicker(false);
                    }}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer ${
                      selected
                        ? 'bg-[#24242A] border-[#F5B942]'
                        : 'bg-[#121214] border-[#2C2C32] hover:border-neutral-500'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ReceivingBadge method={acc.method} />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {acc.bankName || acc.method} · {acc.accountName}
                        </div>
                        <div className="font-mono text-xs text-[#F5B942] truncate">
                          {acc.accountNumber}
                        </div>
                      </div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#F5B942] shrink-0" />}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => openAddAccount(channel === 'bank' ? 'Bank Transfer' : 'JazzCash')}
              className="w-full h-11 rounded-lg bg-[#282830] hover:bg-[#34343E] text-sm font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add new receiving account
            </button>
          </div>
        </div>
      )}

      {/* Modal: Add Receiving Account */}
      {showAddAccountModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveAccount}
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[#1A1A1E] border border-[#2E2E35] p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#28282E]">
              <h3 className="font-display text-base font-bold text-white">
                Add {draftMethod === 'EasyPaisa' ? 'Easypaisa' : draftMethod} account
              </h3>
              <button
                type="button"
                onClick={() => setShowAddAccountModal(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(['JazzCash', 'EasyPaisa', 'SadaPay', 'NayaPay', 'Bank Transfer', 'Crypto'] as ReceivingMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setDraftMethod(m);
                    if (m === 'Crypto') setDraftBank(CRYPTO_NETWORKS[0]);
                    else if (m === 'Bank Transfer') setDraftBank(PAKISTAN_BANKS[0]);
                  }}
                  className={`h-9 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap px-2 ${
                    draftMethod === m
                      ? 'bg-[#282830] border-white text-white'
                      : 'bg-[#121214] border-[#2C2C32] text-neutral-400'
                  }`}
                >
                  {m === 'Bank Transfer' ? 'Bank' : m === 'EasyPaisa' ? 'Easypaisa' : m === 'Crypto' ? 'Crypto ($)' : m}
                </button>
              ))}
            </div>

            {draftMethod === 'Bank Transfer' && (
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Bank Name *
                </label>
                <select
                  value={draftBank}
                  onChange={(e) => setDraftBank(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#121214] border border-[#36363E] text-sm text-white focus:outline-none focus:border-[#F5B942]"
                >
                  {PAKISTAN_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {draftMethod === 'Crypto' && (
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Crypto Network *
                </label>
                <select
                  value={draftBank}
                  onChange={(e) => setDraftBank(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#121214] border border-[#36363E] text-sm text-white focus:outline-none focus:border-[#26A17B]"
                >
                  {CRYPTO_NETWORKS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                {draftMethod === 'Crypto' ? 'Wallet Label / Owner Name *' : 'Account Holder Name *'}
              </label>
              <input
                type="text"
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder={draftMethod === 'Crypto' ? 'e.g. Binance USDT' : 'e.g. Ali Hassan'}
                className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5B942]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                {draftMethod === 'Crypto'
                  ? 'Wallet Address / Pay ID *'
                  : draftMethod === 'Bank Transfer'
                  ? 'Account Number / IBAN *'
                  : `${draftMethod === 'EasyPaisa' ? 'Easypaisa' : draftMethod} Number *`}
              </label>
              {draftMethod === 'Crypto' ? (
                <div className="h-11 rounded-lg bg-[#121214] border border-[#36363E] focus-within:border-[#26A17B] px-3 flex items-center gap-2">
                  <input
                    type="text"
                    required
                    value={draftNumber}
                    onChange={(e) => setDraftNumber(e.target.value)}
                    placeholder="Paste address (T... / 0x... / bc1... / Pay ID)"
                    className="flex-1 bg-transparent text-sm font-mono text-white placeholder:text-neutral-500 placeholder:font-sans placeholder:text-xs focus:outline-none min-w-0"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const text = await navigator.clipboard.readText();
                        if (text) {
                          setDraftNumber(text.trim());
                          setAccountModalError('');
                        }
                      } catch {
                        setAccountModalError('Clipboard blocked — please paste manually.');
                      }
                    }}
                    className="h-7 px-2.5 rounded-md bg-[#25262E] hover:bg-[#32343F] text-[11px] font-bold text-neutral-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5 text-[#4ADE80]" />
                    Paste
                  </button>
                </div>
              ) : (
                <input
                  type={draftMethod === 'Bank Transfer' ? 'text' : 'tel'}
                  required
                  value={draftNumber}
                  onChange={(e) => setDraftNumber(e.target.value)}
                  placeholder={
                    draftMethod === 'Bank Transfer'
                      ? 'PK00MEZN0000000000000000'
                      : '03001234567'
                  }
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] text-sm font-mono text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5B942]"
                />
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
              <input
                type="checkbox"
                checked={draftDefault}
                onChange={(e) => setDraftDefault(e.target.checked)}
                className="rounded accent-[#F5B942]"
              />
              Set as default withdrawal account
            </label>

            {accountModalError && (
              <div className="px-3 py-2 rounded-lg bg-[#E5092F]/15 border border-[#E5092F]/40 text-xs text-rose-200">
                {accountModalError}
              </div>
            )}

            <button
              type="submit"
              disabled={savingAccount}
              className="w-full h-11 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] font-display font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {savingAccount ? 'Saving...' : 'Save Account'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Set / Change Payment Password (PIN) */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSavePin}
            className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-[#1A1A1E] border border-[#2E2E35] p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#28282E]">
              <h3 className="font-display text-base font-bold text-white">
                {user.hasPaymentPin ? 'Update payment password' : 'Set payment password'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {user.hasPaymentPin && (
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Current PIN *
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={currentPinInput}
                  onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter current PIN"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] text-sm font-mono text-white focus:outline-none focus:border-[#F5B942]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                New Payment PIN (4–6 digits) *
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={newPinInput}
                onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="e.g. 1234"
                className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] text-sm font-mono text-white focus:outline-none focus:border-[#F5B942]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Confirm New PIN *
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={confirmPinInput}
                onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Re-enter PIN"
                className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] text-sm font-mono text-white focus:outline-none focus:border-[#F5B942]"
              />
            </div>

            {pinModalError && (
              <div className="px-3 py-2 rounded-lg bg-[#E5092F]/15 border border-[#E5092F]/40 text-xs text-rose-200">
                {pinModalError}
              </div>
            )}

            <button
              type="submit"
              disabled={savingPin}
              className="w-full h-11 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] font-display font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {savingPin ? 'Saving...' : user.hasPaymentPin ? 'Update PIN' : 'Save PIN'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
