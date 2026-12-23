import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  RefreshCw,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import fortuneGemsBg from '../assets/images/fortune_gems_bg_1797993596453.jpg';
import { apiRequest, formatPKR } from '../lib/api';
import {
  FortuneGemsForcedOutcome,
  FortuneGemsPaylineWin,
  FortuneGemsSpinResponse,
  FortuneGemsSymbol,
  PublicUser,
} from '../types';

interface FortuneGemsGameProps {
  user: PublicUser;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceUpdate: (newBalance: number) => void;
  onBackHome: () => void;
}

const BET_PRESETS = [5, 10, 20, 50, 100, 250, 500, 1000, 2500, 5000, 15000];
const INITIAL_GRID: FortuneGemsSymbol[][] = [
  ['J', 'J', 'K'],
  ['ruby', 'K', 'ruby'],
  ['ruby', 'A', 'K'],
];
const LEFT_PAYLINE_MARKERS = [
  { num: 4, top: '12%' },
  { num: 2, top: '26%' },
  { num: 1, top: '50%' },
  { num: 3, top: '74%' },
  { num: 5, top: '88%' },
];
const PAYLINE_Y_PCT = [50, 18, 82];

function GemSymbolView({ symbol, highlight }: { symbol: FortuneGemsSymbol; highlight: boolean }) {
  const glow = highlight ? 'ring-2 ring-[#FEF08A] shadow-[0_0_20px_rgba(254,240,138,0.9)] scale-[1.03]' : '';

  if (symbol === 'ruby' || symbol === 'sapphire' || symbol === 'emerald') {
    const palette =
      symbol === 'ruby'
        ? { outer: '#991B1B', mid: '#EF4444', light: '#FCA5A5', core: '#DC2626' }
        : symbol === 'sapphire'
        ? { outer: '#1E3A8A', mid: '#3B82F6', light: '#93C5FD', core: '#2563EB' }
        : { outer: '#065F46', mid: '#10B981', light: '#6EE7B7', core: '#059669' };

    return (
      <div
        className={`relative w-full h-full rounded-lg bg-gradient-to-b from-[#B45309] via-[#FDE047] to-[#92400E] p-[5px] transition-transform ${glow}`}
      >
        <div className="w-full h-full rounded-md bg-[#4A2511] border border-[#FEF08A]/70 flex items-center justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.28),transparent_60%)]" />
          <svg viewBox="0 0 80 80" className="w-[82%] h-[82%] drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]">
            <circle cx="40" cy="40" r="33" fill={palette.outer} stroke="#FDE047" strokeWidth="2.5" />
            <polygon points="40,10 64,26 64,54 40,70 16,54 16,26" fill={palette.mid} />
            <polygon points="40,18 56,30 56,50 40,62 24,50 24,30" fill={palette.core} />
            <polygon points="40,10 56,30 40,38 24,30" fill={palette.light} opacity="0.85" />
            <polygon points="40,38 56,30 64,54 40,70" fill={palette.outer} opacity="0.35" />
            <circle cx="31" cy="24" r="3.5" fill="#FFFFFF" opacity="0.9" />
          </svg>
        </div>
      </div>
    );
  }

  if (symbol === 'wild') {
    return (
      <div
        className={`relative w-full h-full rounded-lg bg-gradient-to-br from-[#FDE047] via-[#F59E0B] to-[#B45309] p-[5px] transition-transform ${glow}`}
      >
        <div className="w-full h-full rounded-md bg-gradient-to-b from-[#7C2D12] via-[#92400E] to-[#451A03] flex flex-col items-center justify-center border border-[#FEF9C3]">
          <svg viewBox="0 0 64 46" className="w-11 h-9 drop-shadow">
            <path d="M6 36 L14 14 L26 26 L32 8 L38 26 L50 14 L58 36 Z" fill="#FDE047" stroke="#78350F" strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx="32" cy="24" r="4" fill="#EF4444" />
          </svg>
          <span className="font-display font-black text-[11px] tracking-wider text-[#FEF08A] -mt-1">
            WILD
          </span>
        </div>
      </div>
    );
  }

  // Carved bronze J, Q, K, A letters with tiny gem inlay matching screenshot
  const inlayColor =
    symbol === 'J' ? '#10B981' : symbol === 'Q' ? '#EF4444' : symbol === 'K' ? '#A855F7' : '#F59E0B';

  return (
    <div
      className={`relative w-full h-full rounded-lg bg-gradient-to-b from-[#C4A476] via-[#A9885A] to-[#84663E] border border-[#5C4123]/80 flex items-center justify-center shadow-[inset_0_2px_6px_rgba(255,244,214,0.35)] transition-transform ${glow}`}
    >
      <span
        className="font-serif font-black text-4xl sm:text-5xl leading-none select-none"
        style={{
          color: '#E5CFA0',
          textShadow: '0 3px 0 #4A3318, 0 5px 10px rgba(0,0,0,0.55)',
        }}
      >
        {symbol}
      </span>
      <span
        className="absolute w-2.5 h-3.5 rounded-sm rotate-45 border border-white/60 shadow"
        style={{ backgroundColor: inlayColor, right: '26%', top: '46%' }}
      />
    </div>
  );
}

function MultiplierMedallion({ value, active }: { value: number; active: boolean }) {
  const theme =
    value >= 15
      ? 'from-[#EF4444] via-[#B91C1C] to-[#7F1D1D] ring-[#FDE047]'
      : value >= 10
      ? 'from-[#A855F7] via-[#7E22CE] to-[#4C1D95] ring-[#FDE047]'
      : value >= 5
      ? 'from-[#F59E0B] via-[#D97706] to-[#92400E] ring-[#FEF08A]'
      : value >= 3
      ? 'from-[#3B82F6] via-[#1D4ED8] to-[#1E3A8A] ring-[#93C5FD]'
      : value >= 2
      ? 'from-[#22C55E] via-[#15803D] to-[#14532D] ring-[#86EFAC]'
      : 'from-[#94A3B8] via-[#475569] to-[#1E293B] ring-[#CBD5E1]';

  return (
    <div
      className={`w-[72px] h-[72px] sm:w-[82px] sm:h-[82px] rounded-full bg-gradient-to-br ${theme} ring-4 flex items-center justify-center relative transition-transform ${
        active ? 'scale-110 shadow-[0_0_26px_rgba(254,240,138,0.9)]' : 'opacity-90'
      }`}
    >
      <div className="absolute inset-1 rounded-full border-2 border-dashed border-white/40 pointer-events-none" />
      <span
        className="font-display font-black italic text-xl sm:text-2xl text-[#FEF08A] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
      >
        {value}x
      </span>
    </div>
  );
}

export function FortuneGemsGame({
  user,
  soundOn,
  onToggleSound,
  onBalanceUpdate,
  onBackHome,
}: FortuneGemsGameProps) {
  const [minBet, setMinBet] = useState(5);
  const [maxBet, setMaxBet] = useState(15000);
  const [bet, setBet] = useState(5);
  const [extraBet, setExtraBet] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [grid, setGrid] = useState<FortuneGemsSymbol[][]>(INITIAL_GRID);
  const [multReel, setMultReel] = useState<number[]>([10, 10, 2]);
  const [winningLines, setWinningLines] = useState<FortuneGemsPaylineWin[]>([]);
  const [lastWin, setLastWin] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [betPopoverOpen, setBetPopoverOpen] = useState(false);
  const [bigWinOverlay, setBigWinOverlay] = useState<{ tier: string; amount: number; mult: number } | null>(null);
  const [adminOutcome, setAdminOutcome] = useState<FortuneGemsForcedOutcome>('auto');
  const [adminMsg, setAdminMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const autoRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    autoRef.current = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number }>('/api/games/fortune-gems/state')
      .then((res) => {
        setMinBet(res.minBet || 5);
        setMaxBet(res.maxBet || 15000);
      })
      .catch(() => {});
    return () => {
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const playTone = useCallback(
    (freq: number, dur = 0.11, type: OscillatorType = 'triangle') => {
      if (!soundOn) return;
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AC();
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.08, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch {
        // ignore audio errors
      }
    },
    [soundOn]
  );

  const isWinningCell = (col: number, row: number) =>
    winningLines.some((l) => l.cells.some(([c, r]) => c === col && r === row));

  const doSpin = useCallback(async () => {
    if (spinning) return;
    setSpinning(true);
    setWinningLines([]);
    setBigWinOverlay(null);
    setErrorMsg('');
    setBetPopoverOpen(false);
    playTone(300, 0.08);

    // Quick visual shuffle ticks
    const shuffleSyms: FortuneGemsSymbol[] = ['J', 'Q', 'K', 'A', 'emerald', 'sapphire', 'ruby', 'wild'];
    const multChoices = extraBet ? [2, 3, 5, 10, 15] : [1, 2, 3, 5, 10, 15];
    const tickId = window.setInterval(() => {
      setGrid([
        [
          shuffleSyms[Math.floor(Math.random() * shuffleSyms.length)],
          shuffleSyms[Math.floor(Math.random() * shuffleSyms.length)],
          shuffleSyms[Math.floor(Math.random() * shuffleSyms.length)],
        ],
        [
          shuffleSyms[Math.floor(Math.random() * shuffleSyms.length)],
          shuffleSyms[Math.floor(Math.random() * shuffleSyms.length)],
          shuffleSyms[Math.floor(Math.random() * shuffleSyms.length)],
        ],
        [
          shuffleSyms[Math.floor(Math.random() * shuffleSyms.length)],
          shuffleSyms[Math.floor(Math.random() * shuffleSyms.length)],
          shuffleSyms[Math.floor(Math.random() * shuffleSyms.length)],
        ],
      ]);
      setMultReel([
        multChoices[Math.floor(Math.random() * multChoices.length)],
        multChoices[Math.floor(Math.random() * multChoices.length)],
        multChoices[Math.floor(Math.random() * multChoices.length)],
      ]);
    }, turbo ? 55 : 85);

    try {
      const [res] = await Promise.all([
        apiRequest<FortuneGemsSpinResponse>('/api/games/fortune-gems/spin', {
          method: 'POST',
          body: JSON.stringify({ bet, extraBet }),
        }),
        new Promise((r) => window.setTimeout(r, turbo ? 360 : 820)),
      ]);
      window.clearInterval(tickId);
      setGrid(res.grid);
      setMultReel(res.multReel);
      setWinningLines(res.winningLines);
      setLastWin(res.winAmount);
      onBalanceUpdate(res.balance);

      if (res.winAmount > 0) {
        playTone(760, 0.2);
        if (res.winTier === 'big' || res.winTier === 'mega' || res.winTier === 'grand') {
          setBigWinOverlay({
            tier: res.winTier.toUpperCase() + ' WIN',
            amount: res.winAmount,
            mult: res.appliedMultiplier,
          });
        }
      }
      if (autoRef.current) {
        window.setTimeout(() => {
          if (autoRef.current) doSpin();
        }, turbo ? 450 : 1200);
      }
    } catch (e) {
      window.clearInterval(tickId);
      setAutoSpin(false);
      setErrorMsg(e instanceof Error ? e.message : 'Spin failed.');
    } finally {
      setSpinning(false);
    }
  }, [bet, extraBet, onBalanceUpdate, playTone, spinning, turbo]);

  const applyAdmin = async (outcome: FortuneGemsForcedOutcome) => {
    try {
      await apiRequest('/api/admin/game-control/fortune_gems', {
        method: 'POST',
        body: JSON.stringify({ forceNextOutcome: outcome }),
      });
      setAdminOutcome(outcome);
      setAdminMsg(`Next: ${outcome}`);
      window.setTimeout(() => setAdminMsg(''), 2400);
    } catch {
      setAdminMsg('Failed');
    }
  };

  const totalStake = extraBet ? Number((bet * 1.5).toFixed(2)) : bet;

  return (
    <div className="min-h-[calc(100vh-3rem)] relative flex flex-col justify-between overflow-hidden bg-[#1D120A] text-white">
      {/* Ancient Sunrise Temple Backdrop */}
      <img
        src={fortuneGemsBg}
        alt=""
        className="absolute inset-0 w-full h-full object-cover object-top"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-[#2A1609]/95 pointer-events-none" />

      {/* Top Emblem Bar */}
      <div className="relative z-20 px-3 pt-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="h-8 px-2.5 rounded-full bg-black/55 hover:bg-black/75 border border-[#F5B942]/45 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer backdrop-blur-sm"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Home</span>
        </button>

        <div className="text-center select-none">
          <div
            className="font-display font-black text-2xl sm:text-3xl tracking-tight leading-none"
            style={{
              background: 'linear-gradient(180deg, #FFFBEB 0%, #FDE047 45%, #D97706 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.75))',
            }}
          >
            FORTUNE <span style={{ WebkitTextFillColor: '#60A5FA' }}>G</span>EMS
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          className="w-8 h-8 rounded-full bg-black/55 border border-[#F5B942]/45 flex items-center justify-center cursor-pointer backdrop-blur-sm"
        >
          {soundOn ? <Volume2 className="w-4 h-4 text-[#FDE047]" /> : <VolumeX className="w-4 h-4 text-neutral-400" />}
        </button>
      </div>

      {/* Center Carved Temple Slot Cabinet */}
      <div className="relative z-20 w-full max-w-[540px] mx-auto px-2 sm:px-3 pt-8 sm:pt-14 pb-2 flex flex-col">
        {/* EX Toggle Row */}
        <div className="flex items-center justify-between gap-2 mb-1">
          <button
            type="button"
            disabled={spinning}
            onClick={() => setExtraBet((v) => !v)}
            className={`px-3.5 py-1.5 rounded-t-xl font-display font-black text-sm border-2 transition-all cursor-pointer flex items-center gap-1.5 shadow-lg ${
              extraBet
                ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] border-[#FEF9C3] text-[#451A03] shadow-[0_0_20px_rgba(250,204,21,0.7)]'
                : 'bg-[#451A03]/90 border-[#B45309] text-[#FDE047] hover:bg-[#5B2406]'
            }`}
          >
            <span>EX</span>
            <span className="text-[11px] font-mono">{extraBet ? 'ON' : 'OFF'}</span>
          </button>

          <div className="flex-1 px-2.5 py-1 rounded-t-lg bg-[#2A1508]/90 border border-[#D97706]/55 text-[11px] sm:text-xs font-bold text-[#FEF08A] truncate text-center">
            {extraBet ? (
              <>Multiplier is guaranteed to be <span className="text-[#FCA5A5]">at least 2x</span>.</>
            ) : (
              <>Tap <span className="text-[#FDE047]">EX</span> (+50%) for 2x–15x Guaranteed!</>
            )}
          </div>
        </div>

        {/* Carved Sandstone 3x3 + 4th Multiplier Reel Frame */}
        <div className="relative rounded-b-xl rounded-tr-xl bg-gradient-to-b from-[#6B4423] via-[#4E2F16] to-[#3B210E] border-[3px] border-[#C2914C] p-1.5 sm:p-2 shadow-[0_18px_40px_rgba(0,0,0,0.75)]">
          {/* Header Strip above 4th reel */}
          <div className="grid grid-cols-[1fr_102px] sm:grid-cols-[1fr_118px] gap-1.5">
            {/* Left 3x3 Grid with payline markers */}
            <div className="relative pl-4">
              {/* Payline Numbers 4,2,1,3,5 */}
              {LEFT_PAYLINE_MARKERS.map((m) => {
                const lineActive = winningLines.some((l) => l.lineIndex + 1 === m.num);
                return (
                  <span
                    key={m.num}
                    style={{ top: m.top }}
                    className={`absolute left-0 -translate-y-1/2 w-3.5 text-center font-mono text-[10px] font-black ${
                      lineActive ? 'text-[#FEF08A] scale-125' : 'text-[#D6B484]'
                    }`}
                  >
                    {m.num}
                  </span>
                );
              })}

              {/* 3x3 Symbol Grid */}
              <div className="relative grid grid-cols-3 gap-1 sm:gap-1.5 bg-[#2A180B] p-1 sm:p-1.5 rounded-lg border-2 border-[#9A713B]">
                {[0, 1, 2].map((row) =>
                  [0, 1, 2].map((col) => (
                    <div key={`${col}-${row}`} className="aspect-square">
                      <GemSymbolView symbol={grid[col][row]} highlight={isWinningCell(col, row)} />
                    </div>
                  ))
                )}

                {/* Winning Payline SVG overlay */}
                {winningLines.length > 0 && (
                  <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                    {winningLines.map((l) => {
                      const pts = l.cells
                        .map(([c, r]) => `${c * 33.33 + 16.66},${PAYLINE_Y_PCT[r]}`)
                        .join(' ');
                      return (
                        <polyline
                          key={l.lineIndex}
                          points={pts}
                          fill="none"
                          stroke="#FEF08A"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      );
                    })}
                  </svg>
                )}
              </div>
            </div>

            {/* 4th WIN MULTIPLIER Reel */}
            <div className="relative rounded-lg bg-[#5A1214] border-2 border-[#D4A152] flex flex-col items-center justify-between py-1.5 px-1 overflow-hidden">
              <div className="absolute -top-0.5 inset-x-0 bg-[#4A2511]/95 py-0.5 text-center border-b border-[#D4A152]/60 z-10">
                <div className="text-[8px] font-black tracking-wider text-[#FDE047] leading-none">WIN</div>
                <div className="text-[9px] font-black tracking-tight text-white leading-none">MULTIPLIER</div>
              </div>

              <div className="flex-1 w-full flex flex-col items-center justify-around pt-6 gap-1">
                <MultiplierMedallion value={multReel[0]} active={false} />
                <div className="p-1 rounded-xl border-[3px] border-[#FEF08A] bg-[#FDE047]/15 shadow-[0_0_22px_rgba(254,240,138,0.85)]">
                  <MultiplierMedallion value={multReel[1]} active={true} />
                </div>
                <MultiplierMedallion value={multReel[2]} active={false} />
              </div>
            </div>
          </div>
        </div>

        {/* Error toast */}
        {errorMsg && (
          <div className="mt-2 rounded-lg bg-[#3B1319] border border-rose-500/60 px-3 py-1.5 text-center text-xs font-bold text-rose-200">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Big Win Overlay */}
      {bigWinOverlay && (
        <div
          onClick={() => setBigWinOverlay(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="rounded-3xl bg-gradient-to-b from-[#7C2D12] via-[#92400E] to-[#451A03] border-4 border-[#FEF08A] p-7 text-center space-y-2 shadow-[0_0_60px_rgba(250,204,21,0.75)]">
            <div className="font-display font-black italic text-4xl text-[#FEF08A] drop-shadow">
              {bigWinOverlay.tier}
            </div>
            <div className="font-mono text-xs font-bold text-[#FDE68A]">
              MULTIPLIER {bigWinOverlay.mult}×
            </div>
            <div className="font-mono text-3xl font-black text-white">
              +{formatPKR(bigWinOverlay.amount)}
            </div>
            <div className="text-[11px] text-[#FEF08A]/80 pt-1">Tap to continue</div>
          </div>
        </div>
      )}

      {/* Admin Quick Bar */}
      {user.role === 'admin' && (
        <div className="relative z-20 bg-[#18120B]/95 border-t border-amber-500/45 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-amber-400 font-bold">
            <Shield className="w-3.5 h-3.5" />
            <span>Admin Control</span>
            {adminMsg && <span className="text-[#4ADE80] font-normal">· {adminMsg}</span>}
          </div>
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'win', label: 'Win' },
                { id: 'big_win', label: 'Big Win' },
                { id: 'high_mult', label: '10x/15x' },
                { id: 'loss', label: 'Loss' },
              ] as Array<{ id: FortuneGemsForcedOutcome; label: string }>
            ).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => applyAdmin(o.id)}
                className={`h-7 px-2 rounded-md font-bold cursor-pointer border ${
                  adminOutcome === o.id
                    ? 'bg-amber-400 border-amber-300 text-black'
                    : 'bg-[#2B1F12] border-[#5E411F] text-neutral-200'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Stone Steps Footer matching screenshot */}
      <div className="relative z-20 bg-gradient-to-b from-[#4B2C16] to-[#261409] border-t-2 border-[#B4813E] px-3 py-3 space-y-2">
        <div className="max-w-md mx-auto">
          <div className="flex items-center justify-center gap-2 text-sm font-mono font-black text-[#FDE047] mb-2">
            <span>WIN</span>
            <span className="text-white text-base">Rs {lastWin.toFixed(2)}</span>
          </div>

          <div className="relative flex items-center justify-between gap-3">
            {/* Bet Selector */}
            <div className="relative">
              <button
                type="button"
                disabled={spinning}
                onClick={() => setBetPopoverOpen((o) => !o)}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span className="w-11 h-11 rounded-full bg-gradient-to-b from-[#C7A167] to-[#7D5728] border-2 border-[#FDE047] flex items-center justify-center font-mono font-black text-xs text-[#2E1605]">
                  Bet
                </span>
                <span className="font-mono text-[11px] font-bold text-[#FDE047]">
                  Rs {totalStake}
                </span>
              </button>

              {betPopoverOpen && (
                <div className="absolute bottom-16 left-0 z-40 w-56 rounded-2xl bg-[#26150A] border-2 border-[#D4A152] p-2.5 shadow-2xl grid grid-cols-3 gap-1.5">
                  {BET_PRESETS.filter((p) => p >= minBet && p <= maxBet).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setBet(p);
                        setBetPopoverOpen(false);
                      }}
                      className={`h-8 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                        bet === p ? 'bg-[#FDE047] text-[#26150A]' : 'bg-[#3D2312] text-white hover:bg-[#523018]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Big Carved Gold SPIN Button */}
            <button
              type="button"
              disabled={spinning}
              onClick={doSpin}
              className={`w-20 h-20 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#D4A152] to-[#8C5B1F] border-4 border-[#FFFBEB] shadow-[0_6px_26px_rgba(250,204,21,0.6)] flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${
                spinning ? 'animate-spin opacity-85' : ''
              }`}
            >
              <span className="font-display font-black text-sm text-[#422006] tracking-wider">
                SPIN
              </span>
            </button>

            {/* Auto & Turbo Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoSpin((a) => !a)}
                className={`w-11 h-11 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                  autoSpin
                    ? 'bg-[#22C55E] border-[#86EFAC] text-black'
                    : 'bg-[#5A3A1E] border-[#C7A167] text-[#FDE047]'
                }`}
                title="Auto Spin"
              >
                <RefreshCw className={`w-5 h-5 ${autoSpin ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setTurbo((t) => !t)}
                className={`w-11 h-11 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                  turbo
                    ? 'bg-[#F59E0B] border-[#FEF08A] text-black'
                    : 'bg-[#5A3A1E] border-[#C7A167] text-[#FDE047]'
                }`}
                title="Turbo Spin"
              >
                <Zap className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs font-mono pt-2 text-[#E5CFA0]">
            <span>Balance</span>
            <span className="font-black text-white">Rs {user.balance.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
