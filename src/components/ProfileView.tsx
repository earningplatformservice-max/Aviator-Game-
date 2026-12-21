import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  History,
  LogOut,
  MessageCircle,
  Pencil,
  Send,
  Share2,
  UserCheck,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { AVATAR_OPTIONS, getAvatarSrc } from '../lib/avatars';
import { PWAInstallButton } from './PWAInstallButton';
import {
  AvatarId,
  PublicUser,
  SupportMessage,
  WalletTransaction,
} from '../types';

interface ProfileViewProps {
  user: PublicUser;
  minLimit: number;
  maxLimit: number;
  incomingSupportMsg: SupportMessage | null;
  onUserUpdated: (user: PublicUser) => void;
  onOpenWallet: (mode: 'deposit' | 'withdraw') => void;
  onLogout: () => void;
}

type ProfileSection = 'deposits' | 'withdrawals' | 'help' | 'invite';

export function ProfileView({
  user,
  minLimit,
  maxLimit,
  incomingSupportMsg,
  onUserUpdated,
  onOpenWallet,
  onLogout,
}: ProfileViewProps) {
  const [section, setSection] = useState<ProfileSection>('deposits');
  const [editingProfile, setEditingProfile] = useState(false);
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

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?ref=${user.inviteCode}`
      : `/?ref=${user.inviteCode}`;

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

  // Append incoming WebSocket support message for this user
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
  }, [messages, section]);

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
      setProfileFeedback('Cartoon avatar updated.');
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
      setEditingProfile(false);
      setProfileFeedback('Profile name saved.');
    } catch (err) {
      setProfileFeedback(err instanceof Error ? err.message : 'Could not save name.');
    } finally {
      setSavingProfile(false);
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

  const handleShareInvite = async () => {
    const shareText = `Join me on Aviator! Use my invite code ${user.inviteCode} to create your account: ${inviteUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Aviator Invite', text: shareText, url: inviteUrl });
        return;
      } catch {
        // fallback to copy
      }
    }
    copyText('invite-url', inviteUrl);
  };

  const deposits = transactions.filter((t) => t.type === 'deposit');
  const withdrawals = transactions.filter((t) => t.type === 'withdraw');

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Join Aviator with my invite code ${user.inviteCode}: ${inviteUrl}`
  )}`;

  return (
    <div className="max-w-2xl mx-auto px-3 sm:px-4 py-4 space-y-3.5">
      {/* Authentic Profile Header Card */}
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
          {/* Cartoon Avatar */}
          <div className="relative shrink-0 self-start">
            <img
              src={getAvatarSrc(user.avatarId)}
              alt={`${user.name} avatar`}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border-2 border-[#E5092F] bg-[#111214]"
            />
            <button
              type="button"
              onClick={() => setEditingProfile((v) => !v)}
              aria-label="Edit avatar and name"
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#28B800] hover:bg-[#24A600] border-2 border-[#1B1C1E] flex items-center justify-center text-white cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
            </button>
          </div>

          {/* Account Info */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                {user.name}
              </h1>
              <span className="text-[11px] font-medium text-neutral-400 capitalize">
                · {user.provider} account
              </span>
            </div>

            <div className="mt-0.5 text-xs text-neutral-400 truncate">
              {user.email || (user.phone ? `+92 ${user.phone}` : 'Registered Account')}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => copyText('user-id', user.inviteCode)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#111214] border border-[#2A2C30] font-mono text-neutral-200 hover:text-white cursor-pointer"
              >
                <span>ID: {user.inviteCode}</span>
                {copiedKey === 'user-id' ? (
                  <Check className="w-3 h-3 text-[#4ADE80]" />
                ) : (
                  <Copy className="w-3 h-3 text-neutral-400" />
                )}
              </button>
              <span className="text-neutral-400">
                Joined {new Date(user.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Balance Box */}
          <div className="sm:text-right shrink-0">
            <div className="text-[10px] text-neutral-400">
              {user.hasDeposited || user.balance > 0 ? 'Wallet Balance' : 'No Deposit Yet'}
            </div>
            <div className="font-mono text-xl font-bold text-[#4ADE80] tabular-nums">
              {formatPKR(user.balance, true)}
            </div>
            <div className="text-[10px] text-neutral-500 mt-0.5 font-mono">
              Limit {minLimit}–{maxLimit.toLocaleString('en-PK')} PKR
            </div>
          </div>
        </div>

        {/* Cartoon Avatar Picker + Name Editor */}
        {editingProfile && (
          <div className="mt-5 pt-5 border-t border-[#2A2C30] space-y-4">
            <div>
              <div className="text-xs font-semibold text-neutral-300 mb-2.5">
                Choose Your Cartoon Pilot Picture
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {AVATAR_OPTIONS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    disabled={savingProfile}
                    onClick={() => handleAvatarSelect(av.id)}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-2 transition-colors cursor-pointer ${
                      user.avatarId === av.id
                        ? 'bg-[#28B800]/15 border-[#28B800] text-white'
                        : 'bg-[#111214] border-[#2A2C30] text-neutral-400 hover:border-neutral-500'
                    }`}
                  >
                    <img
                      src={av.src}
                      alt={av.label}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover"
                    />
                    <span className="text-xs font-medium">{av.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSaveName} className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                minLength={2}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Your display name"
                className="flex-1 min-w-[200px] h-10 px-3.5 rounded-lg bg-[#111214] border border-[#2A2C30] text-sm text-white focus:outline-none focus:border-[#28B800]"
              />
              <button
                type="submit"
                disabled={savingProfile}
                className="h-10 px-5 rounded-lg bg-[#28B800] hover:bg-[#24A600] text-white text-sm font-semibold cursor-pointer"
              >
                Save Name
              </button>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="h-10 px-4 rounded-lg border border-[#2A2C30] text-neutral-300 hover:text-white text-xs font-medium cursor-pointer"
              >
                Done
              </button>
            </form>
          </div>
        )}

        {profileFeedback && (
          <p className="mt-3 text-xs text-[#4ADE80]">{profileFeedback}</p>
        )}

        {/* Side-by-Side Deposit & Withdrawal Action Row */}
        <div className="mt-3.5 pt-3.5 border-t border-[#2A2C30] grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onOpenWallet('deposit')}
            className="h-10 rounded-xl bg-[#28B800] hover:bg-[#24A600] text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowDownLeft className="w-4 h-4" />
            Deposit
          </button>
          <button
            type="button"
            onClick={() => onOpenWallet('withdraw')}
            className="h-10 rounded-xl bg-[#E5092F] hover:bg-[#C8082A] text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
            Withdraw
          </button>
        </div>
      </div>

      {/* Feature Switcher Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => setSection('deposits')}
          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
            section === 'deposits'
              ? 'bg-[#1B1C1E] border-[#28B800] text-white'
              : 'bg-[#16171A] border-[#2A2C30] text-neutral-300 hover:border-neutral-500'
          }`}
        >
          <History className="w-3.5 h-3.5 text-[#4ADE80] mb-1" />
          <div className="text-[11px] font-bold">Deposit History</div>
          <div className="text-[10px] text-neutral-400 font-mono tabular-nums mt-0.5">
            {deposits.length} records
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('withdrawals')}
          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
            section === 'withdrawals'
              ? 'bg-[#1B1C1E] border-[#E5092F] text-white'
              : 'bg-[#16171A] border-[#2A2C30] text-neutral-300 hover:border-neutral-500'
          }`}
        >
          <ArrowUpRight className="w-3.5 h-3.5 text-rose-400 mb-1" />
          <div className="text-[11px] font-bold">Transfer History</div>
          <div className="text-[10px] text-neutral-400 font-mono tabular-nums mt-0.5">
            {withdrawals.length} records
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('help')}
          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
            section === 'help'
              ? 'bg-[#1B1C1E] border-blue-500 text-white'
              : 'bg-[#16171A] border-[#2A2C30] text-neutral-300 hover:border-neutral-500'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5 text-sky-400 mb-1" />
          <div className="text-[11px] font-bold">Help & Support</div>
          <div className="text-[10px] text-neutral-400 mt-0.5">Chat with team</div>
        </button>

        <button
          type="button"
          onClick={() => setSection('invite')}
          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
            section === 'invite'
              ? 'bg-[#1B1C1E] border-amber-400 text-white'
              : 'bg-[#16171A] border-[#2A2C30] text-neutral-300 hover:border-neutral-500'
          }`}
        >
          <Share2 className="w-3.5 h-3.5 text-amber-400 mb-1" />
          <div className="text-[11px] font-bold">Share & Invite</div>
          <div className="text-[10px] text-neutral-400 font-mono mt-0.5">
            {user.inviteCode}
          </div>
        </button>
      </div>

      {/* Active Feature Panel */}
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-4">
        {/* DEPOSIT HISTORY */}
        {section === 'deposits' && (
          <div>
            <h2 className="font-display text-lg font-semibold text-white mb-4">
              Deposit History
            </h2>
            {loadingTx ? (
              <p className="text-sm text-neutral-400 py-8 text-center">Loading deposits...</p>
            ) : deposits.length === 0 ? (
              <p className="text-sm text-neutral-500 py-8 text-center">
                No deposits yet. Click Deposit above to send your first request.
              </p>
            ) : (
              <div className="divide-y divide-[#2A2C30]">
                {deposits.map((tx) => (
                  <div
                    key={tx.id}
                    className="py-3 flex items-start justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white">
                        {tx.method} · {tx.accountName}
                      </div>
                      <div className="text-xs font-mono text-neutral-400 mt-0.5">
                        {tx.accountNumber} · {tx.reference}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-[#4ADE80] tabular-nums">
                        +{formatPKR(tx.amount)}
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
        )}

        {/* TRANSFER / WITHDRAWAL HISTORY */}
        {section === 'withdrawals' && (
          <div>
            <h2 className="font-display text-lg font-semibold text-white mb-4">
              Transfer & Withdrawal History
            </h2>
            {loadingTx ? (
              <p className="text-sm text-neutral-400 py-8 text-center">Loading transfers...</p>
            ) : withdrawals.length === 0 ? (
              <p className="text-sm text-neutral-500 py-8 text-center">
                No withdrawal transfers yet.
              </p>
            ) : (
              <div className="divide-y divide-[#2A2C30]">
                {withdrawals.map((tx) => (
                  <div
                    key={tx.id}
                    className="py-3 flex items-start justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white">
                        {tx.method} · {tx.accountName}
                      </div>
                      <div className="text-xs font-mono text-neutral-400 mt-0.5">
                        {tx.accountNumber} · {tx.reference}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-rose-400 tabular-nums">
                        −{formatPKR(tx.amount)}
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
        )}

        {/* HELP & SUPPORT LIVE CHAT */}
        {section === 'help' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Help & Support Chat
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Message support directly about deposits, withdrawals, or your account.
              </p>
            </div>

            <div className="h-[210px] overflow-y-auto rounded-xl bg-[#111214] border border-[#2A2C30] p-3 space-y-2">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-neutral-500 text-center px-4">
                  No messages yet. Write below to start chatting with Support.
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.senderRole === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                        m.senderRole === 'user'
                          ? 'bg-[#28B800] text-white'
                          : 'bg-[#26272B] text-neutral-100 border border-[#3A3C42]'
                      }`}
                    >
                      <div className="text-[10px] opacity-80 mb-0.5 font-medium">
                        {m.senderRole === 'user' ? 'You' : 'Support Team'} ·{' '}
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
                placeholder="Write your message to Support..."
                className="flex-1 h-11 px-3.5 rounded-xl bg-[#111214] border border-[#2A2C30] text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={sendingChat || !chatText.trim()}
                className="h-11 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </form>
          </div>
        )}

        {/* SHARE & INVITE FRIENDS */}
        {section === 'invite' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Share & Invite Friends
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Share your invite code or link with friends so they can join Aviator.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#111214] border border-[#2A2C30] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-neutral-400">Your Invite Code</div>
                  <div className="font-mono text-2xl font-bold text-amber-400 tracking-wider">
                    {user.inviteCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('code', user.inviteCode)}
                  className="h-9 px-3.5 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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

              <div className="pt-3 border-t border-[#2A2C30] flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={inviteUrl}
                  className="flex-1 h-10 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] font-mono text-xs text-neutral-300"
                />
                <button
                  type="button"
                  onClick={handleShareInvite}
                  className="h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {copiedKey === 'invite-url' ? 'Link Copied' : 'Share Link'}
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-4 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-[#052E16] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Install App Card (Hidden automatically when already installed) */}
      <PWAInstallButton variant="card" />

      {/* Big ID Login / Switch Account Button */}
      <button
        type="button"
        onClick={onLogout}
        className="w-full h-11 rounded-xl bg-[#1B1C1E] hover:bg-[#26272B] border border-[#E5092F]/45 text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <UserCheck className="w-4 h-4 text-amber-400" />
        <span>ID Login / Switch Account</span>
        <span aria-hidden="true" className="text-neutral-600">·</span>
        <LogOut className="w-3.5 h-3.5 text-rose-400" />
        <span className="text-xs font-medium text-rose-300">Log Out</span>
      </button>
    </div>
  );
}
