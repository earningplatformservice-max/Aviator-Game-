import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Footprints,
  Play,
  Shield,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import {
  ChickenRoadDifficulty,
  ChickenRoadForcedOutcome,
  ChickenRoadHistoryEntry,
  ChickenRoadSessionView,
  PublicUser,
} from '../types';

interface ChickenRoadGameProps {
  user: PublicUser;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceUpdate: (newBalance: number) => void;
  onBackHome: () => void;
}

const DEFAULT_LADDERS: Record<ChickenRoadDifficulty, { lanes: number; multipliers: number[] }> = {
  easy: {
    lanes: 16,
    multipliers: [1.03, 1.07, 1.12, 1.17, 1.23, 1.29, 1.36, 1.44, 1.53, 1.63, 1.75, 1.88, 2.04, 2.22, 2.45, 2.75],
  },
  medium: {
    lanes: 14,
    multipliers: [1.12, 1.28, 1.47, 1.70, 1.98, 2.33, 2.76, 3.31, 4.03, 4.98, 6.26, 8.05, 10.65, 14.50],
  },
  hard: {
    lanes: 12,
    multipliers: [1.23, 1.55, 1.98, 2.56, 3.36, 4.49, 6.08, 8.41, 11.92, 17.34, 26.0, 41.2],
  },
  hardcore: {
    lanes: 10,
    multipliers: [1.63, 2.80, 4.95, 9.08, 17.2, 34.0, 69.5, 148.0, 328.0, 760.0],
  },
};

const QUICK_BETS = [80, 120, 300, 800];
const LIVE_FEED_NAMES = ['rammeena46', 'Bilal_K', 'Ayesha99', 'ZainPro', 'Sana_PK', 'Usman786', 'AliRaza'];

function CartoonVehicle({ kind }: { kind: 'truck' | 'blue_van' | 'red_car' | 'taxi' }) {
  if (kind === 'truck') {
    return (
      <div className="w-[54px] flex flex-col items-center drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)]">
        <div className="w-full h-16 rounded-t-md bg-[#1D2026] border-2 border-[#0B0C0F] flex flex-col items-center justify-center">
          <div className="font-display font-black text-[11px] tracking-tighter text-white leading-none">
            IN
          </div>
          <div className="font-display font-black text-[11px] tracking-tighter text-[#FACC15] leading-none">
            OUT
          </div>
        </div>
        <div className="w-[48px] h-10 rounded-b-xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] border-2 border-[#0B0C0F] relative flex flex-col justify-end p-1">
          <div className="w-full h-4 rounded-sm bg-[#38BDF8]/80 border border-[#0B0C0F]" />
          <div className="absolute -bottom-1 left-1 w-2.5 h-1.5 rounded-full bg-[#FEF08A] shadow-[0_6px_16px_rgba(254,240,138,0.9)]" />
          <div className="absolute -bottom-1 right-1 w-2.5 h-1.5 rounded-full bg-[#FEF08A] shadow-[0_6px_16px_rgba(254,240,138,0.9)]" />
        </div>
      </div>
    );
  }
  if (kind === 'blue_van') {
    return (
      <div className="w-[52px] h-24 rounded-2xl bg-gradient-to-b from-[#60A5FA] via-[#3B82F6] to-[#2563EB] border-2 border-[#0B0C0F] shadow-[0_10px_14px_rgba(0,0,0,0.65)] flex flex-col justify-between p-1.5 relative">
        <div className="w-full h-3 rounded-full bg-white/30" />
        <div className="w-full h-5 rounded-md bg-[#1E3A8A]/85 border border-[#0B0C0F]" />
        <div className="absolute -bottom-1 left-1.5 w-2.5 h-1.5 rounded-full bg-[#FEF08A] shadow-[0_6px_14px_rgba(254,240,138,0.9)]" />
        <div className="absolute -bottom-1 right-1.5 w-2.5 h-1.5 rounded-full bg-[#FEF08A] shadow-[0_6px_14px_rgba(254,240,138,0.9)]" />
      </div>
    );
  }
  if (kind === 'red_car') {
    return (
      <div className="w-[46px] h-20 rounded-2xl bg-gradient-to-b from-[#F87171] via-[#DC2626] to-[#991B1B] border-2 border-[#0B0C0F] shadow-[0_10px_14px_rgba(0,0,0,0.65)] flex flex-col justify-between p-1.5 relative">
        <div className="w-full h-4 rounded-sm bg-[#1F2937]/80 border border-[#0B0C0F]" />
        <div className="w-full h-4 rounded-md bg-[#38BDF8]/70 border border-[#0B0C0F]" />
        <div className="absolute -bottom-1 left-1.5 w-2.5 h-1.5 rounded-full bg-[#FEF08A]" />
        <div className="absolute -bottom-1 right-1.5 w-2.5 h-1.5 rounded-full bg-[#FEF08A]" />
      </div>
    );
  }
  return (
    <div className="w-[48px] h-20 rounded-2xl bg-gradient-to-b from-[#FDE047] via-[#FACC15] to-[#CA8A04] border-2 border-[#0B0C0F] shadow-[0_10px_14px_rgba(0,0,0,0.65)] flex flex-col justify-between items-center p-1.5 relative">
      <div className="px-1 rounded bg-black text-[7px] font-bold text-[#FDE047] tracking-widest">TAXI</div>
      <div className="w-full h-4 rounded-md bg-[#1F2937]/85 border border-[#0B0C0F]" />
      <div className="absolute -bottom-1 left-1.5 w-2.5 h-1.5 rounded-full bg-[#FEF08A]" />
      <div className="absolute -bottom-1 right-1.5 w-2.5 h-1.5 rounded-full bg-[#FEF08A]" />
    </div>
  );
}

function ChickenSprite({ hopping, crashed }: { hopping: boolean; crashed: boolean }) {
  return (
    <div
      className={`relative select-none transition-transform duration-200 ${
        crashed
          ? 'scale-110 rotate-90 opacity-60'
          : hopping
          ? '-translate-y-4 scale-110'
          : 'animate-[bounce_2.4s_ease-in-out_infinite]'
      }`}
    >
      <svg width="64" height="68" viewBox="0 0 64 68" className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]">
        {/* Feet */}
        <path d="M24 58 L20 65 M24 58 L24 66 M24 58 L28 65" stroke="#EA580C" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M40 58 L36 65 M40 58 L40 66 M40 58 L44 65" stroke="#EA580C" strokeWidth="3.5" strokeLinecap="round" />
        {/* Tail */}
        <path d="M12 42 C4 36 6 26 14 28 C10 20 18 16 22 25" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2.5" />
        {/* Body */}
        <ellipse cx="32" cy="40" rx="20" ry="19" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
        {/* Belly shade */}
        <ellipse cx="33" cy="46" rx="14" ry="10" fill="#F1F5F9" />
        {/* Wing */}
        <path d="M18 39 C16 49 28 53 31 44 C26 42 22 41 18 39 Z" fill="#E2E8F0" stroke="#1E293B" strokeWidth="2.2" />
        {/* Red Comb */}
        <path d="M25 22 C23 12 31 11 32 18 C34 8 43 10 40 20 C45 14 50 18 44 24 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2" />
        {/* Wattle */}
        <ellipse cx="46" cy="36" rx="4" ry="6" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.8" />
        {/* Beak */}
        <path d="M46 29 L59 33 L46 37 Z" fill="#F97316" stroke="#7C2D12" strokeWidth="2" strokeLinejoin="round" />
        {/* Eyes */}
        {crashed ? (
          <>
            <path d="M35 25 L41 31 M41 25 L35 31" stroke="#111827" strokeWidth="2.4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="38" cy="27" r="4.8" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
            <circle cx="39.5" cy="27" r="2.3" fill="#0F172A" />
            <circle cx="40.3" cy="26" r="0.9" fill="#FFFFFF" />
          </>
        )}
        {/* Cheek blush */}
        <ellipse cx="32" cy="33" rx="3.5" ry="2" fill="#FDA4AF" opacity="0.7" />
      </svg>
    </div>
  );
}

export function ChickenRoadGame({
  user,
  soundOn,
  onToggleSound,
  onBalanceUpdate,
  onBackHome,
}: ChickenRoadGameProps) {
  const [minBet, setMinBet] = useState(5);
  const [maxBet, setMaxBet] = useState(15000);
  const [ladders, setLadders] = useState(DEFAULT_LADDERS);
  const [difficulty, setDifficulty] = useState<ChickenRoadDifficulty>('easy');
  const [betInput, setBetInput] = useState('5');
  const [session, setSession] = useState<ChickenRoadSessionView | null>(null);
  const [history, setHistory] = useState<ChickenRoadHistoryEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [hopping, setHopping] = useState(false);
  const [crashedLane, setCrashedLane] = useState<number | null>(null);
  const [crashVehicle, setCrashVehicle] = useState<'truck' | 'blue_van' | 'red_car' | 'taxi'>('truck');
  const [banner, setBanner] = useState<{ kind: 'win' | 'loss' | 'err'; text: string } | null>(null);
  const [feedIdx, setFeedIdx] = useState(0);
  const [onlineCount, setOnlineCount] = useState(4778);
  const [adminOutcome, setAdminOutcome] = useState<ChickenRoadForcedOutcome>('auto');
  const [adminStep, setAdminStep] = useState('');
  const [adminMsg, setAdminMsg] = useState('');
  const [trafficCars, setTrafficCars] = useState<Array<{ lane: number; kind: 'truck' | 'blue_van' | 'red_car' | 'taxi'; id: number }>>([]);
  const roadScrollRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playTone = useCallback(
    (freq: number, dur = 0.12, type: OscillatorType = 'triangle', gainVal = 0.08) => {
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
        g.gain.setValueAtTime(gainVal, ctx.currentTime);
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

  useEffect(() => {
    return () => {
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    apiRequest<{
      minBet: number;
      maxBet: number;
      ladders: typeof DEFAULT_LADDERS;
      session: ChickenRoadSessionView | null;
      history: ChickenRoadHistoryEntry[];
    }>('/api/games/chicken-road/state')
      .then((res) => {
        setMinBet(res.minBet || 5);
        setMaxBet(res.maxBet || 15000);
        if (res.ladders) setLadders(res.ladders);
        if (res.session) {
          setSession(res.session);
          setDifficulty(res.session.difficulty);
          setBetInput(String(res.session.bet));
        }
        setHistory(res.history || []);
      })
      .catch(() => {});
  }, []);

  // Ambient live wins ticker & background cars driving through safe future lanes
  useEffect(() => {
    const feedTimer = window.setInterval(() => {
      setFeedIdx((i) => (i + 1) % LIVE_FEED_NAMES.length);
      setOnlineCount((c) => Math.max(2100, c + Math.floor(Math.random() * 19) - 9));
    }, 3200);
    let carId = 1;
    const carKinds: Array<'truck' | 'blue_van' | 'red_car' | 'taxi'> = ['truck', 'blue_van', 'red_car', 'taxi'];
    const trafficTimer = window.setInterval(() => {
      const activeStep = session?.currentStep ?? 0;
      const lane = activeStep + 1 + Math.floor(Math.random() * 4);
      const id = carId++;
      setTrafficCars((prev) => [
        ...prev.slice(-4),
        { lane, kind: carKinds[Math.floor(Math.random() * carKinds.length)], id },
      ]);
      window.setTimeout(() => {
        setTrafficCars((prev) => prev.filter((c) => c.id !== id));
      }, 2200);
    }, 1500);
    return () => {
      window.clearInterval(feedTimer);
      window.clearInterval(trafficTimer);
    };
  }, [session?.currentStep]);

  // Smooth scroll road to keep chicken visible
  useEffect(() => {
    const el = roadScrollRef.current;
    if (!el) return;
    const step = session?.currentStep ?? 0;
    const targetLeft = Math.max(0, (step - 1) * 112);
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
  }, [session?.currentStep]);

  const activeLadder = useMemo(() => ladders[difficulty] || DEFAULT_LADDERS.easy, [ladders, difficulty]);

  const flashBanner = (kind: 'win' | 'loss' | 'err', text: string) => {
    setBanner({ kind, text });
    window.setTimeout(() => setBanner((cur) => (cur?.text === text ? null : cur)), 3400);
  };

  const handleStart = async () => {
    if (busy || session) return;
    const bet = Math.max(minBet, Math.min(maxBet, Number(betInput) || minBet));
    setBetInput(String(bet));
    setBusy(true);
    setCrashedLane(null);
    setBanner(null);
    try {
      const res = await apiRequest<{ session: ChickenRoadSessionView; balance: number }>(
        '/api/games/chicken-road/start',
        { method: 'POST', body: JSON.stringify({ bet, difficulty }) }
      );
      setSession(res.session);
      onBalanceUpdate(res.balance);
      playTone(440, 0.08);
    } catch (e) {
      flashBanner('err', e instanceof Error ? e.message : 'Could not start.');
    } finally {
      setBusy(false);
    }
  };

  const handleStep = async () => {
    if (busy || !session) return;
    setBusy(true);
    setHopping(true);
    playTone(580, 0.09, 'sine');
    window.setTimeout(() => setHopping(false), 260);
    try {
      const res = await apiRequest<{
        crashed: boolean;
        finished?: boolean;
        crashStep?: number;
        vehicleType?: 'truck' | 'blue_van' | 'red_car' | 'taxi';
        multiplier?: number;
        winAmount?: number;
        session: ChickenRoadSessionView | null;
        balance: number;
        history?: ChickenRoadHistoryEntry[];
      }>('/api/games/chicken-road/step', { method: 'POST' });

      onBalanceUpdate(res.balance);
      if (res.crashed) {
        setCrashVehicle(res.vehicleType || 'truck');
        setCrashedLane(res.crashStep || session.currentStep + 1);
        setSession(null);
        if (res.history) setHistory(res.history);
        playTone(130, 0.35, 'sawtooth', 0.12);
        flashBanner('loss', `SPLASH! Hit at lane ${res.crashStep}!`);
      } else if (res.finished) {
        setSession(null);
        if (res.history) setHistory(res.history);
        playTone(880, 0.25, 'triangle', 0.12);
        flashBanner('win', `JACKPOT CROSSING! Won ${formatPKR(res.winAmount || 0)} (${res.multiplier}×)`);
      } else {
        setSession(res.session);
        playTone(660 + (res.session?.currentStep || 0) * 35, 0.1);
      }
    } catch (e) {
      flashBanner('err', e instanceof Error ? e.message : 'Step error.');
    } finally {
      setBusy(false);
    }
  };

  const handleCashout = async () => {
    if (busy || !session || session.currentStep <= 0) return;
    setBusy(true);
    try {
      const res = await apiRequest<{
        winAmount: number;
        multiplier: number;
        balance: number;
        history: ChickenRoadHistoryEntry[];
      }>('/api/games/chicken-road/cashout', { method: 'POST' });
      setSession(null);
      setHistory(res.history || []);
      onBalanceUpdate(res.balance);
      playTone(980, 0.22, 'triangle', 0.12);
      flashBanner('win', `CASHED OUT ${formatPKR(res.winAmount)} (${res.multiplier.toFixed(2)}×)!`);
    } catch (e) {
      flashBanner('err', e instanceof Error ? e.message : 'Cashout failed.');
    } finally {
      setBusy(false);
    }
  };

  const applyAdmin = async (outcome: ChickenRoadForcedOutcome, stepVal?: string) => {
    try {
      const parsedStep = stepVal !== undefined ? (stepVal === '' ? null : Number(stepVal)) : undefined;
      await apiRequest('/api/admin/game-control/chicken_road', {
        method: 'POST',
        body: JSON.stringify({
          forceNextOutcome: outcome,
          ...(parsedStep !== undefined ? { forceCrashStep: parsedStep } : {}),
        }),
      });
      setAdminOutcome(outcome);
      if (stepVal !== undefined) setAdminStep(stepVal);
      setAdminMsg(parsedStep ? `Crash @ lane ${parsedStep}` : `Set: ${outcome}`);
      window.setTimeout(() => setAdminMsg(''), 2400);
    } catch {
      setAdminMsg('Failed');
    }
  };

  const currentStep = session?.currentStep ?? 0;
  const displayMults = session?.multipliers || activeLadder.multipliers;
  const feedWinAmt = [2200, 80.64, 340, 1150, 560, 4200, 195][feedIdx];

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-[#2F3338] text-white flex flex-col">
      {/* Top Game Header matching CHICKEN ROAD */}
      <div className="bg-[#23262A] border-b border-black/40 px-3 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="h-8 px-2.5 rounded-lg bg-[#34383E] hover:bg-[#41464E] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Home</span>
        </button>

        <div className="flex items-center gap-1 font-display font-black italic text-lg sm:text-xl tracking-tight select-none">
          <span className="text-white drop-shadow">CHICKEN</span>
          <span className="px-1.5 py-0.5 rounded bg-[#E11D48] text-white text-sm sm:text-base not-italic border border-[#FECDD3]/40 leading-none">
            ROAD
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="h-8 px-2.5 rounded-lg bg-[#181A1D] border border-white/10 font-mono text-xs font-bold text-[#F5B942] inline-flex items-center gap-1 tabular-nums">
            <Wallet className="w-3.5 h-3.5" />
            <span>Rs {user.balance.toFixed(0)}</span>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            className="w-8 h-8 rounded-lg bg-[#34383E] flex items-center justify-center text-neutral-200 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-[#4ADE80]" /> : <VolumeX className="w-4 h-4 text-neutral-500" />}
          </button>
        </div>
      </div>

      {/* Live Wins Ticker matching video */}
      <div className="bg-[#383D43] px-3 py-1.5 border-b border-black/30 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-neutral-300 font-semibold shrink-0">Live wins:</span>
          <span className="w-4 h-4 rounded-full bg-rose-500 inline-flex items-center justify-center text-[9px] font-bold shrink-0">
            {LIVE_FEED_NAMES[feedIdx][0].toUpperCase()}
          </span>
          <span className="text-white font-semibold truncate">{LIVE_FEED_NAMES[feedIdx]}</span>
          <span className="text-[#4ADE80] font-mono font-bold tabular-nums shrink-0">
            +Rs {feedWinAmt.toFixed(2)}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 font-mono text-neutral-300">
          <span className="w-2 h-2 rounded-full bg-[#4ADE80] animate-pulse" />
          <span>Online: {onlineCount}</span>
        </div>
      </div>

      {/* Banner Notification */}
      {banner && (
        <div
          className={`mx-3 mt-2 rounded-xl px-3.5 py-2 text-xs font-bold text-center border ${
            banner.kind === 'win'
              ? 'bg-[#12331E] border-[#22C55E] text-[#86EFAC]'
              : 'bg-[#3B1319] border-[#EF4444] text-rose-200'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Main Road Crossing Arena */}
      <div className="relative flex-1 min-h-[340px] max-h-[460px] flex overflow-hidden bg-[#52565B]">
        <div
          ref={roadScrollRef}
          className="flex-1 overflow-x-auto flex items-stretch relative scroll-smooth [scrollbar-width:thin]"
        >
          {/* Sidewalk Start Zone (Step 0) */}
          <div className="relative w-[136px] shrink-0 bg-[#9CA3AF] border-r-8 border-[#CBD5E1] flex flex-col justify-between">
            {/* Tile pattern */}
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #4B5563 1px, transparent 1px), linear-gradient(to bottom, #4B5563 1px, transparent 1px)',
                backgroundSize: '34px 34px',
              }}
            />
            {/* Top green hedge */}
            <div className="relative z-10 h-16 bg-gradient-to-b from-[#4D7C0F] via-[#65A30D] to-[#3F6212] border-b-4 border-[#365314] shadow-md rounded-br-2xl" />
            {/* Streetlamp */}
            <div className="absolute top-12 left-8 z-20 pointer-events-none">
              <div className="w-3 h-24 bg-[#6B7280] border border-[#374151] rounded-t" />
              <div className="w-20 h-3 bg-[#9CA3AF] border border-[#374151] -mt-24 rounded-r-full relative">
                <div className="absolute right-0 -bottom-2 w-7 h-4 rounded-b-lg bg-[#FEF08A] shadow-[0_0_28px_12px_rgba(254,240,138,0.45)]" />
              </div>
            </div>
            {/* Chicken at Start */}
            <div className="relative z-20 flex-1 flex items-center justify-center pl-4">
              {currentStep === 0 && crashedLane === null && (
                <ChickenSprite hopping={hopping} crashed={false} />
              )}
            </div>
            {/* Bottom green hedge */}
            <div className="relative z-10 h-14 bg-gradient-to-t from-[#4D7C0F] via-[#65A30D] to-[#3F6212] border-t-4 border-[#365314] rounded-tr-2xl" />
          </div>

          {/* Road Lanes with Manhole Covers */}
          {displayMults.map((mult, idx) => {
            const laneNum = idx + 1;
            const isCleared = currentStep > laneNum || (session && currentStep === laneNum);
            const isHere = currentStep === laneNum && crashedLane === null;
            const isNext = Boolean(session && currentStep + 1 === laneNum);
            const isCrashHere = crashedLane === laneNum;
            const passingCar = trafficCars.find((c) => c.lane === laneNum);

            return (
              <div
                key={laneNum}
                onClick={() => {
                  if (isNext && !busy) handleStep();
                }}
                className={`relative w-[112px] shrink-0 bg-[#52565B] border-r-2 border-dashed border-white/55 flex flex-col items-center justify-center transition-colors ${
                  isNext ? 'cursor-pointer hover:bg-[#5E6369]' : ''
                }`}
              >
                {/* Passing cartoon car animation */}
                {passingCar && !isCrashHere && (
                  <div className="absolute left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-[slideDown_2.1s_linear_forwards]">
                    <CartoonVehicle kind={passingCar.kind} />
                  </div>
                )}

                {/* Crash vehicle pinned on crash lane */}
                {isCrashHere && (
                  <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-[68%] z-30 pointer-events-none">
                    <CartoonVehicle kind={crashVehicle} />
                  </div>
                )}

                {/* Lane Step Label */}
                <span className="absolute top-3 text-[10px] font-mono font-bold text-white/40">
                  LANE {laneNum}
                </span>

                {/* Manhole Cover Multiplier */}
                <button
                  type="button"
                  disabled={!isNext || busy}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isNext) handleStep();
                  }}
                  className={`relative z-20 w-[86px] h-[86px] rounded-full flex items-center justify-center border-4 transition-all ${
                    isCleared
                      ? 'bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#B45309] border-[#FEF9C3] shadow-[0_0_24px_rgba(245,158,11,0.75)]'
                      : isNext
                      ? 'bg-gradient-to-b from-[#9CA3AF] to-[#6B7280] border-[#FACC15] shadow-[0_0_18px_rgba(250,204,21,0.7)] scale-105 cursor-pointer'
                      : isCrashHere
                      ? 'bg-gradient-to-b from-[#DC2626] to-[#7F1D1D] border-[#FCA5A5]'
                      : 'bg-gradient-to-b from-[#8A8F96] to-[#636870] border-[#3F4349]'
                  }`}
                >
                  {/* Manhole metal ribs */}
                  <div className="absolute inset-2 rounded-full border border-black/30 opacity-60 pointer-events-none" />
                  <span
                    className={`font-mono text-sm font-black drop-shadow tabular-nums ${
                      isCleared ? 'text-[#422006]' : 'text-white'
                    }`}
                  >
                    {mult.toFixed(2)}x
                  </span>
                </button>

                {/* Chicken Sprite on Current Safe Lane or Crashed */}
                {isHere && (
                  <div className="absolute z-30 -translate-y-7 pointer-events-none">
                    <ChickenSprite hopping={hopping} crashed={false} />
                  </div>
                )}
                {isCrashHere && (
                  <div className="absolute z-30 translate-y-2 pointer-events-none">
                    <ChickenSprite hopping={false} crashed={true} />
                  </div>
                )}
              </div>
            );
          })}

          {/* Golden Finish Sidewalk */}
          <div className="w-[120px] shrink-0 bg-gradient-to-b from-[#FDE68A] via-[#F59E0B] to-[#B45309] border-l-8 border-white flex flex-col items-center justify-center p-2 text-center">
            <div className="font-display font-black text-base text-[#422006]">FINISH</div>
            <div className="font-mono text-[11px] font-bold text-[#78350F]">
              {displayMults[displayMults.length - 1]?.toFixed(0)}× MAX
            </div>
          </div>
        </div>
      </div>

      {/* Keyframe helper injected safely via Tailwind arbitrary/global class isn't needed; use inline <style> tag */}
      <style>{`@keyframes slideDown { 0% { top: -120px; } 100% { top: 440px; } }`}</style>

      {/* Admin Quick Control Bar */}
      {user.role === 'admin' && (
        <div className="bg-[#18191D] border-t border-amber-500/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-amber-400 font-bold">
            <Shield className="w-3.5 h-3.5" />
            <span>Admin Control</span>
            {adminMsg && <span className="text-[#4ADE80] font-normal">· {adminMsg}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'safe_next', label: 'Safe Next' },
                { id: 'crash_next', label: 'Crash Next' },
                { id: 'win_run', label: 'Win Run' },
              ] as Array<{ id: ChickenRoadForcedOutcome; label: string }>
            ).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => applyAdmin(o.id)}
                className={`h-7 px-2 rounded-md font-bold cursor-pointer border ${
                  adminOutcome === o.id
                    ? 'bg-amber-400 border-amber-300 text-black'
                    : 'bg-[#26272B] border-[#3A3C42] text-neutral-200'
                }`}
              >
                {o.label}
              </button>
            ))}
            <input
              type="number"
              min="1"
              max="16"
              placeholder="Step"
              value={adminStep}
              onChange={(e) => setAdminStep(e.target.value)}
              className="w-14 h-7 px-1.5 rounded bg-[#0E0F12] border border-[#3A3C42] font-mono text-white"
            />
            <button
              type="button"
              onClick={() => applyAdmin('auto', adminStep)}
              className="h-7 px-2 rounded bg-rose-600 text-white font-bold cursor-pointer"
            >
              Set Crash
            </button>
          </div>
        </div>
      )}

      {/* Bottom Dark Control Deck matching video */}
      <div className="bg-[#31353B] border-t border-black/40 p-3 sm:p-4">
        <div className="max-w-xl mx-auto space-y-2.5">
          {/* Bet Input Row */}
          <div className="flex items-center gap-1.5 bg-[#23262A] rounded-xl p-1.5 border border-white/10">
            <button
              type="button"
              disabled={Boolean(session)}
              onClick={() => setBetInput(String(minBet))}
              className="h-9 px-3 rounded-lg bg-[#3A3F47] hover:bg-[#494F59] text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              MIN
            </button>
            <input
              type="number"
              disabled={Boolean(session)}
              min={minBet}
              max={maxBet}
              value={betInput}
              onChange={(e) => setBetInput(e.target.value)}
              className="flex-1 h-9 bg-transparent text-center font-mono text-base font-black text-white focus:outline-none disabled:opacity-70"
            />
            <button
              type="button"
              disabled={Boolean(session)}
              onClick={() => setBetInput(String(Math.min(maxBet, Math.floor(user.balance) || maxBet)))}
              className="h-9 px-3 rounded-lg bg-[#3A3F47] hover:bg-[#494F59] text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              MAX
            </button>
          </div>

          {/* Quick Chips */}
          <div className="grid grid-cols-4 gap-2">
            {QUICK_BETS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={Boolean(session)}
                onClick={() => setBetInput(String(amt))}
                className={`h-9 rounded-lg font-mono text-xs font-bold cursor-pointer border transition-colors disabled:opacity-50 ${
                  Number(betInput) === amt
                    ? 'bg-[#F5B942] text-black border-[#FEF08A]'
                    : 'bg-[#454A52] hover:bg-[#525862] text-white border-white/10'
                }`}
              >
                {amt} <span className="opacity-70">Rs</span>
              </button>
            ))}
          </div>

          {/* Difficulty + Primary Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-2">
            <select
              disabled={Boolean(session)}
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as ChickenRoadDifficulty)}
              className="h-12 px-3 rounded-xl bg-[#454A52] border border-white/10 text-sm font-bold text-white focus:outline-none disabled:opacity-60"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
              <option value="hardcore">Hardcore</option>
            </select>

            {!session ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleStart}
                className="h-12 rounded-xl bg-gradient-to-b from-[#22C55E] to-[#15803D] hover:brightness-110 active:scale-[0.99] text-white font-display font-black text-base tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_18px_rgba(22,163,74,0.45)] disabled:opacity-60"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>PLAY</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy || session.currentStep <= 0}
                  onClick={handleCashout}
                  className="h-12 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#D97706] hover:brightness-110 text-[#1F1302] font-display font-black text-xs sm:text-sm cursor-pointer disabled:opacity-45"
                >
                  CASH OUT
                  {session.currentStep > 0 && (
                    <span className="block font-mono text-[11px] leading-none">
                      Rs {session.potentialWin.toFixed(2)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleStep}
                  className="h-12 rounded-xl bg-gradient-to-b from-[#22C55E] to-[#15803D] hover:brightness-110 text-white font-display font-black text-base inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Footprints className="w-4 h-4" />
                  <span>GO</span>
                </button>
              </div>
            )}
          </div>

          {/* Recent Runs Strip */}
          {history.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-1 [scrollbar-width:none]">
              {history.slice(0, 10).map((h, i) => (
                <span
                  key={i}
                  className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold whitespace-nowrap shrink-0 border ${
                    h.crashed
                      ? 'bg-[#3B1319] border-rose-500/40 text-rose-300'
                      : 'bg-[#12331E] border-[#22C55E]/40 text-[#86EFAC]'
                  }`}
                >
                  {h.crashed ? 'CRASH' : `${h.multiplier.toFixed(2)}×`}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
