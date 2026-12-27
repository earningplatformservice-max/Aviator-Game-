import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Gamepad2,
  ImagePlus,
  MessageCircle,
  OctagonX,
  Play,
  QrCode,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Sliders,
  Target,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { getAvatarSrc } from '../lib/avatars';
import { readAndCompressImage } from '../lib/imageUpload';
import {
  AdminOverview,
  FlightControlMode,
  LiveFlightSnapshot,
  PublicUser,
  SupportMessage,
  TransactionStatus,
  WalletTransaction,
} from '../types';
import { ImageLightbox, ProofThumbnailButton } from './ProofImageModal';
import { AdminGamesTab } from './AdminGamesTab';
import { AdminSecurityTab } from './AdminSecurityTab';
import { AdminDriveTab } from './AdminDriveTab';

interface AdminPanelProps {
  flight: LiveFlightSnapshot;
  initialSubTab?: AdminSubTab;
  onSettingsChanged: () => void;
  incomingSupportMsg?: SupportMessage | null;
  incomingTx?: WalletTransaction | null;
}

type AdminSubTab = 'flight' | 'wallet' | 'games' | 'users' | 'support' | 'rounds' | 'security' | 'drive';

const QUICK_TARGETS = [1.2, 2.0, 3.5, 5.0, 10.0, 25.0, 50.0, 100.0];

export function AdminPanel({
  flight,
  initialSubTab = 'wallet',
  onSettingsChanged,
  incomingSupportMsg,
  incomingTx,
}: AdminPanelProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>(initialSubTab);
  const [txFilter, setTxFilter] = useState<'all' | TransactionStatus>('all');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);

  // Flight control inputs
  const [targetInput, setTargetInput] = useState('5.00');
  const [minLimitInput, setMinLimitInput] = useState('100');
  const [maxLimitInput, setMaxLimitInput] = useState('25000');
  const [waitingSecInput, setWaitingSecInput] = useState('6');
  const [jazzCashName, setJazzCashName] = useState('');
  const [jazzCashNumber, setJazzCashNumber] = useState('');
  const [jazzCashQrDraft, setJazzCashQrDraft] = useState<string | null | undefined>(undefined);
  const [easyPaisaName, setEasyPaisaName] = useState('');
  const [easyPaisaNumber, setEasyPaisaNumber] = useState('');
  const [easyPaisaQrDraft, setEasyPaisaQrDraft] = useState<string | null | undefined>(undefined);
  const [sadaPayName, setSadaPayName] = useState('');
  const [sadaPayNumber, setSadaPayNumber] = useState('');
  const [sadaPayQrDraft, setSadaPayQrDraft] = useState<string | null | undefined>(undefined);
  const [nayaPayName, setNayaPayName] = useState('');
  const [nayaPayNumber, setNayaPayNumber] = useState('');
  const [nayaPayQrDraft, setNayaPayQrDraft] = useState<string | null | undefined>(undefined);
  const [bankName, setBankName] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankQrDraft, setBankQrDraft] = useState<string | null | undefined>(undefined);
  const [cryptoNetwork, setCryptoNetwork] = useState('USDT TRC20');
  const [cryptoWalletAddress, setCryptoWalletAddress] = useState('');
  const [cryptoUsdRate, setCryptoUsdRate] = useState('280');
  const [cryptoQrDraft, setCryptoQrDraft] = useState<string | null | undefined>(undefined);
  const [savingAccounts, setSavingAccounts] = useState(false);
  const [balanceInputs, setBalanceInputs] = useState<Record<string, string>>({});
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Support chat inbox state
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [selectedThreadUserId, setSelectedThreadUserId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const flash = (kind: 'ok' | 'err', text: string) => {
    setMsg({ kind, text });
    setTimeout(() => {
      setMsg((cur) => (cur?.text === text ? null : cur));
    }, 3500);
  };

  const fetchSupport = async () => {
    try {
      const res = await apiRequest<{ messages: SupportMessage[] }>('/api/admin/support');
      setSupportMessages(res.messages || []);
    } catch {
      // ignore
    }
  };

  const fetchOverview = async () => {
    try {
      const [data] = await Promise.all([
        apiRequest<AdminOverview>('/api/admin/overview'),
        fetchSupport(),
      ]);
      setOverview(data);
      setMinLimitInput(String(data.settings.minLimit));
      setMaxLimitInput(String(data.settings.maxLimit));
      setWaitingSecInput(String(data.settings.waitingSeconds));
      setJazzCashName(data.settings.jazzCashName || '');
      setJazzCashNumber(data.settings.jazzCashNumber || '');
      setEasyPaisaName(data.settings.easyPaisaName || '');
      setEasyPaisaNumber(data.settings.easyPaisaNumber || '');
      setSadaPayName(data.settings.sadaPayName || '');
      setSadaPayNumber(data.settings.sadaPayNumber || '');
      setNayaPayName(data.settings.nayaPayName || '');
      setNayaPayNumber(data.settings.nayaPayNumber || '');
      setBankName(data.settings.bankName || '');
      setBankAccountName(data.settings.bankAccountName || '');
      setBankAccountNumber(data.settings.bankAccountNumber || '');
      setJazzCashQrDraft(undefined);
      setEasyPaisaQrDraft(undefined);
      setSadaPayQrDraft(undefined);
      setNayaPayQrDraft(undefined);
      setBankQrDraft(undefined);
      setCryptoNetwork(data.settings.cryptoNetwork || 'USDT TRC20');
      setCryptoWalletAddress(data.settings.cryptoWalletAddress || '');
      setCryptoUsdRate(String(data.settings.cryptoUsdRate || 280));
      setCryptoQrDraft(undefined);
      if (data.settings.nextCrashTarget) {
        setTargetInput(String(data.settings.nextCrashTarget));
      }
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Failed to load admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  useEffect(() => {
    if (!incomingTx) return;
    setOverview((prev) => {
      if (!prev) return prev;
      const idx = prev.transactions.findIndex((t) => t.id === incomingTx.id);
      const nextTx =
        idx >= 0
          ? prev.transactions.map((t, i) => (i === idx ? incomingTx : t))
          : [incomingTx, ...prev.transactions];
      return { ...prev, transactions: nextTx };
    });
  }, [incomingTx]);

  useEffect(() => {
    if (!incomingSupportMsg) return;
    setSupportMessages((prev) =>
      prev.some((m) => m.id === incomingSupportMsg.id)
        ? prev
        : [...prev, incomingSupportMsg]
    );
    setSelectedThreadUserId((cur) => cur || incomingSupportMsg.userId);
  }, [incomingSupportMsg]);

  const supportThreads = useMemo(() => {
    const map = new Map<
      string,
      { userId: string; userName: string; lastMsg: SupportMessage; count: number }
    >();
    for (const m of supportMessages) {
      const existing = map.get(m.userId);
      if (!existing) {
        map.set(m.userId, {
          userId: m.userId,
          userName: m.userName,
          lastMsg: m,
          count: 1,
        });
      } else {
        existing.count += 1;
        existing.lastMsg = m;
        if (m.senderRole === 'user' && m.userName) {
          existing.userName = m.userName;
        }
      }
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        new Date(b.lastMsg.createdAt).getTime() -
        new Date(a.lastMsg.createdAt).getTime()
    );
  }, [supportMessages]);

  useEffect(() => {
    if (!selectedThreadUserId && supportThreads.length > 0) {
      setSelectedThreadUserId(supportThreads[0].userId);
    }
  }, [supportThreads, selectedThreadUserId]);

  const activeThreadMessages = useMemo(
    () =>
      selectedThreadUserId
        ? supportMessages.filter((m) => m.userId === selectedThreadUserId)
        : [],
    [supportMessages, selectedThreadUserId]
  );

  useEffect(() => {
    if (subTab === 'support') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [subTab, activeThreadMessages.length]);

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThreadUserId || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const res = await apiRequest<{ message: SupportMessage }>(
        `/api/admin/support/${selectedThreadUserId}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({ text: replyText.trim() }),
        }
      );
      setReplyText('');
      setSupportMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const copyNumber = (id: string, num: string) => {
    navigator.clipboard?.writeText(num).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1600);
  };

  const handleStopNow = async () => {
    try {
      const res = await apiRequest<{ stoppedAt: number }>('/api/admin/flight/stop', {
        method: 'POST',
      });
      flash('ok', `Plane stopped instantly at ${res.stoppedAt.toFixed(2)}x`);
      fetchOverview();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Could not stop flight.');
    }
  };

  const handleStartNow = async () => {
    try {
      await apiRequest('/api/admin/flight/start', { method: 'POST' });
      flash('ok', 'Plane launched immediately.');
      fetchOverview();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Could not start flight.');
    }
  };

  const handleSetTarget = async (value: number | null) => {
    try {
      const res = await apiRequest<{ target: number | null; appliedLive: boolean }>(
        '/api/admin/flight/target',
        {
          method: 'POST',
          body: JSON.stringify({ target: value }),
        }
      );
      if (res.target === null) {
        flash('ok', 'Target cleared — plane flies until stopped.');
      } else {
        setTargetInput(String(res.target));
        flash(
          'ok',
          res.appliedLive
            ? `Live flight target locked at ${res.target.toFixed(2)}x`
            : `Next round target locked at ${res.target.toFixed(2)}x`
        );
      }
      fetchOverview();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Failed to set target.');
    }
  };

  const handlePickQr = async (
    slot: 'jazzCash' | 'easyPaisa' | 'sadaPay' | 'nayaPay' | 'bank' | 'crypto',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { dataUrl } = await readAndCompressImage(file, 1000, true);
      if (slot === 'jazzCash') setJazzCashQrDraft(dataUrl);
      else if (slot === 'easyPaisa') setEasyPaisaQrDraft(dataUrl);
      else if (slot === 'sadaPay') setSadaPayQrDraft(dataUrl);
      else if (slot === 'nayaPay') setNayaPayQrDraft(dataUrl);
      else if (slot === 'crypto') setCryptoQrDraft(dataUrl);
      else setBankQrDraft(dataUrl);
      flash('ok', 'QR code ready — click Save Payment Accounts & QR Codes to publish.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Invalid QR code image.');
    }
  };

  const handleSaveAccountsAndQr = async () => {
    setSavingAccounts(true);
    try {
      const patch: Record<string, unknown> = {
        jazzCashName,
        jazzCashNumber,
        easyPaisaName,
        easyPaisaNumber,
        sadaPayName,
        sadaPayNumber,
        nayaPayName,
        nayaPayNumber,
        bankName,
        bankAccountName,
        bankAccountNumber,
        cryptoNetwork,
        cryptoWalletAddress,
        cryptoUsdRate: Number(cryptoUsdRate) || 280,
      };
      if (jazzCashQrDraft !== undefined) patch.jazzCashQrImage = jazzCashQrDraft;
      if (easyPaisaQrDraft !== undefined) patch.easyPaisaQrImage = easyPaisaQrDraft;
      if (sadaPayQrDraft !== undefined) patch.sadaPayQrImage = sadaPayQrDraft;
      if (nayaPayQrDraft !== undefined) patch.nayaPayQrImage = nayaPayQrDraft;
      if (bankQrDraft !== undefined) patch.bankQrImage = bankQrDraft;
      if (cryptoQrDraft !== undefined) patch.cryptoQrImage = cryptoQrDraft;
      await handleUpdateSettings(
        patch,
        'Saved — payment accounts and QR codes are live on the Deposit page.'
      );
    } finally {
      setSavingAccounts(false);
    }
  };

  const handleUpdateSettings = async (patch: Record<string, unknown>, label: string) => {
    try {
      await apiRequest('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      flash('ok', label);
      await fetchOverview();
      onSettingsChanged();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Failed to update settings.');
    }
  };

  const handleReviewTx = async (id: string, action: 'approve' | 'reject') => {
    try {
      await apiRequest(`/api/admin/transactions/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      flash('ok', `Request ${action}d.`);
      fetchOverview();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Failed to review request.');
    }
  };

  const handleUserBalance = async (u: PublicUser, mode: 'add' | 'subtract' | 'set') => {
    const val = Number(balanceInputs[u.id] || 0);
    if (!Number.isFinite(val) || val < 0) {
      flash('err', 'Enter a valid PKR amount.');
      return;
    }
    try {
      await apiRequest(`/api/admin/users/${u.id}/balance`, {
        method: 'POST',
        body: JSON.stringify({ mode, amount: val }),
      });
      flash('ok', `Updated ${u.name}'s balance.`);
      fetchOverview();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Failed to update balance.');
    }
  };

  const handleToggleBlockUser = async (u: PublicUser) => {
    try {
      const nextBlocked = !u.blocked;
      await apiRequest(`/api/admin/users/${u.id}/block`, {
        method: 'POST',
        body: JSON.stringify({ blocked: nextBlocked }),
      });
      flash(
        'ok',
        nextBlocked
          ? `${u.name} blocked and signed out.`
          : `${u.name} unblocked.`
      );
      fetchOverview();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Failed to update player status.');
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      flash('ok', 'Admin password updated and other devices signed out.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to update password.');
    }
  };

  const pendingTxCount =
    overview?.transactions.filter((t) => t.status === 'pending').length || 0;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-5 py-4 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3.5 border-b border-[#2A2C30]">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-amber-400 font-medium mb-0.5">
            <Shield className="w-3.5 h-3.5" />
            Admin Control Center
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Flight Control & Pakistani Wallet Requests
          </h1>
        </div>
        <button
          type="button"
          onClick={fetchOverview}
          className="h-8 px-3 rounded-lg bg-[#1B1C1E] hover:bg-[#26272B] border border-[#2A2C30] text-xs font-medium text-neutral-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Data
        </button>
      </div>

      {/* Live Master Strip */}
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <div className="text-[11px] text-neutral-400">Live Altitude</div>
            <div
              className={`font-mono text-3xl font-bold tabular-nums ${
                flight.phase === 'CRASHED'
                  ? 'text-[#E5092F]'
                  : flight.phase === 'FLYING'
                  ? flight.multiplier >= 10
                    ? 'text-amber-400'
                    : 'text-[#4ADE80]'
                  : 'text-neutral-300'
              }`}
            >
              {flight.phase === 'WAITING'
                ? `${(flight.countdownMs / 1000).toFixed(1)}s`
                : `${flight.multiplier.toFixed(2)}x`}
            </div>
          </div>

          <div className="h-9 w-px bg-[#2A2C30] hidden sm:block" />

          <div className="space-y-0.5 text-xs">
            <div className="text-neutral-400">
              Phase: <span className="font-semibold text-white">{flight.phase}</span>
              <span aria-hidden="true" className="mx-2 text-neutral-600">·</span>
              Round <span className="font-mono text-white">#{flight.roundNumber}</span>
            </div>
            <div className="text-neutral-400">
              Active target:{' '}
              <span className="font-mono text-amber-400">
                {overview?.currentTargetActive
                  ? `${overview.currentTargetActive.toFixed(2)}x`
                  : overview?.settings.nextCrashTarget
                  ? `${overview.settings.nextCrashTarget.toFixed(2)}x (next)`
                  : flight.flightMode === 'free'
                  ? 'Unlimited (Stop manually)'
                  : 'Auto RNG'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {flight.phase !== 'FLYING' && (
            <button
              type="button"
              onClick={handleStartNow}
              className="h-10 px-4 rounded-xl bg-[#28B800] hover:bg-[#24A600] text-white font-display font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              Takeoff Now
            </button>
          )}
          <button
            type="button"
            disabled={flight.phase !== 'FLYING'}
            onClick={handleStopNow}
            className="h-10 px-5 rounded-xl bg-[#E5092F] hover:bg-[#C8082A] disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-lg shadow-[#E5092F]/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <OctagonX className="w-3.5 h-3.5" />
            Stop Plane Now
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`px-4 py-2.5 rounded-xl text-sm ${
            msg.kind === 'ok'
              ? 'bg-[#28B800]/15 border border-[#28B800]/40 text-lime-200'
              : 'bg-[#E5092F]/15 border border-[#E5092F]/40 text-rose-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#1B1C1E] border border-[#2A2C30] w-fit overflow-x-auto">
        <button
          type="button"
          onClick={() => setSubTab('wallet')}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'wallet' ? 'bg-[#E5092F] text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          Requests & Accounts{pendingTxCount > 0 ? ` (${pendingTxCount})` : ''}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('games')}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'games' ? 'bg-[#E5092F] text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Gamepad2 className="w-3.5 h-3.5" />
          Games
        </button>
        <button
          type="button"
          onClick={() => setSubTab('flight')}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'flight' ? 'bg-[#E5092F] text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          Flight Control
        </button>
        <button
          type="button"
          onClick={() => setSubTab('users')}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'users' ? 'bg-[#E5092F] text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Players ({overview?.users.length || 0})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('support')}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'support' ? 'bg-[#E5092F] text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          Support{supportThreads.length > 0 ? ` (${supportThreads.length})` : ''}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('rounds')}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'rounds' ? 'bg-[#E5092F] text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          Round Log
        </button>
        <button
          type="button"
          onClick={() => setSubTab('security')}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'security' ? 'bg-amber-500 text-black font-bold' : 'text-amber-300 hover:text-amber-200'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Security
        </button>
        <button
          type="button"
          onClick={() => setSubTab('drive')}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            subTab === 'drive' ? 'bg-sky-500 text-white font-bold' : 'text-sky-300 hover:text-sky-200'
          }`}
        >
          <Cloud className="w-3.5 h-3.5" />
          Cloud &amp; Drive
        </button>
      </div>

      {loading && !overview ? (
        <p className="text-sm text-neutral-400 py-10 text-center">Loading admin controls...</p>
      ) : (
        <>
          {/* REQUESTS, LIMITS & JAZZCASH/EASYPAISA ACCOUNTS */}
          {subTab === 'wallet' && overview && (
            <div className="space-y-6">
              {/* Pending & All Requests Table */}
              <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white">
                      Deposit &amp; Withdrawal Requests
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Click any screenshot thumbnail to zoom and verify before approving.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#111214] border border-[#2A2C30] w-fit">
                    {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setTxFilter(status)}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          txFilter === status
                            ? 'bg-[#2C2D30] text-white'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        {status}
                        {status === 'pending' && pendingTxCount > 0 ? ` (${pendingTxCount})` : ''}
                      </button>
                    ))}
                  </div>
                </div>

                {(() => {
                  const filteredTx =
                    txFilter === 'all'
                      ? overview.transactions
                      : overview.transactions.filter((t) => t.status === txFilter);

                  if (filteredTx.length === 0) {
                    return (
                      <p className="text-sm text-neutral-500 py-8 text-center">
                        No {txFilter === 'all' ? '' : `${txFilter} `}requests yet.
                      </p>
                    );
                  }

                  return (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="text-xs text-neutral-400 border-b border-[#2A2C30]">
                          <tr>
                            <th className="py-2.5 pr-4 font-medium">Player</th>
                            <th className="py-2.5 pr-4 font-medium">Type &amp; Method</th>
                            <th className="py-2.5 pr-4 font-medium">Account Name &amp; Number</th>
                            <th className="py-2.5 pr-4 font-medium">Amount</th>
                            <th className="py-2.5 pr-4 font-medium">Status</th>
                            <th className="py-2.5 text-right font-medium">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2A2C30]">
                          {filteredTx.map((tx) => (
                            <tr key={tx.id}>
                              <td className="py-3 pr-4 text-white font-medium whitespace-nowrap">
                                {tx.userName}
                              </td>
                              <td className="py-3 pr-4 whitespace-nowrap">
                                <div className="capitalize text-white text-xs font-semibold">
                                  {tx.type}
                                </div>
                                <div className="text-[11px] text-neutral-400">{tx.method}</div>
                              </td>
                              <td className="py-3 pr-4">
                                <div className="text-xs font-semibold text-white">
                                  {tx.accountName}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs font-mono text-[#4ADE80]">
                                  <span>{tx.accountNumber}</span>
                                  <button
                                    type="button"
                                    onClick={() => copyNumber(tx.id, tx.accountNumber)}
                                    className="text-neutral-400 hover:text-white cursor-pointer"
                                    title="Copy number"
                                  >
                                    {copiedId === tx.id ? (
                                      <Check className="w-3 h-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                </div>
                                <div className="text-[11px] text-neutral-500 font-mono">
                                  {tx.reference}
                                </div>
                              </td>
                              <td
                                className={`py-3 pr-4 font-mono font-bold tabular-nums whitespace-nowrap ${
                                  tx.type === 'deposit' ? 'text-[#4ADE80]' : 'text-rose-400'
                                }`}
                              >
                                {formatPKR(tx.amount)}
                              </td>
                              <td
                                className={`py-3 pr-4 text-xs capitalize font-medium ${
                                  tx.status === 'approved'
                                    ? 'text-[#4ADE80]'
                                    : tx.status === 'rejected'
                                    ? 'text-rose-400'
                                    : 'text-amber-400'
                                }`}
                              >
                                {tx.status}
                              </td>
                              <td className="py-3 text-right whitespace-nowrap">
                                {tx.status === 'pending' ? (
                                  <div className="inline-flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleReviewTx(tx.id, 'approve')}
                                      className="h-8 px-3 rounded-lg bg-[#28B800] hover:bg-[#24A600] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleReviewTx(tx.id, 'reject')}
                                      className="h-8 px-3 rounded-lg bg-[#E5092F] hover:bg-[#C8082A] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                      Reject
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-xs text-neutral-500">Reviewed</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>

              {/* Admin JazzCash, EasyPaisa & Bank QR Receiving Accounts */}
              <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Receiving Accounts &amp; QR Codes (Shown on Deposit Page)
                  </h2>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Add your numbers, names, and QR code pictures for players to scan and pay.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* JazzCash */}
                  <div className="space-y-3 p-4 rounded-xl bg-[#111214] border border-[#2A2C30]">
                    <div className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" />
                      JazzCash Account &amp; QR
                    </div>
                    <input
                      type="text"
                      value={jazzCashName}
                      onChange={(e) => setJazzCashName(e.target.value)}
                      placeholder="JazzCash account name"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-rose-400"
                    />
                    <input
                      type="text"
                      value={jazzCashNumber}
                      onChange={(e) => setJazzCashNumber(e.target.value)}
                      placeholder="03001234567"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-rose-400"
                    />
                    {(() => {
                      const previewUrl =
                        jazzCashQrDraft === null
                          ? ''
                          : jazzCashQrDraft || overview.settings.jazzCashQrUrl || '';
                      return (
                        <div className="space-y-2 pt-1">
                          {previewUrl && (
                            <div className="flex items-center gap-2.5 bg-[#1B1C1E] border border-[#2A2C30] rounded-lg p-2">
                              <button
                                type="button"
                                onClick={() => setLightbox({ src: previewUrl, title: 'JazzCash QR Code' })}
                                className="bg-white p-1 rounded shrink-0 cursor-pointer"
                              >
                                <img src={previewUrl} alt="JazzCash QR" className="w-12 h-12 object-contain" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setJazzCashQrDraft(null)}
                                className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove QR
                              </button>
                            </div>
                          )}
                          <label className="w-full h-9 rounded-lg border border-dashed border-white/20 hover:border-rose-400 bg-[#1B1C1E] text-xs font-semibold text-neutral-200 flex items-center justify-center gap-1.5 cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" />
                            {previewUrl ? 'Replace QR Code' : 'Upload JazzCash QR'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => handlePickQr('jazzCash', e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      );
                    })()}
                  </div>

                  {/* EasyPaisa */}
                  <div className="space-y-3 p-4 rounded-xl bg-[#111214] border border-[#2A2C30]">
                    <div className="text-xs font-bold text-[#4ADE80] flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" />
                      EasyPaisa Account &amp; QR
                    </div>
                    <input
                      type="text"
                      value={easyPaisaName}
                      onChange={(e) => setEasyPaisaName(e.target.value)}
                      placeholder="EasyPaisa account name"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#28B800]"
                    />
                    <input
                      type="text"
                      value={easyPaisaNumber}
                      onChange={(e) => setEasyPaisaNumber(e.target.value)}
                      placeholder="03451234567"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#28B800]"
                    />
                    {(() => {
                      const previewUrl =
                        easyPaisaQrDraft === null
                          ? ''
                          : easyPaisaQrDraft || overview.settings.easyPaisaQrUrl || '';
                      return (
                        <div className="space-y-2 pt-1">
                          {previewUrl && (
                            <div className="flex items-center gap-2.5 bg-[#1B1C1E] border border-[#2A2C30] rounded-lg p-2">
                              <button
                                type="button"
                                onClick={() => setLightbox({ src: previewUrl, title: 'EasyPaisa QR Code' })}
                                className="bg-white p-1 rounded shrink-0 cursor-pointer"
                              >
                                <img src={previewUrl} alt="EasyPaisa QR" className="w-12 h-12 object-contain" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEasyPaisaQrDraft(null)}
                                className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove QR
                              </button>
                            </div>
                          )}
                          <label className="w-full h-9 rounded-lg border border-dashed border-white/20 hover:border-[#4ADE80] bg-[#1B1C1E] text-xs font-semibold text-neutral-200 flex items-center justify-center gap-1.5 cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" />
                            {previewUrl ? 'Replace QR Code' : 'Upload EasyPaisa QR'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => handlePickQr('easyPaisa', e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Universal QR Wallet */}
                  <div className="space-y-3 p-4 rounded-xl bg-[#111214] border border-[#2A2C30]">
                    <div className="text-xs font-bold text-sky-400 flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" />
                      Universal QR Wallet
                    </div>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Bank name (e.g. Meezan / HBL)"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-sky-400"
                    />
                    <input
                      type="text"
                      value={bankAccountName}
                      onChange={(e) => setBankAccountName(e.target.value)}
                      placeholder="Account title"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-sky-400"
                    />
                    <input
                      type="text"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value)}
                      placeholder="Account / IBAN number"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-sky-400"
                    />
                    {(() => {
                      const previewUrl =
                        bankQrDraft === null
                          ? ''
                          : bankQrDraft || overview.settings.bankQrUrl || '';
                      return (
                        <div className="space-y-2 pt-1">
                          {previewUrl && (
                            <div className="flex items-center gap-2.5 bg-[#1B1C1E] border border-[#2A2C30] rounded-lg p-2">
                              <button
                                type="button"
                                onClick={() => setLightbox({ src: previewUrl, title: 'Bank / Universal QR Code' })}
                                className="bg-white p-1 rounded shrink-0 cursor-pointer"
                              >
                                <img src={previewUrl} alt="Bank QR" className="w-12 h-12 object-contain" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setBankQrDraft(null)}
                                className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove QR
                              </button>
                            </div>
                          )}
                          <label className="w-full h-9 rounded-lg border border-dashed border-white/20 hover:border-sky-400 bg-[#1B1C1E] text-xs font-semibold text-neutral-200 flex items-center justify-center gap-1.5 cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" />
                            {previewUrl ? 'Replace QR Code' : 'Upload Bank QR'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => handlePickQr('bank', e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      );
                    })()}
                  </div>

                  {/* SadaPay */}
                  <div className="space-y-3 p-4 rounded-xl bg-[#111214] border border-[#2A2C30]">
                    <div className="text-xs font-bold text-[#00D4A8] flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" />
                      SadaPay Account &amp; QR
                    </div>
                    <input
                      type="text"
                      value={sadaPayName}
                      onChange={(e) => setSadaPayName(e.target.value)}
                      placeholder="SadaPay account name"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00D4A8]"
                    />
                    <input
                      type="text"
                      value={sadaPayNumber}
                      onChange={(e) => setSadaPayNumber(e.target.value)}
                      placeholder="03001234567"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00D4A8]"
                    />
                    {(() => {
                      const previewUrl =
                        sadaPayQrDraft === null
                          ? ''
                          : sadaPayQrDraft || overview.settings.sadaPayQrUrl || '';
                      return (
                        <div className="space-y-2 pt-1">
                          {previewUrl && (
                            <div className="flex items-center gap-2.5 bg-[#1B1C1E] border border-[#2A2C30] rounded-lg p-2">
                              <button
                                type="button"
                                onClick={() => setLightbox({ src: previewUrl, title: 'SadaPay QR Code' })}
                                className="bg-white p-1 rounded shrink-0 cursor-pointer"
                              >
                                <img src={previewUrl} alt="SadaPay QR" className="w-12 h-12 object-contain" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setSadaPayQrDraft(null)}
                                className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove QR
                              </button>
                            </div>
                          )}
                          <label className="w-full h-9 rounded-lg border border-dashed border-white/20 hover:border-[#00D4A8] bg-[#1B1C1E] text-xs font-semibold text-neutral-200 flex items-center justify-center gap-1.5 cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" />
                            {previewUrl ? 'Replace QR Code' : 'Upload SadaPay QR'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => handlePickQr('sadaPay', e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      );
                    })()}
                  </div>

                  {/* NayaPay */}
                  <div className="space-y-3 p-4 rounded-xl bg-[#111214] border border-[#2A2C30]">
                    <div className="text-xs font-bold text-[#FF8A33] flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" />
                      NayaPay Account &amp; QR
                    </div>
                    <input
                      type="text"
                      value={nayaPayName}
                      onChange={(e) => setNayaPayName(e.target.value)}
                      placeholder="NayaPay account name"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF8A33]"
                    />
                    <input
                      type="text"
                      value={nayaPayNumber}
                      onChange={(e) => setNayaPayNumber(e.target.value)}
                      placeholder="03001234567"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FF8A33]"
                    />
                    {(() => {
                      const previewUrl =
                        nayaPayQrDraft === null
                          ? ''
                          : nayaPayQrDraft || overview.settings.nayaPayQrUrl || '';
                      return (
                        <div className="space-y-2 pt-1">
                          {previewUrl && (
                            <div className="flex items-center gap-2.5 bg-[#1B1C1E] border border-[#2A2C30] rounded-lg p-2">
                              <button
                                type="button"
                                onClick={() => setLightbox({ src: previewUrl, title: 'NayaPay QR Code' })}
                                className="bg-white p-1 rounded shrink-0 cursor-pointer"
                              >
                                <img src={previewUrl} alt="NayaPay QR" className="w-12 h-12 object-contain" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setNayaPayQrDraft(null)}
                                className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove QR
                              </button>
                            </div>
                          )}
                          <label className="w-full h-9 rounded-lg border border-dashed border-white/20 hover:border-[#FF8A33] bg-[#1B1C1E] text-xs font-semibold text-neutral-200 flex items-center justify-center gap-1.5 cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" />
                            {previewUrl ? 'Replace QR Code' : 'Upload NayaPay QR'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => handlePickQr('nayaPay', e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Crypto ($1–$1,000 USD) */}
                  <div className="space-y-3 p-4 rounded-xl bg-[#111214] border border-[#26A17B]/45">
                    <div className="text-xs font-bold text-[#26A17B] flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" />
                      Crypto Wallet ($1–$1,000 USD)
                    </div>
                    <select
                      value={cryptoNetwork}
                      onChange={(e) => setCryptoNetwork(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-sm text-white focus:outline-none focus:border-[#26A17B]"
                    >
                      <option value="USDT TRC20">USDT TRC20</option>
                      <option value="USDT BEP20">USDT BEP20</option>
                      <option value="USDT ERC20">USDT ERC20</option>
                      <option value="BTC">Bitcoin (BTC)</option>
                      <option value="Binance Pay">Binance Pay ID</option>
                    </select>
                    <input
                      type="text"
                      value={cryptoWalletAddress}
                      onChange={(e) => setCryptoWalletAddress(e.target.value)}
                      placeholder="Wallet address / Binance Pay ID"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#26A17B]"
                    />
                    <label className="block space-y-1">
                      <span className="text-[11px] text-neutral-400">USD to PKR Rate (1 USD = ? PKR)</span>
                      <input
                        type="number"
                        min={1}
                        max={2000}
                        step="0.5"
                        value={cryptoUsdRate}
                        onChange={(e) => setCryptoUsdRate(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-xs text-[#F5B942] focus:outline-none focus:border-[#26A17B]"
                      />
                    </label>
                    {(() => {
                      const previewUrl =
                        cryptoQrDraft === null
                          ? ''
                          : cryptoQrDraft || overview.settings.cryptoQrUrl || '';
                      return (
                        <div className="space-y-2 pt-1">
                          {previewUrl && (
                            <div className="flex items-center gap-2.5 bg-[#1B1C1E] border border-[#2A2C30] rounded-lg p-2">
                              <button
                                type="button"
                                onClick={() => setLightbox({ src: previewUrl, title: 'Crypto QR Code' })}
                                className="bg-white p-1 rounded shrink-0 cursor-pointer"
                              >
                                <img src={previewUrl} alt="Crypto QR" className="w-12 h-12 object-contain" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setCryptoQrDraft(null)}
                                className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove QR
                              </button>
                            </div>
                          )}
                          <label className="w-full h-9 rounded-lg border border-dashed border-white/20 hover:border-[#26A17B] bg-[#1B1C1E] text-xs font-semibold text-neutral-200 flex items-center justify-center gap-1.5 cursor-pointer">
                            <ImagePlus className="w-3.5 h-3.5" />
                            {previewUrl ? 'Replace QR Code' : 'Upload Crypto QR'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => handlePickQr('crypto', e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={savingAccounts}
                    onClick={handleSaveAccountsAndQr}
                    className="h-10 px-5 rounded-lg bg-[#28B800] hover:bg-[#24A600] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {savingAccounts ? 'Saving...' : 'Save Payment Accounts & QR Codes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJazzCashName('');
                      setJazzCashNumber('');
                      setEasyPaisaName('');
                      setEasyPaisaNumber('');
                      setSadaPayName('');
                      setSadaPayNumber('');
                      setNayaPayName('');
                      setNayaPayNumber('');
                      setBankName('');
                      setBankAccountName('');
                      setBankAccountNumber('');
                      setJazzCashQrDraft(null);
                      setEasyPaisaQrDraft(null);
                      setSadaPayQrDraft(null);
                      setNayaPayQrDraft(null);
                      setBankQrDraft(null);
                      setCryptoWalletAddress('');
                      setCryptoQrDraft(null);
                      handleUpdateSettings(
                        {
                          jazzCashName: '',
                          jazzCashNumber: '',
                          easyPaisaName: '',
                          easyPaisaNumber: '',
                          sadaPayName: '',
                          sadaPayNumber: '',
                          nayaPayName: '',
                          nayaPayNumber: '',
                          bankName: '',
                          bankAccountName: '',
                          bankAccountNumber: '',
                          cryptoWalletAddress: '',
                          jazzCashQrImage: null,
                          easyPaisaQrImage: null,
                          sadaPayQrImage: null,
                          nayaPayQrImage: null,
                          bankQrImage: null,
                          cryptoQrImage: null,
                        },
                        'All payment numbers and QR codes cleared.'
                      );
                    }}
                    className="h-10 px-4 rounded-lg border border-[#2A2C30] text-neutral-300 hover:text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* PKR Min/Max Limits & Approval Mode */}
              <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6">
                <h2 className="font-display text-lg font-semibold text-white mb-4">
                  Deposit & Withdrawal Limits (PKR)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1.5">
                      Minimum Limit (PKR)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={minLimitInput}
                      onChange={(e) => setMinLimitInput(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-base font-bold text-white tabular-nums focus:outline-none focus:border-[#28B800]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1.5">
                      Maximum Limit (PKR)
                    </label>
                    <input
                      type="number"
                      min={10}
                      value={maxLimitInput}
                      onChange={(e) => setMaxLimitInput(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-base font-bold text-white tabular-nums focus:outline-none focus:border-[#28B800]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateSettings(
                        {
                          minLimit: Number(minLimitInput),
                          maxLimit: Number(maxLimitInput),
                        },
                        `Limits updated to ${minLimitInput} – ${maxLimitInput} PKR`
                      )
                    }
                    className="h-11 rounded-lg bg-[#28B800] hover:bg-[#24A600] text-white font-semibold text-sm cursor-pointer"
                  >
                    Save Limits
                  </button>
                </div>

                <div className="mt-5 pt-4 border-t border-[#2A2C30] flex flex-wrap gap-6 text-sm text-neutral-300">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={overview.settings.autoApproveDeposits}
                      onChange={(e) =>
                        handleUpdateSettings(
                          { autoApproveDeposits: e.target.checked },
                          `Auto-approve deposits ${e.target.checked ? 'enabled' : 'disabled'}`
                        )
                      }
                      className="accent-[#28B800] w-4 h-4 cursor-pointer"
                    />
                    Auto-approve deposits (off = manual request queue)
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={overview.settings.autoApproveWithdrawals}
                      onChange={(e) =>
                        handleUpdateSettings(
                          { autoApproveWithdrawals: e.target.checked },
                          `Auto-approve withdrawals ${e.target.checked ? 'enabled' : 'disabled'}`
                        )
                      }
                      className="accent-[#28B800] w-4 h-4 cursor-pointer"
                    />
                    Auto-approve withdrawals
                  </label>
                </div>
              </div>

              {/* Single Locked Admin Account Security */}
              <form
                onSubmit={handleChangeAdminPassword}
                className="rounded-2xl bg-[#1B1C1E] border border-amber-500/30 p-5 sm:p-6 space-y-4"
              >
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Locked Admin Account Security
                  </h2>
                  <p className="text-xs text-neutral-400 mt-1">
                    Only <span className="font-mono text-amber-300">earningplatformservice@gmail.com</span> can access Admin controls. No other user can register or be promoted to Admin.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1.5">
                      Current Password
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#111214] border border-[#2A2C30] text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1.5">
                      New Password (min 8 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New strong password"
                      className="w-full h-11 px-3.5 rounded-lg bg-[#111214] border border-[#2A2C30] text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-11 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm cursor-pointer"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* FLIGHT CONTROL TAB */}
          {subTab === 'flight' && overview && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6 space-y-5">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Target Crash Multiplier
                  </h2>
                  <p className="text-xs text-neutral-400 mt-1">
                    Set exact multiplier height for current or next round.
                  </p>
                </div>

                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="1.01"
                    max="1000"
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value)}
                    className="flex-1 h-11 px-3.5 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-lg font-bold text-white tabular-nums focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => handleSetTarget(Number(targetInput))}
                    className="h-11 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Lock Target
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetTarget(null)}
                    className="h-11 px-4 rounded-lg border border-[#2A2C30] text-neutral-300 hover:text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Clear
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {QUICK_TARGETS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleSetTarget(t)}
                      className="h-9 rounded-lg bg-[#111214] hover:bg-[#26272B] border border-[#2A2C30] text-xs font-mono font-semibold text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {t >= 10 ? `${t.toFixed(0)}x` : `${t.toFixed(1)}x`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6 space-y-5">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Flight Mode & Speed
                  </h2>
                  <p className="text-xs text-neutral-400 mt-1">
                    Use Free Fly to keep the plane soaring until you press Stop Plane Now.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'auto', label: 'Auto Random' },
                      { id: 'manual', label: 'Manual Target' },
                      { id: 'free', label: 'Free Fly' },
                    ] as { id: FlightControlMode; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        handleUpdateSettings(
                          { flightMode: m.id },
                          `Flight mode set to ${m.label}`
                        )
                      }
                      className={`h-11 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        overview.settings.flightMode === m.id
                          ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                          : 'bg-[#111214] border-[#2A2C30] text-neutral-300 hover:border-neutral-500'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs text-neutral-400 mb-2">Climb Speed</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { v: 0.75, label: '0.75x Calm' },
                      { v: 1, label: '1.0x Standard' },
                      { v: 1.5, label: '1.5x Fast' },
                    ].map((sp) => (
                      <button
                        key={sp.v}
                        type="button"
                        onClick={() =>
                          handleUpdateSettings(
                            { flightSpeed: sp.v },
                            `Flight speed set to ${sp.v}x`
                          )
                        }
                        className={`h-9 rounded-lg text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          overview.settings.flightSpeed === sp.v
                            ? 'bg-[#28B800]/20 border-[#28B800] text-lime-300'
                            : 'bg-[#111214] border-[#2A2C30] text-neutral-300 hover:border-neutral-500'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-xs text-neutral-400 mb-1.5">
                      Countdown Before Takeoff (seconds)
                    </label>
                    <input
                      type="number"
                      min={3}
                      max={30}
                      value={waitingSecInput}
                      onChange={(e) => setWaitingSecInput(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateSettings(
                        { waitingSeconds: Number(waitingSecInput) },
                        'Countdown duration updated.'
                      )
                    }
                    className="h-10 px-4 rounded-lg bg-[#2C2D30] hover:bg-[#3A3C42] text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* USERS TAB */}
          {subTab === 'users' && overview && (
            <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-neutral-400 border-b border-[#2A2C30]">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Account</th>
                    <th className="py-2.5 pr-4 font-medium">Provider</th>
                    <th className="py-2.5 pr-4 font-medium">Role</th>
                    <th className="py-2.5 pr-4 font-medium">Balance</th>
                    <th className="py-2.5 text-right font-medium">Adjust PKR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2C30]">
                  {overview.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-white">{u.name}</div>
                        <div className="text-xs text-neutral-400">
                          {u.email || (u.phone ? `+92 ${u.phone}` : u.id)}
                        </div>
                      </td>
                      <td className="py-3 pr-4 capitalize text-neutral-300 text-xs">
                        {u.provider}
                      </td>
                      <td className="py-3 pr-4 capitalize text-xs text-amber-300">
                        {u.role}
                      </td>
                      <td className="py-3 pr-4 font-mono font-bold text-[#4ADE80] tabular-nums whitespace-nowrap">
                        {formatPKR(u.balance)}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            placeholder="PKR"
                            value={balanceInputs[u.id] || ''}
                            onChange={(e) =>
                              setBalanceInputs((prev) => ({
                                ...prev,
                                [u.id]: e.target.value,
                              }))
                            }
                            className="w-24 h-8 px-2 rounded bg-[#111214] border border-[#2A2C30] font-mono text-xs text-white focus:outline-none focus:border-[#28B800]"
                          />
                          <button
                            type="button"
                            onClick={() => handleUserBalance(u, 'add')}
                            className="h-8 px-2.5 rounded bg-[#28B800]/20 hover:bg-[#28B800]/35 text-lime-300 text-xs font-semibold cursor-pointer"
                          >
                            +Add
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUserBalance(u, 'subtract')}
                            className="h-8 px-2.5 rounded bg-[#E5092F]/20 hover:bg-[#E5092F]/35 text-rose-300 text-xs font-semibold cursor-pointer"
                          >
                            −Sub
                          </button>
                          {u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleToggleBlockUser(u)}
                              className={`h-8 px-2.5 rounded text-xs font-semibold cursor-pointer ${
                                u.blocked
                                  ? 'bg-[#28B800]/20 hover:bg-[#28B800]/35 text-lime-300'
                                  : 'bg-[#2A2C30] hover:bg-[#E5092F]/30 text-neutral-300 hover:text-rose-300'
                              }`}
                            >
                              {u.blocked ? 'Unblock' : 'Block'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* SUPPORT CHAT INBOX TAB */}
          {subTab === 'support' && overview && (
            <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] overflow-hidden grid grid-cols-1 md:grid-cols-[290px_1fr] min-h-[460px]">
              {/* Player Thread List */}
              <div className="border-b md:border-b-0 md:border-r border-[#2A2C30] flex flex-col max-h-[520px]">
                <div className="px-4 py-3 border-b border-[#2A2C30] text-xs font-semibold text-neutral-300">
                  Player Help Messages ({supportThreads.length})
                </div>
                {supportThreads.length === 0 ? (
                  <div className="p-6 text-center text-xs text-neutral-500">
                    No support messages from players yet.
                  </div>
                ) : (
                  <div className="overflow-y-auto divide-y divide-[#2A2C30]">
                    {supportThreads.map((t) => {
                      const player = overview.users.find((u) => u.id === t.userId);
                      const active = selectedThreadUserId === t.userId;
                      const waitingForReply = t.lastMsg.senderRole === 'user';
                      return (
                        <button
                          key={t.userId}
                          type="button"
                          onClick={() => setSelectedThreadUserId(t.userId)}
                          className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                            active ? 'bg-[#26272B]' : 'hover:bg-[#202124]'
                          }`}
                        >
                          <img
                            src={getAvatarSrc(player?.avatarId || 'fox')}
                            alt=""
                            className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-white/15"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white truncate">
                                {t.userName}
                              </span>
                              {waitingForReply && (
                                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                              {t.lastMsg.senderRole === 'admin' ? 'You: ' : ''}
                              {t.lastMsg.text}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Selected Thread Messages */}
              <div className="flex flex-col h-[480px] md:h-[520px]">
                {!selectedThreadUserId ? (
                  <div className="flex-1 flex items-center justify-center text-sm text-neutral-500 p-6 text-center">
                    Select a player conversation on the left to reply.
                  </div>
                ) : (
                  <>
                    <div className="px-4 py-3 border-b border-[#2A2C30] flex items-center justify-between gap-3">
                      {(() => {
                        const player = overview.users.find(
                          (u) => u.id === selectedThreadUserId
                        );
                        return (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={getAvatarSrc(player?.avatarId || 'fox')}
                              alt=""
                              className="w-8 h-8 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-white truncate">
                                {player?.name ||
                                  supportThreads.find(
                                    (t) => t.userId === selectedThreadUserId
                                  )?.userName ||
                                  'Player'}
                              </div>
                              <div className="text-[11px] text-neutral-400 truncate">
                                {player?.email ||
                                  (player?.phone ? `+92 ${player.phone}` : '')}
                                {player ? ` · ${formatPKR(player.balance)}` : ''}
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                      {activeThreadMessages.map((m) => {
                        const isAdmin = m.senderRole === 'admin';
                        return (
                          <div
                            key={m.id}
                            className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-sm ${
                                isAdmin
                                  ? 'bg-amber-500 text-black font-medium rounded-br-sm'
                                  : 'bg-[#111214] border border-[#2A2C30] text-neutral-100 rounded-bl-sm'
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{m.text}</p>
                              <div
                                className={`text-[10px] mt-1 ${
                                  isAdmin ? 'text-black/60 text-right' : 'text-neutral-500'
                                }`}
                              >
                                {new Date(m.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      <div ref={chatEndRef} />
                    </div>

                    <form
                      onSubmit={handleSendAdminReply}
                      className="p-3 border-t border-[#2A2C30] flex items-center gap-2 bg-[#141518]"
                    >
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Type reply to player..."
                        maxLength={500}
                        className="flex-1 h-10 px-3.5 rounded-xl bg-[#0E0E10] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        disabled={!replyText.trim() || sendingReply}
                        className="h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Reply
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {/* GAMES CATALOG TAB */}
          {subTab === 'games' && <AdminGamesTab onFlash={flash} />}

          {/* SECURITY & ACCESS LOCK TAB */}
          {subTab === 'security' && overview && (
            <AdminSecurityTab
              settings={overview.settings}
              securityLogs={overview.securityLogs || []}
              onSaveSettings={handleUpdateSettings}
              onRefreshOverview={fetchOverview}
              onFlash={flash}
            />
          )}

          {/* ROUND LOG TAB */}
          {subTab === 'rounds' && overview && (
            <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-neutral-400 border-b border-[#2A2C30]">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Round</th>
                    <th className="py-2.5 pr-4 font-medium">Multiplier</th>
                    <th className="py-2.5 pr-4 font-medium">Control Mode</th>
                    <th className="py-2.5 pr-4 font-medium">Bets</th>
                    <th className="py-2.5 pr-4 font-medium">Payouts</th>
                    <th className="py-2.5 text-right font-medium">Ended</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2C30]">
                  {overview.rounds.map((r, idx) => (
                    <tr key={`${r.id}-${r.roundNumber}-${idx}`}>
                      <td className="py-2.5 pr-4 font-mono text-neutral-300">
                        #{r.roundNumber}
                      </td>
                      <td
                        className={`py-2.5 pr-4 font-mono font-bold tabular-nums ${
                          r.crashPoint >= 10
                            ? 'text-fuchsia-400'
                            : r.crashPoint >= 2
                            ? 'text-violet-400'
                            : 'text-sky-400'
                        }`}
                      >
                        {r.crashPoint.toFixed(2)}x
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-neutral-400 capitalize">
                        {(r.controlSource || 'auto').replace('_', ' ')}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-neutral-300 tabular-nums">
                        {formatPKR(r.totalBets)} ({r.betCount})
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#4ADE80] tabular-nums">
                        {formatPKR(r.totalPayouts)}
                      </td>
                      <td className="py-2.5 text-right text-xs text-neutral-500 font-mono">
                        {new Date(r.endedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* CLOUD & GOOGLE DRIVE */}
          {subTab === 'drive' && <AdminDriveTab overview={overview} />}
        </>
      )}

      <ImageLightbox
        src={lightbox?.src || null}
        title={lightbox?.title}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
