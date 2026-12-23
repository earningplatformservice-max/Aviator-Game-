import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Info,
  Lock,
  LockOpen,
  RefreshCw,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import moneyComingBgImg from '../assets/images/money_coming_bg_1797990415225.jpg';
import { apiRequest } from '../lib/api';
import {
  MiniGameRoundLog,
  MoneyComingDigit,
  MoneyComingForcedOutcome,
  MoneyComingSpecial,
  MoneyComingSpinResponse,
  PublicUser,
} from '../types';

interface MoneyComingGameProps {
  user: PublicUser;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceUpdate: (newBalance: number) => void;
  onBackHome: () => void;
}

const BET_PRESETS = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
const AUTO_SPIN_CHOICES = [10, 25, 50, 100];
const DIGIT_POOL: MoneyComingDigit[] = ['', '0', '00', '1', '5', '10'];
const SPECIAL_POOL: MoneyComingSpecial[] = ['none', '2x', '5x', '10x', 'respin', 'scatter'];
const DEFAULT_WHEEL_SEGMENTS = [5, 10, 20, 50, 10, 100, 15, 200];

function formatMoney(val: number): string {
  return val.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function createMoneyAudio() {
  let ctx: AudioContext | null = null;
  const getCtx = () => {
    if (typeof window === 'undefined') return null;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  const beep = (
    freq: number,
    dur: number,
    type: OscillatorType,
    gainAmt: number,
    endFreq?: number
  ) => {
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
    spinClick: () => beep(290, 0.09, 'triangle', 0.08, 480),
    reelStop: (idx: number) => beep(150 + idx * 45, 0.09, 'square', 0.05, 80),
    wheelTick: () => beep(640, 0.04, 'triangle', 0.06, 420),
    respinStart: () => {
      beep(380, 0.12, 'triangle', 0.08, 620);
      setTimeout(() => beep(520, 0.16, 'triangle', 0.08, 860), 110);
    },
    winChime: () => {
      beep(523, 0.14, 'triangle', 0.08);
      setTimeout(() => beep(659, 0.16, 'triangle', 0.08), 90);
      setTimeout(() => beep(784, 0.24, 'triangle', 0.09), 180);
    },
    bigWinFanfare: () => {
      [523, 659, 784, 1046, 988, 1318].forEach((f, i) => {
        setTimeout(() => beep(f, 0.24, 'triangle', 0.095, f * 1.02), i * 80);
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

function LuckyHalfWheel({
  segments,
  bet,
  rotation,
  spinning,
  unlocked,
}: {
  segments: number[];
  bet: number;
  rotation: number;
  spinning: boolean;
  unlocked: boolean;
}) {
  const count = segments.length || 8;
  const sliceAngle = 360 / count;
  const cx = 120;
  const cy = 120;
  const r = 104;

  return (
    <div className="relative w-36 h-20 sm:w-56 sm:h-28 overflow-hidden select-none">
      {/* Arching wheel clipped to top half-moon just like Money Coming cabinet */}
      <svg
        viewBox="0 0 240 240"
        className={`w-36 h-36 sm:w-56 sm:h-56 transition-transform ease-out ${
          spinning ? 'duration-[1800ms]' : 'duration-500'
        }`}
        style={{
          transform: `rotate(${rotation}deg)`,
          transitionTimingFunction: spinning ? 'cubic-bezier(0.12, 0.72, 0.18, 1)' : undefined,
        }}
      >
        <defs>
          <radialGradient id="mcRimGrad" cx="50%" cy="50%" r="50%">
            <stop offset="86%" stopColor="#B45309" />
            <stop offset="93%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#78350F" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r={116} fill="url(#mcRimGrad)" />
        {segments.map((mult, idx) => {
          const startA = ((idx * sliceAngle - 90) * Math.PI) / 180;
          const endA = (((idx + 1) * sliceAngle - 90) * Math.PI) / 180;
          const x1 = cx + r * Math.cos(startA);
          const y1 = cy + r * Math.sin(startA);
          const x2 = cx + r * Math.cos(endA);
          const y2 = cy + r * Math.sin(endA);
          const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
          const midA = idx * sliceAngle + sliceAngle / 2;
          const prize = Math.round(bet * mult);
          const label = prize >= 1000 ? `${(prize / 1000).toFixed(prize % 1000 === 0 ? 0 : 1)}K` : String(prize);
          const fill = idx % 2 === 0 ? '#15803D' : '#991B1B';
          return (
            <g key={`${idx}-${mult}`}>
              <path d={d} fill={fill} stroke="#FDE047" strokeWidth="2.5" />
              <g transform={`rotate(${midA} ${cx} ${cy})`}>
                <text
                  x={cx}
                  y={cy - 68}
                  textAnchor="middle"
                  fill="#FEF9C3"
                  fontSize="16"
                  fontWeight="900"
                  fontFamily="serif"
                  transform={`rotate(-90 ${cx} ${cy - 68})`}
                >
                  {label}
                </text>
              </g>
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={22} fill="#F59E0B" stroke="#FEF9C3" strokeWidth="3" />
      </svg>

      {/* Gold top pointer triangle */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[13px] border-l-transparent border-r-transparent border-t-[#FEF08A] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />

      {!unlocked && (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px] flex items-end justify-center pb-1.5">
          <span className="px-2 py-0.5 rounded bg-black/85 border border-amber-400/70 text-[9px] font-bold text-amber-300 inline-flex items-center gap-1">
            <Lock className="w-2.5 h-2.5" />
            Bet 50
          </span>
        </div>
      )}
    </div>
  );
}

function SpecialBadge({
  special,
  unlockedTier,
}: {
  special: MoneyComingSpecial;
  unlockedTier: 1 | 2 | 3;
}) {
  if (special === 'scatter') {
    return (
      <div className="relative px-2 py-2 sm:px-3 sm:py-2.5 rounded-xl bg-gradient-to-b from-[#DC2626] via-[#991B1B] to-[#450A0A] border-2 border-[#FEF08A] shadow-[0_0_20px_rgba(239,68,68,0.8)] flex flex-col items-center">
        <span className="font-serif font-black text-xs sm:text-base tracking-wide text-[#FEF08A] drop-shadow">
          SCATTER
        </span>
        <span className="text-[8px] sm:text-[10px] font-bold text-amber-200 leading-none mt-0.5">
          WHEEL
        </span>
      </div>
    );
  }
  if (special === 'respin') {
    return (
      <div className="relative px-2 py-2 sm:px-3 sm:py-2.5 rounded-xl bg-gradient-to-b from-[#0E7490] via-[#155E75] to-[#083344] border-2 border-[#67E8F9] shadow-[0_0_18px_rgba(34,211,238,0.65)] flex flex-col items-center text-center">
        <span className="text-[9px] sm:text-[11px] font-black text-[#A5F3FC] leading-none">
          RESPIN
        </span>
        <span className="font-serif font-black text-sm sm:text-xl text-[#FEF08A] leading-tight">
          ALL
        </span>
      </div>
    );
  }
  if (special === '10x') {
    return (
      <div className="px-2.5 py-2 sm:px-4 sm:py-3 rounded-full bg-gradient-to-b from-[#A21CAF] via-[#701A75] to-[#4A044E] border-2 border-[#FDE047] shadow-[0_0_20px_rgba(217,70,239,0.75)] flex flex-col items-center">
        <span className="font-serif font-black text-lg sm:text-3xl leading-none text-[#FEF08A]">
          10x
        </span>
        <span className="text-[8px] sm:text-[10px] font-black text-[#F5D0FE] tracking-wider leading-none mt-0.5">
          {unlockedTier >= 2 ? 'WIN' : 'LOCK'}
        </span>
      </div>
    );
  }
  if (special === '5x') {
    return (
      <div className="px-2.5 py-2 sm:px-4 sm:py-3 rounded-full bg-gradient-to-b from-[#D97706] via-[#92400E] to-[#451A03] border-2 border-[#FEF08A] shadow-[0_0_18px_rgba(245,158,11,0.75)] flex flex-col items-center">
        <span className="font-serif font-black text-lg sm:text-3xl leading-none text-[#FEF08A]">
          5x
        </span>
        <span className="text-[8px] sm:text-[10px] font-black text-amber-200 tracking-wider leading-none mt-0.5">
          WIN
        </span>
      </div>
    );
  }
  if (special === '2x') {
    return (
      <div className="px-2.5 py-2 sm:px-4 sm:py-3 rounded-full bg-gradient-to-b from-[#16A34A] via-[#15803D] to-[#052E16] border-2 border-[#FDE047] shadow-[0_0_18px_rgba(34,197,94,0.75)] flex flex-col items-center">
        <span className="font-serif font-black text-lg sm:text-3xl leading-none text-[#FEF08A]">
          2x
        </span>
        <span className="text-[8px] sm:text-[10px] font-black text-emerald-200 tracking-wider leading-none mt-0.5">
          WIN
        </span>
      </div>
    );
  }
  return (
    <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-full border border-dashed border-[#FEF08A]/25 flex items-center justify-center text-[#FEF08A]/25 text-xs font-serif">
      —
    </div>
  );
}

export function MoneyComingGame({
  user,
  soundOn,
  onToggleSound,
  onBalanceUpdate,
  onBackHome,
}: MoneyComingGameProps) {
  const [reels, setReels] = useState<[MoneyComingDigit, MoneyComingDigit, MoneyComingDigit]>([
    '10',
    '10',
    '1',
  ]);
  const [special, setSpecial] = useState<MoneyComingSpecial>('scatter');
  const [wheelSegments, setWheelSegments] = useState<number[]>(DEFAULT_WHEEL_SEGMENTS);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);

  const [bet, setBet] = useState(10);
  const [customBetInput, setCustomBetInput] = useState('10');
  const [betLimits, setBetLimits] = useState({ minBet: 5, maxBet: 10000, maxMultiplier: 500 });
  const [enabled, setEnabled] = useState(true);
  const [turbo, setTurbo] = useState(false);

  const [spinningCols, setSpinningCols] = useState<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [respinFlash, setRespinFlash] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const [autoRemaining, setAutoRemaining] = useState(0);
  const autoRef = useRef(0);
  const [showBetPicker, setShowBetPicker] = useState(false);
  const [showAutoPicker, setShowAutoPicker] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [recentHistory, setRecentHistory] = useState<Omit<MiniGameRoundLog, 'userId'>[]>([]);

  const [bigWinOverlay, setBigWinOverlay] = useState<{
    title: string;
    target: number;
    display: number;
    subtitle: string;
  } | null>(null);

  // Admin quick force control inside game
  const [adminForce, setAdminForce] = useState<MoneyComingForcedOutcome>('auto');
  const [adminMsg, setAdminMsg] = useState('');

  const audioRef = useRef<ReturnType<typeof createMoneyAudio> | null>(null);
  const soundOnRef = useRef(soundOn);
  const mountedRef = useRef(true);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    mountedRef.current = true;
    audioRef.current = createMoneyAudio();
    return () => {
      mountedRef.current = false;
      autoRef.current = 0;
      timersRef.current.forEach((t) => window.clearTimeout(t));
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
        wheelSegments: number[];
        recentRounds: Omit<MiniGameRoundLog, 'userId'>[];
      }>('/api/games/money-coming/state');
      if (!mountedRef.current) return;
      setEnabled(res.enabled);
      setBetLimits({
        minBet: res.minBet,
        maxBet: res.maxBet,
        maxMultiplier: res.maxMultiplier,
      });
      if (Array.isArray(res.wheelSegments) && res.wheelSegments.length === 8) {
        setWheelSegments(res.wheelSegments);
      }
      setRecentHistory(res.recentRounds || []);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const unlockedTier: 1 | 2 | 3 = bet >= 50 ? 3 : bet >= 10 ? 2 : 1;

  const waitMs = (ms: number) =>
    new Promise<void>((resolve) => {
      const t = window.setTimeout(resolve, ms);
      timersRef.current.push(t);
    });

  const flashError = (msg: string) => {
    setErrorMsg(msg);
    const t = window.setTimeout(() => {
      if (mountedRef.current) setErrorMsg((c) => (c === msg ? '' : c));
    }, 3200);
    timersRef.current.push(t);
  };

  const applyBet = (val: number) => {
    const clamped = Math.max(betLimits.minBet, Math.min(betLimits.maxBet, Math.round(val)));
    setBet(clamped);
    setCustomBetInput(String(clamped));
  };

  const runBigWinBanner = async (title: string, target: number, subtitle: string) => {
    setBigWinOverlay({ title, target, display: 0, subtitle });
    if (soundOnRef.current) audioRef.current?.bigWinFanfare();
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
      if (!mountedRef.current) return;
      const val = Math.round(((target * i) / steps) * 100) / 100;
      setBigWinOverlay((prev) => (prev ? { ...prev, display: val } : null));
      await waitMs(turbo ? 30 : 52);
    }
    await waitMs(turbo ? 1050 : 1900);
    if (mountedRef.current) setBigWinOverlay(null);
  };

  const doSpin = useCallback(async () => {
    if (isSpinning || !enabled) return;
    if (user.balance < bet) {
      autoRef.current = 0;
      setAutoRemaining(0);
      flashError(`Balance kam hai! Need Rs ${formatMoney(bet)}`);
      return;
    }

    setShowBetPicker(false);
    setShowAutoPicker(false);
    setErrorMsg('');
    setBigWinOverlay(null);
    setRespinFlash(false);
    setIsSpinning(true);
    setSpinningCols([unlockedTier >= 2, true, true, true]);
    if (soundOnRef.current) audioRef.current?.spinClick();

    const shuffleId = window.setInterval(() => {
      if (!mountedRef.current) return;
      setReels([
        unlockedTier >= 2 ? DIGIT_POOL[Math.floor(Math.random() * DIGIT_POOL.length)] : '',
        DIGIT_POOL[Math.floor(Math.random() * DIGIT_POOL.length)],
        DIGIT_POOL[Math.floor(Math.random() * DIGIT_POOL.length)],
      ]);
      setSpecial(SPECIAL_POOL[Math.floor(Math.random() * SPECIAL_POOL.length)]);
    }, 65);

    let result: MoneyComingSpinResponse;
    try {
      result = await apiRequest<MoneyComingSpinResponse>('/api/games/money-coming/spin', {
        method: 'POST',
        body: JSON.stringify({ bet }),
      });
    } catch (e) {
      window.clearInterval(shuffleId);
      setSpinningCols([false, false, false, false]);
      setIsSpinning(false);
      autoRef.current = 0;
      setAutoRemaining(0);
      flashError(e instanceof Error ? e.message : 'Spin failed.');
      return;
    }

    await waitMs(turbo ? 150 : 320);
    window.clearInterval(shuffleId);
    if (!mountedRef.current) return;

    // Staggered stops matching the video's punchy reel clacks
    setReels((prev) => [result.reels[0], prev[1], prev[2]]);
    setSpinningCols([false, true, true, true]);
    if (soundOnRef.current) audioRef.current?.reelStop(0);

    await waitMs(turbo ? 75 : 170);
    if (!mountedRef.current) return;
    setReels((prev) => [result.reels[0], result.reels[1], prev[2]]);
    setSpinningCols([false, false, true, true]);
    if (soundOnRef.current) audioRef.current?.reelStop(1);

    await waitMs(turbo ? 75 : 180);
    if (!mountedRef.current) return;
    setReels(result.reels);
    setSpinningCols([false, false, false, true]);
    if (soundOnRef.current) audioRef.current?.reelStop(2);

    await waitMs(turbo ? 95 : 220);
    if (!mountedRef.current) return;
    setSpecial(result.special);
    setSpinningCols([false, false, false, false]);
    if (soundOnRef.current) audioRef.current?.reelStop(3);

    // Respin ALL bonus animation
    if (result.special === 'respin' && result.respinReels) {
      setRespinFlash(true);
      if (soundOnRef.current) audioRef.current?.respinStart();
      await waitMs(turbo ? 260 : 520);
      setSpinningCols([true, true, true, false]);
      const rShuffle = window.setInterval(() => {
        if (!mountedRef.current) return;
        setReels([
          DIGIT_POOL[Math.floor(Math.random() * DIGIT_POOL.length)],
          DIGIT_POOL[Math.floor(Math.random() * DIGIT_POOL.length)],
          DIGIT_POOL[Math.floor(Math.random() * DIGIT_POOL.length)],
        ]);
      }, 65);
      await waitMs(turbo ? 260 : 620);
      window.clearInterval(rShuffle);
      setReels(result.respinReels);
      setSpinningCols([false, false, false, false]);
      if (soundOnRef.current) audioRef.current?.reelStop(3);
      await waitMs(turbo ? 200 : 420);
      setRespinFlash(false);
    }

    // Lucky Wheel spin animation when SCATTER hits at Bet >= Rs 50
    if (result.wheelTriggered && result.wheelLandedIndex !== null) {
      setWheelSpinning(true);
      const count = result.wheelSegments.length || 8;
      const sliceAngle = 360 / count;
      // Rotate so target segment center sits straight under top pointer
      const targetAngle = 360 - (result.wheelLandedIndex * sliceAngle + sliceAngle / 2);
      setWheelRotation((prev) => prev + 360 * 5 + targetAngle - (prev % 360));
      for (let t = 0; t < 10; t++) {
        if (soundOnRef.current) audioRef.current?.wheelTick();
        await waitMs(turbo ? 90 : 170);
      }
      await waitMs(turbo ? 200 : 300);
      setWheelSpinning(false);
    }

    setLastWin(result.winAmount);
    onBalanceUpdate(result.balance);
    if (adminForce !== 'auto') setAdminForce('auto');

    if (result.winAmount > 0) {
      if (result.winTier === 'jackpot') {
        await runBigWinBanner(
          'LUCKY WHEEL WIN',
          result.winAmount,
          `Wheel ${result.wheelMultiplier}x Bonus!`
        );
      } else if (result.winTier === 'mega') {
        await runBigWinBanner(
          'MEGA WIN',
          result.winAmount,
          result.specialMultiplier > 1 ? `${result.specialMultiplier}x Multiplier!` : 'Huge Digit Match!'
        );
      } else if (result.winTier === 'big') {
        await runBigWinBanner(
          'BIG WIN',
          result.winAmount,
          result.specialMultiplier > 1 ? `${result.specialMultiplier}x Multiplier!` : 'Winning Spin!'
        );
      } else {
        if (soundOnRef.current) audioRef.current?.winChime();
        await waitMs(turbo ? 220 : 480);
      }
    }

    if (!mountedRef.current) return;
    setIsSpinning(false);
    loadState();

    if (autoRef.current > 0) {
      autoRef.current -= 1;
      setAutoRemaining(autoRef.current);
      if (autoRef.current > 0 && mountedRef.current) {
        await waitMs(turbo ? 200 : 480);
        if (autoRef.current > 0 && mountedRef.current) {
          doSpinRef.current();
        }
      }
    }
  }, [isSpinning, enabled, user.balance, bet, unlockedTier, turbo, onBalanceUpdate, loadState, adminForce]);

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

  const handleAdminForce = async (outcome: MoneyComingForcedOutcome) => {
    try {
      await apiRequest('/api/admin/game-control/money_coming', {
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
    <div className="relative min-h-[calc(100vh-5.5rem)] w-full overflow-hidden bg-[#1D0609] text-white flex flex-col justify-between select-none">
      {/* Luxury Deep Crimson & Gold Diamond Sequined Backdrop */}
      <img
        src={moneyComingBgImg}
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-90 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/90 pointer-events-none" />

      {/* Top In-Game Bar */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-3 pt-2.5 pb-1 max-w-5xl w-full mx-auto">
        <button
          type="button"
          onClick={onBackHome}
          className="h-8 pl-1.5 pr-3 rounded-full bg-black/65 hover:bg-black/85 border border-[#F5B942]/50 text-[#FDE68A] text-xs font-bold inline-flex items-center gap-0.5 cursor-pointer backdrop-blur-xs"
        >
          <ChevronLeft className="w-4 h-4" />
          Home
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowInfoModal(true)}
            aria-label="Rules and History"
            className="h-8 w-8 rounded-full bg-black/65 hover:bg-black/85 border border-[#F5B942]/45 text-[#FDE68A] flex items-center justify-center cursor-pointer"
          >
            <Info className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
            className="h-8 px-2.5 rounded-full bg-black/65 hover:bg-black/85 border border-[#F5B942]/45 text-[#FDE68A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-neutral-400" />}
            <span className="hidden sm:inline">{soundOn ? 'Sound' : 'Muted'}</span>
          </button>
        </div>
      </div>

      {/* Admin-Only Quick Spin Control (never shown to players) */}
      {user.role === 'admin' && (
        <div className="relative z-20 max-w-4xl w-full mx-auto px-3 mb-1">
          <div className="rounded-xl bg-[#200B0B]/90 border border-amber-500/45 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 backdrop-blur-xs">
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
                  { id: 'big_win', label: 'Big Win' },
                  { id: 'respin', label: 'Respin' },
                  { id: 'wheel', label: 'Wheel' },
                  { id: 'loss', label: 'Loss' },
                ] as Array<{ id: MoneyComingForcedOutcome; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleAdminForce(opt.id)}
                  className={`h-7 px-2 rounded-md text-[10px] font-bold cursor-pointer ${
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

      {/* Main Slot Machine Cabinet */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-2 sm:px-4 py-1 max-w-4xl w-full mx-auto">
        {/* Top Row: Lucky Wheel + Title + Progressive Unlock Plaque */}
        <div className="w-full flex items-end justify-between gap-2 px-1 sm:px-3">
          {/* Top-Left Half-Moon Lucky Fortune Wheel */}
          <div className="shrink-0">
            <LuckyHalfWheel
              segments={wheelSegments}
              bet={bet}
              rotation={wheelRotation}
              spinning={wheelSpinning}
              unlocked={unlockedTier === 3}
            />
          </div>

          {/* Marquee Title + Unlock Status Plaque */}
          <div className="flex-1 flex flex-col items-center sm:items-end justify-end pb-1 min-w-0">
            <h1
              className="font-serif italic font-black text-2xl sm:text-4xl tracking-tight leading-none mb-1.5 whitespace-nowrap"
              style={{
                background: 'linear-gradient(180deg, #FEF9C3 0%, #FACC15 55%, #DC2626 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 2px 10px rgba(239,68,68,0.85))',
              }}
            >
              Money Coming
            </h1>

            <div className="w-full max-w-[360px] rounded-t-xl overflow-hidden border-2 border-b-0 border-[#D4A24B] shadow-[0_-4px_18px_rgba(0,0,0,0.55)]">
              {/* Row 1: Bet 50 Unlock Scatter Wheel + Respin */}
              <div
                className={`px-2.5 py-1 flex items-center justify-between gap-2 text-[10px] sm:text-xs font-bold border-b border-[#8C6220] ${
                  unlockedTier === 3
                    ? 'bg-gradient-to-r from-[#14532D] via-[#15803D] to-[#14532D] text-[#FEF08A]'
                    : 'bg-gradient-to-r from-[#451A03] via-[#78350F] to-[#451A03] text-amber-200'
                }`}
              >
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  {unlockedTier === 3 ? (
                    <LockOpen className="w-3 h-3 text-[#4ADE80]" />
                  ) : (
                    <Lock className="w-3 h-3 text-rose-400" />
                  )}
                  Bet 50 {unlockedTier === 3 ? 'UNLOCKED' : 'unlock'}
                </span>
                <span className="font-serif tracking-wide text-[10px] sm:text-[11px] truncate">
                  WHEEL · SCATTER · RESPIN
                </span>
              </div>

              {/* Row 2: Bet 10 Unlock Reel 1 + 10x */}
              <div
                className={`px-2.5 py-1 flex items-center justify-between gap-2 text-[10px] sm:text-xs font-bold ${
                  unlockedTier >= 2
                    ? 'bg-gradient-to-r from-[#14532D] via-[#166534] to-[#14532D] text-[#FEF08A]'
                    : 'bg-gradient-to-r from-[#581C87] via-[#7E22CE] to-[#581C87] text-amber-100'
                }`}
              >
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  {unlockedTier >= 2 ? (
                    <LockOpen className="w-3 h-3 text-[#4ADE80]" />
                  ) : (
                    <Lock className="w-3 h-3 text-amber-300" />
                  )}
                  Bet 10 {unlockedTier >= 2 ? 'UNLOCKED' : 'unlock'}
                </span>
                <span className="font-serif font-black px-1.5 py-0.2 rounded bg-black/35 border border-yellow-300/60 text-[#FEF08A]">
                  10x · REEL 1
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Golden Sculpted Emerald Drum Cabinet */}
        <div
          className={`relative w-full rounded-2xl bg-gradient-to-b from-[#FEF08A] via-[#D97706] to-[#78350F] p-2 sm:p-3 border-2 border-[#FFFBEB] shadow-[0_18px_48px_rgba(0,0,0,0.85)] ${
            respinFlash ? 'ring-4 ring-cyan-300 shadow-[0_0_40px_rgba(34,211,238,0.8)]' : ''
          }`}
        >
          {/* Decorative Corner Rivets */}
          <div className="relative rounded-xl bg-[#0D3B1E] p-1.5 sm:p-2 border-2 border-[#78350F] shadow-inner">
            <div className="grid grid-cols-[1fr_1fr_1fr_1.15fr] gap-1.5 sm:gap-2 items-stretch">
              {/* 3 Main Emerald Digit Reels */}
              {([0, 1, 2] as const).map((idx) => {
                const locked = idx === 0 && unlockedTier === 1;
                const digit = reels[idx];
                const spinning = spinningCols[idx];
                return (
                  <div
                    key={idx}
                    className="relative h-28 sm:h-40 rounded-lg overflow-hidden border-2 border-[#D4A24B] flex items-center justify-center shadow-[inset_0_16px_26px_rgba(0,0,0,0.65),inset_0_-16px_26px_rgba(0,0,0,0.65)]"
                    style={{
                      background:
                        'linear-gradient(180deg, #063116 0%, #15803D 22%, #22C55E 48%, #15803D 78%, #052611 100%)',
                    }}
                  >
                    {/* Center glass specular gleam */}
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-10 sm:h-14 bg-white/10" />

                    {locked ? (
                      <div className="relative z-10 flex flex-col items-center justify-center text-center px-1">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/55 border-2 border-[#FDE047] flex items-center justify-center mb-1">
                          <Lock className="w-5 h-5 sm:w-6 sm:h-6 text-[#FDE047]" />
                        </div>
                        <span className="text-[10px] sm:text-xs font-black text-[#FEF08A] drop-shadow">
                          Bet 10 Unlock
                        </span>
                      </div>
                    ) : (
                      <span
                        className={`relative z-10 font-serif font-black text-4xl sm:text-7xl leading-none tabular-nums transition-all duration-100 ${
                          spinning ? 'blur-[1.5px] opacity-80 scale-95' : 'scale-100'
                        }`}
                        style={{
                          background:
                            'linear-gradient(180deg, #FEFCE8 0%, #FACC15 48%, #B45309 100%)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                          filter: 'drop-shadow(0 4px 4px rgba(0,0,0,0.65))',
                        }}
                      >
                        {digit}
                      </span>
                    )}
                  </div>
                );
              })}

              {/* 4th Special Multiplier / Scatter / Respin Reel */}
              <div
                className="relative h-28 sm:h-40 rounded-lg overflow-hidden border-2 border-[#FDE047] flex items-center justify-center shadow-[inset_0_16px_26px_rgba(0,0,0,0.65),inset_0_-16px_26px_rgba(0,0,0,0.65)]"
                style={{
                  background:
                    'linear-gradient(180deg, #3B0B0B 0%, #7F1D1D 26%, #B45309 50%, #7F1D1D 76%, #2A0606 100%)',
                }}
              >
                <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-10 sm:h-14 bg-white/10" />
                <div
                  className={`relative z-10 transition-all duration-100 ${
                    spinningCols[3] ? 'blur-[1.5px] opacity-80 scale-90' : 'scale-100'
                  }`}
                >
                  <SpecialBadge special={special} unlockedTier={unlockedTier} />
                </div>
              </div>
            </div>

            {respinFlash && (
              <div className="pointer-events-none absolute inset-0 rounded-lg bg-cyan-400/20 flex items-center justify-center">
                <span className="px-4 py-1.5 rounded-full bg-black/85 border-2 border-cyan-300 font-serif font-black text-base sm:text-xl text-cyan-200 inline-flex items-center gap-1.5 shadow-xl">
                  <Sparkles className="w-5 h-5" />
                  RESPIN ALL!
                </span>
              </div>
            )}

            {!enabled && (
              <div className="absolute inset-0 rounded-lg bg-black/80 flex items-center justify-center p-4 text-center z-30">
                <span className="text-sm font-bold text-amber-300">
                  Money Coming is currently paused by Admin.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Helpful tier indicator below drum */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 px-2 mt-2 text-[11px] font-mono text-[#FDE68A]/90">
          <span>
            Active Tier:{' '}
            <strong className="text-[#4ADE80]">
              {unlockedTier === 3
                ? 'FULL VIP (Wheel + Respin + 10x)'
                : unlockedTier === 2
                ? 'Tier 2 (Reel 1 + 10x)'
                : 'Starter (Bet 10 to unlock Reel 1)'}
            </strong>
          </span>
          <span className="text-neutral-300">Bet Rs 5 – Rs 10,000</span>
        </div>
      </div>

      {errorMsg && (
        <div className="relative z-20 max-w-md mx-auto mb-1.5 px-3 py-1.5 rounded-lg bg-[#450A0A]/90 border border-rose-400/60 text-xs font-semibold text-rose-200 text-center">
          {errorMsg}
        </div>
      )}

      {/* Bottom Dark-Bronze & Gold HUD Bar */}
      <div className="relative z-20 bg-gradient-to-t from-[#0D0303] via-[#1C0A06] to-[#2B1209] border-t-2 border-[#D4A24B] px-2.5 sm:px-5 py-2.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 sm:gap-5">
            <div>
              <div className="text-[10px] text-[#FDE68A]/75 leading-none">Balance</div>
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
              className="h-10 px-3 rounded-xl bg-gradient-to-b from-[#78350F] to-[#3B1805] border border-[#FDE047]/80 hover:brightness-110 flex items-center gap-1.5 cursor-pointer"
            >
              <span className="text-[10px] text-amber-200 font-semibold">Bet</span>
              <span className="font-mono text-sm font-black text-[#FEF08A] tabular-nums">
                Rs {bet.toLocaleString('en-PK')}
              </span>
            </button>

            <div>
              <div className="text-[10px] text-[#FDE68A]/75 leading-none">WIN</div>
              <div
                className={`font-mono text-sm sm:text-base font-black tabular-nums mt-0.5 ${
                  lastWin > 0 ? 'text-[#4ADE80]' : 'text-neutral-300'
                }`}
              >
                {formatMoney(lastWin)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setTurbo((v) => !v)}
              aria-label="Turbo Spin"
              className={`w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer ${
                turbo
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#CA8A04] border-white text-black shadow-[0_0_16px_rgba(253,224,71,0.75)]'
                  : 'bg-[#2A1108] border-[#9C7032] text-[#FDE68A]'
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
                className="h-10 px-3 rounded-full bg-[#2A1108] border border-[#9C7032] text-[#FDE68A] text-xs font-bold cursor-pointer"
              >
                Auto
              </button>
            )}

            {/* Emerald-Green & Gold Circular SPIN Button matching video */}
            <button
              type="button"
              disabled={isSpinning || !enabled}
              onClick={doSpin}
              aria-label="Spin"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#4ADE80] via-[#16A34A] to-[#065F46] border-[3px] border-[#FEF08A] shadow-[0_0_24px_rgba(34,197,94,0.85)] hover:scale-105 active:scale-95 disabled:opacity-70 flex flex-col items-center justify-center cursor-pointer transition-transform"
            >
              <RefreshCw
                className={`w-6 h-6 sm:w-7 sm:h-7 text-[#FEF9C3] stroke-[2.8] ${
                  isSpinning ? 'animate-spin' : ''
                }`}
              />
              <span className="text-[8px] font-black text-[#FEF9C3] tracking-wider leading-none mt-0.5">
                SPIN
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Bet Selector Modal (Rs 5 – Rs 10,000 with Unlock Tier Labels) */}
      {showBetPicker && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-[#220B08] border-2 border-[#D4A24B] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base text-[#FEF08A]">
                Select Bet (Rs 5 – Rs 10,000)
              </h3>
              <button
                type="button"
                onClick={() => setShowBetPicker(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-[11px] text-amber-200/90 space-y-0.5 bg-black/35 rounded-lg p-2.5 border border-[#78350F]">
              <div>• <strong>Rs 5</strong>: Starter mode (Reel 2 &amp; 3 + 2x/5x)</div>
              <div>• <strong>Rs 10+</strong>: Unlocks <strong>Reel 1 + 10x Multiplier</strong></div>
              <div>• <strong>Rs 50+</strong>: Unlocks <strong>SCATTER Wheel + RESPIN ALL</strong></div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {BET_PRESETS.filter((v) => v >= betLimits.minBet && v <= betLimits.maxBet).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    applyBet(v);
                    setShowBetPicker(false);
                  }}
                  className={`h-10 rounded-lg font-mono text-xs font-bold border cursor-pointer flex flex-col items-center justify-center ${
                    bet === v
                      ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] border-[#FEF08A] text-white'
                      : 'bg-[#3A140F] border-[#9C7032] text-[#FDE68A] hover:bg-[#4E1C14]'
                  }`}
                >
                  <span>Rs {v.toLocaleString('en-PK')}</span>
                  {v === 10 && <span className="text-[8px] text-[#4ADE80] leading-none">10x</span>}
                  {v === 50 && <span className="text-[8px] text-cyan-300 leading-none">WHEEL</span>}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="number"
                min={betLimits.minBet}
                max={betLimits.maxBet}
                value={customBetInput}
                onChange={(e) => setCustomBetInput(e.target.value)}
                className="flex-1 h-10 px-3 rounded-lg bg-black/55 border border-[#D4A24B] font-mono text-sm text-white focus:outline-none focus:border-[#FEF08A]"
                placeholder="Enter amount (5 - 10000)"
              />
              <button
                type="button"
                onClick={() => {
                  const n = Number(customBetInput);
                  if (Number.isFinite(n) && n >= betLimits.minBet && n <= betLimits.maxBet) {
                    applyBet(n);
                    setShowBetPicker(false);
                  } else {
                    flashError(`Enter bet between Rs ${betLimits.minBet} and Rs ${betLimits.maxBet}`);
                  }
                }}
                className="h-10 px-4 rounded-lg bg-gradient-to-r from-[#FDE047] to-[#D97706] text-black font-bold text-xs cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto Spin Modal */}
      {showAutoPicker && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-xs rounded-2xl bg-[#220B08] border-2 border-[#D4A24B] p-4 space-y-3 shadow-2xl">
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
              {AUTO_SPIN_CHOICES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleStartAuto(c)}
                  className="h-11 rounded-xl bg-[#3A140F] hover:bg-gradient-to-b hover:from-[#4ADE80] hover:to-[#15803D] border border-[#D4A24B] font-mono text-sm font-bold text-[#FDE68A] hover:text-white cursor-pointer"
                >
                  {c} Spins
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BIG WIN / MEGA WIN / LUCKY WHEEL Banner (exact horizontal bar style from video) */}
      {bigWinOverlay && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => setBigWinOverlay(null)}
          onKeyDown={() => setBigWinOverlay(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex flex-col items-center justify-center p-4 cursor-pointer"
        >
          <div className="flex flex-col items-center text-center animate-bounce max-w-lg w-full">
            <span
              className="font-serif font-black text-4xl sm:text-6xl tracking-wide uppercase leading-none mb-2"
              style={{
                background: 'linear-gradient(180deg, #FEF9C3 0%, #4ADE80 50%, #15803D 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 4px 14px rgba(250,204,21,0.95))',
              }}
            >
              {bigWinOverlay.title}
            </span>
            <div className="w-full py-2.5 px-6 rounded-full bg-gradient-to-r from-[#052E16]/95 via-[#14532D]/95 to-[#052E16]/95 border-2 border-[#FEF08A] shadow-[0_0_32px_rgba(250,204,21,0.85)]">
              <div className="font-mono text-3xl sm:text-5xl font-black text-[#FEF08A] tabular-nums">
                {formatMoney(bigWinOverlay.display)}
              </div>
            </div>
            <span className="mt-2 text-xs font-bold text-amber-200">
              {bigWinOverlay.subtitle} · Tap to close
            </span>
          </div>
        </div>
      )}

      {/* Rules & History Modal */}
      {showInfoModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-[#220B08] border-2 border-[#D4A24B] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-black text-lg text-[#FEF08A]">
                Money Coming — Rules &amp; History
              </h3>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-neutral-200 space-y-1.5 leading-relaxed">
              <p>Read the 3 emerald digit reels straight left-to-right to see your spin value (scaled to your active bet), then multiply by the 4th special reel!</p>
              <p>• <strong className="text-amber-300">Rs 5–9</strong>: Starter mode (Reel 2 &amp; 3 + 2x/5x).</p>
              <p>• <strong className="text-[#4ADE80]">Rs 10+</strong>: Unlocks <strong>Reel 1</strong> &amp; <strong>10x Multiplier</strong>.</p>
              <p>• <strong className="text-cyan-300">Rs 50+</strong>: Unlocks <strong>RESPIN ALL</strong> &amp; <strong>SCATTER Lucky Wheel</strong> (up to 200x bonus!).</p>
            </div>
            <div className="pt-2 border-t border-[#78350F]">
              <h4 className="font-serif font-bold text-sm text-[#FDE68A] mb-2">Recent Spins</h4>
              {recentHistory.length === 0 ? (
                <p className="text-xs text-neutral-400">No spins yet.</p>
              ) : (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {recentHistory.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded bg-black/40 text-xs font-mono"
                    >
                      <span className="text-neutral-300 truncate">{r.userName}</span>
                      <span className="text-neutral-400">Rs {r.betAmount.toFixed(0)}</span>
                      <span className={r.outcome === 'win' ? 'text-[#4ADE80] font-bold' : 'text-rose-400'}>
                        {r.outcome === 'win' ? `+${r.winAmount.toFixed(2)}` : 'Lost'}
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
