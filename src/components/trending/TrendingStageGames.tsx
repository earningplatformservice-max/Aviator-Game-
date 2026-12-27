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
// 6. SLOTS OLYMPUS (5x3 + Zeus Lightning Multipliers)
// ============================================================
const SYM_META: Record<string, { icon: string; bg: string; ring: string; label: string }> = {
  crown: { icon: '♛', bg: 'from-amber-400 to-amber-700', ring: 'border-yellow-200', label: 'CROWN' },
  hourglass: { icon: '⌛', bg: 'from-orange-400 to-amber-800', ring: 'border-amber-200', label: 'TIME' },
  ring: { icon: '◈', bg: 'from-yellow-400 to-yellow-700', ring: 'border-yellow-100', label: 'RING' },
  chalice: { icon: '🏆', bg: 'from-amber-500 to-orange-800', ring: 'border-amber-300', label: 'CUP' },
  ruby: { icon: '♦', bg: 'from-rose-500 to-red-800', ring: 'border-rose-300', label: 'RUBY' },
  sapphire: { icon: '◆', bg: 'from-sky-400 to-blue-800', ring: 'border-sky-200', label: 'BLUE' },
  emerald: { icon: '⬢', bg: 'from-emerald-400 to-emerald-800', ring: 'border-emerald-200', label: 'GREEN' },
  amethyst: { icon: '⬟', bg: 'from-purple-400 to-purple-800', ring: 'border-purple-200', label: 'GEM' },
  zeus: { icon: '⚡', bg: 'from-yellow-300 via-amber-500 to-purple-700', ring: 'border-white', label: 'ZEUS' },
};

const SYM_KEYS = Object.keys(SYM_META);
const DEFAULT_GRID: string[][] = [
  ['crown', 'ruby', 'zeus', 'emerald', 'ring'],
  ['sapphire', 'crown', 'crown', 'amethyst', 'chalice'],
  ['emerald', 'hourglass', 'ruby', 'sapphire', 'crown'],
];

export function OlympusSlotsGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [grid, setGrid] = useState<string[][]>(DEFAULT_GRID);
  const [spinning, setSpinning] = useState(false);
  const [lightning, setLightning] = useState<number>(1);
  const [winSyms, setWinSyms] = useState<Set<string>>(new Set());
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/trending/olympus_slots/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const handleSpin = async () => {
    setSpinning(true);
    setError(null);
    setBanner(null);
    setWinSyms(new Set());
    setLightning(1);
    playArcadeSfx('click');

    const spinTimer = window.setInterval(() => {
      setGrid(
        Array.from({ length: 3 }, () =>
          Array.from({ length: 5 }, () => SYM_KEYS[Math.floor(Math.random() * SYM_KEYS.length)])
        )
      );
    }, 85);

    try {
      const res = await apiRequest<{
        result: {
          grid: string[][];
          winningLines: Array<{ symbol: string; count: number; payout: number }>;
          lightningMult: number;
          won: boolean;
          multiplier: number;
          winAmount: number;
        };
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/trending/olympus_slots/play', {
        method: 'POST',
        body: JSON.stringify({ amount: bet }),
      });
      await new Promise((r) => window.setTimeout(r, 650));
      window.clearInterval(spinTimer);
      setGrid(res.result.grid);
      setLightning(res.result.lightningMult);
      setWinSyms(new Set(res.result.winningLines.map((w) => w.symbol)));
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      if (res.result.won) {
        playArcadeSfx(res.result.multiplier >= 10 ? 'big_win' : 'win');
        setBanner(
          res.result.lightningMult > 1
            ? `⚡ ZEUS ×${res.result.lightningMult}! Won ${formatPKR(res.result.winAmount)}`
            : `Won ${formatPKR(res.result.winAmount)} (${res.result.multiplier}×)`
        );
      } else {
        playArcadeSfx('lose');
      }
    } catch (e) {
      window.clearInterval(spinTimer);
      setError(e instanceof Error ? e.message : 'Spin failed.');
    } finally {
      setSpinning(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Slots Olympus" subtitle="5×3 Cluster Pay · Zeus Lightning up to 500×" balance={balance} onBack={onBack} accentColor="#F5B942" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_top,#4C1D95_0%,#1E1B4B_55%,#090714_100%)] border-2 border-[#F5B942]/80 p-4 sm:p-6 shadow-2xl space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-bold text-[#FDE047] tracking-wider">MATCH 6+ ANYWHERE</span>
            <span className={`font-mono font-black text-sm ${lightning > 1 ? 'text-[#FDE047] animate-pulse' : 'text-neutral-400'}`}>
              ⚡ ×{lightning}
            </span>
          </div>

          <div className="grid grid-rows-3 gap-2">
            {grid.map((row, ri) => (
              <div key={ri} className="grid grid-cols-5 gap-2">
                {row.map((sym, ci) => {
                  const meta = SYM_META[sym] || SYM_META.amethyst;
                  const isWin = winSyms.has(sym);
                  return (
                    <div
                      key={`${ri}-${ci}`}
                      className={`h-16 sm:h-20 rounded-2xl bg-gradient-to-br ${meta.bg} border-2 ${
                        isWin ? 'border-[#FEF08A] ring-2 ring-[#FDE047] scale-105' : meta.ring + '/50'
                      } flex flex-col items-center justify-center shadow-lg transition-transform ${
                        spinning ? 'opacity-80 scale-95' : ''
                      }`}
                    >
                      <span className="text-2xl sm:text-3xl leading-none drop-shadow">{meta.icon}</span>
                      <span className="text-[9px] font-bold tracking-wider text-white/90 mt-1">{meta.label}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {banner && (
            <div className="text-center font-display text-base sm:text-lg font-black text-[#FDE047] py-1">
              {banner}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={spinning} onChange={setBet} />
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F5B942] via-[#FACC15] to-[#D97706] hover:brightness-110 font-display text-sm font-black text-black cursor-pointer disabled:opacity-50"
          >
            {spinning ? 'Spinning Olympus...' : `Spin Reels (${formatPKR(bet)})`}
          </button>
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 7. GOAL STRIKE (Penalty Shootout)
// ============================================================
const GOAL_MULTS = [1.92, 3.84, 7.68, 15.36, 30.72];

export function GoalStrikeGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [session, setSession] = useState<{
    bet: number;
    round: number;
    kicks: Array<{ target: number; keeper: number; scored: boolean }>;
    currentMultiplier: number;
    nextMultiplier: number;
  } | null>(null);
  const [lastKick, setLastKick] = useState<{ target: number; keeper: number; scored: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[]; activeSession: typeof session }>(
      '/api/games/trending/goal_strike/state'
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
    setNotice(null);
    setLastKick(null);
    try {
      const res = await apiRequest<{ session: NonNullable<typeof session>; balance: number }>(
        '/api/games/trending/goal_strike/start',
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

  const shoot = async (target: number) => {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{
        finished: boolean;
        saved?: boolean;
        kicks?: Array<{ target: number; keeper: number; scored: boolean }>;
        session?: NonNullable<typeof session>;
        multiplier?: number;
        winAmount?: number;
        balance: number;
        history?: ArcadeHistoryItem[];
      }>('/api/games/trending/goal_strike/action', {
        method: 'POST',
        body: JSON.stringify({ target }),
      });
      onBalanceChange(res.balance);
      const kicksList = res.kicks || res.session?.kicks || [];
      const lk = kicksList[kicksList.length - 1] || null;
      setLastKick(lk);
      if (res.finished) {
        setSession(null);
        setHistory(res.history || []);
        if (res.saved) {
          playArcadeSfx('lose');
          setNotice('Keeper Saved It!');
        } else {
          playArcadeSfx('big_win');
          setNotice(`Perfect 5/5! Won ${formatPKR(res.winAmount || 0)}`);
        }
      } else if (res.session) {
        setSession(res.session);
        playArcadeSfx('win');
        setNotice(`GOAL! Now at ${res.session.currentMultiplier}×`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kick failed.');
    } finally {
      setBusy(false);
    }
  };

  const cashout = async () => {
    if (!session || session.round < 1) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ multiplier: number; winAmount: number; balance: number; history: ArcadeHistoryItem[] }>(
        '/api/games/trending/goal_strike/cashout',
        { method: 'POST' }
      );
      setSession(null);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      playArcadeSfx('big_win');
      setNotice(`Cashed Out ${formatPKR(res.winAmount)} (${res.multiplier}×)`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Cashout failed.');
    } finally {
      setBusy(false);
    }
  };

  const zones = [
    { id: 0, label: 'Top L', pos: 'col-start-1 row-start-1' },
    { id: 1, label: 'Top R', pos: 'col-start-3 row-start-1' },
    { id: 2, label: 'Center', pos: 'col-start-2 row-start-1 row-span-2' },
    { id: 3, label: 'Low L', pos: 'col-start-1 row-start-2' },
    { id: 4, label: 'Low R', pos: 'col-start-3 row-start-2' },
  ];

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Goal Strike" subtitle="Penalty Shootout · 5 Goals = 30.72×" balance={balance} onBack={onBack} accentColor="#10B981" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="grid grid-cols-5 gap-1.5 text-center font-mono text-xs">
          {GOAL_MULTS.map((m, i) => (
            <div
              key={m}
              className={`py-2 rounded-xl border ${
                session && session.round > i
                  ? 'bg-[#28B800]/25 border-[#4ADE80] text-[#86EFAC] font-bold'
                  : session && session.round === i
                  ? 'bg-[#F5B942]/20 border-[#FDE047] text-[#FDE047] font-bold'
                  : 'bg-[#16171E] border-white/10 text-neutral-400'
              }`}
            >
              G{i + 1}: {m}×
            </div>
          ))}
        </div>

        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_top,#15803D_0%,#0B3B1E_58%,#061F10_100%)] border-2 border-white/20 p-5 sm:p-6 space-y-4">
          <div className="relative rounded-xl border-4 border-white/90 bg-black/25 p-4 grid grid-cols-3 grid-rows-2 gap-3 min-h-[200px]">
            {zones.map((z) => {
              const isBall = lastKick?.target === z.id;
              const isKeeper = lastKick?.keeper === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  disabled={!session || busy}
                  onClick={() => shoot(z.id)}
                  className={`${z.pos} rounded-xl border border-dashed border-white/40 hover:bg-[#28B800]/30 hover:border-[#FDE047] transition-all flex flex-col items-center justify-center cursor-pointer disabled:cursor-default`}
                >
                  <span className="text-2xl">
                    {isKeeper ? '🧤' : isBall ? '⚽' : '◎'}
                  </span>
                  <span className="text-[11px] font-bold text-white/90 mt-1">{z.label}</span>
                </button>
              );
            })}
          </div>
          {notice && <div className="text-center font-display text-base font-black text-[#FDE047]">{notice}</div>}
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          {session ? (
            <div className="flex items-center gap-3">
              <div className="flex-1 text-xs text-neutral-300">
                Tap any corner of the goal to shoot · Next: <strong className="text-[#FDE047]">{session.nextMultiplier}×</strong>
              </div>
              <button
                type="button"
                disabled={busy || session.round < 1}
                onClick={cashout}
                className="h-12 px-5 rounded-xl bg-gradient-to-r from-[#28B800] to-[#16A34A] font-display text-sm font-black text-black cursor-pointer disabled:opacity-40"
              >
                Cash Out {session.round > 0 ? formatPKR(session.bet * session.currentMultiplier) : ''}
              </button>
            </div>
          ) : (
            <>
              <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
              <button type="button" disabled={busy} onClick={start} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#16A34A] font-display text-sm font-black text-black cursor-pointer">
                Start Penalty Shootout ({formatPKR(bet)})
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
// 8. FORTUNE 54 MONEY WHEEL
// ============================================================
const WHEEL_SEGS = [
  1, 2, 1, 5, 1, 2, 1, 10, 1, 2, 1, 5, 1, 2, 1, 20, 1, 2,
  1, 5, 1, 2, 1, 1, 2, 1, 10, 1, 2, 1, 5, 1, 2, 1, 40, 1,
  2, 1, 5, 1, 2, 1, 10, 1, 2, 1, 5, 1, 2, 1, 20, 1, 2, 5,
];
const WHEEL_COLORS: Record<number, string> = {
  1: '#334155',
  2: '#2563EB',
  5: '#10B981',
  10: '#8B5CF6',
  20: '#EA580C',
  40: '#EAB308',
};

export function Fortune54WheelGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [target, setTarget] = useState(2);
  const [spinning, setSpinning] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotRef = useRef(0);

  const drawWheel = (angle: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = cx - 10;
    const arc = (Math.PI * 2) / WHEEL_SEGS.length;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    WHEEL_SEGS.forEach((val, i) => {
      const start = i * arc - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, start, start + arc);
      ctx.closePath();
      ctx.fillStyle = WHEEL_COLORS[val] || '#334155';
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.save();
      ctx.rotate(start + arc / 2);
      ctx.fillStyle = val === 40 ? '#111827' : '#FFFFFF';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(String(val), r - 8, 4);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#F5B942';
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('54', 0, 5);
    ctx.restore();

    // Pointer
    ctx.beginPath();
    ctx.moveTo(cx - 10, 4);
    ctx.lineTo(cx + 10, 4);
    ctx.lineTo(cx, 24);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  };

  useEffect(() => {
    drawWheel(rotRef.current);
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/trending/fortune_54/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const handleSpin = async () => {
    setSpinning(true);
    setError(null);
    setStatus(null);
    playArcadeSfx('click');
    try {
      const res = await apiRequest<{
        result: { segmentIndex: number; landed: number; won: boolean; multiplier: number; winAmount: number };
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/trending/fortune_54/play', {
        method: 'POST',
        body: JSON.stringify({ amount: bet, target }),
      });
      const arc = (Math.PI * 2) / WHEEL_SEGS.length;
      const startAngle = rotRef.current;
      const targetAngle = -res.result.segmentIndex * arc - arc / 2 + Math.PI * 2 * 6;
      const duration = 2100;
      const startTs = performance.now();

      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          const p = Math.min(1, (now - startTs) / duration);
          const ease = 1 - Math.pow(1 - p, 3);
          const cur = startAngle + (targetAngle - (startAngle % (Math.PI * 2))) * ease;
          rotRef.current = cur;
          drawWheel(cur);
          if (p < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });

      setHistory(res.history || []);
      onBalanceChange(res.balance);
      if (res.result.won) {
        playArcadeSfx(res.result.landed >= 10 ? 'big_win' : 'win');
        setStatus(`Hit ${res.result.landed}×! Won ${formatPKR(res.result.winAmount)}`);
      } else {
        playArcadeSfx('lose');
        setStatus(`Landed on ${res.result.landed}×`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Spin failed.');
    } finally {
      setSpinning(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Fortune 54" subtitle="Game Show Money Wheel · Up to 41× Payout" balance={balance} onBack={onBack} accentColor="#EAB308" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_center,#422006_0%,#140C04_75%)] border-2 border-[#F5B942]/60 p-5 flex flex-col items-center gap-4">
          <canvas ref={canvasRef} width={320} height={320} className="w-64 h-64 sm:w-72 sm:h-72" />
          {status && <div className="font-display text-base font-black text-[#FDE047]">{status}</div>}
          <div className="grid grid-cols-6 gap-2 w-full">
            {[1, 2, 5, 10, 20, 40].map((v) => (
              <button
                key={v}
                type="button"
                disabled={spinning}
                onClick={() => setTarget(v)}
                className={`py-2.5 rounded-xl font-mono text-xs font-black border cursor-pointer ${
                  target === v ? 'ring-2 ring-white scale-105' : 'opacity-80'
                }`}
                style={{ background: WHEEL_COLORS[v], color: v === 40 ? '#111' : '#fff', borderColor: '#ffffff44' }}
              >
                {v}×
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={spinning} onChange={setBet} />
          <button type="button" disabled={spinning} onClick={handleSpin} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#EAB308] to-[#CA8A04] font-display text-sm font-black text-black cursor-pointer">
            {spinning ? 'Spinning Wheel...' : `Spin on ${target}× (${formatPKR(bet)})`}
          </button>
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 9. SIC BO (3-Dice Luxury Dome)
// ============================================================
export function SicBoGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [betType, setBetType] = useState<'big' | 'small' | 'odd' | 'even' | 'any_triple' | 'total'>('big');
  const [targetTotal, setTargetTotal] = useState(10);
  const [dice, setDice] = useState<[number, number, number]>([4, 5, 6]);
  const [rolling, setRolling] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/trending/sic_bo/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const roll = async () => {
    setRolling(true);
    setError(null);
    setStatus(null);
    playArcadeSfx('click');
    const anim = window.setInterval(() => {
      setDice([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]);
    }, 90);
    try {
      const res = await apiRequest<{
        result: { dice: [number, number, number]; total: number; isTriple: boolean; won: boolean; multiplier: number; winAmount: number };
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/trending/sic_bo/play', {
        method: 'POST',
        body: JSON.stringify({ amount: bet, betType, targetTotal }),
      });
      await new Promise((r) => window.setTimeout(r, 620));
      window.clearInterval(anim);
      setDice(res.result.dice);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      if (res.result.won) {
        playArcadeSfx(res.result.multiplier >= 10 ? 'big_win' : 'win');
        setStatus(`Total ${res.result.total}! Won ${formatPKR(res.result.winAmount)} (${res.result.multiplier}×)`);
      } else {
        playArcadeSfx('lose');
        setStatus(`Rolled ${res.result.dice.join(' · ')} = ${res.result.total}`);
      }
    } catch (e) {
      window.clearInterval(anim);
      setError(e instanceof Error ? e.message : 'Roll failed.');
    } finally {
      setRolling(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Sic Bo" subtitle="Luxury 3-Dice · Any Triple 30× · Total up to 60×" balance={balance} onBack={onBack} accentColor="#E5092F" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_top,#7F1D1D_0%,#1F0A0A_70%,#0A0404_100%)] border-2 border-[#D4A24C]/70 p-6 space-y-5">
          <div className="flex justify-center gap-4">
            {dice.map((v, i) => (
              <div
                key={i}
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[#DC2626] to-[#7F1D1D] border-2 border-[#FDE047] shadow-[0_8px_24px_rgba(220,38,38,0.45)] flex items-center justify-center font-mono text-3xl font-black text-[#FEF08A] ${
                  rolling ? 'animate-bounce' : ''
                }`}
              >
                {v}
              </div>
            ))}
          </div>
          {status && <div className="text-center font-display text-base font-black text-[#FDE047]">{status}</div>}

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {([
              { id: 'small', label: 'Small 4–10', odds: '2×' },
              { id: 'big', label: 'Big 11–17', odds: '2×' },
              { id: 'odd', label: 'Odd', odds: '2×' },
              { id: 'even', label: 'Even', odds: '2×' },
              { id: 'any_triple', label: 'Triple', odds: '30×' },
              { id: 'total', label: `Total ${targetTotal}`, odds: '6–60×' },
            ] as const).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setBetType(o.id)}
                className={`py-2.5 px-1 rounded-xl border text-center cursor-pointer ${
                  betType === o.id ? 'bg-[#F5B942] text-black border-[#FEF08A]' : 'bg-black/35 text-white border-white/15'
                }`}
              >
                <div className="text-[11px] font-bold">{o.label}</div>
                <div className="font-mono text-[10px] opacity-85">{o.odds}</div>
              </button>
            ))}
          </div>

          {betType === 'total' && (
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {Array.from({ length: 14 }, (_, i) => i + 4).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setTargetTotal(num)}
                  className={`w-9 h-9 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                    targetTotal === num ? 'bg-[#FDE047] text-black border-white' : 'bg-black/40 text-neutral-300 border-white/15'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={rolling} onChange={setBet} />
          <button type="button" disabled={rolling} onClick={roll} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#E5092F] to-[#B91C1C] font-display text-sm font-black text-white cursor-pointer">
            {rolling ? 'Shaking Dice...' : `Roll 3 Dice (${formatPKR(bet)})`}
          </button>
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}
