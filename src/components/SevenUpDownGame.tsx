import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  History,
  RotateCcw,
  Shield,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import upDownBgImg from '../assets/images/updown_bg_1797992557713.jpg';
import { apiRequest } from '../lib/api';
import {
  PublicUser,
  UpDownForcedOutcome,
  UpDownHistoryEntry,
  UpDownRollResponse,
} from '../types';

interface SevenUpDownGameProps {
  user: PublicUser;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceUpdate: (newBalance: number) => void;
  onBackHome: () => void;
}

const CHIP_VALUES = [5, 10, 50, 100, 500, 1000, 5000];
const EXACT_PAYOUTS: Array<{ sum: number; odds: string }> = [
  { sum: 2, odds: '1:26' },
  { sum: 3, odds: '1:12' },
  { sum: 4, odds: '1:8' },
  { sum: 5, odds: '1:6' },
  { sum: 6, odds: '1:5' },
  { sum: 7, odds: '1:4' },
  { sum: 8, odds: '1:5' },
  { sum: 9, odds: '1:6' },
  { sum: 10, odds: '1:8' },
  { sum: 11, odds: '1:12' },
  { sum: 12, odds: '1:26' },
];

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[26, 26], [74, 74]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[26, 26], [74, 26], [26, 74], [74, 74]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[26, 24], [74, 24], [26, 50], [74, 50], [26, 76], [74, 76]],
};

function formatMoney(v: number): string {
  return v.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function chipStyle(amount: number): string {
  if (amount >= 1000) return 'bg-gradient-to-b from-amber-300 to-amber-600 text-[#291002] border-white';
  if (amount >= 500) return 'bg-gradient-to-b from-purple-400 to-purple-800 text-white border-purple-200';
  if (amount >= 100) return 'bg-gradient-to-b from-neutral-100 to-neutral-400 text-[#111214] border-white';
  if (amount >= 50) return 'bg-gradient-to-b from-sky-400 to-blue-700 text-white border-sky-200';
  if (amount >= 10) return 'bg-gradient-to-b from-rose-400 to-red-700 text-white border-rose-200';
  return 'bg-gradient-to-b from-emerald-400 to-emerald-700 text-white border-emerald-200';
}

function DieFace({ value, size = 'lg', rolling = false, tilt = 0 }: { value: number; size?: 'sm' | 'lg'; rolling?: boolean; tilt?: number }) {
  const pips = PIP_POSITIONS[value] || PIP_POSITIONS[1];
  const isRed = value === 1 || value === 4;
  if (size === 'sm') {
    return (
      <svg viewBox="0 0 100 100" className="w-4 h-4 rounded-[3px] bg-white border border-black/30 shadow-sm shrink-0">
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="10.5" fill={isRed ? '#DC2626' : '#18181B'} />
        ))}
      </svg>
    );
  }
  return (
    <div
      className={`w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-xl transition-transform duration-150 ${
        rolling ? 'animate-bounce' : ''
      }`}
      style={{
        transform: `rotate(${tilt}deg) ${rolling ? 'translateY(-14px) scale(1.06)' : 'translateY(0)'}`,
        boxShadow:
          '0 10px 18px rgba(0,0,0,0.65), inset 0 2px 4px rgba(255,255,255,0.95), inset 0 -5px 8px rgba(148,163,184,0.65)',
        background: 'linear-gradient(145deg, #FFFFFF 0%, #F4F1EA 62%, #D7CFC0 100%)',
      }}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="10.5" fill={isRed ? '#DC2626' : '#18181B'} />
            <circle cx={cx - 2.5} cy={cy - 2.5} r="2.2" fill="rgba(255,255,255,0.35)" />
          </g>
        ))}
      </svg>
    </div>
  );
}

function createDiceAudio() {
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
  const blip = (freq: number, dur: number, type: OscillatorType, gainAmt: number, endFreq?: number) => {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(gainAmt, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  };
  return {
    chip: () => blip(920, 0.045, 'triangle', 0.06, 540),
    rattle: () => {
      blip(320 + Math.random() * 260, 0.04, 'square', 0.035, 190);
      setTimeout(() => blip(420 + Math.random() * 220, 0.035, 'triangle', 0.04, 210), 40);
    },
    settle: () => blip(240, 0.11, 'triangle', 0.08, 120),
    win: () => {
      [523, 659, 784, 1046].forEach((f, idx) => {
        setTimeout(() => blip(f, 0.2, 'triangle', 0.085, f * 1.02), idx * 75);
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

export function SevenUpDownGame({
  user,
  soundOn,
  onToggleSound,
  onBalanceUpdate,
  onBackHome,
}: SevenUpDownGameProps) {
  const [minBet, setMinBet] = useState(5);
  const [maxBet, setMaxBet] = useState(15000);
  const [enabled, setEnabled] = useState(true);
  const [history, setHistory] = useState<UpDownHistoryEntry[]>([]);
  const [stats, setStats] = useState({ downPct: 45, sevenPct: 12, upPct: 43, totalCount: 0 });

  const [die1, setDie1] = useState(4);
  const [die2, setDie2] = useState(3);
  const [lastSum, setLastSum] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);

  const [selectedChip, setSelectedChip] = useState(50);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [betStack, setBetStack] = useState<Array<{ key: string; amt: number }>>([]);
  const [lastBets, setLastBets] = useState<Record<string, number>>({});
  const [winningKeys, setWinningKeys] = useState<Set<string>>(new Set());
  const [winDisplay, setWinDisplay] = useState(0);

  const [showRoadmap, setShowRoadmap] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [adminOutcome, setAdminOutcome] = useState<UpDownForcedOutcome>('auto');
  const [adminSum, setAdminSum] = useState('');
  const [adminSaving, setAdminSaving] = useState(false);

  const audioRef = useRef<ReturnType<typeof createDiceAudio> | null>(null);
  const soundOnRef = useRef(soundOn);
  const mountedRef = useRef(true);
  soundOnRef.current = soundOn;

  useEffect(() => {
    mountedRef.current = true;
    audioRef.current = createDiceAudio();
    return () => {
      mountedRef.current = false;
      audioRef.current?.close();
      audioRef.current = null;
    };
  }, []);

  const loadState = useCallback(async () => {
    try {
      const res = await apiRequest<{
        enabled: boolean;
        minBet: number;
        maxBet: number;
        history: UpDownHistoryEntry[];
        stats: { downPct: number; sevenPct: number; upPct: number; totalCount: number };
      }>('/api/games/up-down/state');
      if (!mountedRef.current) return;
      setEnabled(res.enabled);
      setMinBet(res.minBet);
      setMaxBet(res.maxBet);
      setHistory(res.history || []);
      if (res.stats) setStats(res.stats);
      if (res.history && res.history[0]) {
        setDie1(res.history[0].die1);
        setDie2(res.history[0].die2);
      }
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  const placeChip = (key: string) => {
    if (rolling || !enabled) return;
    setErrorMsg('');
    setWinningKeys(new Set());
    const next = (bets[key] || 0) + selectedChip;
    if (next > maxBet) {
      setErrorMsg(`Max Rs ${maxBet} per position.`);
      return;
    }
    if (totalBet + selectedChip > user.balance) {
      setErrorMsg('Balance kam hai! Deposit karein.');
      return;
    }
    if (soundOnRef.current) audioRef.current?.chip();
    setBets((prev) => ({ ...prev, [key]: next }));
    setBetStack((prev) => [...prev, { key, amt: selectedChip }]);
  };

  const handleUndo = () => {
    if (rolling || betStack.length === 0) return;
    const last = betStack[betStack.length - 1];
    setBetStack((prev) => prev.slice(0, -1));
    setBets((prev) => {
      const next = { ...prev };
      const rem = (next[last.key] || 0) - last.amt;
      if (rem <= 0) delete next[last.key];
      else next[last.key] = rem;
      return next;
    });
  };

  const handleClear = () => {
    if (rolling) return;
    setBets({});
    setBetStack([]);
    setErrorMsg('');
  };

  const handleDouble = () => {
    if (rolling || totalBet <= 0) return;
    if (totalBet * 2 > user.balance) {
      setErrorMsg('Balance double bet ke liye kam hai.');
      return;
    }
    const doubled: Record<string, number> = {};
    for (const [k, v] of Object.entries(bets)) {
      doubled[k] = Math.min(maxBet, v * 2);
    }
    setBets(doubled);
    if (soundOnRef.current) audioRef.current?.chip();
  };

  const handleRepeat = () => {
    if (rolling || Object.keys(lastBets).length === 0) return;
    const sum = Object.values(lastBets).reduce((a, b) => a + b, 0);
    if (sum > user.balance) {
      setErrorMsg('Balance repeat bet ke liye kam hai.');
      return;
    }
    setBets({ ...lastBets });
    setBetStack([]);
    if (soundOnRef.current) audioRef.current?.chip();
  };

  const handleRoll = async () => {
    if (rolling) return;
    if (!enabled) {
      setErrorMsg('7 Up 7 Down is temporarily disabled by Admin.');
      return;
    }
    if (totalBet <= 0) {
      setErrorMsg('Pehle board par kam az kam ek chip rakhein.');
      return;
    }
    if (totalBet > user.balance) {
      setErrorMsg('Balance kam hai! Deposit karein.');
      return;
    }

    setErrorMsg('');
    setWinningKeys(new Set());
    setWinDisplay(0);
    setLastSum(null);
    setLastBets({ ...bets });
    setRolling(true);

    const shakeTimer = window.setInterval(() => {
      if (!mountedRef.current) return;
      setDie1(1 + Math.floor(Math.random() * 6));
      setDie2(1 + Math.floor(Math.random() * 6));
      if (soundOnRef.current) audioRef.current?.rattle();
    }, 105);

    let res: UpDownRollResponse;
    try {
      res = await apiRequest<UpDownRollResponse>('/api/games/up-down/roll', {
        method: 'POST',
        body: JSON.stringify({ bets }),
      });
    } catch (err) {
      window.clearInterval(shakeTimer);
      setRolling(false);
      setErrorMsg(err instanceof Error ? err.message : 'Roll failed.');
      return;
    }

    window.setTimeout(() => {
      window.clearInterval(shakeTimer);
      if (!mountedRef.current) return;
      setDie1(res.die1);
      setDie2(res.die2);
      setLastSum(res.sum);
      setRolling(false);
      if (soundOnRef.current) audioRef.current?.settle();

      onBalanceUpdate(res.balance);
      setHistory(res.history);
      setStats(res.stats);
      setWinningKeys(new Set(res.winningKeys));
      setWinDisplay(res.winAmount);
      if (adminOutcome !== 'auto') setAdminOutcome('auto');
      if (adminSum !== '') setAdminSum('');

      if (res.winAmount > 0 && soundOnRef.current) audioRef.current?.win();

      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setBets({});
        setBetStack([]);
      }, 1100);
    }, 1350);
  };

  const handleAdminSet = async (outcome: UpDownForcedOutcome, sumVal: number | null) => {
    if (user.role !== 'admin') return;
    setAdminSaving(true);
    try {
      await apiRequest('/api/admin/game-control/up_down', {
        method: 'POST',
        body: JSON.stringify({
          forceNextOutcome: outcome,
          forceNextSum: sumVal,
        }),
      });
      setAdminOutcome(outcome);
      setAdminSum(sumVal !== null ? String(sumVal) : '');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Admin update failed.');
    } finally {
      setAdminSaving(false);
    }
  };

  const renderChip = (key: string) => {
    const amt = bets[key];
    if (!amt) return null;
    return (
      <span
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 min-w-[26px] h-6 px-1.5 rounded-full border-2 text-[9px] font-mono font-black flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.65)] ${chipStyle(
          amt
        )}`}
      >
        {amt >= 1000 ? `${amt / 1000}K` : amt}
      </span>
    );
  };

  return (
    <div className="relative min-h-[calc(100vh-3rem)] w-full overflow-hidden bg-[#06291B] text-white flex flex-col">
      <img
        src={upDownBgImg}
        alt=""
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20"
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_26%,rgba(245,185,66,0.16)_0%,rgba(6,44,30,0.88)_55%,rgba(12,6,4,0.98)_100%)]" />

      <div className="relative z-10 flex-1 flex flex-col max-w-xl w-full mx-auto px-2 sm:px-3 pt-2 pb-4 gap-2">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className="h-8 pl-1.5 pr-2.5 rounded-full bg-black/55 border border-[#F5B942]/40 text-xs font-semibold text-[#FEF08A] inline-flex items-center gap-0.5 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Home
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label="Toggle sound"
              className="w-8 h-8 rounded-full bg-black/55 border border-[#F5B942]/35 text-[#F5B942] flex items-center justify-center cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          <div className="font-display font-black text-sm sm:text-base text-[#FEF08A] tracking-tight truncate">
            7 UP 7 DOWN
          </div>

          <button
            type="button"
            onClick={() => setShowRoadmap(true)}
            className="h-8 px-2.5 rounded-lg bg-[#2B150B] border border-[#F5B942]/45 text-[11px] font-bold text-[#FDE047] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <History className="w-3.5 h-3.5" />
            Roadmap
          </button>
        </div>

        {/* Exact Video Top Stats + Mini Dice History Strip */}
        <div className="rounded-xl bg-[#2A150A]/90 border border-[#B45309]/60 p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono font-bold px-0.5">
            <span className="text-[#4ADE80]">2–6 {stats.downPct}%</span>
            <span className="text-[#F87171]">8–12 {stats.upPct}%</span>
            <span className="text-[#38BDF8]">7 {stats.sevenPct}%</span>
            <span className="text-[#FDE047]">
              {minBet}–{maxBet >= 1000 ? `${maxBet / 1000}K` : maxBet}
            </span>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {history.slice(0, 12).map((h, i) => (
              <div
                key={`${h.createdAt}-${i}`}
                className="flex flex-col items-center gap-0.5 bg-black/50 rounded-md p-1 border border-white/10 shrink-0"
              >
                <span
                  className={`w-full text-center rounded text-[10px] font-mono font-black leading-tight px-1 ${
                    h.zone === 'down'
                      ? 'bg-emerald-700 text-white'
                      : h.zone === 'seven'
                      ? 'bg-sky-600 text-white'
                      : 'bg-red-700 text-white'
                  }`}
                >
                  {h.sum}
                </span>
                <div className="flex flex-col gap-0.5">
                  <DieFace value={h.die1} size="sm" />
                  <DieFace value={h.die2} size="sm" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Center Glossy Glass Dice Dome matching Video 2 */}
        <div className="relative mx-auto w-full max-w-sm h-44 sm:h-48 flex items-end justify-center pt-2">
          {/* Dome Glass Bubble */}
          <div className="relative w-64 sm:w-72 h-36 sm:h-40 rounded-t-[140px] border-2 border-white/45 bg-[radial-gradient(ellipse_at_35%_22%,rgba(255,255,255,0.28)_0%,rgba(255,255,255,0.08)_38%,rgba(10,30,22,0.45)_100%)] shadow-[inset_0_0_26px_rgba(255,255,255,0.18),0_10px_30px_rgba(0,0,0,0.65)] flex items-end justify-center pb-6 gap-4 overflow-hidden">
            {/* Specular highlight curve */}
            <div className="pointer-events-none absolute top-4 left-7 w-16 h-8 rounded-full bg-white/25 rotate-[-24deg] blur-[2px]" />
            <div className="pointer-events-none absolute top-8 right-6 w-8 h-3 rounded-full bg-white/15 rotate-[28deg] blur-[1px]" />

            <DieFace value={die1} rolling={rolling} tilt={rolling ? -18 : -8} />
            <DieFace value={die2} rolling={rolling} tilt={rolling ? 22 : 12} />

            {/* Result Badge Overlay when settled */}
            {lastSum !== null && !rolling && (
              <div
                className={`absolute top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full font-display font-black text-xs tracking-wide border-2 shadow-lg ${
                  lastSum <= 6
                    ? 'bg-emerald-600 border-[#86EFAC] text-white'
                    : lastSum === 7
                    ? 'bg-sky-600 border-[#7DD3FC] text-white'
                    : 'bg-red-600 border-[#FCA5A5] text-white'
                }`}
              >
                {lastSum} · {lastSum <= 6 ? 'DOWN' : lastSum === 7 ? 'SEVEN' : 'UP'}
              </div>
            )}
          </div>

          {/* Brushed Metallic & Gold Ring Base */}
          <div className="absolute bottom-0 w-72 sm:w-80 h-6 rounded-full bg-gradient-to-b from-[#2A332E] via-[#111513] to-[#050706] border-2 border-[#D4AF37] shadow-[0_6px_18px_rgba(0,0,0,0.85)]" />
        </div>

        {errorMsg && (
          <div className="rounded-lg bg-rose-950/90 border border-rose-500/50 px-3 py-1.5 text-center text-xs font-semibold text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Betting Board: Top 3 Big Zones (2-6 DOWN, 7, 8-12 UP) */}
        <div className="grid grid-cols-[1.2fr_0.9fr_1.2fr] gap-1.5">
          {/* 2–6 DOWN */}
          <button
            type="button"
            onClick={() => placeChip('down')}
            className={`relative h-24 sm:h-28 rounded-xl border-2 bg-gradient-to-b from-[#14532D] to-[#052E16] hover:brightness-110 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
              winningKeys.has('down')
                ? 'border-[#FDE047] ring-2 ring-[#FDE047] brightness-125'
                : 'border-[#4ADE80]/60'
            }`}
          >
            <span className="font-display font-black text-2xl sm:text-3xl text-[#4ADE80] leading-none">
              2–6
            </span>
            <span className="font-mono text-[11px] font-bold text-white/90">1:1</span>
            <span className="font-display font-black text-xs sm:text-sm tracking-widest text-[#86EFAC]">
              DOWN
            </span>
            {renderChip('down')}
          </button>

          {/* 7 */}
          <button
            type="button"
            onClick={() => placeChip('seven')}
            className={`relative h-24 sm:h-28 rounded-xl border-2 bg-gradient-to-b from-[#075985] to-[#082F49] hover:brightness-110 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
              winningKeys.has('seven')
                ? 'border-[#FDE047] ring-2 ring-[#FDE047] brightness-125'
                : 'border-[#38BDF8]/65'
            }`}
          >
            <span className="font-display font-black text-4xl text-[#7DD3FC] leading-none">
              7
            </span>
            <span className="font-mono text-[11px] font-bold text-white">1:4</span>
            {renderChip('seven')}
          </button>

          {/* 8–12 UP */}
          <button
            type="button"
            onClick={() => placeChip('up')}
            className={`relative h-24 sm:h-28 rounded-xl border-2 bg-gradient-to-b from-[#991B1B] to-[#450A0A] hover:brightness-110 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
              winningKeys.has('up')
                ? 'border-[#FDE047] ring-2 ring-[#FDE047] brightness-125'
                : 'border-[#F87171]/65'
            }`}
          >
            <span className="font-display font-black text-2xl sm:text-3xl text-[#FCA5A5] leading-none">
              8–12
            </span>
            <span className="font-mono text-[11px] font-bold text-white/90">1:1</span>
            <span className="font-display font-black text-xs sm:text-sm tracking-widest text-[#FECACA]">
              UP
            </span>
            {renderChip('up')}
          </button>
        </div>

        {/* Exact Sum Betting Grid (2 through 12 matching Video 2) */}
        <div className="grid grid-cols-6 gap-1">
          {EXACT_PAYOUTS.map(({ sum, odds }) => {
            const k = `exact:${sum}`;
            const won = winningKeys.has(k);
            const isLow = sum <= 6;
            const isSeven = sum === 7;
            return (
              <button
                key={sum}
                type="button"
                onClick={() => placeChip(k)}
                className={`relative h-12 rounded-lg border flex flex-col items-center justify-center cursor-pointer transition-all ${
                  isSeven
                    ? 'bg-[#0C4A6E]/80 border-[#38BDF8]/50'
                    : isLow
                    ? 'bg-[#0D4A2E]/80 border-[#4ADE80]/40'
                    : 'bg-[#6E171B]/80 border-[#F87171]/40'
                } ${won ? 'ring-2 ring-[#FDE047] brightness-135' : 'hover:brightness-115'} ${
                  sum === 12 ? 'col-span-2' : ''
                }`}
              >
                <span className="font-display font-black text-sm text-white leading-none">{sum}</span>
                <span className="font-mono text-[9px] text-neutral-200 mt-0.5 leading-none">{odds}</span>
                {renderChip(k)}
              </button>
            );
          })}
        </div>

        {/* Status Bar */}
        <div className="flex items-center justify-between px-2 text-xs">
          <span className="text-neutral-200">
            Bet: <strong className="font-mono text-[#FEF08A] tabular-nums">Rs {formatMoney(totalBet)}</strong>
          </span>
          <span className="text-[#4ADE80] font-bold font-mono tabular-nums">
            WIN: Rs {formatMoney(winDisplay)}
          </span>
          <span className="text-neutral-300 font-mono tabular-nums">
            Rs {formatMoney(user.balance)}
          </span>
        </div>

        {/* Chip Selector */}
        <div className="flex items-center justify-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CHIP_VALUES.filter((c) => c >= minBet && c <= maxBet).map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setSelectedChip(val)}
              className={`w-10 h-10 rounded-full border-2 font-mono text-[10px] font-black shrink-0 cursor-pointer transition-transform ${chipStyle(
                val
              )} ${selectedChip === val ? 'scale-110 ring-2 ring-[#FEF08A] shadow-lg' : 'opacity-75 hover:opacity-100'}`}
            >
              {val >= 1000 ? `${val / 1000}K` : val}
            </button>
          ))}
        </div>

        {/* Action Strip */}
        <div className="grid grid-cols-5 gap-1.5">
          <button
            type="button"
            disabled={rolling || Object.keys(lastBets).length === 0}
            onClick={handleRepeat}
            className="h-10 rounded-xl bg-[#0D3828] border border-white/15 disabled:opacity-40 text-[10px] font-bold text-neutral-100 flex flex-col items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Again
          </button>
          <button
            type="button"
            disabled={rolling || totalBet === 0}
            onClick={handleDouble}
            className="h-10 rounded-xl bg-[#0D3828] border border-white/15 disabled:opacity-40 text-xs font-black text-[#FEF08A] cursor-pointer"
          >
            ×2
          </button>
          <button
            type="button"
            disabled={rolling || totalBet === 0}
            onClick={handleRoll}
            className="h-10 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] border border-[#FEF08A] disabled:opacity-45 font-display font-black text-sm text-[#291002] shadow-[0_0_16px_rgba(245,158,11,0.45)] cursor-pointer"
          >
            {rolling ? '...' : 'ROLL'}
          </button>
          <button
            type="button"
            disabled={rolling || betStack.length === 0}
            onClick={handleUndo}
            className="h-10 rounded-xl bg-[#0D3828] border border-white/15 disabled:opacity-40 text-[10px] font-bold text-neutral-100 flex flex-col items-center justify-center cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            disabled={rolling || totalBet === 0}
            onClick={handleClear}
            className="h-10 rounded-xl bg-[#3A1419] border border-rose-500/35 disabled:opacity-40 text-[10px] font-bold text-rose-200 flex flex-col items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>

        {/* ADMIN ONLY QUICK CONTROL BAR */}
        {user.role === 'admin' && (
          <div className="rounded-xl bg-[#1A1307]/95 border border-[#F5B942]/50 px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#F5B942] inline-flex items-center gap-1">
                <Shield className="w-3.5 h-3.5" />
                Admin Next Roll:
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'house_win', label: 'House Win' },
                    { id: 'down', label: '2–6 DOWN' },
                    { id: 'seven', label: '7' },
                    { id: 'up', label: '8–12 UP' },
                  ] as Array<{ id: UpDownForcedOutcome; label: string }>
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    disabled={adminSaving}
                    onClick={() => handleAdminSet(o.id, null)}
                    className={`h-6 px-2 rounded text-[10px] font-bold border cursor-pointer ${
                      adminOutcome === o.id && !adminSum
                        ? 'bg-[#F5B942] border-[#FEF08A] text-black'
                        : 'bg-black/50 border-[#F5B942]/25 text-neutral-200'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-neutral-300">Exact Sum (2–12):</span>
              <input
                type="number"
                min={2}
                max={12}
                value={adminSum}
                onChange={(e) => setAdminSum(e.target.value)}
                placeholder="Auto"
                className="w-16 h-6 px-2 rounded bg-black/60 border border-[#F5B942]/35 font-mono text-white"
              />
              <button
                type="button"
                disabled={adminSaving || adminSum === ''}
                onClick={() => handleAdminSet('auto', Math.max(2, Math.min(12, Math.floor(Number(adminSum)))))}
                className="h-6 px-2.5 rounded bg-[#F5B942] text-black text-[10px] font-bold cursor-pointer disabled:opacity-40"
              >
                Set Sum
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Roadmap Modal */}
      {showRoadmap && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#10261D] border border-[#F5B942]/45 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="font-display font-bold text-sm text-[#FEF08A]">7 Up 7 Down Roadmap</h3>
              <button
                type="button"
                onClick={() => setShowRoadmap(false)}
                className="text-neutral-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono font-bold">
              <div className="rounded-lg bg-emerald-950 border border-emerald-500/40 py-1.5 text-[#4ADE80]">
                2–6: {stats.downPct}%
              </div>
              <div className="rounded-lg bg-sky-950 border border-sky-500/40 py-1.5 text-[#38BDF8]">
                7: {stats.sevenPct}%
              </div>
              <div className="rounded-lg bg-red-950 border border-red-500/40 py-1.5 text-[#F87171]">
                8–12: {stats.upPct}%
              </div>
            </div>
            <div className="grid grid-cols-6 gap-1.5 max-h-56 overflow-y-auto">
              {history.map((h, i) => (
                <div
                  key={`${h.createdAt}-${i}`}
                  className="flex flex-col items-center gap-0.5 rounded bg-black/45 p-1 border border-white/10"
                >
                  <span
                    className={`w-full text-center rounded text-[10px] font-mono font-black ${
                      h.zone === 'down'
                        ? 'bg-emerald-700 text-white'
                        : h.zone === 'seven'
                        ? 'bg-sky-600 text-white'
                        : 'bg-red-700 text-white'
                    }`}
                  >
                    {h.sum}
                  </span>
                  <span className="text-[9px] font-mono text-neutral-300">
                    {h.die1}+{h.die2}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
