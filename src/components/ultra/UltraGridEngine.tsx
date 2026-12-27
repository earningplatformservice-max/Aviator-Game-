import React, { useEffect, useState } from 'react';
import { Bomb, Diamond, Play, ShieldCheck, Zap } from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import type { UltraGameId } from '../../types';
import { ultraSfx } from './ultraAudio';
import { ULTRA_CLIENT_CATALOG } from './ultraCatalog';
import { BetChipBar, UltraGameShell, UltraHistoryItem } from './UltraGameShell';

interface UltraGridEngineProps {
  gameId: UltraGameId;
  onBack: () => void;
  onBalanceChange: (b: number) => void;
}

export function UltraGridEngine({ gameId, onBack, onBalanceChange }: UltraGridEngineProps) {
  const meta = ULTRA_CLIENT_CATALOG[gameId];
  const isLadder =
    gameId === 'squid_glass' ||
    gameId === 'jungle_temple' ||
    gameId === 'rooftop_run' ||
    gameId === 'bomb_defuse';
  const totalTiles = isLadder ? 16 : 25;

  const [balance, setBalance] = useState(0);
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [mines, setMines] = useState(isLadder ? 8 : 5);
  const [token, setToken] = useState('');
  const [active, setActive] = useState(false);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [traps, setTraps] = useState<number[]>([]);
  const [multiplier, setMultiplier] = useState(1);
  const [nextMultiplier, setNextMultiplier] = useState(1.2);
  const [status, setStatus] = useState('Press Start to unlock the board');
  const [error, setError] = useState('');
  const [history, setHistory] = useState<UltraHistoryItem[]>([]);

  useEffect(() => {
    void apiRequest<{
      balance: number;
      config: { minBet: number; maxBet: number };
      history: UltraHistoryItem[];
    }>(`/api/ultra/${gameId}/state`).then((res) => {
      setBalance(res.balance);
      onBalanceChange(res.balance);
      setMinBet(res.config.minBet);
      setMaxBet(res.config.maxBet);
      setBet((b) => Math.max(res.config.minBet, Math.min(res.config.maxBet, b)));
      setHistory(res.history || []);
    }).catch(() => {});
  }, [gameId, onBalanceChange]);

  const handleStart = async () => {
    setError('');
    ultraSfx.click();
    try {
      const res = await apiRequest<{
        token: string;
        balance: number;
        multiplier: number;
      }>(`/api/ultra/${gameId}/grid-start`, {
        method: 'POST',
        body: JSON.stringify({ bet, mines }),
      });
      setToken(res.token);
      setActive(true);
      setRevealed([]);
      setTraps([]);
      setMultiplier(1);
      setNextMultiplier(1.22);
      setBalance(res.balance);
      onBalanceChange(res.balance);
      setStatus('Pick safe tiles — Cash out anytime!');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Start failed.');
    }
  };

  const handlePickTile = async (idx: number) => {
    if (!active || revealed.includes(idx) || !token) return;
    setError('');
    try {
      const res = await apiRequest<{
        hitTrap: boolean;
        cleared?: boolean;
        revealed?: number[];
        traps?: number[];
        multiplier: number;
        nextMultiplier?: number;
        winAmount?: number;
        balance: number;
        entry?: UltraHistoryItem;
      }>(`/api/ultra/${gameId}/grid-step`, {
        method: 'POST',
        body: JSON.stringify({ token, tileIndex: idx }),
      });
      setBalance(res.balance);
      onBalanceChange(res.balance);
      if (res.hitTrap) {
        setActive(false);
        setToken('');
        setTraps(res.traps || [idx]);
        setStatus('Trap hit! Better luck next round.');
        ultraSfx.boom();
        if (res.entry) setHistory((prev) => [res.entry!, ...prev].slice(0, 20));
        return;
      }
      setRevealed(res.revealed || [...revealed, idx]);
      setMultiplier(res.multiplier);
      if (res.nextMultiplier) setNextMultiplier(res.nextMultiplier);
      if (res.cleared) {
        setActive(false);
        setToken('');
        setTraps(res.traps || []);
        setStatus(`Board cleared! +${formatPKR(res.winAmount || 0)}`);
        ultraSfx.bigWin();
        if (res.entry) setHistory((prev) => [res.entry!, ...prev].slice(0, 20));
      } else {
        setStatus(`Safe! Current: ${res.multiplier.toFixed(2)}× · Next: ${(res.nextMultiplier || res.multiplier).toFixed(2)}×`);
        ultraSfx.safeTile();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Move failed.');
    }
  };

  const handleCashout = async () => {
    if (!active || revealed.length === 0 || !token) return;
    try {
      const res = await apiRequest<{
        multiplier: number;
        winAmount: number;
        traps: number[];
        balance: number;
        entry: UltraHistoryItem;
      }>(`/api/ultra/${gameId}/grid-cashout`, {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      setActive(false);
      setToken('');
      setTraps(res.traps || []);
      setBalance(res.balance);
      onBalanceChange(res.balance);
      setStatus(`Cashed out +${formatPKR(res.winAmount)} @ ${res.multiplier.toFixed(2)}×`);
      setHistory((prev) => [res.entry, ...prev].slice(0, 20));
      ultraSfx.win();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Cashout failed.');
    }
  };

  return (
    <UltraGameShell gameId={gameId} balance={balance} history={history} onBack={onBack}>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
        <div className="rounded-2xl bg-[#10131A] border border-white/15 p-4 sm:p-5 space-y-3 shadow-2xl">
          <div className="flex items-center justify-between text-xs">
            <span className="text-neutral-300 font-semibold">{status}</span>
            <span className="font-mono font-bold text-[#F5B942] tabular-nums">
              {active ? `${multiplier.toFixed(2)}×` : 'READY'}
            </span>
          </div>

          <div
            className={`grid gap-2 sm:gap-2.5 max-w-md mx-auto ${
              isLadder ? 'grid-cols-4' : 'grid-cols-5'
            }`}
          >
            {Array.from({ length: totalTiles }).map((_, idx) => {
              const isSafe = revealed.includes(idx);
              const isTrap = traps.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!active || isSafe}
                  onClick={() => handlePickTile(idx)}
                  className={`aspect-square rounded-xl border-2 flex items-center justify-center transition-all duration-150 cursor-pointer select-none ${
                    isSafe
                      ? 'bg-gradient-to-br from-emerald-400 to-teal-700 border-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.55)] scale-[0.98]'
                      : isTrap
                      ? 'bg-gradient-to-br from-rose-500 to-red-900 border-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.55)]'
                      : active
                      ? 'bg-gradient-to-br from-[#283142] to-[#151A24] border-white/15 hover:border-[#F5B942] hover:-translate-y-0.5 shadow-md'
                      : 'bg-[#171B24] border-white/10 opacity-75'
                  }`}
                >
                  {isSafe ? (
                    <Diamond className="w-6 h-6 text-white drop-shadow" />
                  ) : isTrap ? (
                    <Bomb className="w-6 h-6 text-white drop-shadow" />
                  ) : (
                    <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-[#12141B] border border-white/10 p-4 sm:p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <BetChipBar bet={bet} minBet={minBet} maxBet={maxBet} disabled={active} onChange={setBet} />
            {!isLadder && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-neutral-400">
                  <span>Traps on Board</span>
                  <span className="font-mono text-white font-bold">{mines}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[3, 5, 8, 12].map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={active}
                      onClick={() => { ultraSfx.click(); setMines(m); }}
                      className={`h-8 rounded-lg font-mono text-xs font-bold border cursor-pointer disabled:opacity-40 ${
                        mines === m
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-white/10 bg-[#0A0C10] text-neutral-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#0A0C10] border border-white/10 p-2.5">
                <div className="text-neutral-400 text-[10px]">Current Win</div>
                <div className="font-mono font-bold text-emerald-400 mt-0.5 tabular-nums">
                  {formatPKR(active && revealed.length > 0 ? bet * multiplier : 0)}
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0C10] border border-white/10 p-2.5">
                <div className="text-neutral-400 text-[10px]">Next Step</div>
                <div className="font-mono font-bold text-[#F5B942] mt-0.5 tabular-nums">
                  {nextMultiplier.toFixed(2)}×
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {active ? (
              <button
                type="button"
                disabled={revealed.length === 0}
                onClick={handleCashout}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white font-display font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Zap className="w-4 h-4" />
                CASH OUT {formatPKR(bet * multiplier)}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStart}
                className="w-full h-12 rounded-xl text-[#111214] font-display font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                style={{ background: `linear-gradient(90deg, ${meta.accent}, #F5B942)` }}
              >
                <Play className="w-4 h-4 fill-current" />
                START GAME
              </button>
            )}
            <div className="text-[10px] text-neutral-500 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3 h-3" /> Server-verified board
            </div>
            {error && <div className="text-xs text-rose-400 text-center">{error}</div>}
          </div>
        </div>
      </div>
    </UltraGameShell>
  );
}
