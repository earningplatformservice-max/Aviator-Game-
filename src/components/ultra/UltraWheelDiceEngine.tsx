import React, { useEffect, useState } from 'react';
import { Dices, Play } from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import type { UltraGameId } from '../../types';
import { ultraSfx } from './ultraAudio';
import { ULTRA_CLIENT_CATALOG } from './ultraCatalog';
import { BetChipBar, UltraGameShell, UltraHistoryItem } from './UltraGameShell';

function IvoryDie({ value }: { value: number }) {
  const pips: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = pips[value] || pips[1];
  return (
    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[#FFFDF7] via-[#F5EFE0] to-[#D6CCB4] border-2 border-[#C7B99B] shadow-[0_14px_26px_rgba(0,0,0,0.65)] grid grid-cols-3 grid-rows-3 p-2.5 gap-1">
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} className="flex items-center justify-center">
          {active.includes(i) && (
            <span
              className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full shadow-inner ${
                value === 1 ? 'bg-[#DC2626]' : 'bg-[#111827]'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}

interface UltraWheelDiceEngineProps {
  gameId: UltraGameId;
  onBack: () => void;
  onBalanceChange: (b: number) => void;
}

export function UltraWheelDiceEngine({ gameId, onBack, onBalanceChange }: UltraWheelDiceEngineProps) {
  const meta = ULTRA_CLIENT_CATALOG[gameId];
  const isWheel =
    gameId === 'crazy_wheel' || gameId === 'money_drop_wheel' || gameId === 'lucky_spin_pro';
  const defaultSegments =
    gameId === 'lucky_spin_pro'
      ? [0, 2, 0, 5, 0, 2, 10, 0, 3, 0, 2, 0, 15, 0, 2, 35]
      : [1, 2, 1, 5, 2, 1, 10, 2, 1, 5, 2, 20, 1, 2, 5, 50];

  const [balance, setBalance] = useState(0);
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [choice, setChoice] = useState(isWheel ? '2' : 'high');
  const [rotation, setRotation] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [dice, setDice] = useState<number[]>(gameId === 'craps_express' || gameId === 'monopoly_roll' ? [3, 4] : [2, 5, 6]);
  const [resultMsg, setResultMsg] = useState('');
  const [wonLast, setWonLast] = useState<boolean | null>(null);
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

  const handlePlay = async () => {
    if (rolling) return;
    setError('');
    setRolling(true);
    setWonLast(null);
    if (isWheel) ultraSfx.pegClack();
    else ultraSfx.diceRattle();

    try {
      const res = await apiRequest<{
        won: boolean;
        winAmount: number;
        multiplier: number;
        balance: number;
        summary: string;
        payload: { landedIdx?: number; segments?: number[]; dice?: number[]; lightningMult?: number };
        entry: UltraHistoryItem;
      }>(`/api/ultra/${gameId}/play`, {
        method: 'POST',
        body: JSON.stringify({ bet, choice }),
      });

      if (isWheel) {
        const segs = res.payload.segments || defaultSegments;
        const idx = res.payload.landedIdx ?? 0;
        const sliceDeg = 360 / segs.length;
        const targetDeg = 360 * 5 + (360 - (idx * sliceDeg + sliceDeg / 2));
        setRotation((prev) => prev - (prev % 360) + targetDeg);
        await new Promise((r) => window.setTimeout(r, 1450));
      } else {
        const shake = window.setInterval(() => {
          setDice((d) => d.map(() => 1 + Math.floor(Math.random() * 6)));
        }, 85);
        await new Promise((r) => window.setTimeout(r, 600));
        window.clearInterval(shake);
        if (res.payload.dice) setDice(res.payload.dice);
      }

      setBalance(res.balance);
      onBalanceChange(res.balance);
      setHistory((prev) => [res.entry, ...prev].slice(0, 20));
      setWonLast(res.won);
      setResultMsg(
        res.won
          ? `WON +${formatPKR(res.winAmount)} (${res.multiplier.toFixed(2)}×) · ${res.summary}`
          : res.summary
      );
      if (res.won) ultraSfx.win();
      else ultraSfx.loss();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Round failed.');
    } finally {
      setRolling(false);
    }
  };

  const wheelColors = ['#DC2626', '#1E293B', '#F59E0B', '#047857', '#2563EB', '#7C3AED'];

  return (
    <UltraGameShell gameId={gameId} balance={balance} history={history} onBack={onBack}>
      <div className="rounded-2xl bg-[#101218] border border-white/15 overflow-hidden shadow-2xl">
        <div
          className="p-6 sm:p-8 flex flex-col items-center justify-center gap-5 min-h-[320px] relative"
          style={{ background: `radial-gradient(ellipse at center, ${meta.bgFrom} 0%, ${meta.bgTo} 100%)` }}
        >
          {isWheel ? (
            <div className="relative flex flex-col items-center">
              <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-[#FEF08A] drop-shadow-lg z-10 -mb-2" />
              <div
                className="w-60 h-60 sm:w-72 sm:h-72 rounded-full border-[8px] border-[#D4A24C] shadow-[0_0_50px_rgba(245,185,66,0.45)] overflow-hidden"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: rolling ? 'transform 1.4s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
                }}
              >
                <svg viewBox="0 0 200 200" className="w-full h-full">
                  {defaultSegments.map((val, i) => {
                    const n = defaultSegments.length;
                    const a1 = ((i * 360) / n - 90) * (Math.PI / 180);
                    const a2 = (((i + 1) * 360) / n - 90) * (Math.PI / 180);
                    const x1 = 100 + 98 * Math.cos(a1);
                    const y1 = 100 + 98 * Math.sin(a1);
                    const x2 = 100 + 98 * Math.cos(a2);
                    const y2 = 100 + 98 * Math.sin(a2);
                    const mid = (a1 + a2) / 2;
                    const tx = 100 + 70 * Math.cos(mid);
                    const ty = 100 + 70 * Math.sin(mid);
                    return (
                      <g key={i}>
                        <path
                          d={`M100,100 L${x1},${y1} A98,98 0 0,1 ${x2},${y2} Z`}
                          fill={val === 0 ? '#0F172A' : val >= 20 ? '#B45309' : wheelColors[i % wheelColors.length]}
                          stroke="#FDE68A"
                          strokeWidth="1"
                        />
                        <text
                          x={tx}
                          y={ty}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="#FFFFFF"
                          fontSize="11"
                          fontWeight="900"
                          fontFamily="monospace"
                        >
                          {val === 0 ? '0' : `${val}×`}
                        </text>
                      </g>
                    );
                  })}
                  <circle cx="100" cy="100" r="24" fill="#111827" stroke="#F5B942" strokeWidth="4" />
                </svg>
              </div>
            </div>
          ) : (
            <div className="space-y-5 text-center">
              <div className={`flex items-center justify-center gap-3 sm:gap-5 ${rolling ? 'animate-bounce' : ''}`}>
                {dice.map((v, i) => <IvoryDie key={i} value={v} />)}
              </div>
              <div className="font-mono text-2xl font-black text-[#F5B942] tabular-nums">
                SUM = {dice.reduce((a, b) => a + b, 0)}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  { id: 'low', label: 'LOW' },
                  { id: 'high', label: 'HIGH' },
                  ...(dice.length === 3 ? [{ id: 'triple', label: 'TRIPLE 18×' }] : []),
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => { ultraSfx.click(); setChoice(opt.id); }}
                    className={`h-9 px-4 rounded-xl text-xs font-bold border-2 cursor-pointer ${
                      choice === opt.id
                        ? 'bg-[#F5B942] border-[#FEF08A] text-[#111214]'
                        : 'bg-black/40 border-white/20 text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isWheel && (
            <div className="flex flex-wrap justify-center gap-2">
              {['1', '2', '5', '10'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { ultraSfx.click(); setChoice(t); }}
                  className={`h-8 px-3 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                    choice === t
                      ? 'bg-[#F5B942] border-[#FEF08A] text-[#111214]'
                      : 'bg-black/40 border-white/20 text-white'
                  }`}
                >
                  Target {t}×+
                </button>
              ))}
            </div>
          )}

          {resultMsg && (
            <div
              className={`px-4 py-1.5 rounded-lg text-xs font-bold border ${
                wonLast ? 'bg-emerald-500/20 border-emerald-300 text-emerald-200' : 'bg-rose-500/20 border-rose-300 text-rose-200'
              }`}
            >
              {resultMsg}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 bg-[#12141B] border-t border-white/10 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-end">
          <BetChipBar bet={bet} minBet={minBet} maxBet={maxBet} disabled={rolling} onChange={setBet} />
          <button
            type="button"
            disabled={rolling}
            onClick={handlePlay}
            className="h-12 px-8 rounded-xl bg-gradient-to-r from-[#F5B942] to-[#D97706] hover:brightness-110 text-[#111214] font-display font-black text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isWheel ? <Play className="w-4 h-4 fill-current" /> : <Dices className="w-4 h-4" />}
            {rolling ? (isWheel ? 'Spinning...' : 'Rolling...') : isWheel ? 'SPIN WHEEL' : 'ROLL DICE'}
          </button>
        </div>
        {error && <div className="px-4 pb-3 bg-[#12141B] text-xs text-rose-400">{error}</div>}
      </div>
    </UltraGameShell>
  );
}
