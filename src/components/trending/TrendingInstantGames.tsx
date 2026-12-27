import React, { useEffect, useRef, useState } from 'react';
import { apiRequest, formatPKR } from '../../lib/api';
import {
  ArcadeHeader,
  BetAmountBar,
  HistoryStrip,
  playArcadeSfx,
  type ArcadeHistoryItem,
} from '../arcade/arcadeUi';

interface GameProps {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}

// ============================================================
// 10. COLOR TRADE (Green / Violet / Red + 0-9)
// ============================================================
export function ColorPredictionGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [betType, setBetType] = useState<'green' | 'violet' | 'red' | 'number'>('green');
  const [pickNum, setPickNum] = useState(5);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<{ number: number; colors: string[]; won: boolean; multiplier: number; winAmount: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/trending/color_prediction/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const trade = async () => {
    setBusy(true);
    setError(null);
    playArcadeSfx('click');
    try {
      const res = await apiRequest<{ result: NonNullable<typeof lastResult>; balance: number; history: ArcadeHistoryItem[] }>(
        '/api/games/trending/color_prediction/play',
        { method: 'POST', body: JSON.stringify({ amount: bet, betType, number: pickNum }) }
      );
      await new Promise((r) => window.setTimeout(r, 420));
      setLastResult(res.result);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      playArcadeSfx(res.result.won ? (res.result.multiplier >= 4 ? 'big_win' : 'win') : 'lose');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bet failed.');
    } finally {
      setBusy(false);
    }
  };

  const numColor = (n: number) =>
    n === 0
      ? 'from-rose-500 to-purple-600'
      : n === 5
      ? 'from-emerald-500 to-purple-600'
      : n % 2 === 1
      ? 'from-emerald-500 to-emerald-700'
      : 'from-rose-500 to-rose-700';

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Color Trade" subtitle="Green 2× · Violet 4.5× · Exact Number 9×" balance={balance} onBack={onBack} accentColor="#8B5CF6" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_top,#3B0764_0%,#111827_70%)] border-2 border-purple-400/40 p-6 space-y-5">
          <div className="flex flex-col items-center gap-2">
            <div
              className={`w-24 h-24 rounded-full bg-gradient-to-br ${
                lastResult ? numColor(lastResult.number) : 'from-slate-700 to-slate-900'
              } border-4 border-white/50 shadow-2xl flex items-center justify-center font-mono text-4xl font-black`}
            >
              {lastResult ? lastResult.number : '?'}
            </div>
            {lastResult && (
              <div className="font-display text-sm font-black text-[#FDE047]">
                {lastResult.won
                  ? `Won ${formatPKR(lastResult.winAmount)} (${lastResult.multiplier}×)`
                  : `Result #${lastResult.number} (${lastResult.colors.join(' + ').toUpperCase()})`}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {([
              { id: 'green', label: 'GREEN', odds: '2.0×', cls: 'bg-emerald-600' },
              { id: 'violet', label: 'VIOLET', odds: '4.5×', cls: 'bg-purple-600' },
              { id: 'red', label: 'RED', odds: '2.0×', cls: 'bg-rose-600' },
            ] as const).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setBetType(c.id)}
                className={`py-3 rounded-xl ${c.cls} font-display text-xs font-black text-white cursor-pointer ${
                  betType === c.id ? 'ring-2 ring-[#FDE047] scale-[1.03]' : 'opacity-75'
                }`}
              >
                {c.label} · {c.odds}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {Array.from({ length: 10 }, (_, n) => (
              <button
                key={n}
                type="button"
                onClick={() => { setBetType('number'); setPickNum(n); }}
                className={`h-11 rounded-xl bg-gradient-to-br ${numColor(n)} font-mono text-sm font-black text-white cursor-pointer ${
                  betType === 'number' && pickNum === n ? 'ring-2 ring-[#FDE047] scale-105' : 'opacity-80'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
          <button type="button" disabled={busy} onClick={trade} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] font-display text-sm font-black text-white cursor-pointer">
            {busy ? 'Drawing Result...' : `Place Prediction (${formatPKR(bet)})`}
          </button>
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 11. CRASH BALLOON (Pump & Cash Out)
// ============================================================
export function CrashBalloonGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [session, setSession] = useState<{ bet: number; pumps: number; multiplier: number } | null>(null);
  const [popped, setPopped] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[]; activeSession: typeof session }>(
      '/api/games/trending/balloon_pop/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      if (s.activeSession) setSession(s.activeSession);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const start = async () => {
    setBusy(true);
    setError(null);
    setPopped(false);
    setStatus(null);
    try {
      const res = await apiRequest<{ session: NonNullable<typeof session>; balance: number }>(
        '/api/games/trending/balloon_pop/start',
        { method: 'POST', body: JSON.stringify({ amount: bet }) }
      );
      setSession(res.session);
      onBalanceChange(res.balance);
      playArcadeSfx('click');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Start failed.');
    } finally {
      setBusy(false);
    }
  };

  const pump = async () => {
    if (!session) return;
    setBusy(true);
    try {
      const res = await apiRequest<{
        popped: boolean;
        session?: NonNullable<typeof session>;
        balance: number;
        history?: ArcadeHistoryItem[];
      }>('/api/games/trending/balloon_pop/action', { method: 'POST' });
      onBalanceChange(res.balance);
      if (res.popped) {
        setSession(null);
        setPopped(true);
        setHistory(res.history || []);
        playArcadeSfx('lose');
        setStatus('BOOM! Balloon Burst!');
      } else if (res.session) {
        setSession(res.session);
        playArcadeSfx('tick');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Pump failed.');
    } finally {
      setBusy(false);
    }
  };

  const cashout = async () => {
    if (!session || session.pumps < 1) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ multiplier: number; winAmount: number; balance: number; history: ArcadeHistoryItem[] }>(
        '/api/games/trending/balloon_pop/cashout',
        { method: 'POST' }
      );
      setSession(null);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      playArcadeSfx('big_win');
      setStatus(`Cashed Out ${formatPKR(res.winAmount)} at ${res.multiplier}×!`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Cashout failed.');
    } finally {
      setBusy(false);
    }
  };

  const scale = session ? Math.min(1.65, 0.85 + session.pumps * 0.09) : 0.85;

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Crash Balloon" subtitle="Pump to Multiply · Cash Out Before It Bursts" balance={balance} onBack={onBack} accentColor="#F59E0B" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_center,#78350F_0%,#211005_70%,#0B0603_100%)] border-2 border-[#F59E0B]/50 h-72 flex flex-col items-center justify-center relative overflow-hidden">
          {popped ? (
            <div className="text-center space-y-1">
              <div className="text-6xl">💥</div>
              <div className="font-display text-lg font-black text-rose-400">BURST!</div>
            </div>
          ) : (
            <div
              className="w-32 h-36 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#F59E0B] to-[#B45309] shadow-[0_0_50px_rgba(245,158,11,0.55)] flex items-center justify-center transition-transform duration-200 border-2 border-yellow-200/70"
              style={{ transform: `scale(${scale})` }}
            >
              <span className="font-mono text-2xl font-black text-[#451A03]">
                {session ? `${session.multiplier.toFixed(2)}×` : '1.00×'}
              </span>
            </div>
          )}
          {status && <div className="mt-4 font-display text-sm font-black text-[#FDE047]">{status}</div>}
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          {session ? (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" disabled={busy} onClick={pump} className="h-12 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] font-display text-sm font-black text-black cursor-pointer">
                Pump (+26%)
              </button>
              <button type="button" disabled={busy || session.pumps < 1} onClick={cashout} className="h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#16A34A] font-display text-sm font-black text-black cursor-pointer disabled:opacity-40">
                Cash Out {session.pumps > 0 ? formatPKR(session.bet * session.multiplier) : ''}
              </button>
            </div>
          ) : (
            <>
              <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
              <button type="button" disabled={busy} onClick={start} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] font-display text-sm font-black text-black cursor-pointer">
                Start Balloon ({formatPKR(bet)})
              </button>
            </>
          )}
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 12. KENO 40
// ============================================================
export function KenoGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [picks, setPicks] = useState<number[]>([7, 14, 21, 28, 35]);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/trending/keno/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const togglePick = (n: number) => {
    playArcadeSfx('click');
    setDrawn([]);
    setPicks((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : prev.length < 10 ? [...prev, n] : prev
    );
  };

  const quickPick = () => {
    const pool = Array.from({ length: 40 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    setPicks(pool.slice(0, 6));
    setDrawn([]);
  };

  const play = async () => {
    if (picks.length < 1) return setError('Pick 1 to 10 numbers.');
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const res = await apiRequest<{
        result: { drawn: number[]; hits: number[]; won: boolean; multiplier: number; winAmount: number };
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/trending/keno/play', {
        method: 'POST',
        body: JSON.stringify({ amount: bet, picks }),
      });
      setDrawn(res.result.drawn);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      if (res.result.won) {
        playArcadeSfx(res.result.multiplier >= 10 ? 'big_win' : 'win');
        setStatus(`${res.result.hits.length} Hits! Won ${formatPKR(res.result.winAmount)} (${res.result.multiplier}×)`);
      } else {
        playArcadeSfx('lose');
        setStatus(`${res.result.hits.length}/${picks.length} hits — Try again`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Draw failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Keno 40" subtitle="Pick 1–10 Numbers · Win up to 250×" balance={balance} onBack={onBack} accentColor="#3B82F6" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[#111827] border border-blue-400/30 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-neutral-300 font-semibold">Selected: {picks.length}/10</span>
            <div className="flex gap-2">
              <button type="button" onClick={quickPick} className="px-3 py-1 rounded-lg bg-blue-600/30 text-blue-300 font-bold cursor-pointer">
                Auto Pick 6
              </button>
              <button type="button" onClick={() => { setPicks([]); setDrawn([]); }} className="px-3 py-1 rounded-lg bg-white/10 text-neutral-300 font-bold cursor-pointer">
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
            {Array.from({ length: 40 }, (_, i) => i + 1).map((n) => {
              const isPicked = picks.includes(n);
              const isDrawn = drawn.includes(n);
              const isHit = isPicked && isDrawn;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => togglePick(n)}
                  className={`h-10 sm:h-11 rounded-xl font-mono text-xs sm:text-sm font-black border cursor-pointer transition-transform ${
                    isHit
                      ? 'bg-[#28B800] border-[#86EFAC] text-black scale-105'
                      : isDrawn
                      ? 'bg-rose-600/60 border-rose-400 text-white'
                      : isPicked
                      ? 'bg-blue-600 border-sky-300 text-white'
                      : 'bg-[#1E293B] border-white/10 text-neutral-300 hover:bg-[#334155]'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
          {status && <div className="text-center font-display text-sm font-black text-[#FDE047]">{status}</div>}
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
          <button type="button" disabled={busy || picks.length === 0} onClick={play} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#1D4ED8] font-display text-sm font-black text-white cursor-pointer disabled:opacity-40">
            {busy ? 'Drawing 10 Balls...' : `Draw Keno (${formatPKR(bet)})`}
          </button>
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 13. GOLD SCRATCH CARD (Interactive Foil Reveal)
// ============================================================
const SCRATCH_ICONS: Record<string, string> = {
  diamond: '💎',
  crown: '👑',
  gold: '🪙',
  ruby: '❤️',
  emerald: '💚',
  coin: '⭐',
  clover: '🍀',
};

export function GoldScratchGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [grid, setGrid] = useState<string[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [resultInfo, setResultInfo] = useState<{ matchedId: string | null; winAmount: number; multiplier: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/trending/scratch_card/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const paintFoil = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createLinearGradient(0, 0, c.width, c.height);
    g.addColorStop(0, '#CBD5E1');
    g.addColorStop(0.5, '#F8FAFC');
    g.addColorStop(1, '#94A3B8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH HERE', c.width / 2, c.height / 2 + 6);
  };

  const buyCard = async () => {
    setBusy(true);
    setError(null);
    setRevealed(false);
    try {
      const res = await apiRequest<{
        result: { grid: string[]; matchedId: string | null; won: boolean; multiplier: number; winAmount: number };
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/trending/scratch_card/play', {
        method: 'POST',
        body: JSON.stringify({ amount: bet }),
      });
      setGrid(res.result.grid);
      setResultInfo({ matchedId: res.result.matchedId, winAmount: res.result.winAmount, multiplier: res.result.multiplier });
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      window.setTimeout(paintFoil, 20);
      playArcadeSfx('click');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Buy failed.');
    } finally {
      setBusy(false);
    }
  };

  const scratchAt = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    if (!c || revealed) return;
    const rect = c.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * c.width;
    const y = ((clientY - rect.top) / rect.height) * c.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
  };

  const revealAll = () => {
    setRevealed(true);
    if (resultInfo && resultInfo.winAmount > 0) playArcadeSfx('big_win');
    else playArcadeSfx('lose');
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Gold Scratch" subtitle="Match 3 Symbols · Win up to 50×" balance={balance} onBack={onBack} accentColor="#FBBF24" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_center,#713F12_0%,#291A06_70%)] border-2 border-[#FDE047]/60 p-6 flex flex-col items-center gap-4">
          <div className="relative w-full max-w-sm h-64 rounded-2xl overflow-hidden border-4 border-[#FDE047] bg-[#1E1406]">
            <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-2 gap-2">
              {(grid || Array(9).fill('coin')).map((sym, i) => (
                <div
                  key={i}
                  className={`rounded-xl bg-[#2E2009] border flex items-center justify-center text-4xl ${
                    revealed && resultInfo?.matchedId === sym ? 'border-[#FDE047] bg-amber-500/30' : 'border-white/10'
                  }`}
                >
                  {SCRATCH_ICONS[sym] || '⭐'}
                </div>
              ))}
            </div>
            {grid && !revealed && (
              <canvas
                ref={canvasRef}
                width={380}
                height={256}
                className="absolute inset-0 w-full h-full touch-none cursor-pointer"
                onPointerDown={(e) => { scratchingRef.current = true; scratchAt(e.clientX, e.clientY); }}
                onPointerMove={(e) => { if (scratchingRef.current) scratchAt(e.clientX, e.clientY); }}
                onPointerUp={() => { scratchingRef.current = false; }}
              />
            )}
          </div>
          {revealed && resultInfo && (
            <div className="font-display text-base font-black text-[#FDE047]">
              {resultInfo.winAmount > 0 ? `Matched 3! Won ${formatPKR(resultInfo.winAmount)} (${resultInfo.multiplier}×)` : 'No 3-of-a-Kind Match'}
            </div>
          )}
          {grid && !revealed && (
            <button type="button" onClick={revealAll} className="px-5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white cursor-pointer">
              Reveal All
            </button>
          )}
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
          <button type="button" disabled={busy} onClick={buyCard} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#FBBF24] to-[#D97706] font-display text-sm font-black text-black cursor-pointer">
            {busy ? 'Printing Card...' : `Buy Scratch Card (${formatPKR(bet)})`}
          </button>
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 14. VAULT HEIST (6-Floor Safe Breaker)
// ============================================================
export function VaultHeistGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [mode, setMode] = useState<'safe' | 'normal' | 'heist'>('normal');
  const [session, setSession] = useState<{
    bet: number;
    mode: 'safe' | 'normal' | 'heist';
    floor: number;
    opened: Array<{ row: number; pick: number; bombCols: number[] }>;
    currentMultiplier: number;
    nextMultiplier: number;
  } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[]; activeSession: typeof session }>(
      '/api/games/trending/vault_heist/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      if (s.activeSession) setSession(s.activeSession);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const start = async () => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const res = await apiRequest<{ session: NonNullable<typeof session>; balance: number }>(
        '/api/games/trending/vault_heist/start',
        { method: 'POST', body: JSON.stringify({ amount: bet, mode }) }
      );
      setSession(res.session);
      onBalanceChange(res.balance);
      playArcadeSfx('click');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Start failed.');
    } finally {
      setBusy(false);
    }
  };

  const pickDoor = async (pick: number) => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const res = await apiRequest<{
        finished: boolean;
        busted?: boolean;
        session?: NonNullable<typeof session>;
        multiplier?: number;
        winAmount?: number;
        balance: number;
        history?: ArcadeHistoryItem[];
      }>('/api/games/trending/vault_heist/action', {
        method: 'POST',
        body: JSON.stringify({ pick }),
      });
      onBalanceChange(res.balance);
      if (res.finished) {
        setSession(null);
        setHistory(res.history || []);
        if (res.busted) {
          playArcadeSfx('lose');
          setStatus('ALARM! Vault Locked!');
        } else {
          playArcadeSfx('big_win');
          setStatus(`Heist Complete! Won ${formatPKR(res.winAmount || 0)}`);
        }
      } else if (res.session) {
        setSession(res.session);
        playArcadeSfx('win');
        setStatus(`Vault #${res.session.floor} Cracked · ${res.session.currentMultiplier}×`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  };

  const cashout = async () => {
    if (!session || session.floor < 1) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ multiplier: number; winAmount: number; balance: number; history: ArcadeHistoryItem[] }>(
        '/api/games/trending/vault_heist/cashout',
        { method: 'POST' }
      );
      setSession(null);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      playArcadeSfx('big_win');
      setStatus(`Escaped with ${formatPKR(res.winAmount)} (${res.multiplier}×)`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Cashout failed.');
    } finally {
      setBusy(false);
    }
  };

  const activeMode = session?.mode || mode;
  const cols = activeMode === 'safe' ? 4 : 3;

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Vault Heist" subtitle="Crack 6 Bank Vaults · Up to 80×" balance={balance} onBack={onBack} accentColor="#10B981" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[#0F172A] border-2 border-[#10B981]/45 p-4 space-y-2">
          {[5, 4, 3, 2, 1, 0].map((rowIdx) => {
            const openedRow = session?.opened.find((o) => o.row === rowIdx);
            const isCurrent = session?.floor === rowIdx;
            return (
              <div key={rowIdx} className={`grid gap-2 ${cols === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
                {Array.from({ length: cols }, (_, c) => {
                  const wasPicked = openedRow?.pick === c;
                  const wasBomb = openedRow?.bombCols.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={!isCurrent || busy}
                      onClick={() => pickDoor(c)}
                      className={`h-12 rounded-xl border font-mono text-xs font-bold cursor-pointer transition-all ${
                        wasPicked && !wasBomb
                          ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
                          : wasBomb
                          ? 'bg-rose-500/30 border-rose-400 text-rose-200'
                          : isCurrent
                          ? 'bg-[#1E293B] border-[#FDE047] text-[#FDE047] hover:bg-emerald-600/30'
                          : 'bg-[#141C2E] border-white/10 text-neutral-500'
                      }`}
                    >
                      {wasPicked && !wasBomb ? '💰 GOLD' : wasBomb ? '🚨 ALARM' : isCurrent ? `VAULT #${rowIdx + 1}` : '🔒'}
                    </button>
                  );
                })}
              </div>
            );
          })}
          {status && <div className="text-center font-display text-sm font-black text-[#FDE047] pt-2">{status}</div>}
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          {session ? (
            <button
              type="button"
              disabled={busy || session.floor < 1}
              onClick={cashout}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#16A34A] font-display text-sm font-black text-black cursor-pointer disabled:opacity-40"
            >
              Escape & Cash Out {session.floor > 0 ? formatPKR(session.bet * session.currentMultiplier) : '(Crack Vault #1)'}
            </button>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'safe', label: 'Safe (4 doors · 5.2×)' },
                  { id: 'normal', label: 'Normal (3 doors · 15.5×)' },
                  { id: 'heist', label: 'Heist (2 alarms · 80×)' },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`py-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                      mode === m.id ? 'bg-[#10B981] text-black border-emerald-200' : 'bg-[#0D0E12] text-neutral-300 border-white/10'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
              <button type="button" disabled={busy} onClick={start} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] font-display text-sm font-black text-black cursor-pointer">
                Start Vault Heist ({formatPKR(bet)})
              </button>
            </>
          )}
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}
