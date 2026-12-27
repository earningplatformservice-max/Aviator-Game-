import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  CircleDot,
  Crown,
  Dices,
  Flame,
  Gamepad2,
  OctagonX,
  Plane,
  Play,
  RefreshCw,
  Rocket,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { ArcadeControlSection } from './arcade/ArcadeControlSection';
import { TrendingControlSection } from './trending/TrendingControlSection';
import { UltraControlSection } from './ultra/UltraControlSection';
import {
  AllGamesControlConfig,
  ChickenRoadForcedOutcome,
  CrashGameId,
  FlightControlMode,
  FortuneGemsForcedOutcome,
  GameControlOverview,
  GarudaForcedOutcome,
  LiveFlightSnapshot,
  MiniGameId,
  MoneyComingForcedOutcome,
  RouletteForcedOutcome,
  SportForcedOutcome,
  SportId,
  SuperAceForcedOutcome,
  UpDownForcedOutcome,
} from '../types';

interface GameControlDashboardProps {
  flight: LiveFlightSnapshot;
  extraCrashSnapshots?: Record<CrashGameId, LiveFlightSnapshot>;
  onSettingsChanged: () => void;
  onOpenLobbyManager: () => void;
  onBackHome: () => void;
}

export function GameControlDashboard({
  flight,
  extraCrashSnapshots,
  onSettingsChanged,
  onOpenLobbyManager,
  onBackHome,
}: GameControlDashboardProps) {
  const [data, setData] = useState<GameControlOverview | null>(null);
  const [draft, setDraft] = useState<AllGamesControlConfig | null>(null);
  const [targetInput, setTargetInput] = useState('5.0');
  const [extraTargetInputs, setExtraTargetInputs] = useState<Record<CrashGameId, string>>({
    aviator_x: '5.0',
    rocket: '5.0',
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const flash = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 3000);
  };

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<GameControlOverview>('/api/admin/game-control');
      setData(res);
      setDraft(res.gameControls);
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Failed to load game controls.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveMiniGame = async (gameId: MiniGameId) => {
    if (!draft) return;
    setSavingId(gameId);
    try {
      const res = await apiRequest<{ gameControls: AllGamesControlConfig }>(
        `/api/admin/game-control/${gameId}`,
        {
          method: 'POST',
          body: JSON.stringify(draft[gameId]),
        }
      );
      setDraft(res.gameControls);
      flash('ok', `${gameId.toUpperCase()} settings saved live.`);
      loadData();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Save failed.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAviatorSetting = async (patch: Record<string, unknown>, label: string) => {
    setSavingId('aviator');
    try {
      await apiRequest('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      flash('ok', label);
      onSettingsChanged();
      loadData();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Aviator setting error.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAviatorTarget = async (val: number | null) => {
    try {
      await apiRequest('/api/admin/flight/target', {
        method: 'POST',
        body: JSON.stringify({ target: val }),
      });
      flash('ok', val === null ? 'Aviator set to unlimited fly.' : `Aviator target: ${val.toFixed(2)}x`);
      loadData();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Target error.');
    }
  };

  const handleAviatorAction = async (action: 'start' | 'stop') => {
    try {
      await apiRequest(`/api/admin/flight/${action}`, { method: 'POST' });
      flash('ok', action === 'start' ? 'Aviator launched immediately!' : 'Aviator stopped now!');
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Action failed.');
    }
  };

  const handleExtraCrashAction = async (gid: CrashGameId, action: 'start' | 'stop') => {
    try {
      await apiRequest(`/api/admin/crash/${gid}/${action}`, { method: 'POST' });
      flash(
        'ok',
        `${gid === 'rocket' ? 'Star Rocket' : 'Aviator X'} ${
          action === 'start' ? 'launched now!' : 'stopped now!'
        }`
      );
      loadData();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Action failed.');
    }
  };

  const handleExtraCrashTarget = async (gid: CrashGameId, val: number | null) => {
    try {
      await apiRequest(`/api/admin/crash/${gid}/target`, {
        method: 'POST',
        body: JSON.stringify({ target: val }),
      });
      flash(
        'ok',
        val === null
          ? `${gid === 'rocket' ? 'Star Rocket' : 'Aviator X'} unlimited fly.`
          : `${gid === 'rocket' ? 'Star Rocket' : 'Aviator X'} target: ${val.toFixed(2)}x`
      );
      loadData();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Target error.');
    }
  };

  const handleResetStats = async () => {
    try {
      await apiRequest('/api/admin/game-control/reset-stats', { method: 'POST' });
      setConfirmReset(false);
      flash('ok', 'All game stats cleared.');
      loadData();
    } catch (e) {
      flash('err', e instanceof Error ? e.message : 'Reset failed.');
    }
  };

  const totals = data
    ? (
        [
          'aviator_x',
          'rocket',
          'garuda',
          'money_coming',
          'super_ace',
          'roulette',
          'up_down',
          'chicken_road',
          'fortune_gems',
          'live_sports',
        ] as MiniGameId[]
      ).reduce(
        (acc, id) => {
          const s = data.stats[id] || { rounds: 0, totalBets: 0, totalPayouts: 0 };
          return {
            rounds: acc.rounds + s.rounds,
            bets: acc.bets + s.totalBets,
            payouts: acc.payouts + s.totalPayouts,
          };
        },
        { rounds: 0, bets: 0, payouts: 0 }
      )
    : { rounds: 0, bets: 0, payouts: 0 };

  const profit = totals.bets - totals.payouts;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-5 py-4 pb-20 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackHome}
            className="h-9 pl-2 pr-3 rounded-lg bg-[#1C1D22] border border-[#2A2C30] hover:border-[#F5B942]/50 text-xs font-semibold text-neutral-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Home
          </button>
          <div>
            <h1 className="font-display text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-[#F5B942]" />
              All Games Control Dashboard
            </h1>
            <p className="text-xs text-neutral-400">
              Control all 11 live games including Chicken Road, Fortune Gems &amp; Live Sports Streams.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenLobbyManager}
            className="h-9 px-3 rounded-lg bg-[#25262E] hover:bg-[#31333E] border border-[#343642] text-xs font-semibold text-[#F5B942] cursor-pointer"
          >
            Manage Lobby Cards
          </button>
          <button
            type="button"
            onClick={loadData}
            className="h-9 w-9 rounded-lg bg-[#1C1D22] border border-[#2A2C30] hover:border-[#F5B942]/50 text-neutral-300 flex items-center justify-center cursor-pointer"
            aria-label="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold border ${
            toast.kind === 'ok'
              ? 'bg-[#122618] border-[#28B800]/45 text-[#4ADE80]'
              : 'bg-[#2A1216] border-[#E5092F]/45 text-rose-300'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-xl bg-[#18191D] border border-[#2A2C30] p-3.5">
          <div className="text-[11px] text-neutral-400">Tracked Bets &amp; Spins</div>
          <div className="font-mono text-lg font-bold text-white mt-0.5 tabular-nums">
            {totals.rounds}
          </div>
        </div>
        <div className="rounded-xl bg-[#18191D] border border-[#2A2C30] p-3.5">
          <div className="text-[11px] text-neutral-400">Total Bets</div>
          <div className="font-mono text-lg font-bold text-[#F5B942] mt-0.5 tabular-nums">
            {formatPKR(totals.bets)}
          </div>
        </div>
        <div className="rounded-xl bg-[#18191D] border border-[#2A2C30] p-3.5">
          <div className="text-[11px] text-neutral-400">Total Payouts</div>
          <div className="font-mono text-lg font-bold text-sky-300 mt-0.5 tabular-nums">
            {formatPKR(totals.payouts)}
          </div>
        </div>
        <div className="rounded-xl bg-[#18191D] border border-[#2A2C30] p-3.5">
          <div className="text-[11px] text-neutral-400">House Net Profit</div>
          <div
            className={`font-mono text-lg font-bold mt-0.5 tabular-nums ${
              profit >= 0 ? 'text-[#4ADE80]' : 'text-rose-400'
            }`}
          >
            {formatPKR(profit)}
          </div>
        </div>
      </div>

      {loading || !data || !draft ? (
        <div className="py-12 text-center text-xs text-neutral-400">
          Loading game controls...
        </div>
      ) : (
        <div className="space-y-4">
          {/* 1) AVIATOR LIVE FLIGHT CONTROL */}
          <div className="rounded-2xl bg-[#18191D] border border-[#E5092F]/40 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#E5092F]/20 border border-[#E5092F]/50 text-rose-300 flex items-center justify-center">
                  <Plane className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    Aviator Live Flight Control
                  </h2>
                  <p className="text-xs text-neutral-400 font-mono">
                    Round #{flight.roundNumber} · {flight.phase} · {flight.multiplier.toFixed(2)}x
                    {data.currentTargetActive ? ` · Target ${data.currentTargetActive.toFixed(2)}x` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {flight.phase !== 'FLYING' ? (
                  <button
                    type="button"
                    onClick={() => handleAviatorAction('start')}
                    className="h-9 px-4 rounded-lg bg-[#28B800] hover:bg-[#23A100] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Takeoff Now
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAviatorAction('stop')}
                    className="h-9 px-4 rounded-lg bg-[#E5092F] hover:bg-[#C8082A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <OctagonX className="w-3.5 h-3.5" />
                    Stop Plane Now
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Mode */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-neutral-300">Flight Mode</label>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'auto', label: 'Auto' },
                      { id: 'manual', label: 'Manual' },
                      { id: 'free', label: 'Free Fly' },
                    ] as Array<{ id: FlightControlMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={savingId === 'aviator'}
                      onClick={() => handleAviatorSetting({ flightMode: m.id }, `Aviator mode: ${m.label}`)}
                      className={`h-8 rounded-lg text-xs font-bold border cursor-pointer ${
                        data.flightSettings.flightMode === m.id
                          ? 'bg-amber-500 border-amber-400 text-black'
                          : 'bg-[#111214] border-[#2A2C30] text-neutral-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Speed */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-neutral-300">Flight Speed</label>
                <div className="grid grid-cols-4 gap-1">
                  {[0.7, 1, 1.4, 2].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => handleAviatorSetting({ flightSpeed: sp }, `Aviator speed: ${sp}x`)}
                      className={`h-8 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                        Math.abs(data.flightSettings.flightSpeed - sp) < 0.05
                          ? 'bg-[#E5092F] border-[#E5092F] text-white'
                          : 'bg-[#111214] border-[#2A2C30] text-neutral-300'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Target */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-neutral-300">Target Crash Multiplier</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min="1.01"
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value)}
                    className="w-20 h-8 px-2 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => handleAviatorTarget(Number(targetInput))}
                    className="h-8 px-3 rounded-lg bg-amber-500 text-black text-xs font-bold cursor-pointer"
                  >
                    Set
                  </button>
                  {[2, 5, 10].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleAviatorTarget(v)}
                      className="h-8 px-2 rounded-lg bg-[#25262E] font-mono text-xs text-amber-300 cursor-pointer"
                    >
                      {v}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 1B) AVIATOR X & STAR ROCKET INDEPENDENT CRASH CONTROLS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {(['aviator_x', 'rocket'] as CrashGameId[]).map((gid) => {
              const isRocket = gid === 'rocket';
              const cfg = draft[gid];
              const snap = extraCrashSnapshots?.[gid];
              const st = data.stats[gid] || { rounds: 0, totalBets: 0, totalPayouts: 0 };
              const activeTarget = data.extraTargetsActive?.[gid];

              return (
                <div
                  key={gid}
                  className={`rounded-2xl bg-[#18191D] border p-4 space-y-3 ${
                    isRocket ? 'border-sky-400/40' : 'border-[#F5B942]/45'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                          isRocket
                            ? 'bg-sky-500/20 border-sky-400/45 text-sky-300'
                            : 'bg-[#F5B942]/20 border-[#F5B942]/45 text-[#F5B942]'
                        }`}
                      >
                        {isRocket ? <Rocket className="w-5 h-5" /> : <Plane className="w-5 h-5" />}
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-bold text-white">
                          {isRocket ? 'Star Rocket (Space Crash)' : 'Aviator X (Gold Jet)'}
                        </h3>
                        <p className="text-[11px] font-mono text-neutral-400">
                          {snap
                            ? `#${snap.roundNumber} · ${snap.phase} · ${snap.multiplier.toFixed(2)}x`
                            : 'Live'}
                          {activeTarget ? ` · Target ${activeTarget.toFixed(2)}x` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {snap?.phase === 'FLYING' ? (
                        <button
                          type="button"
                          onClick={() => handleExtraCrashAction(gid, 'stop')}
                          className="h-7 px-2.5 rounded-lg bg-[#E5092F] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <OctagonX className="w-3 h-3" />
                          Stop
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleExtraCrashAction(gid, 'start')}
                          className="h-7 px-2.5 rounded-lg bg-[#28B800] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          Launch
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            [gid]: { ...cfg, enabled: !cfg.enabled },
                          })
                        }
                        className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                          cfg.enabled
                            ? 'bg-[#28B800]/20 text-[#4ADE80] border border-[#28B800]/45'
                            : 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/45'
                        }`}
                      >
                        {cfg.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-neutral-400">
                    Rounds: {st.rounds} · Bets: Rs {st.totalBets.toFixed(0)} · Paid: Rs {st.totalPayouts.toFixed(0)}
                  </div>

                  {/* Mode & Speed */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <span className="text-[11px] text-neutral-400">Flight Mode</span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['auto', 'manual', 'free'] as FlightControlMode[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() =>
                              setDraft({ ...draft, [gid]: { ...cfg, flightMode: m } })
                            }
                            className={`h-8 rounded-lg text-[11px] font-bold border capitalize cursor-pointer ${
                              cfg.flightMode === m
                                ? 'bg-amber-500 border-amber-400 text-black'
                                : 'bg-[#111214] border-[#2A2C30] text-neutral-300'
                            }`}
                          >
                            {m === 'free' ? 'Free' : m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-neutral-400">Flight Speed</span>
                      <div className="grid grid-cols-4 gap-1">
                        {[0.7, 1, 1.4, 2].map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() =>
                              setDraft({ ...draft, [gid]: { ...cfg, flightSpeed: sp } })
                            }
                            className={`h-8 rounded-lg font-mono text-[11px] font-bold border cursor-pointer ${
                              Math.abs(cfg.flightSpeed - sp) < 0.05
                                ? isRocket
                                  ? 'bg-sky-500 border-sky-400 text-black'
                                  : 'bg-[#F5B942] border-[#F5B942] text-black'
                                : 'bg-[#111214] border-[#2A2C30] text-neutral-300'
                            }`}
                          >
                            {sp}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Numeric Limits */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-neutral-400">Min Bet</span>
                      <input
                        type="number"
                        value={cfg.minBet}
                        onChange={(e) =>
                          setDraft({ ...draft, [gid]: { ...cfg, minBet: Number(e.target.value) } })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-400">Max Bet</span>
                      <input
                        type="number"
                        value={cfg.maxBet}
                        onChange={(e) =>
                          setDraft({ ...draft, [gid]: { ...cfg, maxBet: Number(e.target.value) } })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-400">Wait (s)</span>
                      <input
                        type="number"
                        min={3}
                        max={30}
                        value={cfg.waitingSeconds}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            [gid]: { ...cfg, waitingSeconds: Number(e.target.value) },
                          })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-400">Max Mult</span>
                      <input
                        type="number"
                        value={cfg.maxMultiplier}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            [gid]: { ...cfg, maxMultiplier: Number(e.target.value) },
                          })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-[#F5B942]"
                      />
                    </label>
                  </div>

                  {/* Target Crash & Save */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.1"
                        min="1.01"
                        value={extraTargetInputs[gid]}
                        onChange={(e) =>
                          setExtraTargetInputs((prev) => ({ ...prev, [gid]: e.target.value }))
                        }
                        className="w-16 h-8 px-2 rounded-lg bg-[#111214] border border-[#2A2C30] font-mono text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleExtraCrashTarget(gid, Number(extraTargetInputs[gid]))}
                        className="h-8 px-2.5 rounded-lg bg-amber-500 text-black text-xs font-bold cursor-pointer"
                      >
                        Set
                      </button>
                      {[2, 5, 10].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => handleExtraCrashTarget(gid, v)}
                          className="h-8 px-2 rounded-lg bg-[#25262E] font-mono text-[11px] text-amber-300 cursor-pointer"
                        >
                          {v}x
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={savingId === gid}
                      onClick={() => handleSaveMiniGame(gid)}
                      className="h-8 px-3.5 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save {isRocket ? 'Rocket' : 'Aviator X'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 1C) FORTUNE GARUDA 500 SLOT CONTROL */}
          {draft.garuda && (() => {
            const gCfg = draft.garuda;
            const gStats = data.stats.garuda || { rounds: 0, totalBets: 0, totalPayouts: 0 };
            return (
              <div className="rounded-2xl bg-[#1E160B] border border-[#F5B942]/55 p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-[#F5B942]/20 border border-[#F5B942]/50 text-[#FDE047] flex items-center justify-center">
                      <Flame className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        Fortune Garuda 500 (Slot + Nudge)
                      </h3>
                      <p className="text-[11px] font-mono text-neutral-300">
                        Spins: {gStats.rounds} · Bets: Rs {gStats.totalBets.toFixed(2)} · Paid: Rs {gStats.totalPayouts.toFixed(2)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        garuda: { ...gCfg, enabled: !gCfg.enabled },
                      })
                    }
                    className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                      gCfg.enabled
                        ? 'bg-[#28B800]/20 text-[#4ADE80] border border-[#28B800]/45'
                        : 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/45'
                    }`}
                  >
                    {gCfg.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-neutral-300">Min Bet (PKR)</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0.05"
                      max="15000"
                      value={gCfg.minBet}
                      onChange={(e) =>
                        setDraft({ ...draft, garuda: { ...gCfg, minBet: Number(e.target.value) } })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#111214] border border-[#3A2E1A] font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Max Bet (PKR)</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      max="100000"
                      value={gCfg.maxBet}
                      onChange={(e) =>
                        setDraft({ ...draft, garuda: { ...gCfg, maxBet: Number(e.target.value) } })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#111214] border border-[#3A2E1A] font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Win Chance (%)</span>
                    <input
                      type="number"
                      min="5"
                      max="90"
                      value={gCfg.winChancePercent}
                      onChange={(e) =>
                        setDraft({ ...draft, garuda: { ...gCfg, winChancePercent: Number(e.target.value) } })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#111214] border border-[#3A2E1A] font-mono text-[#4ADE80]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Nudge Chance (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="85"
                      value={gCfg.nudgeChancePercent}
                      onChange={(e) =>
                        setDraft({ ...draft, garuda: { ...gCfg, nudgeChancePercent: Number(e.target.value) } })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#111214] border border-[#3A2E1A] font-mono text-amber-300"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Max Multiplier</span>
                    <input
                      type="number"
                      min="5"
                      max="500"
                      value={gCfg.maxMultiplier}
                      onChange={(e) =>
                        setDraft({ ...draft, garuda: { ...gCfg, maxMultiplier: Number(e.target.value) } })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#111214] border border-[#3A2E1A] font-mono text-[#F5B942]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-neutral-300 mr-1">Force Next Spin:</span>
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'win', label: 'Win' },
                        { id: 'nudge', label: 'Nudge' },
                        { id: 'big_win', label: 'Big Win' },
                        { id: 'loss', label: 'Loss' },
                      ] as Array<{ id: GarudaForcedOutcome; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            garuda: { ...gCfg, forceNextOutcome: opt.id },
                          })
                        }
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          gCfg.forceNextOutcome === opt.id
                            ? 'bg-amber-400 border-amber-300 text-black'
                            : 'bg-[#111214] border-[#3A2E1A] text-neutral-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={savingId === 'garuda'}
                    onClick={() => handleSaveMiniGame('garuda')}
                    className="h-9 px-4 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#E29B1A] text-[#111214] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Garuda 500
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 1D) MONEY COMING SLOT CONTROL */}
          {draft.money_coming && (() => {
            const mcCfg = draft.money_coming;
            const mcStats = data.stats.money_coming || { rounds: 0, totalBets: 0, totalPayouts: 0 };
            return (
              <div className="rounded-2xl bg-[#0F1F15] border border-[#22C55E]/50 p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-[#22C55E]/20 border border-[#22C55E]/50 text-[#4ADE80] flex items-center justify-center">
                      <Sparkles className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        Money Coming (Digit Reels + Lucky Wheel)
                      </h3>
                      <p className="text-[11px] font-mono text-neutral-300">
                        Spins: {mcStats.rounds} · Bets: Rs {mcStats.totalBets.toFixed(0)} · Paid: Rs {mcStats.totalPayouts.toFixed(0)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        money_coming: { ...mcCfg, enabled: !mcCfg.enabled },
                      })
                    }
                    className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                      mcCfg.enabled
                        ? 'bg-[#28B800]/20 text-[#4ADE80] border border-[#28B800]/45'
                        : 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/45'
                    }`}
                  >
                    {mcCfg.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-neutral-300">Min Bet (PKR)</span>
                    <input
                      type="number"
                      min="1"
                      max="10000"
                      value={mcCfg.minBet}
                      onChange={(e) =>
                        setDraft({ ...draft, money_coming: { ...mcCfg, minBet: Number(e.target.value) } })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A130D] border border-[#224730] font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Max Bet (PKR)</span>
                    <input
                      type="number"
                      min="5"
                      max="100000"
                      value={mcCfg.maxBet}
                      onChange={(e) =>
                        setDraft({ ...draft, money_coming: { ...mcCfg, maxBet: Number(e.target.value) } })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A130D] border border-[#224730] font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Win Chance (%)</span>
                    <input
                      type="number"
                      min="5"
                      max="90"
                      value={mcCfg.winChancePercent}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          money_coming: { ...mcCfg, winChancePercent: Number(e.target.value) },
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A130D] border border-[#224730] font-mono text-[#4ADE80]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Special / Wheel (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="85"
                      value={mcCfg.specialChancePercent}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          money_coming: { ...mcCfg, specialChancePercent: Number(e.target.value) },
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A130D] border border-[#224730] font-mono text-amber-300"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Max Multiplier</span>
                    <input
                      type="number"
                      min="10"
                      max="500"
                      value={mcCfg.maxMultiplier}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          money_coming: { ...mcCfg, maxMultiplier: Number(e.target.value) },
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A130D] border border-[#224730] font-mono text-[#F5B942]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-neutral-300 mr-1">Force Next Spin:</span>
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'win', label: 'Win' },
                        { id: 'big_win', label: 'Big Win' },
                        { id: 'respin', label: 'Respin' },
                        { id: 'wheel', label: 'Wheel' },
                        { id: 'loss', label: 'Loss' },
                      ] as Array<{ id: MoneyComingForcedOutcome; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            money_coming: { ...mcCfg, forceNextOutcome: opt.id },
                          })
                        }
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          mcCfg.forceNextOutcome === opt.id
                            ? 'bg-[#4ADE80] border-[#86EFAC] text-black'
                            : 'bg-[#0A130D] border-[#224730] text-neutral-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={savingId === 'money_coming'}
                    onClick={() => handleSaveMiniGame('money_coming')}
                    className="h-9 px-4 rounded-lg bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Money Coming
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 1E) SUPER ACE CASCADING CARD SLOT CONTROL */}
          {draft.super_ace && (() => {
            const saCfg = draft.super_ace;
            const saStats = data.stats.super_ace || { rounds: 0, totalBets: 0, totalPayouts: 0 };
            return (
              <div className="rounded-2xl bg-[#112119] border border-[#F5B942]/55 p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-[#F5B942]/20 border border-[#F5B942]/50 text-[#FEF08A] flex items-center justify-center">
                      <Crown className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        Super Ace (5×4 Cascading Cards + Free Spins)
                      </h3>
                      <p className="text-[11px] font-mono text-neutral-300">
                        Spins: {saStats.rounds} · Bets: Rs {saStats.totalBets.toFixed(0)} · Paid: Rs {saStats.totalPayouts.toFixed(0)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          super_ace: { ...saCfg, buyBonusEnabled: !saCfg.buyBonusEnabled },
                        })
                      }
                      className={`h-7 px-2.5 rounded-full text-[11px] font-bold cursor-pointer ${
                        saCfg.buyBonusEnabled
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/45'
                          : 'bg-[#1D2521] text-neutral-400 border border-white/10'
                      }`}
                    >
                      Buy Bonus: {saCfg.buyBonusEnabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          super_ace: { ...saCfg, enabled: !saCfg.enabled },
                        })
                      }
                      className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                        saCfg.enabled
                          ? 'bg-[#28B800]/20 text-[#4ADE80] border border-[#28B800]/45'
                          : 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/45'
                      }`}
                    >
                      {saCfg.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-neutral-300">Min Bet</span>
                    <input
                      type="number"
                      min="1"
                      max="15000"
                      value={saCfg.minBet}
                      onChange={(e) =>
                        setDraft({ ...draft, super_ace: { ...saCfg, minBet: Number(e.target.value) } })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A1510] border border-[#2A4235] font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Max Bet</span>
                    <input
                      type="number"
                      min="5"
                      max="100000"
                      value={saCfg.maxBet}
                      onChange={(e) =>
                        setDraft({ ...draft, super_ace: { ...saCfg, maxBet: Number(e.target.value) } })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A1510] border border-[#2A4235] font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Win %</span>
                    <input
                      type="number"
                      min="5"
                      max="90"
                      value={saCfg.winChancePercent}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          super_ace: { ...saCfg, winChancePercent: Number(e.target.value) },
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A1510] border border-[#2A4235] font-mono text-[#4ADE80]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Scatter %</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={saCfg.scatterChancePercent}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          super_ace: { ...saCfg, scatterChancePercent: Number(e.target.value) },
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A1510] border border-[#2A4235] font-mono text-amber-300"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Gold Card %</span>
                    <input
                      type="number"
                      min="0"
                      max="70"
                      value={saCfg.goldenCardPercent}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          super_ace: { ...saCfg, goldenCardPercent: Number(e.target.value) },
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A1510] border border-[#2A4235] font-mono text-[#FEF08A]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Buy Mult</span>
                    <input
                      type="number"
                      min="15"
                      max="150"
                      value={saCfg.buyBonusPriceMultiplier}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          super_ace: { ...saCfg, buyBonusPriceMultiplier: Number(e.target.value) },
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A1510] border border-[#2A4235] font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-neutral-300">Max Mult</span>
                    <input
                      type="number"
                      min="10"
                      max="2000"
                      value={saCfg.maxMultiplier}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          super_ace: { ...saCfg, maxMultiplier: Number(e.target.value) },
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg bg-[#0A1510] border border-[#2A4235] font-mono text-[#F5B942]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-neutral-300 mr-1">Force Next Spin:</span>
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'win', label: 'Win' },
                        { id: 'golden_wild', label: 'Golden Wild' },
                        { id: 'big_combo', label: 'Big Combo' },
                        { id: 'free_spins', label: 'Free Spins' },
                        { id: 'loss', label: 'Loss' },
                      ] as Array<{ id: SuperAceForcedOutcome; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            super_ace: { ...saCfg, forceNextOutcome: opt.id },
                          })
                        }
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          saCfg.forceNextOutcome === opt.id
                            ? 'bg-[#F5B942] border-[#FEF08A] text-black'
                            : 'bg-[#0A1510] border-[#2A4235] text-neutral-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={savingId === 'super_ace'}
                    onClick={() => handleSaveMiniGame('super_ace')}
                    className="h-9 px-4 rounded-lg bg-gradient-to-r from-[#F5B942] to-[#D97706] text-[#111214] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save Super Ace
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 1F) EUROPEAN ROULETTE & 7 UP 7 DOWN CONTROLS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {draft.roulette && (() => {
              const rCfg = draft.roulette;
              const rStats = data.stats.roulette || { rounds: 0, totalBets: 0, totalPayouts: 0 };
              return (
                <div className="rounded-2xl bg-[#0B261C] border border-[#10B981]/55 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-[#10B981]/20 border border-[#10B981]/50 text-[#4ADE80] flex items-center justify-center">
                        <CircleDot className="w-5 h-5" />
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-bold text-white">
                          European Roulette (Wheel Table)
                        </h3>
                        <p className="text-[11px] font-mono text-neutral-300">
                          Spins: {rStats.rounds} · Bets: Rs {rStats.totalBets.toFixed(0)} · Paid: Rs {rStats.totalPayouts.toFixed(0)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, roulette: { ...rCfg, enabled: !rCfg.enabled } })
                      }
                      className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                        rCfg.enabled
                          ? 'bg-[#28B800]/20 text-[#4ADE80] border border-[#28B800]/45'
                          : 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/45'
                      }`}
                    >
                      {rCfg.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-neutral-300">Min Bet</span>
                      <input
                        type="number"
                        min="1"
                        value={rCfg.minBet}
                        onChange={(e) =>
                          setDraft({ ...draft, roulette: { ...rCfg, minBet: Number(e.target.value) } })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#061812] border border-[#1F5340] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-300">Max / Spot</span>
                      <input
                        type="number"
                        min="5"
                        value={rCfg.maxBet}
                        onChange={(e) =>
                          setDraft({ ...draft, roulette: { ...rCfg, maxBet: Number(e.target.value) } })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#061812] border border-[#1F5340] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-300">Force # (0–36)</span>
                      <input
                        type="number"
                        min="0"
                        max="36"
                        placeholder="Auto"
                        value={rCfg.forceNextNumber ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            roulette: {
                              ...rCfg,
                              forceNextNumber: e.target.value === '' ? null : Math.max(0, Math.min(36, Number(e.target.value))),
                            },
                          })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#061812] border border-[#1F5340] font-mono text-[#FEF08A]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'house_win', label: 'House Win' },
                        { id: 'red', label: 'Red' },
                        { id: 'black', label: 'Black' },
                        { id: 'green', label: '0 Green' },
                        { id: 'low', label: '1–18' },
                        { id: 'high', label: '19–36' },
                      ] as Array<{ id: RouletteForcedOutcome; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            roulette: { ...rCfg, forceNextOutcome: opt.id, forceNextNumber: null },
                          })
                        }
                        className={`h-7 px-2 rounded-md text-[11px] font-bold border cursor-pointer ${
                          rCfg.forceNextOutcome === opt.id && rCfg.forceNextNumber === null
                            ? 'bg-[#4ADE80] border-[#86EFAC] text-black'
                            : 'bg-[#061812] border-[#1F5340] text-neutral-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingId === 'roulette'}
                      onClick={() => handleSaveMiniGame('roulette')}
                      className="h-8 px-4 rounded-lg bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Roulette
                    </button>
                  </div>
                </div>
              );
            })()}

            {draft.up_down && (() => {
              const uCfg = draft.up_down;
              const uStats = data.stats.up_down || { rounds: 0, totalBets: 0, totalPayouts: 0 };
              return (
                <div className="rounded-2xl bg-[#241316] border border-[#E5092F]/50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-[#E5092F]/20 border border-[#E5092F]/50 text-rose-300 flex items-center justify-center">
                        <Dices className="w-5 h-5" />
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-bold text-white">
                          7 Up 7 Down (Glass Dome Dice)
                        </h3>
                        <p className="text-[11px] font-mono text-neutral-300">
                          Rolls: {uStats.rounds} · Bets: Rs {uStats.totalBets.toFixed(0)} · Paid: Rs {uStats.totalPayouts.toFixed(0)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, up_down: { ...uCfg, enabled: !uCfg.enabled } })
                      }
                      className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                        uCfg.enabled
                          ? 'bg-[#28B800]/20 text-[#4ADE80] border border-[#28B800]/45'
                          : 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/45'
                      }`}
                    >
                      {uCfg.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-neutral-300">Min Bet</span>
                      <input
                        type="number"
                        min="1"
                        value={uCfg.minBet}
                        onChange={(e) =>
                          setDraft({ ...draft, up_down: { ...uCfg, minBet: Number(e.target.value) } })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#140A0C] border border-[#4E232A] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-300">Max / Spot</span>
                      <input
                        type="number"
                        min="5"
                        value={uCfg.maxBet}
                        onChange={(e) =>
                          setDraft({ ...draft, up_down: { ...uCfg, maxBet: Number(e.target.value) } })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#140A0C] border border-[#4E232A] font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-300">Force Sum (2–12)</span>
                      <input
                        type="number"
                        min="2"
                        max="12"
                        placeholder="Auto"
                        value={uCfg.forceNextSum ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            up_down: {
                              ...uCfg,
                              forceNextSum: e.target.value === '' ? null : Math.max(2, Math.min(12, Number(e.target.value))),
                            },
                          })
                        }
                        className="w-full h-8 px-2 rounded-lg bg-[#140A0C] border border-[#4E232A] font-mono text-[#FEF08A]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'house_win', label: 'House Win' },
                        { id: 'down', label: '2–6 DOWN' },
                        { id: 'seven', label: '7' },
                        { id: 'up', label: '8–12 UP' },
                      ] as Array<{ id: UpDownForcedOutcome; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            up_down: { ...uCfg, forceNextOutcome: opt.id, forceNextSum: null },
                          })
                        }
                        className={`h-7 px-2 rounded-md text-[11px] font-bold border cursor-pointer ${
                          uCfg.forceNextOutcome === opt.id && uCfg.forceNextSum === null
                            ? 'bg-[#F59E0B] border-[#FEF08A] text-black'
                            : 'bg-[#140A0C] border-[#4E232A] text-neutral-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingId === 'up_down'}
                      onClick={() => handleSaveMiniGame('up_down')}
                      className="h-8 px-4 rounded-lg bg-gradient-to-r from-[#E5092F] to-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save 7 Up 7 Down
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 1G) CHICKEN ROAD & FORTUNE GEMS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {draft.chicken_road && (() => {
              const cCfg = draft.chicken_road;
              const cStats = data.stats.chicken_road || { rounds: 0, totalBets: 0, totalPayouts: 0 };
              return (
                <div className="rounded-2xl bg-[#1E2226] border border-[#F5B942]/50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-white">Chicken Road (Lane Crash)</h3>
                      <p className="text-[11px] font-mono text-neutral-300">
                        Runs: {cStats.rounds} · Bets: Rs {cStats.totalBets.toFixed(0)} · Paid: Rs {cStats.totalPayouts.toFixed(0)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, chicken_road: { ...cCfg, enabled: !cCfg.enabled } })}
                      className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                        cCfg.enabled ? 'bg-[#28B800]/20 text-[#4ADE80] border border-[#28B800]/45' : 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/45'
                      }`}
                    >
                      {cCfg.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-neutral-300">Min Bet</span>
                      <input type="number" value={cCfg.minBet} onChange={(e) => setDraft({ ...draft, chicken_road: { ...cCfg, minBet: Number(e.target.value) } })} className="w-full h-8 px-2 rounded-lg bg-[#111316] border border-white/15 font-mono text-white" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-300">Max Bet</span>
                      <input type="number" value={cCfg.maxBet} onChange={(e) => setDraft({ ...draft, chicken_road: { ...cCfg, maxBet: Number(e.target.value) } })} className="w-full h-8 px-2 rounded-lg bg-[#111316] border border-white/15 font-mono text-white" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-300">House Edge %</span>
                      <input type="number" value={cCfg.houseEdgePercent} onChange={(e) => setDraft({ ...draft, chicken_road: { ...cCfg, houseEdgePercent: Number(e.target.value) } })} className="w-full h-8 px-2 rounded-lg bg-[#111316] border border-white/15 font-mono text-[#FEF08A]" />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(['auto', 'safe_next', 'crash_next', 'win_run'] as ChickenRoadForcedOutcome[]).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setDraft({ ...draft, chicken_road: { ...cCfg, forceNextOutcome: opt } })}
                        className={`h-7 px-2 rounded-md text-[11px] font-bold border cursor-pointer ${
                          cCfg.forceNextOutcome === opt ? 'bg-[#F5B942] text-black border-[#FEF08A]' : 'bg-[#111316] border-white/15 text-neutral-300'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button type="button" disabled={savingId === 'chicken_road'} onClick={() => handleSaveMiniGame('chicken_road')} className="h-8 px-4 rounded-lg bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Save className="w-3.5 h-3.5" /> Save Chicken Road
                    </button>
                  </div>
                </div>
              );
            })()}

            {draft.fortune_gems && (() => {
              const fCfg = draft.fortune_gems;
              const fStats = data.stats.fortune_gems || { rounds: 0, totalBets: 0, totalPayouts: 0 };
              return (
                <div className="rounded-2xl bg-[#24160B] border border-[#D4A152]/60 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-white">Fortune Gems (3×3 + Multiplier)</h3>
                      <p className="text-[11px] font-mono text-neutral-300">
                        Spins: {fStats.rounds} · Bets: Rs {fStats.totalBets.toFixed(0)} · Paid: Rs {fStats.totalPayouts.toFixed(0)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, fortune_gems: { ...fCfg, enabled: !fCfg.enabled } })}
                      className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                        fCfg.enabled ? 'bg-[#28B800]/20 text-[#4ADE80] border border-[#28B800]/45' : 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/45'
                      }`}
                    >
                      {fCfg.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-neutral-300">Win %</span>
                      <input type="number" value={fCfg.winChancePercent} onChange={(e) => setDraft({ ...draft, fortune_gems: { ...fCfg, winChancePercent: Number(e.target.value) } })} className="w-full h-8 px-2 rounded-lg bg-[#140C05] border border-[#5A3A1E] font-mono text-[#4ADE80]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-300">High Mult %</span>
                      <input type="number" value={fCfg.highMultChancePercent} onChange={(e) => setDraft({ ...draft, fortune_gems: { ...fCfg, highMultChancePercent: Number(e.target.value) } })} className="w-full h-8 px-2 rounded-lg bg-[#140C05] border border-[#5A3A1E] font-mono text-[#FDE047]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-neutral-300">Max Bet</span>
                      <input type="number" value={fCfg.maxBet} onChange={(e) => setDraft({ ...draft, fortune_gems: { ...fCfg, maxBet: Number(e.target.value) } })} className="w-full h-8 px-2 rounded-lg bg-[#140C05] border border-[#5A3A1E] font-mono text-white" />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(['auto', 'win', 'big_win', 'high_mult', 'loss'] as FortuneGemsForcedOutcome[]).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setDraft({ ...draft, fortune_gems: { ...fCfg, forceNextOutcome: opt } })}
                        className={`h-7 px-2 rounded-md text-[11px] font-bold border cursor-pointer ${
                          fCfg.forceNextOutcome === opt ? 'bg-[#FDE047] text-black border-white' : 'bg-[#140C05] border-[#5A3A1E] text-neutral-300'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button type="button" disabled={savingId === 'fortune_gems'} onClick={() => handleSaveMiniGame('fortune_gems')} className="h-8 px-4 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#B45309] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Save className="w-3.5 h-3.5" /> Save Fortune Gems
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 1H) LIVE SPORTS ARENA CONTROL */}
          {draft.live_sports && (() => {
            const ls = draft.live_sports;
            const lsStats = data.stats.live_sports || { rounds: 0, totalBets: 0, totalPayouts: 0 };
            return (
              <div className="rounded-2xl bg-[#111726] border border-sky-500/45 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Live Sports Arena (Cricket · Basketball · Snooker · Wrestling · Foosball)
                    </h3>
                    <p className="text-[11px] font-mono text-neutral-300">
                      Settled Bets: {lsStats.rounds} · Bets: Rs {lsStats.totalBets.toFixed(0)} · Paid: Rs {lsStats.totalPayouts.toFixed(0)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, live_sports: { ...ls, enabled: !ls.enabled } })}
                      className={`h-7 px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                        ls.enabled ? 'bg-[#28B800]/20 text-[#4ADE80] border border-[#28B800]/45' : 'bg-[#E5092F]/20 text-rose-300 border border-[#E5092F]/45'
                      }`}
                    >
                      {ls.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button type="button" disabled={savingId === 'live_sports'} onClick={() => handleSaveMiniGame('live_sports')} className="h-8 px-4 rounded-lg bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Save className="w-3.5 h-3.5" /> Save Sports
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-sky-200/80 bg-[#0B0F1A] border border-sky-500/25 rounded-lg px-3 py-2">
                  Paste any <strong>YouTube Live</strong> URL (<code className="text-sky-300">youtube.com/live/...</code>, <code className="text-sky-300">watch?v=...</code>, <code className="text-sky-300">youtu.be/...</code>) or direct <code className="text-sky-300">.mp4</code> link below, then tap <strong>Save Sports</strong>. Users watch live inside the app while only you control odds, winner, and settlement.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {(['cricket', 'basketball', 'snooker', 'wrestling', 'foosball'] as SportId[]).map((sid) => {
                    const sc = ls.sports[sid];
                    const hasStream = Boolean(sc.videoUrl && sc.videoUrl.trim());
                    return (
                      <div key={sid} className="rounded-xl bg-[#0B0F1A] border border-white/10 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold uppercase text-sky-300">{sid}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${hasStream ? 'bg-[#E5092F]/25 text-rose-300' : 'bg-white/10 text-neutral-300'}`}>
                              {hasStream ? 'YOUTUBE LIVE' : 'HD ARENA'}
                            </span>
                          </div>
                          <select
                            value={sc.forceWinner}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                live_sports: {
                                  ...ls,
                                  sports: { ...ls.sports, [sid]: { ...sc, forceWinner: e.target.value as SportForcedOutcome } },
                                },
                              })
                            }
                            className="h-7 px-2 rounded bg-[#161E31] border border-white/15 text-[11px] text-white"
                          >
                            <option value="auto">Auto Winner</option>
                            <option value="teamA">Force {sc.teamA}</option>
                            {sc.allowDraw && <option value="draw">Force Draw</option>}
                            <option value="teamB">Force {sc.teamB}</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            placeholder="Team A"
                            value={sc.teamA}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                live_sports: { ...ls, sports: { ...ls.sports, [sid]: { ...sc, teamA: e.target.value } } },
                              })
                            }
                            className="h-7 px-2 rounded bg-[#161E31] border border-white/10 text-white"
                          />
                          <input
                            type="text"
                            placeholder="Team B"
                            value={sc.teamB}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                live_sports: { ...ls, sports: { ...ls.sports, [sid]: { ...sc, teamB: e.target.value } } },
                              })
                            }
                            className="h-7 px-2 rounded bg-[#161E31] border border-white/10 text-white"
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-neutral-400">Odds A</span>
                            <input
                              type="number"
                              step="0.05"
                              min="1.1"
                              value={sc.oddsA}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  live_sports: { ...ls, sports: { ...ls.sports, [sid]: { ...sc, oddsA: Number(e.target.value) } } },
                                })
                              }
                              className="w-full h-7 px-2 rounded bg-[#161E31] border border-white/10 font-mono text-[#FDE047]"
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-neutral-400">Odds Draw</span>
                            <input
                              type="number"
                              step="0.1"
                              min="1.5"
                              disabled={!sc.allowDraw}
                              value={sc.oddsDraw}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  live_sports: { ...ls, sports: { ...ls.sports, [sid]: { ...sc, oddsDraw: Number(e.target.value) } } },
                                })
                              }
                              className="w-full h-7 px-2 rounded bg-[#161E31] border border-white/10 font-mono text-neutral-200 disabled:opacity-40"
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-neutral-400">Odds B</span>
                            <input
                              type="number"
                              step="0.05"
                              min="1.1"
                              value={sc.oddsB}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  live_sports: { ...ls, sports: { ...ls.sports, [sid]: { ...sc, oddsB: Number(e.target.value) } } },
                                })
                              }
                              className="w-full h-7 px-2 rounded bg-[#161E31] border border-white/10 font-mono text-sky-300"
                            />
                          </label>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="url"
                            placeholder="https://www.youtube.com/live/..."
                            value={sc.videoUrl}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                live_sports: { ...ls, sports: { ...ls.sports, [sid]: { ...sc, videoUrl: e.target.value } } },
                              })
                            }
                            className="flex-1 h-7 px-2 rounded bg-[#161E31] border border-sky-500/35 text-[11px] text-white"
                          />
                          {hasStream && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  live_sports: { ...ls, sports: { ...ls.sports, [sid]: { ...sc, videoUrl: '' } } },
                                })
                              }
                              className="h-7 px-2 rounded bg-[#2A1B1E] text-rose-300 text-[10px] font-bold cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiRequest(`/api/admin/live-sports/${sid}/settle`, {
                                  method: 'POST',
                                  body: JSON.stringify({ winner: 'teamA' }),
                                });
                                flash('ok', `${sid.toUpperCase()} settled: ${sc.teamA} wins!`);
                              } catch {
                                flash('err', 'Could not settle match.');
                              }
                            }}
                            className="h-7 px-2 rounded bg-[#166534] text-white text-[10px] font-bold cursor-pointer"
                          >
                            End: A Wins
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiRequest(`/api/admin/live-sports/${sid}/settle`, {
                                  method: 'POST',
                                  body: JSON.stringify({ winner: 'teamB' }),
                                });
                                flash('ok', `${sid.toUpperCase()} settled: ${sc.teamB} wins!`);
                              } catch {
                                flash('err', 'Could not settle match.');
                              }
                            }}
                            className="h-7 px-2 rounded bg-[#1D4ED8] text-white text-[10px] font-bold cursor-pointer"
                          >
                            End: B Wins
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 2) RECENT GAME ACTIVITY LOG */}
          <div className="rounded-2xl bg-[#18191D] border border-[#2A2C30] p-4 sm:p-5 overflow-x-auto">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-display text-sm font-bold text-white">
                Recent Activity ({data.recentRounds.length})
              </h3>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="h-8 px-3 rounded-lg bg-[#25262E] hover:bg-[#3A1D23] text-xs font-semibold text-neutral-300 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Reset Stats
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetStats}
                    className="h-8 px-3 rounded-lg bg-[#E5092F] text-white text-xs font-bold cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="h-8 px-2.5 rounded-lg bg-[#25262E] text-xs text-neutral-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {data.recentRounds.length === 0 ? (
              <p className="py-6 text-center text-xs text-neutral-500">
                No rounds played yet.
              </p>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="text-neutral-400 border-b border-[#2A2C30]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Game</th>
                    <th className="py-2 pr-3 font-medium">Player</th>
                    <th className="py-2 pr-3 font-medium">Bet</th>
                    <th className="py-2 pr-3 font-medium">Win</th>
                    <th className="py-2 pr-3 font-medium">Detail</th>
                    <th className="py-2 text-right font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2C30]">
                  {data.recentRounds.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-3 font-semibold text-white whitespace-nowrap">
                        {r.gameTitle}
                      </td>
                      <td className="py-2 pr-3 text-neutral-300 whitespace-nowrap">{r.userName}</td>
                      <td className="py-2 pr-3 font-mono text-neutral-300 whitespace-nowrap">
                        Rs {r.betAmount.toFixed(2)}
                      </td>
                      <td
                        className={`py-2 pr-3 font-mono font-bold whitespace-nowrap ${
                          r.outcome === 'win' ? 'text-[#4ADE80]' : 'text-rose-400'
                        }`}
                      >
                        {r.outcome === 'win' ? `+Rs ${r.winAmount.toFixed(2)} (${r.multiplier}x)` : 'Lost'}
                      </td>
                      <td className="py-2 pr-3 text-neutral-400">{r.detail}</td>
                      <td className="py-2 text-right font-mono text-neutral-500 whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleTimeString([], {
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
      )}

      <ArcadeControlSection />
      <TrendingControlSection />
      <UltraControlSection />
    </div>
  );
}
