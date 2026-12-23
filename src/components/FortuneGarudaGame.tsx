import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Flame,
  History,
  Info,
  RefreshCw,
  Shield,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import garudaBgImg from '../assets/images/garuda_bg_temple_1797969405667.jpg';
import garudaHeroImg from '../assets/images/garuda_deity_hero_1797969404457.jpg';
import garudaWildImg from '../assets/images/garuda_wild_symbol_1797969405567.jpg';
import { apiRequest } from '../lib/api';
import {
  GarudaForcedOutcome,
  GarudaSpinResponse,
  GarudaSymbol,
  MiniGameRoundLog,
  PublicUser,
} from '../types';

interface FortuneGarudaGameProps {
  user: PublicUser;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceUpdate: (newBalance: number) => void;
  onBackHome: () => void;
}

const BET_PRESETS = [
  0.05, 0.1, 0.25, 0.5,
  1, 2, 5, 10,
  20, 50, 100, 200,
  500, 1000, 2000, 5000,
  10000, 15000,
];

const AUTO_SPIN_CHOICES = [10, 25, 50, 100];

const INITIAL_GRID: GarudaSymbol[][] = [
  ['wild', 'ruby', 'emerald'],
  ['ruby', 'sapphire', 'emerald'],
  ['sapphire', 'sapphire', 'ruby'],
];

const INITIAL_REEL_WINDOW = [100, 500, 50, 15, 10];

const RANDOM_SPIN_POOL: GarudaSymbol[] = [
  'J', 'Q', 'K', 'A', 'emerald', 'sapphire', 'ruby', 'wild',
];

const PAYTABLE_INFO: Array<{
  symbol: Exclude<GarudaSymbol, 'nudge'>;
  label: string;
  mult: string;
}> = [
  { symbol: 'wild', label: 'Garuda WILD (3x)', mult: '8.0x' },
  { symbol: 'ruby', label: 'Royal Ruby', mult: '4.4x' },
  { symbol: 'sapphire', label: 'Sky Sapphire', mult: '3.2x' },
  { symbol: 'emerald', label: 'Temple Emerald', mult: '2.4x' },
  { symbol: 'A', label: 'Stone A', mult: '1.4x' },
  { symbol: 'K', label: 'Stone K', mult: '1.0x' },
  { symbol: 'Q', label: 'Stone Q', mult: '0.8x' },
  { symbol: 'J', label: 'Stone J', mult: '0.6x' },
];

function formatMoney(val: number): string {
  return val.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatBetChip(val: number): string {
  if (val < 1) return val.toFixed(2);
  return val.toLocaleString('en-PK', { maximumFractionDigits: 2 });
}

// Lightweight synthesized Web Audio SFX strictly scoped to this game screen
function createSlotAudio() {
  let ctx: AudioContext | null = null;
  const getCtx = () => {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  const beep = (freq: number, dur: number, type: OscillatorType, gainAmt: number, endFreq?: number) => {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    gain.gain.setValueAtTime(gainAmt, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  };
  return {
    spinClick: () => beep(340, 0.08, 'triangle', 0.08, 520),
    reelStop: (idx: number) => beep(130 + idx * 35, 0.09, 'square', 0.045, 70),
    nudgeStep: (step: number) => beep(420 + step * 75, 0.14, 'triangle', 0.08, 660 + step * 90),
    smallWin: () => {
      beep(523, 0.14, 'triangle', 0.08);
      setTimeout(() => beep(659, 0.18, 'triangle', 0.08), 100);
      setTimeout(() => beep(784, 0.25, 'triangle', 0.09), 200);
    },
    megaWin: () => {
      [523, 659, 784, 1046, 1318].forEach((f, i) => {
        setTimeout(() => beep(f, 0.28, 'triangle', 0.09, f * 1.03), i * 85);
      });
    },
    close: () => {
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}

function GemSvg({ kind }: { kind: 'emerald' | 'sapphire' | 'ruby' }) {
  if (kind === 'emerald') {
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_4px_8px_rgba(16,185,129,0.5)]">
        <defs>
          <linearGradient id="emGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6EE7B7" />
            <stop offset="45%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#065F46" />
          </linearGradient>
        </defs>
        <polygon points="30,10 70,10 90,30 90,70 70,90 30,90 10,70 10,30" fill="url(#emGrad)" stroke="#D1FAE5" strokeWidth="2.5" />
        <polygon points="36,24 64,24 76,36 76,64 64,76 36,76 24,64 24,36" fill="#059669" fillOpacity="0.65" stroke="#A7F3D0" strokeWidth="1.5" />
        <polygon points="30,10 36,24 24,36 10,30" fill="#A7F3D0" fillOpacity="0.45" />
        <polygon points="70,10 64,24 76,36 90,30" fill="#34D399" fillOpacity="0.35" />
        <polygon points="36,24 64,24 52,44 36,38" fill="#ECFDF5" fillOpacity="0.65" />
      </svg>
    );
  }
  if (kind === 'sapphire') {
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_4px_8px_rgba(59,130,246,0.55)]">
        <defs>
          <radialGradient id="sapGrad" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#BAE6FD" />
            <stop offset="40%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </radialGradient>
        </defs>
        <polygon points="28,12 72,12 88,28 88,72 72,88 28,88 12,72 12,28" fill="url(#sapGrad)" stroke="#DBEAFE" strokeWidth="2.5" />
        <polygon points="50,20 76,50 50,80 24,50" fill="#3B82F6" fillOpacity="0.7" stroke="#93C5FD" strokeWidth="1.5" />
        <polygon points="50,20 62,40 42,42 36,32" fill="#EFF6FF" fillOpacity="0.7" />
        <line x1="12" y1="28" x2="24" y2="50" stroke="#93C5FD" strokeWidth="1.5" strokeOpacity="0.6" />
        <line x1="88" y1="28" x2="76" y2="50" stroke="#93C5FD" strokeWidth="1.5" strokeOpacity="0.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_4px_10px_rgba(244,63,94,0.6)]">
      <defs>
        <radialGradient id="rubGrad" cx="36%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#FECDD3" />
          <stop offset="32%" stopColor="#F43F5E" />
          <stop offset="75%" stopColor="#BE123C" />
          <stop offset="100%" stopColor="#881337" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="40" fill="url(#rubGrad)" stroke="#FFE4E6" strokeWidth="2.5" />
      <polygon points="50,15 76,30 82,62 50,85 18,62 24,30" fill="#E11D48" fillOpacity="0.55" stroke="#FDA4AF" strokeWidth="1.5" />
      <polygon points="50,24 68,38 58,64 42,64 32,38" fill="#FB7185" fillOpacity="0.45" />
      <ellipse cx="38" cy="34" rx="10" ry="6" transform="rotate(-25 38 34)" fill="#FFF1F2" fillOpacity="0.8" />
    </svg>
  );
}

function SymbolTile({
  symbol,
  nudgeNumber,
  isWinning,
  spinning,
}: {
  symbol: GarudaSymbol;
  nudgeNumber?: number;
  isWinning: boolean;
  spinning: boolean;
}) {
  const isGem = symbol === 'emerald' || symbol === 'sapphire' || symbol === 'ruby';
  const isLetter = symbol === 'J' || symbol === 'Q' || symbol === 'K' || symbol === 'A';

  return (
    <div
      className={`relative aspect-square rounded-lg sm:rounded-xl overflow-hidden flex items-center justify-center transition-all duration-150 ${
        isGem
          ? 'bg-gradient-to-br from-[#FDE68A] via-[#D97706] to-[#78350F] p-[3px] sm:p-1 shadow-inner'
          : symbol === 'wild' || symbol === 'nudge'
          ? 'bg-gradient-to-br from-[#FEF08A] via-[#F59E0B] to-[#92400E] p-[2px]'
          : 'bg-gradient-to-b from-[#5A422B] to-[#2F2115] border border-[#8C6842]/55'
      } ${
        isWinning
          ? 'ring-2 ring-[#FEF08A] shadow-[0_0_22px_rgba(253,224,71,0.95)] scale-[1.03] z-10'
          : ''
      } ${spinning ? 'blur-[1px] opacity-85' : ''}`}
    >
      {isGem && (
        <div className="w-full h-full rounded-[6px] sm:rounded-lg bg-gradient-to-br from-[#FFF7E2]/35 via-[#9A631A]/45 to-[#3D2205]/80 p-1.5 sm:p-2 flex items-center justify-center">
          <GemSvg kind={symbol} />
        </div>
      )}

      {isLetter && (
        <div className="w-full h-full flex items-center justify-center select-none">
          <span
            className="font-serif font-black text-3xl sm:text-5xl leading-none tracking-tight"
            style={{
              background: 'linear-gradient(180deg, #FDE8C4 0%, #CFA268 48%, #734E29 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.65))',
            }}
          >
            {symbol}
          </span>
        </div>
      )}

      {symbol === 'wild' && (
        <div className="relative w-full h-full rounded-[6px] sm:rounded-lg overflow-hidden">
          <img
            src={garudaWildImg}
            alt="Garuda WILD"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent py-0.5 sm:py-1 text-center">
            <span className="font-serif font-black text-[11px] sm:text-sm tracking-wider text-[#FDE047] drop-shadow-[0_1px_4px_rgba(220,38,38,0.95)]">
              WILD
            </span>
          </div>
        </div>
      )}

      {symbol === 'nudge' && (
        <div className="relative w-full h-full rounded-[6px] sm:rounded-lg overflow-hidden ring-1 ring-amber-300 shadow-[inset_0_0_16px_rgba(245,158,11,0.9)]">
          <img
            src={garudaWildImg}
            alt="EX Nudge"
            className="w-full h-full object-cover brightness-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#7C2D12]/90 via-amber-500/20 to-[#451A03]/65 flex flex-col items-center justify-center p-0.5">
            <span className="px-1 py-0.5 rounded bg-black/70 border border-amber-300/80 text-[8px] sm:text-[10px] font-black text-amber-300 leading-none tracking-wide">
              EX NUDGE
            </span>
            <span className="font-serif font-black text-xl sm:text-3xl leading-none text-[#FEF08A] drop-shadow-[0_2px_6px_rgba(220,38,38,0.95)] mt-0.5">
              {nudgeNumber ?? 5}
            </span>
          </div>
        </div>
      )}

      {isWinning && (
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-amber-300/20 via-transparent to-yellow-100/25 animate-pulse" />
      )}
    </div>
  );
}

function MultBadge({ value, isCenter }: { value: number; isCenter: boolean }) {
  const high = value >= 50;
  const mid = value >= 10 && value < 50;
  return (
    <div
      className={`h-8 sm:h-11 rounded-md sm:rounded-lg flex items-center justify-center font-serif font-black tabular-nums select-none transition-all duration-150 ${
        high
          ? 'bg-gradient-to-r from-[#581C87] via-[#9333EA] to-[#581C87] border border-[#FDE047] text-[#FEF08A]'
          : mid
          ? 'bg-gradient-to-r from-[#78350F] via-[#B45309] to-[#78350F] border border-[#FCD34D] text-[#FEF9C3]'
          : 'bg-gradient-to-r from-[#451A03] via-[#78350F] to-[#451A03] border border-[#B45309]/80 text-[#FDE68A]'
      } ${
        isCenter
          ? 'scale-[1.06] ring-2 ring-[#FDE047] shadow-[0_0_18px_rgba(253,224,71,0.8)] z-10 text-sm sm:text-lg'
          : 'opacity-80 text-xs sm:text-sm'
      }`}
    >
      {value}x
    </div>
  );
}

export function FortuneGarudaGame({
  user,
  soundOn,
  onToggleSound,
  onBalanceUpdate,
  onBackHome,
}: FortuneGarudaGameProps) {
  const [grid, setGrid] = useState<GarudaSymbol[][]>(INITIAL_GRID);
  const [nudgeMap, setNudgeMap] = useState<Record<string, number>>({});
  const [reelWindow, setReelWindow] = useState<number[]>(INITIAL_REEL_WINDOW);
  const [bet, setBet] = useState<number>(10);
  const [customBetInput, setCustomBetInput] = useState<string>('10');
  const [betLimits, setBetLimits] = useState({ minBet: 0.05, maxBet: 15000, maxMultiplier: 500 });
  const [enabled, setEnabled] = useState(true);
  const [extraBet, setExtraBet] = useState(false);
  const [turbo, setTurbo] = useState(false);

  const [spinningCols, setSpinningCols] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [nudgeActive, setNudgeActive] = useState(false);
  const [nudgeProgress, setNudgeProgress] = useState<{ cur: number; total: number } | null>(null);
  const [accumulatedMult, setAccumulatedMult] = useState<number | null>(null);

  const [winningCells, setWinningCells] = useState<Set<string>>(new Set());
  const [lastWin, setLastWin] = useState(0);
  const [floatingLineWin, setFloatingLineWin] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [garudaGlow, setGarudaGlow] = useState(false);

  const [autoRemaining, setAutoRemaining] = useState(0);
  const autoRef = useRef(0);
  const [showAutoPicker, setShowAutoPicker] = useState(false);
  const [showBetPicker, setShowBetPicker] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [recentHistory, setRecentHistory] = useState<Omit<MiniGameRoundLog, 'userId'>[]>([]);

  const [bigWinOverlay, setBigWinOverlay] = useState<{
    tier: 'big' | 'mega' | 'grand';
    amount: number;
    display: number;
    mult: number;
  } | null>(null);

  // Admin quick force control inside game screen
  const [adminForce, setAdminForce] = useState<GarudaForcedOutcome>('auto');
  const [adminMsg, setAdminMsg] = useState('');

  const audioRef = useRef<ReturnType<typeof createSlotAudio> | null>(null);
  const soundOnRef = useRef(soundOn);
  const mountedRef = useRef(true);
  const spinTimerRef = useRef<number[]>([]);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    mountedRef.current = true;
    audioRef.current = createSlotAudio();
    return () => {
      mountedRef.current = false;
      autoRef.current = 0;
      spinTimerRef.current.forEach((t) => window.clearTimeout(t));
      audioRef.current?.close();
    };
  }, []);

  const loadState = useCallback(async () => {
    try {
      const res = await apiRequest<{
        enabled: boolean;
        minBet: number;
        maxBet: number;
        maxMultiplier: number;
        recentRounds: Omit<MiniGameRoundLog, 'userId'>[];
      }>('/api/games/garuda/state');
      if (!mountedRef.current) return;
      setEnabled(res.enabled);
      setBetLimits({
        minBet: res.minBet,
        maxBet: res.maxBet,
        maxMultiplier: res.maxMultiplier,
      });
      setRecentHistory(res.recentRounds || []);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const effectiveCharge = useMemo(
    () => (extraBet ? Math.round(bet * 1.5 * 100) / 100 : bet),
    [bet, extraBet]
  );

  const flashError = (msg: string) => {
    setErrorMsg(msg);
    const t = window.setTimeout(() => {
      if (mountedRef.current) setErrorMsg((c) => (c === msg ? '' : c));
    }, 3200);
    spinTimerRef.current.push(t);
  };

  const applyBet = (val: number) => {
    const clamped = Math.max(betLimits.minBet, Math.min(betLimits.maxBet, Math.round(val * 100) / 100));
    setBet(clamped);
    setCustomBetInput(String(clamped));
  };

  const waitMs = (ms: number) =>
    new Promise<void>((resolve) => {
      const t = window.setTimeout(resolve, ms);
      spinTimerRef.current.push(t);
    });

  const runBigWinAnimation = async (tier: 'big' | 'mega' | 'grand', targetAmount: number, mult: number) => {
    setBigWinOverlay({ tier, amount: targetAmount, display: 0, mult });
    if (soundOnRef.current) audioRef.current?.megaWin();
    const steps = 18;
    for (let i = 1; i <= steps; i++) {
      if (!mountedRef.current) return;
      const ratio = i / steps;
      const val = Math.round(targetAmount * ratio * 100) / 100;
      setBigWinOverlay((prev) => (prev ? { ...prev, display: val } : null));
      await waitMs(turbo ? 32 : 55);
    }
    await waitMs(turbo ? 1050 : 1850);
    if (mountedRef.current) setBigWinOverlay(null);
  };

  const doSpin = useCallback(async () => {
    if (isSpinning || !enabled) return;
    if (user.balance < effectiveCharge) {
      autoRef.current = 0;
      setAutoRemaining(0);
      flashError(`Balance kam hai! Need Rs ${formatMoney(effectiveCharge)}`);
      return;
    }

    setShowBetPicker(false);
    setShowAutoPicker(false);
    setErrorMsg('');
    setWinningCells(new Set());
    setFloatingLineWin(null);
    setAccumulatedMult(null);
    setNudgeProgress(null);
    setBigWinOverlay(null);
    setIsSpinning(true);
    setSpinningCols([true, true, true]);
    setNudgeActive(false);
    setGarudaGlow(false);
    if (soundOnRef.current) audioRef.current?.spinClick();

    // Animated shuffle interval while awaiting server spin
    const shuffleId = window.setInterval(() => {
      if (!mountedRef.current) return;
      setGrid([
        [
          RANDOM_SPIN_POOL[Math.floor(Math.random() * RANDOM_SPIN_POOL.length)],
          RANDOM_SPIN_POOL[Math.floor(Math.random() * RANDOM_SPIN_POOL.length)],
          RANDOM_SPIN_POOL[Math.floor(Math.random() * RANDOM_SPIN_POOL.length)],
        ],
        [
          RANDOM_SPIN_POOL[Math.floor(Math.random() * RANDOM_SPIN_POOL.length)],
          RANDOM_SPIN_POOL[Math.floor(Math.random() * RANDOM_SPIN_POOL.length)],
          RANDOM_SPIN_POOL[Math.floor(Math.random() * RANDOM_SPIN_POOL.length)],
        ],
        [
          RANDOM_SPIN_POOL[Math.floor(Math.random() * RANDOM_SPIN_POOL.length)],
          RANDOM_SPIN_POOL[Math.floor(Math.random() * RANDOM_SPIN_POOL.length)],
          RANDOM_SPIN_POOL[Math.floor(Math.random() * RANDOM_SPIN_POOL.length)],
        ],
      ]);
      setReelWindow([
        [1, 2, 5, 10, 50][Math.floor(Math.random() * 5)],
        [2, 3, 15, 25, 100][Math.floor(Math.random() * 5)],
        [1, 3, 5, 20, 50][Math.floor(Math.random() * 5)],
        [2, 10, 15, 50, 500][Math.floor(Math.random() * 5)],
        [1, 5, 10, 25, 100][Math.floor(Math.random() * 5)],
      ]);
    }, 75);

    let result: GarudaSpinResponse;
    try {
      result = await apiRequest<GarudaSpinResponse>('/api/games/garuda/spin', {
        method: 'POST',
        body: JSON.stringify({ bet, extraBet }),
      });
    } catch (e) {
      window.clearInterval(shuffleId);
      setSpinningCols([false, false, false]);
      setIsSpinning(false);
      autoRef.current = 0;
      setAutoRemaining(0);
      flashError(e instanceof Error ? e.message : 'Spin failed.');
      return;
    }

    // Staggered reel stops for authentic arcade feel
    await waitMs(turbo ? 160 : 340);
    window.clearInterval(shuffleId);
    if (!mountedRef.current) return;

    const nMap: Record<string, number> = {};
    (result.nudgeCounts || []).forEach((n) => {
      nMap[`${n.col}-${n.row}`] = n.count;
    });
    setNudgeMap(nMap);

    // Reveal columns 1 -> 2 -> 3 sequentially
    setGrid((prev) => [result.grid[0], prev[1], prev[2]]);
    setSpinningCols([false, true, true]);
    if (soundOnRef.current) audioRef.current?.reelStop(0);

    await waitMs(turbo ? 80 : 170);
    if (!mountedRef.current) return;
    setGrid((prev) => [result.grid[0], result.grid[1], prev[2]]);
    setSpinningCols([false, false, true]);
    if (soundOnRef.current) audioRef.current?.reelStop(1);

    await waitMs(turbo ? 80 : 190);
    if (!mountedRef.current) return;
    setGrid(result.grid);
    setSpinningCols([false, false, false]);
    if (soundOnRef.current) audioRef.current?.reelStop(2);

    // Highlight winning paylines
    if (result.winningLines.length > 0) {
      const cells = new Set<string>();
      result.winningLines.forEach((wl) => wl.cells.forEach(([c, r]) => cells.add(`${c}-${r}`)));
      setWinningCells(cells);
      setFloatingLineWin(result.baseWin);
    }

    // Nudge Respin Sequence (matches the video's fiery EX NUDGE animation!)
    if (result.nudgeSteps.length > 0) {
      setNudgeActive(true);
      setGarudaGlow(true);
      await waitMs(turbo ? 140 : 280);
      for (const step of result.nudgeSteps) {
        if (!mountedRef.current) return;
        setReelWindow(step.reelWindow);
        setAccumulatedMult(step.runningTotal);
        setNudgeProgress({ cur: step.step, total: result.nudgeSteps.length });
        if (soundOnRef.current) audioRef.current?.nudgeStep(step.step);
        await waitMs(turbo ? 150 : 340);
      }
      setNudgeActive(false);
    } else {
      setReelWindow(result.reelWindow);
      if (result.totalMultiplier > 0) {
        setAccumulatedMult(result.totalMultiplier);
      }
    }

    setLastWin(result.winAmount);
    onBalanceUpdate(result.balance);
    if (adminForce !== 'auto') setAdminForce('auto');

    if (result.winAmount > 0) {
      setGarudaGlow(true);
      if (result.winTier === 'big' || result.winTier === 'mega' || result.winTier === 'grand') {
        await runBigWinAnimation(result.winTier, result.winAmount, result.totalMultiplier);
      } else {
        if (soundOnRef.current) audioRef.current?.smallWin();
        await waitMs(turbo ? 240 : 520);
      }
    }

    if (!mountedRef.current) return;
    setIsSpinning(false);
    loadState();

    // Auto-spin loop continuation
    if (autoRef.current > 0) {
      autoRef.current -= 1;
      setAutoRemaining(autoRef.current);
      if (autoRef.current > 0 && mountedRef.current) {
        await waitMs(turbo ? 220 : 500);
        if (autoRef.current > 0 && mountedRef.current) {
          doSpinRef.current();
        }
      }
    }
  }, [isSpinning, enabled, user.balance, effectiveCharge, bet, extraBet, turbo, onBalanceUpdate, loadState, adminForce]);

  const doSpinRef = useRef(doSpin);
  useEffect(() => {
    doSpinRef.current = doSpin;
  }, [doSpin]);

  const handleStartAuto = (count: number) => {
    setShowAutoPicker(false);
    autoRef.current = count;
    setAutoRemaining(count);
    if (!isSpinning) doSpin();
  };

  const handleStopAuto = () => {
    autoRef.current = 0;
    setAutoRemaining(0);
  };

  const handleAdminForce = async (outcome: GarudaForcedOutcome) => {
    try {
      await apiRequest('/api/admin/game-control/garuda', {
        method: 'POST',
        body: JSON.stringify({ forceNextOutcome: outcome }),
      });
      setAdminForce(outcome);
      const msg = outcome === 'auto' ? 'Auto mode active' : `Next spin: ${outcome.replace('_', ' ')}`;
      setAdminMsg(msg);
      window.setTimeout(() => setAdminMsg((c) => (c === msg ? '' : c)), 2500);
    } catch (e) {
      setAdminMsg(e instanceof Error ? e.message : 'Admin update failed');
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-5.5rem)] w-full overflow-hidden bg-[#1D1206] text-white flex flex-col justify-between select-none">
      {/* Golden-hour Ancient Temple Courtyard Backdrop */}
      <img
        src={garudaBgImg}
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#1E1004]/65 via-[#1C0F04]/35 to-[#0D0702]/95 pointer-events-none" />

      {/* Top In-Game Bar: Home + Sound + Paytable */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-3 pt-2.5 pb-1 max-w-6xl w-full mx-auto">
        <button
          type="button"
          onClick={onBackHome}
          className="h-8 pl-1.5 pr-3 rounded-full bg-black/60 hover:bg-black/80 border border-[#F5B942]/45 text-[#FDE68A] text-xs font-bold inline-flex items-center gap-0.5 cursor-pointer backdrop-blur-sm"
        >
          <ChevronLeft className="w-4 h-4" />
          Home
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowInfoModal(true)}
            aria-label="Paytable and History"
            className="h-8 w-8 rounded-full bg-black/60 hover:bg-black/80 border border-[#F5B942]/40 text-[#FDE68A] flex items-center justify-center cursor-pointer backdrop-blur-sm"
          >
            <Info className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
            className="h-8 px-2.5 rounded-full bg-black/60 hover:bg-black/80 border border-[#F5B942]/40 text-[#FDE68A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer backdrop-blur-sm"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-neutral-400" />}
            <span className="hidden sm:inline">{soundOn ? 'Sound' : 'Muted'}</span>
          </button>
        </div>
      </div>

      {/* Admin-Only Quick Force Bar (strictly hidden from regular players) */}
      {user.role === 'admin' && (
        <div className="relative z-20 max-w-4xl w-full mx-auto px-3 mb-1">
          <div className="rounded-xl bg-[#1A1208]/90 border border-amber-500/45 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 backdrop-blur-sm">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <Shield className="w-3.5 h-3.5" />
              <span>Admin Spin Control</span>
              {adminMsg && <span className="text-[#4ADE80] font-normal">· {adminMsg}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-1">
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
                  onClick={() => handleAdminForce(opt.id)}
                  className={`h-7 px-2 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                    adminForce === opt.id
                      ? 'bg-amber-400 text-black'
                      : 'bg-black/50 text-amber-100 border border-amber-500/30 hover:bg-amber-500/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Arena: Left Rail + Carved Temple Slot Cabinet + Right Golden Garuda */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-2 sm:px-4 py-1 max-w-6xl w-full mx-auto">
        <div className="w-full flex items-center justify-center gap-2 sm:gap-4">
          {/* Left Floating Utility Rail (matches reference video) */}
          <div className="hidden sm:flex flex-col items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowInfoModal(true)}
              aria-label="Recent spins"
              className="w-10 h-10 rounded-full bg-gradient-to-b from-[#3E2712] to-[#1E1207] border border-[#C6933E] text-[#FDE68A] flex items-center justify-center shadow-lg hover:brightness-110 cursor-pointer"
            >
              <History className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label="Toggle sound"
              className="w-10 h-10 rounded-full bg-gradient-to-b from-[#3E2712] to-[#1E1207] border border-[#C6933E] text-[#FDE68A] flex items-center justify-center shadow-lg hover:brightness-110 cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-neutral-400" />}
            </button>
            <button
              type="button"
              onClick={() => setExtraBet((v) => !v)}
              title="Extra Bet (1.5x) boosts Nudge & WILD odds"
              className={`mt-2 w-12 py-2 rounded-xl border font-serif font-black text-xs flex flex-col items-center gap-0.5 cursor-pointer transition-all shadow-lg ${
                extraBet
                  ? 'bg-gradient-to-b from-[#F59E0B] to-[#B45309] border-[#FEF08A] text-black shadow-[0_0_16px_rgba(245,158,11,0.75)]'
                  : 'bg-gradient-to-b from-[#3A2411] to-[#1E1207] border-[#9C7032] text-[#FDE68A]'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>EX</span>
              <span className="text-[9px] font-mono leading-none">{extraBet ? 'ON' : '1.5x'}</span>
            </button>
          </div>

          {/* Ornate Temple Slot Cabinet */}
          <div className="relative flex-1 max-w-[600px]">
            {/* Temple Top Lintel with Title */}
            <div className="relative flex items-end justify-between px-3 sm:px-5 pt-1.5 pb-1 rounded-t-2xl bg-gradient-to-b from-[#6B4A2A] via-[#4A3018] to-[#2B1B0C] border-x-4 border-t-4 border-[#B8863B] shadow-[0_-4px_20px_rgba(0,0,0,0.5)]">
              <h1
                className="font-serif font-black text-base sm:text-2xl tracking-wider leading-none truncate"
                style={{
                  background: 'linear-gradient(180deg, #FEF9C3 0%, #F5B942 52%, #B45309 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.85))',
                }}
              >
                FORTUNE GARUDA 500
              </h1>

              {/* Accumulated Multiplier Purple Badge (lights up on win / nudge) */}
              {accumulatedMult !== null && accumulatedMult > 0 ? (
                <div className="px-2.5 py-0.5 rounded-lg bg-gradient-to-b from-[#A855F7] to-[#581C87] border border-[#FDE047] font-serif font-black text-xs sm:text-base text-[#FEF08A] shadow-[0_0_16px_rgba(168,85,247,0.85)] tabular-nums shrink-0">
                  x{accumulatedMult}
                </div>
              ) : (
                <div className="px-2 py-0.5 rounded bg-[#2A1809] border border-[#C6933E]/60 font-serif font-bold text-[10px] sm:text-xs text-[#FCD34D] tracking-widest shrink-0">
                  NUDGE
                </div>
              )}
            </div>

            {/* Reels Container (3x3 Main + 4th Multiplier Nudge Reel) */}
            <div
              className={`relative rounded-b-2xl bg-gradient-to-b from-[#3A2513] via-[#2B1A0B] to-[#1E1206] border-4 border-t-2 border-[#B8863B] p-2 sm:p-3 shadow-[0_14px_40px_rgba(0,0,0,0.8)] ${
                nudgeActive ? 'ring-2 ring-amber-400 shadow-[0_0_34px_rgba(245,158,11,0.6)]' : ''
              }`}
            >
              <div className="grid grid-cols-[1fr_64px] sm:grid-cols-[1fr_92px] gap-2 sm:gap-3 items-stretch">
                {/* 3x3 Main Symbol Grid */}
                <div className="relative grid grid-cols-3 gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-xl bg-[#1C1107] border border-[#785226]/80">
                  {[0, 1, 2].map((row) =>
                    [0, 1, 2].map((col) => {
                      const sym = grid[col]?.[row] ?? 'J';
                      const key = `${col}-${row}`;
                      return (
                        <SymbolTile
                          key={key}
                          symbol={sym}
                          nudgeNumber={nudgeMap[key]}
                          isWinning={winningCells.has(key)}
                          spinning={spinningCols[col]}
                        />
                      );
                    })
                  )}

                  {/* Line Win Pop Banner inside board */}
                  {floatingLineWin !== null && floatingLineWin > 0 && !bigWinOverlay && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
                      <div className="px-4 sm:px-6 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-[#7F1D1D]/95 via-[#B91C1C]/95 to-[#7F1D1D]/95 border-2 border-[#FDE047] shadow-[0_0_26px_rgba(250,204,21,0.8)]">
                        <span className="font-serif font-black text-xl sm:text-3xl text-[#FEF08A] tabular-nums drop-shadow">
                          {formatMoney(floatingLineWin)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* 4th Multiplier Nudge Reel */}
                <div
                  className={`relative rounded-xl bg-[#1C1107] border p-1 sm:p-1.5 flex flex-col justify-between gap-1 ${
                    nudgeActive
                      ? 'border-amber-400 shadow-[inset_0_0_20px_rgba(245,158,11,0.55)]'
                      : 'border-[#785226]/80'
                  }`}
                >
                  {reelWindow.map((val, idx) => (
                    <MultBadge key={`${idx}-${val}`} value={val} isCenter={idx === 2} />
                  ))}

                  {nudgeProgress && (
                    <div className="absolute -right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-black/90 border border-amber-300 font-mono text-[10px] font-bold text-[#FEF08A] shadow">
                      {String(nudgeProgress.cur).padStart(2, '0')}/{String(nudgeProgress.total).padStart(2, '0')}
                    </div>
                  )}
                </div>
              </div>

              {!enabled && (
                <div className="absolute inset-0 rounded-b-xl bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 text-center z-30">
                  <div className="text-sm font-bold text-amber-300">
                    Fortune Garuda 500 is temporarily paused by Admin.
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Extra Bet toggle pill */}
            <div className="flex sm:hidden items-center justify-between gap-2 mt-2 px-1">
              <button
                type="button"
                onClick={() => setExtraBet((v) => !v)}
                className={`h-8 px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  extraBet
                    ? 'bg-gradient-to-r from-[#F59E0B] to-[#D97706] border-[#FEF08A] text-black'
                    : 'bg-[#2A1809] border-[#9C7032] text-[#FDE68A]'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                EX Bet {extraBet ? 'ON (1.5x)' : 'OFF'}
              </button>
              <span className="text-[11px] font-mono text-[#FDE68A]/80">
                Bet {formatBetChip(betLimits.minBet)}–{formatBetChip(betLimits.maxBet)} PKR
              </span>
            </div>
          </div>

          {/* Right Side Golden Garuda Deity Guardian */}
          <div className="hidden lg:flex relative w-64 h-[410px] items-end justify-center shrink-0">
            <div
              className={`absolute inset-6 rounded-full blur-3xl transition-opacity duration-300 pointer-events-none ${
                garudaGlow || nudgeActive
                  ? 'bg-amber-400/55 opacity-100 scale-110'
                  : 'bg-amber-500/20 opacity-65'
              }`}
            />
            <img
              src={garudaHeroImg}
              alt="Golden Garuda"
              className={`relative w-full h-full object-cover object-top rounded-2xl border transition-all duration-300 ${
                garudaGlow || nudgeActive
                  ? 'border-[#FEF08A] shadow-[0_0_40px_rgba(251,191,36,0.75)] scale-[1.03]'
                  : 'border-[#B8863B]/45 shadow-[0_10px_30px_rgba(0,0,0,0.6)]'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Inline Error Banner */}
      {errorMsg && (
        <div className="relative z-20 max-w-md mx-auto mb-1.5 px-3 py-1.5 rounded-lg bg-[#450A0A]/90 border border-rose-400/60 text-xs font-semibold text-rose-200 text-center">
          {errorMsg}
        </div>
      )}

      {/* Bottom Dark-Bronze & Gold Slot HUD Bar */}
      <div className="relative z-20 bg-gradient-to-t from-[#0D0703] via-[#1C1107] to-[#26160A] border-t-2 border-[#B8863B]/80 px-2.5 sm:px-5 py-2.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          {/* Balance + Bet + WIN */}
          <div className="flex items-center gap-3 sm:gap-5">
            <div>
              <div className="text-[10px] text-[#D6B47A] font-medium leading-none">Balance</div>
              <div className="font-mono text-sm sm:text-base font-black text-white tabular-nums mt-0.5">
                {formatMoney(user.balance)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowAutoPicker(false);
                setShowBetPicker((v) => !v);
              }}
              className="h-10 px-3 rounded-xl bg-gradient-to-b from-[#4B3118] to-[#2A190A] border border-[#D4A24B] hover:brightness-110 flex items-center gap-1.5 cursor-pointer"
            >
              <span className="text-[10px] text-[#FDE68A]/80 font-semibold">Bet</span>
              <span className="font-mono text-sm font-black text-[#FEF08A] tabular-nums">
                {formatBetChip(effectiveCharge)}
              </span>
            </button>

            <div>
              <div className="text-[10px] text-[#D6B47A] font-medium leading-none">WIN</div>
              <div
                className={`font-mono text-sm sm:text-base font-black tabular-nums mt-0.5 ${
                  lastWin > 0 ? 'text-[#FDE047]' : 'text-neutral-300'
                }`}
              >
                {formatMoney(lastWin)}
              </div>
            </div>
          </div>

          {/* Turbo + Auto + Main Golden Spin Button */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setTurbo((v) => !v)}
              title="Turbo Spin"
              aria-label="Turbo Spin"
              className={`w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer transition-all ${
                turbo
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#CA8A04] border-white text-black shadow-[0_0_16px_rgba(253,224,71,0.7)]'
                  : 'bg-[#2A190B] border-[#9C7032] text-[#FDE68A] hover:bg-[#3A2411]'
              }`}
            >
              <Zap className="w-4 h-4 fill-current" />
            </button>

            {autoRemaining > 0 ? (
              <button
                type="button"
                onClick={handleStopAuto}
                className="h-10 px-3 rounded-full bg-[#B91C1C] border border-rose-300 text-white font-mono text-xs font-black cursor-pointer"
              >
                Stop ({autoRemaining})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowBetPicker(false);
                  setShowAutoPicker((v) => !v);
                }}
                aria-label="Auto Spin"
                className="h-10 px-3 rounded-full bg-[#2A190B] border border-[#9C7032] hover:bg-[#3A2411] text-[#FDE68A] text-xs font-bold cursor-pointer"
              >
                Auto
              </button>
            )}

            <button
              type="button"
              disabled={isSpinning || !enabled}
              onClick={doSpin}
              aria-label="Spin"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#B45309] border-[3px] border-[#FFFBEB] shadow-[0_0_24px_rgba(245,158,11,0.75)] hover:scale-105 active:scale-95 disabled:opacity-70 flex items-center justify-center cursor-pointer transition-transform"
            >
              <RefreshCw
                className={`w-7 h-7 sm:w-8 sm:h-8 text-[#451A03] stroke-[2.7] ${
                  isSpinning ? 'animate-spin' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Bet Selector Popup Grid (0.05 PKR up to 15,000 PKR) */}
      {showBetPicker && (
        <div className="fixed inset-0 z-40 bg-black/65 flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-[#1E1308] border-2 border-[#C6933E] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base text-[#FEF08A]">
                Select Bet (0.05 – 15,000 PKR)
              </h3>
              <button
                type="button"
                onClick={() => setShowBetPicker(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
              {BET_PRESETS.filter((v) => v >= betLimits.minBet && v <= betLimits.maxBet).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    applyBet(v);
                    setShowBetPicker(false);
                  }}
                  className={`h-9 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                    Math.abs(bet - v) < 0.001
                      ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] border-white text-black'
                      : 'bg-[#2C1C0D] border-[#785226] text-[#FDE68A] hover:bg-[#3F2812]'
                  }`}
                >
                  {formatBetChip(v)}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="number"
                step="0.05"
                min={betLimits.minBet}
                max={betLimits.maxBet}
                value={customBetInput}
                onChange={(e) => setCustomBetInput(e.target.value)}
                className="flex-1 h-10 px-3 rounded-lg bg-black/55 border border-[#B8863B] font-mono text-sm text-white focus:outline-none focus:border-[#FEF08A]"
                placeholder="Enter exact bet (e.g. 0.05)"
              />
              <button
                type="button"
                onClick={() => {
                  const num = Number(customBetInput);
                  if (Number.isFinite(num) && num >= betLimits.minBet && num <= betLimits.maxBet) {
                    applyBet(num);
                    setShowBetPicker(false);
                  } else {
                    flashError(`Enter bet between ${betLimits.minBet} and ${betLimits.maxBet}`);
                  }
                }}
                className="h-10 px-4 rounded-lg bg-gradient-to-r from-[#FDE047] to-[#D97706] text-black font-bold text-xs cursor-pointer"
              >
                Apply
              </button>
            </div>
            {extraBet && (
              <p className="text-[11px] text-amber-300">
                EX Bet is ON: total spin cost is 1.5x (Rs {formatMoney(effectiveCharge)}) for boosted Nudge odds.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Auto Spin Picker */}
      {showAutoPicker && (
        <div className="fixed inset-0 z-40 bg-black/65 flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-xs rounded-2xl bg-[#1E1308] border-2 border-[#C6933E] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base text-[#FEF08A]">Auto Spin</h3>
              <button
                type="button"
                onClick={() => setShowAutoPicker(false)}
                className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {AUTO_SPIN_CHOICES.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => handleStartAuto(count)}
                  className="h-11 rounded-xl bg-[#2C1C0D] hover:bg-gradient-to-b hover:from-[#FDE047] hover:to-[#D97706] hover:text-black border border-[#B8863B] font-mono text-sm font-bold text-[#FDE68A] cursor-pointer transition-colors"
                >
                  {count} Spins
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BIG WIN / MEGA WIN / GRAND WIN Celebration Overlay */}
      {bigWinOverlay && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => setBigWinOverlay(null)}
          onKeyDown={() => setBigWinOverlay(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative flex flex-col items-center text-center animate-bounce">
            <div className="flex items-center gap-3 mb-2">
              <img
                src={garudaWildImg}
                alt=""
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-2 border-[#FEF08A] object-cover shadow-[0_0_20px_rgba(253,224,71,0.85)]"
              />
              <span
                className="font-serif font-black text-4xl sm:text-6xl tracking-wider uppercase"
                style={{
                  background: 'linear-gradient(180deg, #FEF9C3 0%, #FACC15 48%, #B45309 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: 'drop-shadow(0 4px 12px rgba(245,158,11,0.95))',
                }}
              >
                {bigWinOverlay.tier === 'grand'
                  ? 'GRAND WIN'
                  : bigWinOverlay.tier === 'mega'
                  ? 'MEGA WIN'
                  : 'BIG WIN'}
              </span>
              <img
                src={garudaWildImg}
                alt=""
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-2 border-[#FEF08A] object-cover shadow-[0_0_20px_rgba(253,224,71,0.85)]"
              />
            </div>

            <div className="font-mono text-3xl sm:text-5xl font-black text-white tabular-nums drop-shadow-[0_4px_16px_rgba(250,204,21,0.9)]">
              Rs {formatMoney(bigWinOverlay.display)}
            </div>
            <div className="mt-2 px-3 py-0.5 rounded-full bg-purple-700/90 border border-[#FDE047] font-serif font-black text-sm text-[#FEF08A]">
              {bigWinOverlay.mult}x Multiplier
            </div>
            <span className="mt-4 text-xs text-neutral-300">Tap anywhere to close</span>
          </div>
        </div>
      )}

      {/* Paytable & History Modal */}
      {showInfoModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-[#1E1308] border-2 border-[#C6933E] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-black text-lg text-[#FEF08A]">
                Fortune Garuda 500 — Rules &amp; History
              </h3>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-neutral-300 leading-relaxed">
              Match 3 symbols on any of the 5 paylines (3 horizontal rows + 2 diagonals).{' '}
              <strong className="text-amber-300">WILD</strong> substitutes for any symbol. Landing{' '}
              <strong className="text-amber-300">EX NUDGE</strong> with a win nudges the 4th multiplier reel multiple times to stack multipliers up to{' '}
              <strong className="text-amber-300">{betLimits.maxMultiplier}x</strong>!
            </p>

            <div className="grid grid-cols-2 gap-2">
              {PAYTABLE_INFO.map((item) => (
                <div
                  key={item.symbol}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/45 border border-[#785226]/70 text-xs"
                >
                  <span className="text-[#FDE68A] font-semibold">{item.label}</span>
                  <span className="font-mono font-black text-[#4ADE80]">{item.mult}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#785226]/60">
              <h4 className="font-serif font-bold text-sm text-[#FDE68A] mb-2">
                Recent Spins
              </h4>
              {recentHistory.length === 0 ? (
                <p className="text-xs text-neutral-400">No spins yet.</p>
              ) : (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {recentHistory.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded bg-black/35 text-xs font-mono"
                    >
                      <span className="text-neutral-300 truncate">{r.userName}</span>
                      <span className="text-neutral-400">Rs {r.betAmount.toFixed(2)}</span>
                      <span className={r.outcome === 'win' ? 'text-[#4ADE80] font-bold' : 'text-rose-400'}>
                        {r.outcome === 'win' ? `+${r.winAmount.toFixed(2)} (${r.multiplier}x)` : 'Lost'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
