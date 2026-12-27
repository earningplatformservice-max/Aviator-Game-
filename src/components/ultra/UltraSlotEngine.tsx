import React, { useEffect, useState } from 'react';
import {
  Anchor,
  Crown,
  Diamond,
  Flame,
  Gem,
  Play,
  Sparkles,
  Star,
  Sun,
  Trophy,
  Zap,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import type { UltraGameId } from '../../types';
import { ultraSfx } from './ultraAudio';
import { ULTRA_CLIENT_CATALOG } from './ultraCatalog';
import { BetChipBar, UltraGameShell, UltraHistoryItem } from './UltraGameShell';

interface UltraSlotEngineProps {
  gameId: UltraGameId;
  onBack: () => void;
  onBalanceChange: (b: number) => void;
}

interface SymbolStyle {
  label: string;
  bg: string;
  border: string;
  text: string;
  Icon: React.ComponentType<{ className?: string }>;
}

function getSymbolPalette(theme: string): SymbolStyle[] {
  const palettes: Record<string, SymbolStyle[]> = {
    egypt: [
      { label: 'ANUBIS', bg: 'from-[#F59E0B] to-[#78350F]', border: '#FDE68A', text: '#FFFBEB', Icon: Crown },
      { label: 'SCARAB', bg: 'from-[#0EA5E9] to-[#1E3A8A]', border: '#7DD3FC', text: '#E0F2FE', Icon: Gem },
      { label: 'SUN', bg: 'from-[#EAB308] to-[#713F12]', border: '#FEF08A', text: '#FEFCE8', Icon: Sun },
      { label: 'ANKH', bg: 'from-[#10B981] to-[#064E3B]', border: '#6EE7B7', text: '#ECFDF5', Icon: Sparkles },
      { label: 'RUBY', bg: 'from-[#EF4444] to-[#7F1D1D]', border: '#FCA5A5', text: '#FEF2F2', Icon: Diamond },
      { label: 'FLAME', bg: 'from-[#F97316] to-[#7C2D12]', border: '#FDBA74', text: '#FFF7ED', Icon: Flame },
      { label: 'A', bg: 'from-[#334155] to-[#0F172A]', border: '#94A3B8', text: '#F8FAFC', Icon: Star },
    ],
    candy: [
      { label: 'BOMB', bg: 'from-[#EC4899] to-[#831843]', border: '#FBCFE8', text: '#FDF2F8', Icon: Zap },
      { label: 'BERRY', bg: 'from-[#F43F5E] to-[#881337]', border: '#FDA4AF', text: '#FFF1F2', Icon: Gem },
      { label: 'STAR', bg: 'from-[#FACC15] to-[#854D0E]', border: '#FEF08A', text: '#FEFCE8', Icon: Star },
      { label: 'MINT', bg: 'from-[#10B981] to-[#064E3B]', border: '#6EE7B7', text: '#ECFDF5', Icon: Sparkles },
      { label: 'PLUM', bg: 'from-[#A855F7] to-[#581C87]', border: '#D8B4FE', text: '#FAF5FF', Icon: Diamond },
      { label: 'CROWN', bg: 'from-[#FB923C] to-[#9A3412]', border: '#FED7AA', text: '#FFF7ED', Icon: Crown },
      { label: 'K', bg: 'from-[#3B82F6] to-[#1E3A8A]', border: '#93C5FD', text: '#EFF6FF', Icon: Trophy },
    ],
    ocean: [
      { label: 'TROPHY', bg: 'from-[#F5B942] to-[#78350F]', border: '#FDE68A', text: '#FFFBEB', Icon: Trophy },
      { label: 'ANCHOR', bg: 'from-[#0284C7] to-[#0C4A6E]', border: '#7DD3FC', text: '#E0F2FE', Icon: Anchor },
      { label: 'PEARL', bg: 'from-[#38BDF8] to-[#1E3A8A]', border: '#BAE6FD', text: '#F0F9FF', Icon: Gem },
      { label: 'CROWN', bg: 'from-[#10B981] to-[#064E3B]', border: '#6EE7B7', text: '#ECFDF5', Icon: Crown },
      { label: 'CORAL', bg: 'from-[#F43F5E] to-[#881337]', border: '#FDA4AF', text: '#FFF1F2', Icon: Flame },
      { label: 'WAVE', bg: 'from-[#6366F1] to-[#312E81]', border: '#A5B4FC', text: '#EEF2FF', Icon: Sparkles },
      { label: 'Q', bg: 'from-[#334155] to-[#0F172A]', border: '#94A3B8', text: '#F8FAFC', Icon: Star },
    ],
  };
  const base = palettes[theme] || palettes.egypt;
  return [
    ...base,
    { label: 'WILD', bg: 'from-[#FDE047] via-[#F59E0B] to-[#B45309]', border: '#FFFFFF', text: '#111214', Icon: Crown },
    { label: 'FREE', bg: 'from-[#A855F7] via-[#EC4899] to-[#701A75]', border: '#FDE68A', text: '#FFFFFF', Icon: Zap },
  ];
}

export function UltraSlotEngine({ gameId, onBack, onBalanceChange }: UltraSlotEngineProps) {
  const meta = ULTRA_CLIENT_CATALOG[gameId];
  const symbols = getSymbolPalette(meta.theme);

  const [balance, setBalance] = useState(0);
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [history, setHistory] = useState<UltraHistoryItem[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [error, setError] = useState('');
  const [lastWin, setLastWin] = useState<{ amount: number; mult: number; tier: string; freeSpins: number } | null>(null);
  const [winRows, setWinRows] = useState<number[]>([]);
  const [grid, setGrid] = useState<number[][]>(() =>
    Array.from({ length: 5 }, (_, c) => Array.from({ length: 3 }, (_, r) => (c + r * 2) % 7))
  );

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

  const handleSpin = async () => {
    if (spinning) return;
    setError('');
    setLastWin(null);
    setWinRows([]);
    setSpinning(true);
    ultraSfx.click();

    const tick = window.setInterval(() => {
      ultraSfx.spinTick();
      setGrid(Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => Math.floor(Math.random() * 7))));
    }, turbo ? 55 : 85);

    try {
      const res = await apiRequest<{
        won: boolean;
        winAmount: number;
        multiplier: number;
        balance: number;
        payload: {
          grid: number[][];
          winningLines: Array<{ row: number }>;
          freeSpinsAwarded: number;
          tier: string;
        };
        entry: UltraHistoryItem;
      }>(`/api/ultra/${gameId}/play`, {
        method: 'POST',
        body: JSON.stringify({ bet }),
      });

      await new Promise((resolve) => window.setTimeout(resolve, turbo ? 260 : 720));
      window.clearInterval(tick);
      setGrid(res.payload.grid);
      setBalance(res.balance);
      onBalanceChange(res.balance);
      setHistory((prev) => [res.entry, ...prev].slice(0, 20));
      if (res.won) {
        setWinRows((res.payload.winningLines || []).map((l) => l.row));
        setLastWin({
          amount: res.winAmount,
          mult: res.multiplier,
          tier: res.payload.tier,
          freeSpins: res.payload.freeSpinsAwarded || 0,
        });
        if (res.multiplier >= 5) ultraSfx.bigWin();
        else ultraSfx.win();
      } else {
        ultraSfx.loss();
      }
    } catch (e) {
      window.clearInterval(tick);
      setError(e instanceof Error ? e.message : 'Spin failed.');
    } finally {
      setSpinning(false);
    }
  };

  return (
    <UltraGameShell gameId={gameId} balance={balance} history={history} onBack={onBack}>
      <div className="rounded-2xl bg-[#101218]/95 border border-[#F5B942]/35 shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden">
        {/* Metallic Reel Frame */}
        <div
          className="relative p-3 sm:p-5"
          style={{
            background: `linear-gradient(180deg, ${meta.bgFrom} 0%, #090B10 100%)`,
          }}
        >
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5 p-2 sm:p-3 rounded-xl bg-black/55 border-2 border-[#D4A24C]/65 shadow-inner relative">
            {grid.map((col, ci) => (
              <div key={ci} className="space-y-1.5 sm:space-y-2.5">
                {col.map((symIdx, ri) => {
                  const sym = symbols[symIdx] || symbols[0];
                  const Icon = sym.Icon;
                  const isWinCell = winRows.includes(ri);
                  return (
                    <div
                      key={`${ci}-${ri}`}
                      className={`aspect-square rounded-xl bg-gradient-to-br ${sym.bg} border-2 flex flex-col items-center justify-center p-1 transition-all duration-200 ${
                        spinning ? 'blur-[1px] scale-95 opacity-90' : ''
                      } ${isWinCell ? 'scale-105 shadow-[0_0_24px_rgba(250,204,21,0.85)] ring-2 ring-yellow-300' : 'shadow-md'}`}
                      style={{ borderColor: isWinCell ? '#FEF08A' : `${sym.border}99` }}
                    >
                      <Icon className="w-6 h-6 sm:w-9 sm:h-9 drop-shadow" />
                      <span
                        className="text-[8px] sm:text-[10px] font-display font-black tracking-wide mt-0.5 leading-none"
                        style={{ color: sym.text }}
                      >
                        {sym.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Big Win Overlay */}
            {lastWin && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center rounded-xl animate-fade-in">
                <div className="text-center px-6 py-4 rounded-2xl bg-gradient-to-b from-[#F59E0B] via-[#B45309] to-[#451A03] border-2 border-[#FEF08A] shadow-[0_0_50px_rgba(245,158,11,0.7)]">
                  <div className="font-display text-xs tracking-widest font-black text-[#FEF08A]">
                    {lastWin.tier === 'MEGA' ? 'MEGA WIN' : lastWin.tier === 'BIG' ? 'BIG WIN' : 'LINE WIN'}
                  </div>
                  <div className="font-mono text-2xl sm:text-4xl font-black text-white mt-0.5 tabular-nums">
                    +{formatPKR(lastWin.amount)}
                  </div>
                  <div className="text-xs font-mono font-bold text-[#FEF08A] mt-0.5">
                    {lastWin.mult.toFixed(2)}× {lastWin.freeSpins > 0 ? `· +${lastWin.freeSpins} FREE SPINS` : ''}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Control Deck */}
        <div className="p-4 sm:p-5 bg-[#12141B] border-t border-white/10 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-end">
          <BetChipBar bet={bet} minBet={minBet} maxBet={maxBet} disabled={spinning} onChange={setBet} />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { ultraSfx.click(); setTurbo((t) => !t); }}
              className={`h-12 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                turbo
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-white/5 border-white/10 text-neutral-300'
              }`}
            >
              Turbo {turbo ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="h-12 px-8 rounded-xl bg-gradient-to-r from-[#F5B942] to-[#D97706] hover:brightness-110 text-[#111214] font-display font-black text-sm inline-flex items-center gap-2 shadow-[0_10px_28px_rgba(245,158,11,0.35)] cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" />
              {spinning ? 'Spinning...' : 'SPIN'}
            </button>
          </div>
        </div>
        {error && <div className="px-4 pb-3 text-xs text-rose-400">{error}</div>}
      </div>
    </UltraGameShell>
  );
}
