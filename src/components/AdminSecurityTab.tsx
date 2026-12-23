import React, { useState } from 'react';
import {
  Lock,
  LogOut,
  ShieldCheck,
  Unlock,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { AppSettings, SecurityLogItem } from '../types';

interface AdminSecurityTabProps {
  settings: AppSettings;
  securityLogs: SecurityLogItem[];
  onSaveSettings: (patch: Record<string, unknown>, okMsg: string) => Promise<void>;
  onRefreshOverview: () => void;
  onFlash: (kind: 'ok' | 'err', text: string) => void;
}

export function AdminSecurityTab({
  settings,
  securityLogs,
  onSaveSettings,
  onRefreshOverview,
  onFlash,
}: AdminSecurityTabProps) {
  const [lockMessageDraft, setLockMessageDraft] = useState(
    settings.siteLockMessage ||
      'Website is temporarily locked by Admin for security updates. Please check back later.'
  );
  const [confirmKickAll, setConfirmKickAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const siteLocked = Boolean(settings.siteLocked);
  const allowRegistrations = settings.allowRegistrations !== false;

  const handleToggleSiteLock = async () => {
    setBusy(true);
    try {
      const next = !siteLocked;
      await onSaveSettings(
        {
          siteLocked: next,
          siteLockMessage: lockMessageDraft.trim(),
        },
        next
          ? 'Website locked! Only Owner Admin can access now.'
          : 'Website unlocked and open for players.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLockMessage = async () => {
    setBusy(true);
    try {
      await onSaveSettings(
        { siteLockMessage: lockMessageDraft.trim() },
        'Lock screen message updated.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSignups = async () => {
    setBusy(true);
    try {
      const next = !allowRegistrations;
      await onSaveSettings(
        { allowRegistrations: next },
        next ? 'New user signups enabled.' : 'New user signups paused.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleKickAllUsers = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ revokedCount: number }>(
        '/api/admin/security/logout-all',
        { method: 'POST' }
      );
      setConfirmKickAll(false);
      onFlash(
        'ok',
        `Signed out ${res.revokedCount} player session(s). Only Admin stays logged in.`
      );
      onRefreshOverview();
    } catch (e) {
      onFlash('err', e instanceof Error ? e.message : 'Could not sign out sessions.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Access Control Card */}
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Website Security &amp; Access Lock
              </h2>
              <p className="text-xs text-neutral-400">
                Keep full owner control, lock public access, and stop unauthorized logins.
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 border ${
              siteLocked
                ? 'bg-[#E5092F]/20 border-[#E5092F]/45 text-rose-300'
                : 'bg-[#28B800]/15 border-[#28B800]/40 text-[#4ADE80]'
            }`}
          >
            {siteLocked ? 'LOCKED' : 'ACTIVE'}
          </span>
        </div>

        {/* Toggle 1: Site Lock */}
        <div className="rounded-xl bg-[#121316] border border-[#2A2C30] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                {siteLocked ? (
                  <Lock className="w-4 h-4 text-rose-400" />
                ) : (
                  <Unlock className="w-4 h-4 text-[#4ADE80]" />
                )}
                <span>Lock Website (Admin Only Mode)</span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                When ON, regular users cannot access games, wallet, or accounts. Only Owner Admin can log in.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleSiteLock}
              className={`h-9 px-4 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                siteLocked
                  ? 'bg-[#28B800] hover:bg-[#23A100] text-white'
                  : 'bg-[#E5092F] hover:bg-[#C8082A] text-white'
              }`}
            >
              {siteLocked ? 'Unlock Website' : 'Lock Website Now'}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <input
              type="text"
              maxLength={220}
              value={lockMessageDraft}
              onChange={(e) => setLockMessageDraft(e.target.value)}
              placeholder="Message shown when site is locked..."
              className="flex-1 h-9 px-3 rounded-lg bg-[#1B1C1E] border border-[#2A2C30] text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveLockMessage}
              className="h-9 px-3.5 rounded-lg bg-[#26282E] hover:bg-[#32353D] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              Save Message
            </button>
          </div>
        </div>

        {/* Toggle 2: Allow New Signups */}
        <div className="rounded-xl bg-[#121316] border border-[#2A2C30] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#F5B942]" />
              <span>Allow New User Signups</span>
            </div>
            <p className="text-xs text-neutral-400 mt-0.5">
              Turn OFF to stop any new accounts from registering via Email or Mobile Number.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleToggleSignups}
            className={`h-9 px-4 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              allowRegistrations
                ? 'bg-[#28B800]/20 border border-[#28B800]/45 text-[#4ADE80]'
                : 'bg-[#E5092F]/20 border border-[#E5092F]/45 text-rose-300'
            }`}
          >
            {allowRegistrations ? 'Signups Open (Turn OFF)' : 'Signups Closed (Turn ON)'}
          </button>
        </div>

        {/* Kick All Player Sessions */}
        <div className="rounded-xl bg-[#121316] border border-[#2A2C30] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <LogOut className="w-4 h-4 text-rose-400" />
              <span>Sign Out All Other Users</span>
            </div>
            <p className="text-xs text-neutral-400 mt-0.5">
              Immediately disconnects every logged-in player session while keeping your Admin session active.
            </p>
          </div>

          {!confirmKickAll ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmKickAll(true)}
              className="h-9 px-4 rounded-lg bg-[#2A161A] hover:bg-[#3A1C22] border border-[#E5092F]/40 text-rose-300 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Kick All Users
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleKickAllUsers}
                className="h-9 px-3.5 rounded-lg bg-[#E5092F] hover:bg-[#C8082A] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Confirm Sign Out
              </button>
              <button
                type="button"
                onClick={() => setConfirmKickAll(false)}
                className="h-9 px-3 rounded-lg bg-[#26282E] text-xs font-semibold text-neutral-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active Protections Summary */}
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300 mb-3">
          Active Automatic Safeguards
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          {[
            { label: 'Brute-force lock', value: '5 tries → 10 min block' },
            { label: 'API rate shield', value: 'Per-IP request limit' },
            { label: 'Password hashing', value: 'Salted scrypt + timing-safe' },
            { label: 'Admin lock', value: 'Single owner email only' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-[#121316] border border-[#2A2C30] px-3 py-2.5"
            >
              <div className="text-neutral-400">{item.label}</div>
              <div className="text-[#4ADE80] font-semibold mt-0.5">{item.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Security Activity Log */}
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 overflow-x-auto">
        <h3 className="font-display text-sm font-bold text-white mb-3">
          Recent Security Activity ({securityLogs.length})
        </h3>
        {securityLogs.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4 text-center">
            No security events logged yet.
          </p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="text-neutral-400 border-b border-[#2A2C30]">
              <tr>
                <th className="py-2 pr-3 font-medium">Event</th>
                <th className="py-2 pr-3 font-medium">Detail</th>
                <th className="py-2 pr-3 font-medium">Actor</th>
                <th className="py-2 text-right font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2C30]">
              {securityLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 pr-3 font-mono font-bold text-amber-300 whitespace-nowrap">
                    {log.event}
                  </td>
                  <td className="py-2 pr-3 text-neutral-200">{log.detail}</td>
                  <td className="py-2 pr-3 text-neutral-400 whitespace-nowrap">
                    {log.actor}
                    {log.ip ? ` · ${log.ip}` : ''}
                  </td>
                  <td className="py-2 text-right text-neutral-500 font-mono whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
