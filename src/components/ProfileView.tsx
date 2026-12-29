import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Headphones,
  HelpCircle,
  Home,
  Lock,
  LogOut,
  MonitorSmartphone,
  Send,
  Share2,
  ShieldCheck,
  User,
  UserPen,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import {
  getReferralLevelInfo,
  REFERRAL_LEVEL_TIERS,
  REFERRAL_MIN_DEPOSIT_PKR,
} from '../lib/bonuses';
import { AVATAR_OPTIONS, getAvatarSrc } from '../lib/avatars';
import { PWAInstallButton } from './PWAInstallButton';
import {
  AvatarId,
  PublicUser,
  ReferralSummary,
  SupportMessage,
  WalletTransaction,
} from '../types';

export type ProfileSection =
  | 'menu'
  | 'deposits'
  | 'withdrawals'
  | 'help'
  | 'invite'
  | 'edit'
  | 'security'
  | 'faq'
  | 'device';

interface ProfileViewProps {
  user: PublicUser;
  minLimit: number;
  maxLimit: number;
  initialSection?: ProfileSection;
  incomingSupportMsg: SupportMessage | null;
  onUserUpdated: (user: PublicUser) => void;
  onOpenWallet: (mode: 'deposit' | 'withdraw') => void;
  onBackToGame?: () => void;
  onLogout: () => void;
}

const VIP_LEVELS = [
  { level: 'V0', minDeposit: 0, nextDeposit: 200 },
  { level: 'V1', minDeposit: 200, nextDeposit: 1000 },
  { level: 'V2', minDeposit: 1000, nextDeposit: 5000 },
  { level: 'V3', minDeposit: 5000, nextDeposit: 20000 },
  { level: 'V4', minDeposit: 20000, nextDeposit: 20000 },
];

function computeVipProgress(totalDeposited: number) {
  let idx = 0;
  for (let i = 0; i < VIP_LEVELS.length; i++) {
    if (totalDeposited >= VIP_LEVELS[i].minDeposit) idx = i;
  }
  const current = VIP_LEVELS[idx];
  const isMax = idx === VIP_LEVELS.length - 1;
  const pct = isMax
    ? 100
    : Math.min(100, Math.max(0, (totalDeposited / current.nextDeposit) * 100));
  return {
    level: current.level,
    nextLevel: isMax ? 'MAX' : VIP_LEVELS[idx + 1].level,
    target: current.nextDeposit,
    pct,
    isMax,
  };
}

function getDeviceSummary(): { platform: string; browser: string; screen: string } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { platform: 'Web App', browser: 'Browser', screen: 'Standard' };
  }
  const ua = navigator.userAgent;
  const platform = /Android/i.test(ua)
    ? 'Android Mobile'
    : /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS Device'
    : /Windows/i.test(ua)
    ? 'Windows PC'
    : /Mac/i.test(ua)
    ? 'macOS'
    : 'Web Device';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
    ? 'Chrome'
    : /Safari\//i.test(ua)
    ? 'Safari'
    : /Firefox\//i.test(ua)
    ? 'Firefox'
    : 'Browser';
  return {
    platform,
    browser,
    screen: `${window.screen.width}×${window.screen.height}`,
  };
}

const FAQ_ITEMS = [
  {
    q: 'How do I deposit money (JazzCash / Easypaisa / Bank)?',
    a: 'Tap Deposit, enter your PKR amount, choose a payment method, scan the Admin QR code or copy the account number, then submit your name, number, and payment screenshot.',
  },
  {
    q: 'When will my deposit appear in my game balance?',
    a: 'As soon as Admin accepts your deposit request and screenshot proof, your game balance updates automatically in real time.',
  },
  {
    q: 'How do I withdraw my winnings?',
    a: 'Go to Manage withdrawal, add your JazzCash, Easypaisa, or Bank Transfer receiving account first, then enter your amount and confirm.',
  },
  {
    q: 'What is the Payment Password (PIN)?',
    a: 'An optional 4–6 digit PIN stored securely on the server. When enabled, every withdrawal request requires your PIN for extra account safety.',
  },
];

export function ProfileView({
  user,
  minLimit,
  maxLimit,
  initialSection = 'menu',
  incomingSupportMsg,
  onUserUpdated,
  onOpenWallet,
  onBackToGame,
  onLogout,
}: ProfileViewProps) {
  const [section, setSection] = useState<ProfileSection>(initialSection);
  const [lang, setLang] = useState<'en' | 'ur'>(() => {
    try {
      return localStorage.getItem('aeropulse_lang') === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });

  const [draftName, setDraftName] = useState(user.name);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState('');

  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);

  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const [referralSummary, setReferralSummary] = useState<ReferralSummary | null>(null);
  const [loadingReferral, setLoadingReferral] = useState(false);

  // Security Center PIN form
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [pinMsg, setPinMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const vip = computeVipProgress(user.totalDeposited || 0);
  const device = getDeviceSummary();

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?ref=${user.inviteCode}`
      : `/?ref=${user.inviteCode}`;

  const t = (en: string, ur: string) => (lang === 'ur' ? ur : en);

  useEffect(() => {
    setDraftName(user.name);
  }, [user.name]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ transactions: WalletTransaction[] }>(
          '/api/wallet/transactions'
        );
        if (active) setTransactions(res.transactions);
      } catch {
        // ignore
      } finally {
        if (active) setLoadingTx(false);
      }
    })();

    (async () => {
      try {
        const res = await apiRequest<{ messages: SupportMessage[] }>(
          '/api/support/messages'
        );
        if (active) setMessages(res.messages);
      } catch {
        // ignore
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!incomingSupportMsg || incomingSupportMsg.userId !== user.id) return;
    setMessages((prev) =>
      prev.some((m) => m.id === incomingSupportMsg.id)
        ? prev
        : [...prev, incomingSupportMsg]
    );
  }, [incomingSupportMsg, user.id]);

  useEffect(() => {
    if (section === 'help') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    if (section === 'invite') {
      let active = true;
      setLoadingReferral(true);
      apiRequest<ReferralSummary>('/api/referral/summary')
        .then((res) => {
          if (active) setReferralSummary(res);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingReferral(false);
        });
      return () => {
        active = false;
      };
    }
  }, [messages, section]);

  const toggleLanguage = () => {
    const next = lang === 'en' ? 'ur' : 'en';
    setLang(next);
    try {
      localStorage.setItem('aeropulse_lang', next);
    } catch {
      // ignore storage errors
    }
  };

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
  };

  const handleAvatarSelect = async (avatarId: AvatarId) => {
    setSavingProfile(true);
    setProfileFeedback('');
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/profile/update', {
        method: 'POST',
        body: JSON.stringify({ avatarId }),
      });
      onUserUpdated(res.user);
      setProfileFeedback(t('Avatar updated.', 'Avatar update ho gaya.'));
    } catch (e) {
      setProfileFeedback(e instanceof Error ? e.message : 'Could not update avatar.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback('');
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/profile/update', {
        method: 'POST',
        body: JSON.stringify({ name: draftName }),
      });
      onUserUpdated(res.user);
      setProfileFeedback(t('Profile name saved.', 'Naam save ho gaya.'));
    } catch (err) {
      setProfileFeedback(err instanceof Error ? err.message : 'Could not save name.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinMsg({ kind: 'err', text: 'Payment PIN must be 4 to 6 digits.' });
      return;
    }
    if (newPin !== confirmPin) {
      setPinMsg({ kind: 'err', text: 'New PIN and confirm PIN do not match.' });
      return;
    }
    setSavingPin(true);
    try {
      const res = await apiRequest<{ ok: boolean; user: PublicUser }>('/api/wallet/pin', {
        method: 'POST',
        body: JSON.stringify({
          currentPin: user.hasPaymentPin ? currentPin : undefined,
          newPin,
        }),
      });
      onUserUpdated(res.user);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinMsg({
        kind: 'ok',
        text: user.hasPaymentPin
          ? t('Payment PIN updated.', 'Payment PIN update ho gaya.')
          : t('Payment PIN enabled.', 'Payment PIN lag gaya.'),
      });
    } catch (err) {
      setPinMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not update PIN.',
      });
    } finally {
      setSavingPin(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    setSendingChat(true);
    try {
      const res = await apiRequest<{ message: SupportMessage }>('/api/support/messages', {
        method: 'POST',
        body: JSON.stringify({ text: chatText.trim() }),
      });
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setChatText('');
    } catch {
      // ignore briefly
    } finally {
      setSendingChat(false);
    }
  };

  const inviteShareMessage = `AeroPulse Aviator — Abhi Join Karein & Bonus Paayein!

First Deposit Bonus (One-Time):
• Rs 100 → +Rs 20
• Rs 150 → +Rs 35
• Rs 500 → +Rs 100
• Rs 1,000 → +Rs 180
• Rs 3,000 → +Rs 280
• Rs 5,000 → +Rs 500
• Rs 10,000 → +Rs 1,000
• Rs 25,000 → +Rs 1,800

Invite Friend Bonus (Level-Up):
Apne doston ko link se invite karein aur pehle deposit (min Rs 600) par Rs 600 se Rs 1,500 tak bonus kamayein!

• JazzCash, Easypaisa, SadaPay, NayaPay (QR) & Crypto
• 24/7 online deposit & withdrawal

Invite Code: ${user.inviteCode}
Join Link: ${inviteUrl}`;

  const handleShareInvite = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'AeroPulse Aviator — First Deposit & Invite Bonus',
          text: inviteShareMessage,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    copyText('invite-url', inviteShareMessage);
  };

  const deposits = transactions.filter((tItem) => tItem.type === 'deposit');
  const withdrawals = transactions.filter((tItem) => tItem.type === 'withdraw');
  const approvedWithdrawalsCount = withdrawals.filter((w) => w.status === 'approved').length;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(inviteShareMessage)}`;

  const renderRecordsSubView = (defaultTab: 'deposits' | 'withdrawals') => {
    const activeTab = section === 'withdrawals' ? 'withdrawals' : defaultTab;
    const list = activeTab === 'withdrawals' ? withdrawals : deposits;
    return (
      <div className="space-y-3.5">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#1A1A1E] border border-[#2C2C32]">
          <button
            type="button"
            onClick={() => setSection('deposits')}
            className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'deposits'
                ? 'bg-[#2B2B33] text-[#F5B942]'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            {t('Deposits', 'Deposits')} ({deposits.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('withdrawals')}
            className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'withdrawals'
                ? 'bg-[#2B2B33] text-rose-400'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            {t('Withdrawals', 'Withdrawals')} ({withdrawals.length})
          </button>
        </div>

        <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4">
          {loadingTx ? (
            <p className="text-xs text-neutral-400 py-8 text-center">Loading records...</p>
          ) : list.length === 0 ? (
            <p className="text-xs text-neutral-500 py-8 text-center">
              {activeTab === 'deposits'
                ? t('No deposit records yet.', 'Abhi koi deposit record nahi hai.')
                : t('No withdrawal records yet.', 'Abhi koi withdrawal record nahi hai.')}
            </p>
          ) : (
            <div className="divide-y divide-[#28282E]">
              {list.map((tx) => (
                <div key={tx.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {tx.method} · {tx.accountName}
                    </div>
                    <div className="text-xs font-mono text-neutral-400 mt-0.5 truncate">
                      {tx.accountNumber} · {tx.reference}
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-0.5 font-mono">
                      {new Date(tx.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono text-sm font-bold tabular-nums ${
                        tx.type === 'deposit' ? 'text-[#F5B942]' : 'text-rose-400'
                      }`}
                    >
                      {tx.type === 'deposit' ? '+' : '−'}
                      {formatPKR(tx.amount)}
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
      </div>
    );
  };

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-[#121214] text-white pb-20">
      <div className="max-w-2xl mx-auto">
        {/* ===================================================== */}
        {/* MAIN PROFILE MENU (Screenshot-Inspired Dark Layout)    */}
        {/* ===================================================== */}
        {section === 'menu' && (
          <div className="pb-4">
            {/* Light Metallic VIP Level & Progress Card */}
            <div className="px-3.5 pt-4 pb-2">
              <button
                type="button"
                onClick={() => setSection('edit')}
                className="w-full rounded-2xl bg-gradient-to-br from-[#FFFFFF] via-[#F4F3EF] to-[#E3E0D8] text-[#18181B] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.35)] flex items-center gap-3.5 text-left cursor-pointer hover:brightness-[0.98] transition-all"
              >
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={getAvatarSrc(user.avatarId)}
                          alt={user.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border-2 border-[#C89D2C] bg-[#18181B]"
                        />
                        <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded bg-[#18181B] text-[#F5B942] font-mono text-[10px] font-bold">
                          {vip.level}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="font-display italic text-xl font-black text-[#1E1E24] leading-tight truncate">
                          {vip.level}{' '}
                          <span className="not-italic text-sm font-bold text-[#3F3F46]">
                            · {user.name}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[#52525B] truncate">
                          ID: {user.inviteCode} · Rs {user.balance.toLocaleString('en-PK', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 hidden sm:block">
                      <div className="text-[11px] text-[#52525B]">
                        {vip.isMax ? 'Max Level' : `Next: ${vip.nextLevel}`}
                      </div>
                      <div className="font-mono text-sm font-bold text-[#18181B] tabular-nums">
                        {vip.isMax ? 'VIP MAX' : `Rs ${vip.target.toLocaleString('en-PK')}`}
                      </div>
                    </div>
                  </div>

                  {/* Two Real Progress Bars (exact visual rhythm of screenshot) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 h-4 rounded-full bg-[#D7D4CE] overflow-hidden relative">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#D49A24] to-[#F5B942] transition-all"
                          style={{ width: `${vip.pct}%` }}
                        />
                        <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-bold text-[#1E1E24] tabular-nums">
                          {(user.totalDeposited || 0).toFixed(2)}/{vip.target.toFixed(2)}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#52525B] whitespace-nowrap shrink-0 min-w-[116px] text-right">
                        {t('Deposit', 'Deposit')} {vip.target.toLocaleString('en-PK')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 h-4 rounded-full bg-[#D7D4CE] overflow-hidden relative">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#52525B] to-[#27272A] transition-all"
                          style={{
                            width: `${Math.min(100, user.hasDeposited ? 100 : 12)}%`,
                          }}
                        />
                        <span
                          className={`absolute inset-0 flex items-center justify-center font-mono text-[10px] font-bold tabular-nums ${
                            user.hasDeposited ? 'text-white' : 'text-[#1E1E24]'
                          }`}
                        >
                          {deposits.length} dep · {approvedWithdrawalsCount} wdr
                        </span>
                      </div>
                      <span className="text-[11px] text-[#52525B] whitespace-nowrap shrink-0 min-w-[116px] text-right">
                        {user.hasDeposited
                          ? t('Withdraw ready', 'Withdraw on')
                          : t('First deposit', 'Deposit karein')}
                      </span>
                    </div>
                  </div>
                </div>

                <ChevronRight className="w-5 h-5 text-[#71717A] shrink-0" />
              </button>
            </div>

            {/* Top Primary Rows: My Records & Manage withdrawal */}
            <div className="px-2">
              <button
                type="button"
                onClick={() => setSection('deposits')}
                className="w-full min-h-[60px] px-3 flex items-center justify-between gap-3 border-b border-[#222227] hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <FileText className="w-5 h-5 text-[#F5B942] shrink-0" />
                  <span className="text-sm sm:text-[15px] font-semibold text-white truncate">
                    {t('My Records', 'Mere Records')}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-right shrink-0">
                  <span className="text-xs text-neutral-400 leading-tight max-w-[140px]">
                    {t('Deposits, withdrawals, history', 'Deposits aur withdrawals')}
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenWallet('withdraw')}
                className="w-full min-h-[60px] px-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <CreditCard className="w-5 h-5 text-[#E5484D] shrink-0" />
                  <span className="text-sm sm:text-[15px] font-semibold text-white truncate">
                    {t('Manage withdrawal', 'Withdrawal Manage')}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-neutral-400 font-mono tabular-nums">
                    {user.receivingAccountsCount
                      ? `${user.receivingAccountsCount} saved`
                      : t('Add account', 'Account add')}
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </div>
              </button>
            </div>

            {/* Subtle Section Band matching screenshot */}
            <div className="h-2.5 bg-[#0A0A0C] border-y border-[#1E1E22]" />

            {/* Full Clean Menu List */}
            <div className="px-2">
              <button
                type="button"
                onClick={() => setSection('invite')}
                className="w-full min-h-[54px] px-3 flex items-center justify-between gap-3 border-b border-[#1E1E23] hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <UserPlus className="w-5 h-5 text-[#4ADE80] shrink-0" />
                  <span className="text-sm font-medium text-white truncate">
                    {t('Share Friend · Invite', 'Dost Invite Bonus')}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono text-[#4ADE80]">Rs 600+</span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenWallet('deposit')}
                className="w-full min-h-[54px] px-3 flex items-center justify-between gap-3 border-b border-[#1E1E23] hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <ArrowDownLeft className="w-5 h-5 text-[#4ADE80] shrink-0" />
                  <span className="text-sm font-medium text-white truncate">
                    {t('Deposit', 'Deposit Karein')}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono text-neutral-400 tabular-nums">
                    Rs {minLimit}–{maxLimit.toLocaleString('en-PK')}
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('edit')}
                className="w-full min-h-[54px] px-3 flex items-center justify-between gap-3 border-b border-[#1E1E23] hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <UserPen className="w-5 h-5 text-white shrink-0" />
                  <span className="text-sm font-medium text-white truncate">
                    {t('Profile', 'Profile Edit')}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-neutral-400 truncate max-w-[120px]">
                    {user.name}
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('security')}
                className="w-full min-h-[54px] px-3 flex items-center justify-between gap-3 border-b border-[#1E1E23] hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <ShieldCheck className="w-5 h-5 text-white shrink-0" />
                  <span className="text-sm font-medium text-white truncate">
                    {t('Security Center', 'Security Center')}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-semibold ${
                      user.hasPaymentPin ? 'text-[#4ADE80]' : 'text-[#F5B942]'
                    }`}
                  >
                    {user.hasPaymentPin ? t('PIN Active', 'PIN On') : t('Set PIN', 'PIN Lagayein')}
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('help')}
                className="w-full min-h-[54px] px-3 flex items-center justify-between gap-3 border-b border-[#1E1E23] hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Headphones className="w-5 h-5 text-white shrink-0" />
                  <span className="text-sm font-medium text-white truncate">
                    {t('Support Chat', 'Live Support')}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-neutral-400">
                    {messages.length > 0 ? `${messages.length} msgs` : t('Chat now', 'Baat karein')}
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </div>
              </button>

              <button
                type="button"
                onClick={toggleLanguage}
                className="w-full min-h-[54px] px-3 flex items-center justify-between gap-3 border-b border-[#1E1E23] hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Globe className="w-5 h-5 text-white shrink-0" />
                  <span className="text-sm font-medium text-white truncate">
                    {t('Language', 'Zaban')}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-neutral-300">
                    {lang === 'en' ? 'English' : 'Roman Urdu'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('faq')}
                className="w-full min-h-[54px] px-3 flex items-center justify-between gap-3 border-b border-[#1E1E23] hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <HelpCircle className="w-5 h-5 text-white shrink-0" />
                  <span className="text-sm font-medium text-white truncate">FAQ</span>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setSection('device')}
                className="w-full min-h-[54px] px-3 flex items-center justify-between gap-3 border-b border-[#1E1E23] hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <MonitorSmartphone className="w-5 h-5 text-white shrink-0" />
                  <span className="text-sm font-medium text-white truncate">
                    {t('Login device', 'Login Device')}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-neutral-400">{device.platform}</span>
                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                </div>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-[54px] px-3 flex items-center justify-between gap-3 hover:bg-[#E5092F]/10 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <LogOut className="w-5 h-5 text-rose-400 shrink-0" />
                  <span className="text-sm font-medium text-rose-300 truncate">
                    {t('Quit', 'Log Out')}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
              </button>
            </div>

            <div className="px-3.5 pt-3">
              <PWAInstallButton variant="card" />
            </div>
          </div>
        )}

        {/* ===================================================== */}
        {/* FOCUSED SUB-PANELS (Back arrow returns to Menu)        */}
        {/* ===================================================== */}
        {section !== 'menu' && (
          <div>
            <div className="sticky top-12 z-20 h-12 bg-[#161619]/95 backdrop-blur border-b border-[#26262C] px-2.5 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSection('menu')}
                className="min-h-[40px] px-2 rounded-lg hover:bg-white/5 inline-flex items-center gap-1.5 text-sm font-semibold text-white cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
                <span>
                  {section === 'deposits' || section === 'withdrawals'
                    ? t('My Records', 'Mere Records')
                    : section === 'invite'
                    ? t('Invite', 'Invite')
                    : section === 'edit'
                    ? t('Profile', 'Profile')
                    : section === 'security'
                    ? t('Security Center', 'Security Center')
                    : section === 'help'
                    ? t('Support Chat', 'Live Support')
                    : section === 'faq'
                    ? 'FAQ'
                    : t('Login device', 'Login Device')}
                </span>
              </button>

              {onBackToGame && (
                <button
                  type="button"
                  onClick={onBackToGame}
                  className="text-xs font-semibold text-[#F5B942] hover:text-amber-300 px-2.5 py-1.5 cursor-pointer"
                >
                  {t('Play Game', 'Game')}
                </button>
              )}
            </div>

            <div className="p-4 space-y-4">
              {(section === 'deposits' || section === 'withdrawals') &&
                renderRecordsSubView(section)}

              {/* EDIT PROFILE & AVATAR */}
              {section === 'edit' && (
                <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 space-y-5">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={getAvatarSrc(user.avatarId)}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover border-2 border-[#F5B942]"
                    />
                    <div className="min-w-0">
                      <div className="font-display text-lg font-bold text-white truncate">
                        {user.name}
                      </div>
                      <div className="text-xs text-neutral-400 truncate">
                        {user.email || (user.phone ? `+92 ${user.phone}` : 'Registered Account')}
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText('uid', user.inviteCode)}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-mono text-[#F5B942] cursor-pointer"
                      >
                        <span>ID: {user.inviteCode}</span>
                        {copiedKey === 'uid' ? (
                          <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-neutral-300 mb-2.5">
                      {t('Choose Pilot Avatar', 'Avatar Chunein')}
                    </div>
                    <div className="grid grid-cols-4 gap-2.5">
                      {AVATAR_OPTIONS.map((av) => (
                        <button
                          key={av.id}
                          type="button"
                          disabled={savingProfile}
                          onClick={() => handleAvatarSelect(av.id)}
                          className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                            user.avatarId === av.id
                              ? 'bg-[#2B2415] border-[#F5B942] text-white'
                              : 'bg-[#121214] border-[#2C2C32] text-neutral-400 hover:border-neutral-500'
                          }`}
                        >
                          <img
                            src={av.src}
                            alt={av.label}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-full object-cover"
                          />
                          <span className="text-[11px] font-medium truncate max-w-full">
                            {av.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleSaveName} className="space-y-2.5">
                    <label className="block text-xs font-semibold text-neutral-300">
                      {t('Display Name', 'Naam')}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] text-sm text-white focus:outline-none focus:border-[#F5B942]"
                    />
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="w-full h-11 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] font-display font-bold text-sm cursor-pointer disabled:opacity-60"
                    >
                      {savingProfile ? 'Saving...' : t('Save Profile', 'Save Karein')}
                    </button>
                  </form>

                  {profileFeedback && (
                    <p className="text-xs text-[#4ADE80] font-medium">{profileFeedback}</p>
                  )}
                </div>
              )}

              {/* SECURITY CENTER (REAL PAYMENT PIN + ACCOUNT INFO) */}
              {section === 'security' && (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-neutral-400">Sign-in Method</div>
                      <div className="text-sm font-bold text-white capitalize mt-0.5">
                        {user.provider === 'phone' ? 'Mobile Number (+92)' : 'Email & Password'}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        user.hasPaymentPin ? 'text-[#4ADE80]' : 'text-[#F5B942]'
                      }`}
                    >
                      {user.hasPaymentPin ? 'PIN Protected' : 'No PIN Set'}
                    </span>
                  </div>

                  <form
                    onSubmit={handleSavePin}
                    className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                        <Lock className="w-4 h-4 text-[#F5B942]" />
                        {user.hasPaymentPin
                          ? t('Change Payment PIN', 'Payment PIN Badlein')
                          : t('Set Payment PIN', 'Payment PIN Lagayein')}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setShowPins((v) => !v)}
                        className="text-neutral-400 hover:text-white cursor-pointer"
                        aria-label="Toggle PIN visibility"
                      >
                        {showPins ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {user.hasPaymentPin && (
                      <input
                        type={showPins ? 'text' : 'password'}
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={currentPin}
                        onChange={(e) =>
                          setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="Current PIN"
                        className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] font-mono text-sm text-white focus:outline-none focus:border-[#F5B942]"
                      />
                    )}
                    <input
                      type={showPins ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="New PIN (4–6 digits)"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] font-mono text-sm text-white focus:outline-none focus:border-[#F5B942]"
                    />
                    <input
                      type={showPins ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={confirmPin}
                      onChange={(e) =>
                        setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="Confirm New PIN"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] font-mono text-sm text-white focus:outline-none focus:border-[#F5B942]"
                    />

                    {pinMsg && (
                      <div
                        className={`px-3 py-2 rounded-lg text-xs ${
                          pinMsg.kind === 'ok'
                            ? 'bg-[#28B800]/15 border border-[#28B800]/40 text-lime-200'
                            : 'bg-[#E5092F]/15 border border-[#E5092F]/40 text-rose-200'
                        }`}
                      >
                        {pinMsg.text}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={savingPin}
                      className="w-full h-11 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] font-display font-bold text-sm cursor-pointer disabled:opacity-60"
                    >
                      {savingPin ? 'Saving...' : user.hasPaymentPin ? 'Update PIN' : 'Enable PIN'}
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => onOpenWallet('withdraw')}
                    className="w-full h-11 rounded-lg bg-[#1A1A1E] border border-[#2C2C32] hover:border-white text-sm font-semibold text-white cursor-pointer"
                  >
                    {t('Manage Receiving Accounts', 'Receiving Accounts Manage')}
                  </button>
                </div>
              )}

              {/* LIVE SUPPORT CHAT */}
              {section === 'help' && (
                <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 space-y-3.5">
                  <div className="h-[320px] overflow-y-auto rounded-xl bg-[#121214] border border-[#2C2C32] p-3 space-y-2">
                    {messages.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-neutral-500 text-center px-4">
                        {t(
                          'Write below to chat directly with Support about deposits, withdrawals, or your account.',
                          'Deposit, withdrawal ya account ke baray mein Support se seedha rabta karein.'
                        )}
                      </div>
                    ) : (
                      messages.map((m) => (
                        <div
                          key={m.id}
                          className={`flex ${m.senderRole === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[82%] rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                              m.senderRole === 'user'
                                ? 'bg-[#F5B942] text-[#111214] font-medium'
                                : 'bg-[#26272B] text-neutral-100 border border-[#3A3C42]'
                            }`}
                          >
                            <div className="text-[10px] opacity-75 mb-0.5 font-semibold">
                              {m.senderRole === 'user' ? 'You' : 'Support'} ·{' '}
                              {new Date(m.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                            <div>{m.text}</div>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <form onSubmit={handleSendChat} className="flex gap-2">
                    <input
                      type="text"
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder={t('Write a message...', 'Message likhein...')}
                      className="flex-1 h-11 px-3.5 rounded-lg bg-[#121214] border border-[#36363E] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F5B942]"
                    />
                    <button
                      type="submit"
                      disabled={sendingChat || !chatText.trim()}
                      className="h-11 px-4 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] disabled:opacity-50 text-[#111214] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      Send
                    </button>
                  </form>
                </div>
              )}

              {/* SHARE FRIEND — LEVEL-UP INVITE BONUS */}
              {section === 'invite' && (() => {
                const qualified = referralSummary?.qualifiedCount ?? (user.referralQualifiedCount || 0);
                const earned = referralSummary?.totalBonusEarned ?? (user.referralBonusEarned || 0);
                const totalInvited = referralSummary?.totalInvited ?? 0;
                const levelInfo = getReferralLevelInfo(qualified);
                const minDep = referralSummary?.minDepositPkr ?? REFERRAL_MIN_DEPOSIT_PKR;
                const friends = referralSummary?.friends ?? [];

                return (
                  <div className="space-y-4">
                    {/* Level Banner */}
                    <div className="rounded-xl bg-gradient-to-br from-[#1C241B] via-[#171A1D] to-[#1A1710] border border-[#4ADE80]/35 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-bold text-[#4ADE80] uppercase tracking-wider">
                            {levelInfo.current.title} · Share Friend Bonus
                          </div>
                          <div className="font-display text-xl font-black text-white mt-0.5">
                            Rs {levelInfo.current.rewardPerFriend.toLocaleString('en-PK')}{' '}
                            <span className="text-xs font-medium text-neutral-300">per friend</span>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#F5B942]/15 border border-[#F5B942]/40 font-mono text-[11px] font-bold text-[#F5B942] shrink-0">
                          Lv.{levelInfo.current.level}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="h-2.5 rounded-full bg-black/40 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#4ADE80] to-[#F5B942] transition-all"
                            style={{ width: `${levelInfo.progress}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-neutral-400 font-mono">
                          <span>{qualified} qualified friends</span>
                          <span>
                            {levelInfo.isMax
                              ? 'Max Level Unlocked'
                              : `Next Lv.${levelInfo.next?.level}: ${levelInfo.target} friends (Rs ${levelInfo.next?.rewardPerFriend})`}
                          </span>
                        </div>
                      </div>

                      {/* 3 Live Stat Boxes */}
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div className="rounded-lg bg-black/35 border border-white/10 p-2.5 text-center">
                          <div className="font-mono text-base font-black text-white">{totalInvited}</div>
                          <div className="text-[10px] text-neutral-400">Joined</div>
                        </div>
                        <div className="rounded-lg bg-black/35 border border-white/10 p-2.5 text-center">
                          <div className="font-mono text-base font-black text-[#4ADE80]">{qualified}</div>
                          <div className="text-[10px] text-neutral-400">Qualified</div>
                        </div>
                        <div className="rounded-lg bg-black/35 border border-white/10 p-2.5 text-center">
                          <div className="font-mono text-base font-black text-[#F5B942]">
                            {earned.toLocaleString('en-PK')}
                          </div>
                          <div className="text-[10px] text-neutral-400">Earned (Rs)</div>
                        </div>
                      </div>
                    </div>

                    {/* Invite Code & Share Link Card */}
                    <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 space-y-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-neutral-400">Your Invite Code</div>
                          <div className="font-mono text-2xl font-bold text-[#F5B942] tracking-wider">
                            {user.inviteCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText('code', user.inviteCode)}
                          className="h-9 px-3.5 rounded-lg bg-[#282830] hover:bg-[#34343E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedKey === 'code' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy Code
                            </>
                          )}
                        </button>
                      </div>

                      <input
                        type="text"
                        readOnly
                        value={inviteUrl}
                        className="w-full h-10 px-3 rounded-lg bg-[#121214] border border-[#2C2C32] font-mono text-xs text-neutral-300"
                      />

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={handleShareInvite}
                          className="h-10 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          {copiedKey === 'invite-url' ? 'Copied' : 'Share Link'}
                        </button>
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-10 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-[#052E16] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          WhatsApp
                        </a>
                      </div>

                      <div className="rounded-xl bg-[#121214] border border-[#2C2C32] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-neutral-300">
                            Share Message Preview
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText('invite-msg', inviteShareMessage)}
                            className="h-7 px-2.5 rounded-md bg-[#282830] hover:bg-[#34343E] text-[10px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedKey === 'invite-msg' ? (
                              <>
                                <Check className="w-3 h-3 text-[#4ADE80]" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                Copy Message
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-[11px] text-neutral-300 whitespace-pre-line leading-relaxed max-h-40 overflow-y-auto">
                          {inviteShareMessage}
                        </p>
                      </div>

                      <p className="text-[11px] text-neutral-400 leading-relaxed pt-0.5">
                        Bonus sirf tab milega jab aapka dost <strong className="text-white">aapke invite link se account banaye</strong> aur kam az kam <strong className="text-white">Rs {minDep}</strong> ka pehla Successful deposit kare. Direct signup ya dobara deposit par bonus nahi milega.
                      </p>
                    </div>

                    {/* Level-Up Bonus Table */}
                    <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 space-y-2.5">
                      <div className="text-xs font-bold text-white">Level-Up Bonus Tiers</div>
                      <div className="divide-y divide-[#28282E]">
                        {REFERRAL_LEVEL_TIERS.map((tier) => {
                          const isCurrent = tier.level === levelInfo.current.level;
                          return (
                            <div
                              key={tier.level}
                              className={`py-2 flex items-center justify-between text-xs ${
                                isCurrent ? 'text-[#4ADE80] font-bold' : 'text-neutral-300'
                              }`}
                            >
                              <span>
                                {tier.title} ({tier.maxFriends ? `${tier.minFriends}–${tier.maxFriends}` : `${tier.minFriends}+`} friends)
                              </span>
                              <span className="font-mono text-[#F5B942]">
                                Rs {tier.rewardPerFriend.toLocaleString('en-PK')} / friend
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Invited Friends List */}
                    <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 space-y-2.5">
                      <div className="text-xs font-bold text-white">
                        Invited Friends ({friends.length})
                      </div>
                      {loadingReferral ? (
                        <p className="text-xs text-neutral-400 text-center py-4">Loading...</p>
                      ) : friends.length === 0 ? (
                        <p className="text-xs text-neutral-500 text-center py-4">
                          Abhi koi dost aapke link se join nahi hua.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#28282E]">
                          {friends.map((f) => (
                            <div key={f.id} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">{f.name}</div>
                                <div className="text-[10px] text-neutral-500 font-mono">
                                  Joined {new Date(f.joinedAt).toLocaleDateString()}
                                </div>
                              </div>
                              {f.bonusPaid ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-[#4ADE80] shrink-0">
                                  +Rs {f.bonusAmount} Paid
                                </span>
                              ) : f.hasDeposited ? (
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-300 shrink-0">
                                  Dep Rs {f.totalDeposited} (&lt;Rs {minDep})
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/15 text-[10px] font-semibold text-neutral-400 shrink-0">
                                  Awaiting Deposit
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* FAQ */}
              {section === 'faq' && (
                <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] divide-y divide-[#28282E]">
                  {FAQ_ITEMS.map((item, idx) => {
                    const open = openFaqIdx === idx;
                    return (
                      <div key={item.q}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(open ? null : idx)}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <span className="text-sm font-semibold text-white">{item.q}</span>
                          {open ? (
                            <ChevronUp className="w-4 h-4 text-[#F5B942] shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-neutral-400 shrink-0" />
                          )}
                        </button>
                        {open && (
                          <p className="px-4 pb-3.5 text-xs text-neutral-300 leading-relaxed">
                            {item.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LOGIN DEVICE */}
              {section === 'device' && (
                <div className="rounded-xl bg-[#1A1A1E] border border-[#2C2C32] p-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-2 pb-2.5 border-b border-[#28282E]">
                    <span className="text-neutral-400">Device</span>
                    <span className="font-semibold text-white">{device.platform}</span>
                  </div>
                  <div className="flex justify-between gap-2 pb-2.5 border-b border-[#28282E]">
                    <span className="text-neutral-400">Browser</span>
                    <span className="font-semibold text-white">{device.browser}</span>
                  </div>
                  <div className="flex justify-between gap-2 pb-2.5 border-b border-[#28282E]">
                    <span className="text-neutral-400">Screen</span>
                    <span className="font-mono text-white tabular-nums">{device.screen}</span>
                  </div>
                  <div className="flex justify-between gap-2 pb-2.5 border-b border-[#28282E]">
                    <span className="text-neutral-400">Login Method</span>
                    <span className="capitalize text-[#F5B942] font-semibold">
                      {user.provider === 'phone' ? 'Mobile Number' : 'Email'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">Joined</span>
                    <span className="font-mono text-neutral-200">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom Navigation Bar matching screenshot (Home | Deposit | Invite | Support | Profile) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#18181B]/95 backdrop-blur-md border-t border-[#2A2A32] grid grid-cols-5 items-center">
        <button
          type="button"
          onClick={() => onBackToGame && onBackToGame()}
          className="h-full flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-white cursor-pointer"
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-medium">{t('Home', 'Home')}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenWallet('deposit')}
          className="h-full flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-[#F5B942] cursor-pointer"
        >
          <ArrowUpRight className="w-5 h-5 rotate-180" />
          <span className="text-[10px] font-medium">{t('Deposit', 'Deposit')}</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('invite')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            section === 'invite' ? 'text-[#F5B942]' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px] font-medium">{t('Invite', 'Invite')}</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('help')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            section === 'help' ? 'text-[#F5B942]' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Headphones className="w-5 h-5" />
          <span className="text-[10px] font-medium">{t('Support', 'Support')}</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('menu')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            section !== 'invite' && section !== 'help'
              ? 'text-white'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <User className="w-5 h-5" />
          <span className="text-[10px] font-semibold">{t('Profile', 'Profile')}</span>
        </button>
      </nav>
    </div>
  );
}
