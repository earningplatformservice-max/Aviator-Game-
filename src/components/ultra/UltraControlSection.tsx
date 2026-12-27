import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Save, Search, Shield, SlidersHorizontal } from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import type { UltraControlConfig, UltraEngineType, UltraForcedOutcome, UltraGameId } from '../../types';

interface UltraGameMeta {
  gameId: UltraGameId;
  title: string;
  provider: string;
  engine: UltraEngineType;
  category: string;
}

interface UltraStatsRow {
  rounds: number;
  totalBets: number;
  totalPayouts: number;
}

const ENGINE_TABS: Array<{ id: 'all' | UltraEngineType; label: string }> = [
  { id: 'all', label: 'All (50)' },
  { id: 'slot', label: 'Slots (12)' },
  { id: 'crash', label: 'Crash (8)' },
  { id: 'grid', label: 'Grid (8)' },
  { id: 'table', label: 'Tables (8)' },
  { id: 'wheel', label: 'Wheels & Dice (7)' },
  { id: 'action', label: 'Sports & Arcade (7)' },
];

export function UltraControlSection() {
  const [games, setGames] = useState<UltraGameMeta[]>([]);
  const [controls, setControls] = useState<Record<string, UltraControlConfig>>({});
  const [stats, setStats] = useState<Record<string, UltraStatsRow>>({});
  const [filterEngine, setFilterEngine] = useState<'all' | UltraEngineType>('all');
  const [query, setQuery] = useState('');
  const [bulkWin, setBulkWin] = useState('45');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 3000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        games: UltraGameMeta[];
        controls: Record<string, UltraControlConfig>;
        stats: Record<string, UltraStatsRow>;
      }>('/api/admin/ultra/controls');
      setGames(res.games || []);
      setControls(res.controls || {});
      setStats(res.stats || {});
    } catch {
      flash('Failed to load Ultra games control.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return games.filter((g) => {
      if (filterEngine !== 'all' && g.engine !== filterEngine) return false;
      if (!q) return true;
      return g.title.toLowerCase().includes(q) || g.provider.toLowerCase().includes(q) || g.gameId.includes(q);
    });
  }, [games, filterEngine, query]);

  const totals = useMemo(() => {
    return games.reduce(
      (acc, g) => {
        const s = stats[g.gameId] || { rounds: 0, totalBets: 0, totalPayouts: 0 };
        return {
          rounds: acc.rounds + s.rounds,
          bets: acc.bets + s.totalBets,
          payouts: acc.payouts + s.totalPayouts,
        };
      },
      { rounds: 0, bets: 0, payouts: 0 }
    );
  }, [games, stats]);

  const updateField = (gameId: string, patch: Partial<UltraControlConfig>) => {
    setControls((prev) => ({ ...prev, [gameId]: { ...prev[gameId], ...patch } }));
  };

  const saveGame = async (gameId: string, title: string, override?: Partial<UltraControlConfig>) => {
    const payload = { ...controls[gameId], ...(override || {}) };
    setSavingId(gameId);
    try {
      const res = await apiRequest<{ control: UltraControlConfig; stats: UltraStatsRow }>(
        `/api/admin/ultra/${gameId}/control`,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      setControls((prev) => ({ ...prev, [gameId]: res.control }));
      setStats((prev) => ({ ...prev, [gameId]: res.stats }));
      flash(`Saved ${title}.`);
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Save failed.');
    } finally {
      setSavingId(null);
    }
  };

  const applyBulk = async (patch: Record<string, unknown>, label: string) => {
    setBulkBusy(true);
    try {
      const res = await apiRequest<{
        count: number;
        controls: Record<string, UltraControlConfig>;
        stats: Record<string, UltraStatsRow>;
      }>('/api/admin/ultra/bulk-control', {
        method: 'POST',
        body: JSON.stringify({ engine: filterEngine, ...patch }),
      });
      setControls(res.controls);
      setStats(res.stats);
      flash(`${label} (${res.count} games updated).`);
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Bulk update failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 text-xs text-neutral-400">
        Loading 50 Ultra Games admin control...
      </div>
    );
  }

  const profit = totals.bets - totals.payouts;

  return (
    <div className="rounded-2xl bg-[#1B1C1E] border border-[#F5B942]/35 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#F5B942]" />
            Ultra Realistic Games Control Center (50 Games)
          </h3>
          <p className="text-[11px] text-neutral-400">
            Complete control: Win %, ON/OFF, bet limits, max multiplier, force next result, and one-click bulk updates.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="h-8 px-3 rounded-lg bg-[#26272B] hover:bg-[#32343A] text-xs text-neutral-200 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="rounded-xl bg-[#121318] border border-white/10 p-2.5">
          <div className="text-[10px] text-neutral-400">Active / Total</div>
          <div className="font-mono font-bold text-white mt-0.5 tabular-nums">
            {games.filter((g) => controls[g.gameId]?.enabled).length} / {games.length}
          </div>
        </div>
        <div className="rounded-xl bg-[#121318] border border-white/10 p-2.5">
          <div className="text-[10px] text-neutral-400">Total Rounds</div>
          <div className="font-mono font-bold text-sky-300 mt-0.5 tabular-nums">{totals.rounds}</div>
        </div>
        <div className="rounded-xl bg-[#121318] border border-white/10 p-2.5">
          <div className="text-[10px] text-neutral-400">Total Bets</div>
          <div className="font-mono font-bold text-[#F5B942] mt-0.5 tabular-nums">{formatPKR(totals.bets)}</div>
        </div>
        <div className="rounded-xl bg-[#121318] border border-white/10 p-2.5">
          <div className="text-[10px] text-neutral-400">House Profit</div>
          <div className={`font-mono font-bold mt-0.5 tabular-nums ${profit >= 0 ? 'text-[#4ADE80]' : 'text-rose-400'}`}>
            {formatPKR(profit)}
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3.5 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Search + Engine Tabs */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search any of the 50 games..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#121318] border border-white/10 text-xs text-white focus:outline-none focus:border-[#F5B942]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ENGINE_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterEngine(t.id)}
              className={`h-8 px-3 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                filterEngine === t.id
                  ? 'bg-[#F5B942] border-[#FEF08A] text-[#111214]'
                  : 'bg-[#121318] border-white/10 text-neutral-300 hover:border-white/25'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk Controls */}
      <div className="rounded-xl bg-[#121318] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#F5B942] shrink-0" />
          <span className="text-neutral-300 font-semibold">Bulk ({filterEngine}):</span>
          <input
            type="number"
            min={0}
            max={100}
            value={bulkWin}
            onChange={(e) => setBulkWin(e.target.value)}
            className="w-14 h-7 px-2 rounded bg-[#0A0B0F] border border-white/15 font-mono text-white"
          />
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => applyBulk({ winChancePercent: Number(bulkWin) }, `Set Win ${bulkWin}%`)}
            className="h-7 px-2.5 rounded bg-[#F5B942] text-[#111214] font-bold cursor-pointer disabled:opacity-50"
          >
            Apply Win %
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => applyBulk({ enabled: true }, 'Enabled games')}
            className="h-7 px-2.5 rounded bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 font-bold cursor-pointer"
          >
            All ON
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => applyBulk({ enabled: false }, 'Paused games')}
            className="h-7 px-2.5 rounded bg-rose-600/25 border border-rose-500/40 text-rose-300 font-bold cursor-pointer"
          >
            All OFF
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => applyBulk({ forceNextOutcome: 'auto' }, 'Reset forced outcomes')}
            className="h-7 px-2.5 rounded bg-white/10 text-neutral-200 font-bold cursor-pointer"
          >
            Reset Next
          </button>
        </div>
      </div>

      {/* Per-Game Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[620px] overflow-y-auto pr-1">
        {filtered.map((g) => {
          const c = controls[g.gameId];
          const s = stats[g.gameId] || { rounds: 0, totalBets: 0, totalPayouts: 0 };
          if (!c) return null;
          return (
            <div key={g.gameId} className="rounded-xl bg-[#141519] border border-[#2A2C30] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">
                    {g.title} <span className="text-[10px] font-normal text-neutral-500">· {g.engine}</span>
                  </div>
                  <div className="text-[10px] text-neutral-400 font-mono tabular-nums">
                    {s.rounds} rnd · Bets {formatPKR(s.totalBets)} · Paid {formatPKR(s.totalPayouts)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => saveGame(g.gameId, g.title, { enabled: !c.enabled })}
                  className={`h-7 px-3 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 ${
                    c.enabled ? 'bg-[#28B800]/20 text-[#6BFF4F]' : 'bg-[#E5092F]/20 text-rose-300'
                  }`}
                >
                  {c.enabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                <label className="space-y-0.5">
                  <span className="text-neutral-400">Win %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={c.winChancePercent}
                    onChange={(e) => updateField(g.gameId, { winChancePercent: Number(e.target.value) })}
                    className="w-full h-7 px-1.5 rounded bg-[#0D0E12] border border-white/10 text-white font-mono"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-neutral-400">Min</span>
                  <input
                    type="number"
                    min={1}
                    value={c.minBet}
                    onChange={(e) => updateField(g.gameId, { minBet: Number(e.target.value) })}
                    className="w-full h-7 px-1.5 rounded bg-[#0D0E12] border border-white/10 text-white font-mono"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-neutral-400">Max Bet</span>
                  <input
                    type="number"
                    min={10}
                    value={c.maxBet}
                    onChange={(e) => updateField(g.gameId, { maxBet: Number(e.target.value) })}
                    className="w-full h-7 px-1.5 rounded bg-[#0D0E12] border border-white/10 text-white font-mono"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-neutral-400">Max ×</span>
                  <input
                    type="number"
                    min={2}
                    max={5000}
                    value={c.maxMultiplier}
                    onChange={(e) => updateField(g.gameId, { maxMultiplier: Number(e.target.value) })}
                    className="w-full h-7 px-1.5 rounded bg-[#0D0E12] border border-white/10 text-white font-mono"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={c.forceNextOutcome}
                  onChange={(e) => updateField(g.gameId, { forceNextOutcome: e.target.value as UltraForcedOutcome })}
                  className="flex-1 h-7 px-2 rounded bg-[#0D0E12] border border-white/10 text-[11px] text-white"
                >
                  <option value="auto">Next: Auto (Fair)</option>
                  <option value="win">Next: Force Win</option>
                  <option value="big_win">Next: Force Big Win</option>
                  <option value="loss">Next: Force Loss</option>
                </select>
                <button
                  type="button"
                  disabled={savingId === g.gameId}
                  onClick={() => saveGame(g.gameId, g.title)}
                  className="h-7 px-3 rounded bg-[#28B800] hover:bg-[#32D104] text-[11px] font-bold text-black flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3 h-3" />
                  {savingId === g.gameId ? '...' : 'Save'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
