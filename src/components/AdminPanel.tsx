import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  OctagonX,
  Play,
  RefreshCw,
  Send,
  Shield,
  Sliders,
  Target,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { getAvatarSrc } from '../lib/avatars';
import {
  AdminOverview,
  FlightControlMode,
  LiveFlightSnapshot,
  PublicUser,
  SupportMessage,
} from '../types';

interface AdminPanelProps {
  flight: LiveFlightSnapshot;
  onSettingsChanged: () => void;
  incomingSupportMsg?: SupportMessage | null;
}

type AdminSubTab = 'flight' | 'wallet' | 'users' | 'support' | 'rounds';

const QUICK_TARGETS = [1.2, 2.0, 3.5, 5.0, 10.0, 25.0, 50.0, 100.0];

export function AdminPanel({
  flight,
  onSettingsChanged,
  incomingSupportMsg,
}: AdminPanelProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('wallet');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Flight control inputs
  const [targetInput, setTargetInput] = useState('5.00');
  const [minLimitInput, setMinLimitInput] = useState('100');
  const [maxLimitInput, setMaxLimitInput] = useState('25000');
  const [waitingSecInput, setWaitingSecInput] = useState('6');
  const [jazzCashName, setJazzCashName] = useState('');
  const [jazzCashNumber, setJazzCashNumber] = useState('');
  const [easyPaisaName, setEasyPaisaName] = useState('');
  const [easyPaisaNumber, setEasyPaisaNumber] = useState('');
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
      </div>

      {loading && !overview ? (
        <p className="text-sm text-neutral-400 py-10 text-center">Loading admin controls...</p>
      ) : (
        <>
          {/* REQUESTS, LIMITS & JAZZCASH/EASYPAISA ACCOUNTS */}
          {subTab === 'wallet' && overview && (
            <div className="space-y-6">
              {/* Pending & All Requests Table */}
              <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6">
                <h2 className="font-display text-lg font-semibold text-white mb-4">
                  Deposit & Withdrawal Requests (JazzCash / EasyPaisa)
                </h2>
                {overview.transactions.length === 0 ? (
                  <p className="text-sm text-neutral-500 py-8 text-center">
                    No deposit or withdrawal requests received yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs text-neutral-400 border-b border-[#2A2C30]">
                        <tr>
                          <th className="py-2.5 pr-4 font-medium">Player</th>
                          <th className="py-2.5 pr-4 font-medium">Type & Method</th>
                          <th className="py-2.5 pr-4 font-medium">Account Name & Number</th>
                          <th className="py-2.5 pr-4 font-medium">Amount</th>
                          <th className="py-2.5 pr-4 font-medium">Status</th>
                          <th className="py-2.5 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2A2C30]">
                        {overview.transactions.map((tx) => (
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
                                    Approve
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
                )}
              </div>

              {/* Admin JazzCash & EasyPaisa Receiving Accounts */}
              <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 sm:p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold text-white">
                  Your Receiving Accounts (Shown on Deposit Screen)
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3 p-4 rounded-xl bg-[#111214] border border-[#2A2C30]">
                    <div className="text-xs font-bold text-rose-400">JazzCash Account</div>
                    <input
                      type="text"
                      value={jazzCashName}
                      onChange={(e) => setJazzCashName(e.target.value)}
                      placeholder="Enter your JazzCash name"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-rose-400"
                    />
                    <input
                      type="text"
                      value={jazzCashNumber}
                      onChange={(e) => setJazzCashNumber(e.target.value)}
                      placeholder="Enter your JazzCash number"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-rose-400"
                    />
                  </div>
                  <div className="space-y-3 p-4 rounded-xl bg-[#111214] border border-[#2A2C30]">
                    <div className="text-xs font-bold text-[#4ADE80]">EasyPaisa Account</div>
                    <input
                      type="text"
                      value={easyPaisaName}
                      onChange={(e) => setEasyPaisaName(e.target.value)}
                      placeholder="Enter your EasyPaisa name"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#28B800]"
                    />
                    <input
                      type="text"
                      value={easyPaisaNumber}
                      onChange={(e) => setEasyPaisaNumber(e.target.value)}
                      placeholder="Enter your EasyPaisa number"
                      className="w-full h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#28B800]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateSettings(
                        { jazzCashName, jazzCashNumber, easyPaisaName, easyPaisaNumber },
                        'Saved — your exact numbers are now shown to all players.'
                      )
                    }
                    className="h-10 px-5 rounded-lg bg-[#28B800] hover:bg-[#24A600] text-white text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Save Payment Accounts
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJazzCashName('');
                      setJazzCashNumber('');
                      setEasyPaisaName('');
                      setEasyPaisaNumber('');
                      handleUpdateSettings(
                        { jazzCashName: '', jazzCashNumber: '', easyPaisaName: '', easyPaisaNumber: '' },
                        'Payment numbers cleared.'
                      );
                    }}
                    className="h-10 px-4 rounded-lg border border-[#2A2C30] text-neutral-300 hover:text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Clear All
                  </button>
                </div>

                {/* Live Public Visibility Preview */}
                <div className="pt-3 border-t border-[#2A2C30] text-xs text-neutral-400 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    Live JazzCash:{' '}
                    <span className="font-mono text-white">
                      {overview.settings.jazzCashNumber
                        ? `${overview.settings.jazzCashName ? `${overview.settings.jazzCashName} · ` : ''}${overview.settings.jazzCashNumber}`
                        : 'Not set'}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-neutral-600">·</span>
                  <span>
                    Live EasyPaisa:{' '}
                    <span className="font-mono text-white">
                      {overview.settings.easyPaisaNumber
                        ? `${overview.settings.easyPaisaName ? `${overview.settings.easyPaisaName} · ` : ''}${overview.settings.easyPaisaNumber}`
                        : 'Not set'}
                    </span>
                  </span>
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
                        {r.controlSource.replace('_', ' ')}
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
        </>
      )}
    </div>
  );
}
