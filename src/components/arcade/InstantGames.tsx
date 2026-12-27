import React, { useEffect, useRef, useState } from 'react';
import { apiRequest, formatPKR } from '../../lib/api';
import {
  ArcadeHeader,
  ArcadeHistoryItem,
  BetAmountBar,
  HistoryStrip,
  playArcadeSfx,
} from './arcadeUi';

// ============================================================
// 1. LIMBO
// ============================================================
export function LimboGame({
  balance,
  onBalanceChange,
  onBack,
}: {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(25000);
  const [bet, setBet] = useState(100);
  const [target, setTarget] = useState(2.0);
  const [displayMult, setDisplayMult] = useState(1.0);
  const [won, setWon] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/arcade/limbo/state'
    )
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
      })
      .catch(() => {});
  }, [onBalanceChange]);

  const handlePlay = async () => {
    setBusy(true);
    setNotice(null);
    setWon(null);
    playArcadeSfx('click');
    try {
      const res = await apiRequest<{
        result: number;
        won: boolean;
        winAmount: number;
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/arcade/limbo/play', { method: 'POST', body: JSON.stringify({ bet, target }) });

      const finalVal = res.result;
      const steps = 16;
      for (let i = 1; i <= steps; i++) {
        await new Promise((r) => setTimeout(r, 22));
        setDisplayMult(Number((1 + ((finalVal - 1) * i) / steps).toFixed(2)));
      }
      setWon(res.won);
      onBalanceChange(res.balance);
      setHistory(res.history || []);
      playArcadeSfx(res.won ? (finalVal >= 5 ? 'big_win' : 'win') : 'lose');
      setNotice(
        res.won
          ? `Hit ${finalVal.toFixed(2)}×! Won ${formatPKR(res.winAmount)}`
          : `Stopped at ${finalVal.toFixed(2)}× (below ${target.toFixed(2)}×)`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Bet failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Limbo" subtitle="Target Multiplier Gauge · Instant Up to 500×" balance={balance} onBack={onBack} accentColor="#8B5CF6" />
      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        <div className="rounded-2xl bg-[radial-gradient(ellipse_at_center,#221540_0%,#0F0D1B_68%,#0A0912_100%)] border border-violet-500/30 p-8 flex flex-col items-center justify-between gap-6">
          <div className="text-xs text-violet-300">Target: {target.toFixed(2)}×</div>
          <div
            className={`font-mono text-6xl sm:text-8xl font-black tabular-nums transition-colors ${
              won === true ? 'text-[#4ADE80]' : won === false ? 'text-[#E5092F]' : 'text-white'
            }`}
          >
            {displayMult.toFixed(2)}×
          </div>
          <div className="text-xs font-semibold text-neutral-300 min-h-[20px]">
            {notice || 'Pick your target multiplier and launch.'}
          </div>
          <div className="w-full"><HistoryStrip items={history} /></div>
        </div>

        <div className="rounded-2xl bg-[#16181F] border border-white/10 p-4 space-y-4 h-fit">
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
          <div className="space-y-2">
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>Target Multiplier</span>
              <span className="font-mono text-violet-300">Win Chance: {Math.min(96, 96 / target).toFixed(1)}%</span>
            </div>
            <input
              type="number"
              step="0.1"
              min={1.01}
              max={500}
              value={target}
              onChange={(e) => setTarget(Math.max(1.01, Math.min(500, Number(e.target.value) || 2)))}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0D0E12] border border-white/15 font-mono text-sm font-bold text-white"
            />
            <div className="grid grid-cols-5 gap-1.5">
              {[1.5, 2, 5, 10, 50].map((m) => (
                <button key={m} type="button" onClick={() => setTarget(m)} className={`h-8 rounded-lg text-[11px] font-bold cursor-pointer ${target === m ? 'bg-violet-500 text-white' : 'bg-[#222530] text-neutral-300'}`}>
                  {m}×
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            disabled={busy || bet < minBet}
            onClick={handlePlay}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer"
          >
            {busy ? 'Rolling...' : `Bet ${formatPKR(bet)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 2. CLASSIC DICE
// ============================================================
export function ClassicDiceGame({
  balance,
  onBalanceChange,
  onBack,
}: {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(25000);
  const [bet, setBet] = useState(100);
  const [mode, setMode] = useState<'under' | 'over'>('under');
  const [target, setTarget] = useState(50);
  const [lastRoll, setLastRoll] = useState<number | null>(null);
  const [won, setWon] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/arcade/dice/state'
    )
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
      })
      .catch(() => {});
  }, [onBalanceChange]);

  const chance = mode === 'under' ? target : 100 - target;
  const estMult = (96 / Math.max(1, chance)).toFixed(2);

  const handleRoll = async () => {
    setBusy(true);
    setNotice(null);
    playArcadeSfx('click');
    try {
      const res = await apiRequest<{
        roll: number;
        won: boolean;
        winAmount: number;
        multiplier: number;
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/arcade/dice/play', { method: 'POST', body: JSON.stringify({ bet, mode, target }) });

      setLastRoll(res.roll);
      setWon(res.won);
      onBalanceChange(res.balance);
      setHistory(res.history || []);
      playArcadeSfx(res.won ? 'win' : 'lose');
      setNotice(res.won ? `Rolled ${res.roll.toFixed(2)}! Won ${formatPKR(res.winAmount)}` : `Rolled ${res.roll.toFixed(2)} — Missed.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Roll failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Classic Dice" subtitle="0–100 Precision Slider · Roll Under or Over" balance={balance} onBack={onBack} accentColor="#10B981" />
      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        <div className="rounded-2xl bg-[#12161E] border border-white/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-[#1A1F2B] p-3">
              <div className="text-[11px] text-neutral-400">Multiplier</div>
              <div className="font-mono text-xl font-bold text-[#F5B942] tabular-nums">{estMult}×</div>
            </div>
            <div className="rounded-xl bg-[#1A1F2B] p-3">
              <div className="text-[11px] text-neutral-400">Roll {mode === 'under' ? 'Under' : 'Over'}</div>
              <div className="font-mono text-xl font-bold text-white tabular-nums">{target}</div>
            </div>
            <div className="rounded-xl bg-[#1A1F2B] p-3">
              <div className="text-[11px] text-neutral-400">Win Chance</div>
              <div className="font-mono text-xl font-bold text-[#4ADE80] tabular-nums">{chance}%</div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="relative h-14 flex items-center">
              <div className="w-full h-4 rounded-full overflow-hidden flex border border-white/15">
                <div
                  className={mode === 'under' ? 'bg-[#28B800]' : 'bg-[#E5092F]'}
                  style={{ width: `${target}%` }}
                />
                <div
                  className={mode === 'under' ? 'bg-[#E5092F]' : 'bg-[#28B800]'}
                  style={{ width: `${100 - target}%` }}
                />
              </div>
              {lastRoll !== null && (
                <div
                  className={`absolute -top-2 -translate-x-1/2 px-2.5 py-1 rounded-lg font-mono text-xs font-black shadow-lg transition-all duration-300 ${
                    won ? 'bg-[#28B800] text-white' : 'bg-[#E5092F] text-white'
                  }`}
                  style={{ left: `${lastRoll}%` }}
                >
                  {lastRoll.toFixed(2)}
                </div>
              )}
              <input
                type="range"
                min={2}
                max={98}
                value={target}
                onChange={(e) => setTarget(Number(e.target.value))}
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
              />
            </div>
            <div className="flex justify-between font-mono text-[11px] text-neutral-500">
              <span>0</span><span>25</span><span>50</span><span>75</span><span>100</span>
            </div>
          </div>

          <div className="text-center text-xs font-semibold text-neutral-300 min-h-[20px]">
            {notice || 'Drag the slider to adjust your win odds.'}
          </div>

          <HistoryStrip items={history} />
        </div>

        <div className="rounded-2xl bg-[#16181F] border border-white/10 p-4 space-y-4 h-fit">
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setMode('under')} className={`h-10 rounded-xl text-xs font-bold cursor-pointer ${mode === 'under' ? 'bg-[#28B800] text-white' : 'bg-[#222530] text-neutral-300'}`}>
              Roll Under
            </button>
            <button type="button" onClick={() => setMode('over')} className={`h-10 rounded-xl text-xs font-bold cursor-pointer ${mode === 'over' ? 'bg-[#F5B942] text-black' : 'bg-[#222530] text-neutral-300'}`}>
              Roll Over
            </button>
          </div>
          <button
            type="button"
            disabled={busy || bet < minBet}
            onClick={handleRoll}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer"
          >
            {busy ? 'Rolling...' : `Roll Dice · ${formatPKR(bet)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 3. COIN FLIP
// ============================================================
interface CoinFlipSessionView {
  id: string;
  bet: number;
  streak: number;
  multiplier: number;
  potentialWin: number;
  nextMultiplier: number;
  lastResults: Array<'heads' | 'tails'>;
}

export function CoinFlipGame({
  balance,
  onBalanceChange,
  onBack,
}: {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(25000);
  const [bet, setBet] = useState(100);
  const [session, setSession] = useState<CoinFlipSessionView | null>(null);
  const [coinSide, setCoinSide] = useState<'heads' | 'tails'>('heads');
  const [flipping, setFlipping] = useState(false);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [notice, setNotice] = useState<{ kind: 'win' | 'lose' | 'err'; text: string } | null>(null);

  useEffect(() => {
    apiRequest<{
      minBet: number;
      maxBet: number;
      balance: number;
      history: ArcadeHistoryItem[];
      session: CoinFlipSessionView | null;
    }>('/api/games/arcade/coin_flip/state')
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
        if (res.session) setSession(res.session);
      })
      .catch(() => {});
  }, [onBalanceChange]);

  const handleStart = async () => {
    setFlipping(true);
    setNotice(null);
    playArcadeSfx('click');
    try {
      const res = await apiRequest<{ session: CoinFlipSessionView; balance: number }>(
        '/api/games/arcade/coin_flip/start',
        { method: 'POST', body: JSON.stringify({ bet }) }
      );
      setSession(res.session);
      onBalanceChange(res.balance);
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to start.' });
    } finally {
      setFlipping(false);
    }
  };

  const handleFlip = async (side: 'heads' | 'tails') => {
    if (!session || flipping) return;
    setFlipping(true);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{
        crashed: boolean;
        result: 'heads' | 'tails';
        session?: CoinFlipSessionView;
        balance: number;
        history?: ArcadeHistoryItem[];
      }>('/api/games/arcade/coin_flip/pick', { method: 'POST', body: JSON.stringify({ side }) });

      await new Promise((r) => setTimeout(r, 420));
      setCoinSide(res.result);
      onBalanceChange(res.balance);

      if (res.crashed) {
        playArcadeSfx('lose');
        setSession(null);
        if (res.history) setHistory(res.history);
        setNotice({ kind: 'lose', text: `Landed on ${res.result.toUpperCase()}! Streak ended.` });
      } else if (res.session) {
        playArcadeSfx('win');
        setSession(res.session);
      }
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Flip failed.' });
    } finally {
      setFlipping(false);
    }
  };

  const handleCashout = async () => {
    if (!session || session.streak === 0 || flipping) return;
    setFlipping(true);
    try {
      const res = await apiRequest<{ multiplier: number; winAmount: number; balance: number; history: ArcadeHistoryItem[] }>(
        '/api/games/arcade/coin_flip/cashout',
        { method: 'POST' }
      );
      playArcadeSfx(res.multiplier >= 3 ? 'big_win' : 'win');
      setSession(null);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      setNotice({ kind: 'win', text: `Cashed out ${formatPKR(res.winAmount)} (${res.multiplier.toFixed(2)}×)!` });
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Cashout failed.' });
    } finally {
      setFlipping(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Coin Flip" subtitle="Golden Eagle vs Silver Crown · 1.94× Streak" balance={balance} onBack={onBack} accentColor="#F5B942" />
      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        <div className="rounded-2xl bg-[radial-gradient(ellipse_at_center,#2D2412_0%,#14110B_70%,#0B0A08_100%)] border border-[#F5B942]/30 p-8 flex flex-col items-center justify-between gap-6">
          <div className="text-xs text-neutral-300">
            {session ? (
              <>Streak: <strong className="text-[#F5B942]">{session.streak}</strong> · Multiplier: <strong className="font-mono text-[#4ADE80]">{session.multiplier.toFixed(2)}×</strong></>
            ) : 'Start a round to flip the coin.'}
          </div>

          <div
            className={`w-36 h-36 sm:w-44 sm:h-44 rounded-full border-4 flex flex-col items-center justify-center shadow-2xl transition-transform duration-500 ${
              flipping ? 'animate-spin' : ''
            } ${
              coinSide === 'heads'
                ? 'bg-gradient-to-br from-[#FFE07D] via-[#F5B942] to-[#B7791F] border-[#FFF3B0] text-[#3B2400]'
                : 'bg-gradient-to-br from-[#E5E7EB] via-[#9CA3AF] to-[#4B5563] border-white text-[#111827]'
            }`}
          >
            <span className="font-display text-2xl sm:text-3xl font-black tracking-wider">
              {coinSide === 'heads' ? 'HEADS' : 'TAILS'}
            </span>
            <span className="text-[10px] font-bold tracking-widest opacity-80 mt-1">
              {coinSide === 'heads' ? 'GOLD EAGLE' : 'SILVER CROWN'}
            </span>
          </div>

          {notice && (
            <div className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-center w-full ${notice.kind === 'win' ? 'bg-[#28B800]/20 text-[#9DF78A]' : 'bg-[#E5092F]/20 text-rose-100'}`}>
              {notice.text}
            </div>
          )}

          <div className="w-full"><HistoryStrip items={history} /></div>
        </div>

        <div className="rounded-2xl bg-[#16181F] border border-white/10 p-4 space-y-4 h-fit">
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={Boolean(session)} onChange={setBet} />
          {session ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={flipping} onClick={() => handleFlip('heads')} className="h-12 rounded-xl bg-[#F5B942] hover:brightness-110 text-black font-bold text-xs cursor-pointer">
                  Flip Heads
                </button>
                <button type="button" disabled={flipping} onClick={() => handleFlip('tails')} className="h-12 rounded-xl bg-neutral-300 hover:brightness-110 text-black font-bold text-xs cursor-pointer">
                  Flip Tails
                </button>
              </div>
              <button
                type="button"
                disabled={flipping || session.streak === 0}
                onClick={handleCashout}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#1D9400] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer"
              >
                {session.streak === 0 ? 'Flip Coin First' : `Cash Out ${formatPKR(session.potentialWin)} (${session.multiplier.toFixed(2)}×)`}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={flipping || bet < minBet}
              onClick={handleStart}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F5B942] to-[#D99416] hover:brightness-110 disabled:opacity-50 text-black font-display font-bold text-sm cursor-pointer"
            >
              Start Flip · {formatPKR(bet)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 4. LUCKY WHEEL
// ============================================================
const WHEEL_TABLES: Record<'low' | 'medium' | 'high', number[]> = {
  low: [1.5, 0, 1.2, 1.2, 0, 1.5, 1.2, 0, 2, 1.2, 0, 1.5],
  medium: [0, 3, 0, 1.5, 0, 2, 0, 4, 0, 1.5, 0, 2.5, 0, 1.5, 0, 5],
  high: [0, 0, 0, 10, 0, 0, 2, 0, 0, 5, 0, 0, 0, 25, 0, 0, 0, 3, 0, 0],
};

function segColor(val: number): string {
  if (val >= 10) return '#E5092F';
  if (val >= 4) return '#F5B942';
  if (val >= 2) return '#10B981';
  if (val > 0) return '#3B82F6';
  return '#262934';
}

export function LuckyWheelGame({
  balance,
  onBalanceChange,
  onBack,
}: {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(25000);
  const [bet, setBet] = useState(100);
  const [risk, setRisk] = useState<'low' | 'medium' | 'high'>('medium');
  const [spinning, setSpinning] = useState(false);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [notice, setNotice] = useState<{ kind: 'win' | 'lose' | 'err'; text: string } | null>(null);
  const angleRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const drawWheel = (rot: number, segments: number[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    const r = size / 2 - 20;
    const cx = size / 2;
    const cy = size / 2;
    ctx.clearRect(0, 0, size, size);

    const step = (Math.PI * 2) / segments.length;
    segments.forEach((val, idx) => {
      const a0 = rot + idx * step - Math.PI / 2;
      const a1 = a0 + step;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = segColor(val);
      ctx.fill();
      ctx.strokeStyle = '#0D0E12';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a0 + step / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = val >= 4 && val < 10 ? '#111' : '#fff';
      ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.fillText(val > 0 ? `${val}×` : '0×', r - 14, 5);
      ctx.restore();
    });

    // Gold outer rim
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#F5B942';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#181A22';
    ctx.fill();
    ctx.strokeStyle = '#F5B942';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Top pointer triangle
    ctx.beginPath();
    ctx.moveTo(cx - 12, 6);
    ctx.lineTo(cx + 12, 6);
    ctx.lineTo(cx, 32);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  };

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/arcade/lucky_wheel/state'
    )
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
      })
      .catch(() => {});
  }, [onBalanceChange]);

  useEffect(() => {
    drawWheel(angleRef.current, WHEEL_TABLES[risk]);
  }, [risk]);

  const handleSpin = async () => {
    if (spinning) return;
    setSpinning(true);
    setNotice(null);
    playArcadeSfx('click');
    try {
      const res = await apiRequest<{
        segments: number[];
        landedIndex: number;
        multiplier: number;
        winAmount: number;
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/arcade/lucky_wheel/play', { method: 'POST', body: JSON.stringify({ bet, risk }) });

      const step = (Math.PI * 2) / res.segments.length;
      const startAngle = angleRef.current % (Math.PI * 2);
      const targetCenter = -(res.landedIndex * step + step / 2);
      const extraSpins = Math.PI * 2 * 6;
      const endAngle = extraSpins + targetCenter;
      const duration = 2600;
      const started = performance.now();

      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          const t = Math.min(1, (now - started) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          const cur = startAngle + (endAngle - startAngle) * eased;
          angleRef.current = cur;
          drawWheel(cur, res.segments);
          if (t < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });

      onBalanceChange(res.balance);
      setHistory(res.history || []);
      if (res.winAmount > 0) {
        playArcadeSfx(res.multiplier >= 5 ? 'big_win' : 'win');
        setNotice({ kind: 'win', text: `Landed on ${res.multiplier}×! Won ${formatPKR(res.winAmount)}` });
      } else {
        playArcadeSfx('lose');
        setNotice({ kind: 'lose', text: 'Landed on 0×. Spin again!' });
      }
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Spin failed.' });
    } finally {
      setSpinning(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Lucky Wheel" subtitle="Multi-Tier Prize Wheel · Up to 25× Instant Win" balance={balance} onBack={onBack} accentColor="#F5B942" />
      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        <div className="rounded-2xl bg-[radial-gradient(ellipse_at_center,#251936_0%,#0F0D18_70%,#0A0910_100%)] border border-white/10 p-5 flex flex-col items-center gap-4">
          <canvas ref={canvasRef} width={360} height={360} className="max-w-[340px] w-full h-auto" />
          {notice && (
            <div className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-center w-full ${notice.kind === 'win' ? 'bg-[#28B800]/20 text-[#9DF78A]' : 'bg-[#E5092F]/20 text-rose-100'}`}>
              {notice.text}
            </div>
          )}
          <div className="w-full"><HistoryStrip items={history} /></div>
        </div>
        <div className="rounded-2xl bg-[#16181F] border border-white/10 p-4 space-y-4 h-fit">
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={spinning} onChange={setBet} />
          <div className="grid grid-cols-3 gap-1.5">
            {(['low', 'medium', 'high'] as const).map((r) => (
              <button key={r} type="button" disabled={spinning} onClick={() => setRisk(r)} className={`h-9 rounded-lg text-xs font-bold capitalize cursor-pointer ${risk === r ? 'bg-[#F5B942] text-black' : 'bg-[#222530] text-neutral-300'}`}>
                {r}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={spinning || bet < minBet}
            onClick={handleSpin}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F5B942] to-[#D99416] hover:brightness-110 disabled:opacity-50 text-black font-display font-bold text-sm cursor-pointer"
          >
            {spinning ? 'Spinning...' : `Spin Wheel · ${formatPKR(bet)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
