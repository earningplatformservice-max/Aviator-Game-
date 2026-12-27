import React, { useEffect, useState } from 'react';
import { RefreshCw, Save, SlidersHorizontal } from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import type { ArcadeControlConfig, ArcadeForcedOutcome, ArcadeGameId } from '../../types';

interface ArcadeMeta {
  gameId: ArcadeGameId;
  title: string;
  category: string;
}

interface ArcadeStatsRow {
  rounds: number;
  totalBets: number;
  totalPayouts: number;
}

export function ArcadeControlSection() {
  const [games, setGames] = useState<ArcadeMeta[]>([]);
  const [controls, setControls] = useState<Record<string, ArcadeControlConfig>>({});
  const [stats, setStats] = useState<Record<string, ArcadeStatsRow>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        controls: Record<string, ArcadeControlConfig>;
        stats: Record<string, ArcadeStatsRow>;
        games: ArcadeMeta[];
      }>('/api/admin/arcade/controls');
      setControls(res.controls || {});
      setStats(res.stats || {});
      setGames(res.games || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const updateField = (
    gameId: string,
    patch: Partial<ArcadeControlConfig>
  ) => {
    setControls((prev) => ({
      ...prev,
      [gameId]: { ...prev[gameId], ...patch },
    }));
  };

  const saveGame = async (gameId: string, title: string, override?: Partial<ArcadeControlConfig>) => {
    const payload = { ...controls[gameId], ...(override || {}) };
    setSavingId(gameId);
    setNotice(null);
    try {
      const res = await apiRequest<{ control: ArcadeControlConfig; stats: ArcadeStatsRow }>(
        `/api/admin/arcade/${gameId}/control`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      setControls((prev) => ({ ...prev, [gameId]: res.control }));
      setStats((prev) => ({ ...prev, [gameId]: res.stats }));
      setNotice(`Saved ${title} controls.`);
      window.setTimeout(() => setNotice(null), 2500);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-5 text-xs text-neutral-400">
        Loading arcade game controls...
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#1B1C1E] border border-[#2A2C30] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#F5B942]" />
            New Arcade Games Control (10 Games)
          </h3>
          <p className="text-[11px] text-neutral-400">
            Control win chance, bet limits, max multiplier, pause/resume, or force next round for every new game.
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

      {notice && (
        <div className="rounded-xl bg-[#28B800]/15 border border-[#28B800]/40 px-3.5 py-2 text-xs text-[#9DF78A]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {games.map((g) => {
          const c = controls[g.gameId];
          const s = stats[g.gameId] || { rounds: 0, totalBets: 0, totalPayouts: 0 };
          if (!c) return null;
          return (
            <div key={g.gameId} className="rounded-xl bg-[#141519] border border-[#2A2C30] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-white">{g.title}</div>
                  <div className="text-[10px] text-neutral-400 font-mono">
                    {s.rounds} rounds · Bets {formatPKR(s.totalBets)} · Paid {formatPKR(s.totalPayouts)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => saveGame(g.gameId, g.title, { enabled: !c.enabled })}
                  className={`h-7 px-3 rounded-lg text-[11px] font-bold cursor-pointer ${
                    c.enabled ? 'bg-[#28B800]/20 text-[#6BFF4F]' : 'bg-[#E5092F]/20 text-rose-300'
                  }`}
                >
                  {c.enabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <label className="space-y-1">
                  <span className="text-neutral-400">Win %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={c.winChancePercent}
                    onChange={(e) => updateField(g.gameId, { winChancePercent: Number(e.target.value) })}
                    className="w-full h-8 px-2 rounded-lg bg-[#0D0E12] border border-white/10 text-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-400">Min Bet</span>
                  <input
                    type="number"
                    min={5}
                    value={c.minBet}
                    onChange={(e) => updateField(g.gameId, { minBet: Number(e.target.value) })}
                    className="w-full h-8 px-2 rounded-lg bg-[#0D0E12] border border-white/10 text-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-neutral-400">Max Mult</span>
                  <input
                    type="number"
                    min={1.5}
                    value={c.maxMultiplier}
                    onChange={(e) => updateField(g.gameId, { maxMultiplier: Number(e.target.value) })}
                    className="w-full h-8 px-2 rounded-lg bg-[#0D0E12] border border-white/10 text-white font-mono"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-2">
                <select
                  value={c.forceNextOutcome}
                  onChange={(e) =>
                    updateField(g.gameId, { forceNextOutcome: e.target.value as ArcadeForcedOutcome })
                  }
                  className="h-8 flex-1 px-2 rounded-lg bg-[#0D0E12] border border-white/10 text-[11px] text-white"
                >
                  <option value="auto">Next: Auto (Fair RNG)</option>
                  <option value="win">Force: Win</option>
                  <option value="big_win">Force: Big Win</option>
                  <option value="loss">Force: Loss</option>
                </select>
                <button
                  type="button"
                  disabled={savingId === g.gameId}
                  onClick={() => saveGame(g.gameId, g.title)}
                  className="h-8 px-3 rounded-lg bg-[#F5B942] hover:brightness-110 text-black text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3 h-3" />
                  {savingId === g.gameId ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
