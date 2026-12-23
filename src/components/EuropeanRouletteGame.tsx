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
import rouletteBgImg from '../assets/images/roulette_bg_1797992556445.jpg';
import { apiRequest } from '../lib/api';
import {
  PublicUser,
  RouletteForcedOutcome,
  RouletteHistoryEntry,
  RouletteSpinResponse,
} from '../types';

interface EuropeanRouletteGameProps {
  user: PublicUser;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceUpdate: (newBalance: number) => void;
  onBackHome: () => void;
}

// Exact European single-zero wheel order (clockwise)
const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];
const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const CHIP_VALUES = [5, 10, 50, 100, 500, 1000, 5000];

function numColor(n: number): 'red' | 'black' | 'green' {
  if (n === 0) return 'green';
  return RED_NUMBERS.has(n) ? 'red' : 'black';
}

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

function createRouletteAudio() {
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
    chip: () => blip(950, 0.045, 'triangle', 0.06, 520),
    ballTick: () => blip(1200, 0.028, 'square', 0.025, 620),
    landed: () => blip(360, 0.14, 'triangle', 0.09, 180),
    win: () => {
      [523, 659, 784, 1046].forEach((f, idx) => {
        setTimeout(() => blip(f, 0.2, 'triangle', 0.085, f * 1.02), idx * 80);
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

function RouletteWheelOverlay({
  open,
  spinning,
  wheelAngle,
  ballAngle,
  landedNumber,
}: {
  open: boolean;
  spinning: boolean;
  wheelAngle: number;
  ballAngle: number;
  landedNumber: number | null;
}) {
  if (!open) return null;

  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const slice = 360 / 37;
  const outerR = 132;
  const innerR = 82;

  const landedIdx = landedNumber !== null ? WHEEL_ORDER.indexOf(landedNumber) : -1;
  const prevNum = landedIdx >= 0 ? WHEEL_ORDER[(landedIdx - 1 + 37) % 37] : null;
  const nextNum = landedIdx >= 0 ? WHEEL_ORDER[(landedIdx + 1) % 37] : null;

  return (
    <div className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center p-4">
      {/* Neighboring Result Card matching video (e.g. 30 | 8 | 23) */}
      {landedNumber !== null && !spinning && (
        <div className="mb-3 flex items-stretch rounded-xl overflow-hidden border-2 border-[#FDE047] shadow-[0_0_30px_rgba(250,204,21,0.7)]">
          <div
            className={`w-12 h-14 flex items-center justify-center font-display font-black text-lg text-white ${
              prevNum === 0
                ? 'bg-emerald-700'
                : prevNum !== null && RED_NUMBERS.has(prevNum)
                ? 'bg-red-800'
                : 'bg-neutral-900'
            }`}
          >
            {prevNum}
          </div>
          <div
            className={`w-16 h-14 flex flex-col items-center justify-center font-display font-black text-3xl text-white border-x-2 border-[#FDE047] ${
              landedNumber === 0
                ? 'bg-emerald-600'
                : RED_NUMBERS.has(landedNumber)
                ? 'bg-red-600'
                : 'bg-black'
            }`}
          >
            {landedNumber}
          </div>
          <div
            className={`w-12 h-14 flex items-center justify-center font-display font-black text-lg text-white ${
              nextNum === 0
                ? 'bg-emerald-700'
                : nextNum !== null && RED_NUMBERS.has(nextNum)
                ? 'bg-red-800'
                : 'bg-neutral-900'
            }`}
          >
            {nextNum}
          </div>
        </div>
      )}

      {/* Carved Mahogany & Brass Roulette Wheel */}
      <div className="relative w-[290px] h-[290px] sm:w-[340px] sm:h-[340px] rounded-full shadow-[0_18px_50px_rgba(0,0,0,0.85)]">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full">
          <defs>
            <radialGradient id="rlWoodRim" cx="50%" cy="45%" r="55%">
              <stop offset="68%" stopColor="#6B2C12" />
              <stop offset="86%" stopColor="#9A421C" />
              <stop offset="94%" stopColor="#5C2109" />
              <stop offset="100%" stopColor="#2B0E03" />
            </radialGradient>
            <radialGradient id="rlGoldTurret" cx="42%" cy="35%" r="60%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="45%" stopColor="#F5B942" />
              <stop offset="100%" stopColor="#92400E" />
            </radialGradient>
          </defs>

          {/* Outer Mahogany Bowl */}
          <circle cx={cx} cy={cy} r={148} fill="url(#rlWoodRim)" stroke="#D4AF37" strokeWidth="2.5" />
          <circle cx={cx} cy={cy} r={136} fill="#1A0C06" stroke="#B45309" strokeWidth="1.5" />

          {/* Rotating 37-Pocket Wheel */}
          <g
            style={{
              transformOrigin: `${cx}px ${cy}px`,
              transform: `rotate(${wheelAngle}deg)`,
              transition: spinning ? 'transform 3.6s cubic-bezier(0.12, 0.72, 0.16, 1)' : 'transform 0.3s ease-out',
            }}
          >
            {WHEEL_ORDER.map((num, idx) => {
              const startA = ((idx * slice - 90 - slice / 2) * Math.PI) / 180;
              const endA = (((idx + 1) * slice - 90 - slice / 2) * Math.PI) / 180;
              const x1 = cx + outerR * Math.cos(startA);
              const y1 = cy + outerR * Math.sin(startA);
              const x2 = cx + outerR * Math.cos(endA);
              const y2 = cy + outerR * Math.sin(endA);
              const ix1 = cx + innerR * Math.cos(endA);
              const iy1 = cy + innerR * Math.sin(endA);
              const ix2 = cx + innerR * Math.cos(startA);
              const iy2 = cy + innerR * Math.sin(startA);

              const d = `M ${x1} ${y1} A ${outerR} ${outerR} 0 0 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 0 0 ${ix2} ${iy2} Z`;
              const midDeg = idx * slice;
              const fill = num === 0 ? '#15803D' : RED_NUMBERS.has(num) ? '#B91C1C' : '#111827';
              const isWinner = landedNumber === num && !spinning;
              const textR = 117;
              const textRad = ((midDeg - 90) * Math.PI) / 180;
              const tx = cx + textR * Math.cos(textRad);
              const ty = cy + textR * Math.sin(textRad);

              return (
                <g key={num}>
                  <path
                    d={d}
                    fill={fill}
                    stroke={isWinner ? '#FEF08A' : '#D4AF37'}
                    strokeWidth={isWinner ? '2.2' : '0.8'}
                  />
                  {/* Brass fret */}
                  <line
                    x1={cx + innerR * Math.cos(startA)}
                    y1={cy + innerR * Math.sin(startA)}
                    x2={cx + (innerR + 14) * Math.cos(startA)}
                    y2={cy + (innerR + 14) * Math.sin(startA)}
                    stroke="#FDE047"
                    strokeWidth="1.2"
                  />
                  <text
                    x={tx}
                    y={ty}
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${midDeg} ${tx} ${ty})`}
                    fill="#FFFFFF"
                    fontSize="8.6"
                    fontWeight="800"
                  >
                    {num}
                  </text>
                </g>
              );
            })}

            {/* Inner wooden cone */}
            <circle cx={cx} cy={cy} r={82} fill="#7C2D12" stroke="#FDE047" strokeWidth="2" />
            <circle cx={cx} cy={cy} r={66} fill="#5C1F0A" stroke="#D4AF37" strokeWidth="1" />
            {[0, 90, 180, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg} ${cx} ${cy})`}>
                <rect x={cx - 3} y={cy - 54} width={6} height={36} rx={3} fill="url(#rlGoldTurret)" />
                <circle cx={cx} cy={cy - 54} r={5.5} fill="url(#rlGoldTurret)" />
              </g>
            ))}
            <circle cx={cx} cy={cy} r={19} fill="url(#rlGoldTurret)" stroke="#78350F" strokeWidth="1.5" />
            <circle cx={cx} cy={cy} r={8} fill="#FEF9C3" />
          </g>

          {/* Counter-Spinning Ivory Ball */}
          <g
            style={{
              transformOrigin: `${cx}px ${cy}px`,
              transform: `rotate(${ballAngle}deg)`,
              transition: spinning ? 'transform 3.6s cubic-bezier(0.08, 0.78, 0.16, 1)' : 'transform 0.3s ease-out',
            }}
          >
            <circle
              cx={cx}
              cy={cy - (spinning ? 124 : 94)}
              r={5.8}
              fill="#FFFFFF"
              stroke="#D1D5DB"
              strokeWidth="1"
              style={{
                transition: spinning ? 'cy 3.4s cubic-bezier(0.4, 0, 0.8, 1)' : 'cy 0.2s ease-out',
              }}
            />
          </g>
        </svg>
      </div>

      <div className="mt-3 text-xs font-bold tracking-wider text-[#FDE047]">
        {spinning ? 'SPINNING WHEEL...' : landedNumber !== null ? `LANDED ON ${landedNumber} (${numColor(landedNumber).toUpperCase()})` : ''}
      </div>
    </div>
  );
}

export function EuropeanRouletteGame({
  user,
  soundOn,
  onToggleSound,
  onBalanceUpdate,
  onBackHome,
}: EuropeanRouletteGameProps) {
  const [minBet, setMinBet] = useState(5);
  const [maxBet, setMaxBet] = useState(15000);
  const [enabled, setEnabled] = useState(true);
  const [history, setHistory] = useState<RouletteHistoryEntry[]>([]);
  const [selectedChip, setSelectedChip] = useState(50);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [betStack, setBetStack] = useState<Array<{ key: string; amt: number }>>([]);
  const [lastBets, setLastBets] = useState<Record<string, number>>({});
  const [winDisplay, setWinDisplay] = useState(0);
  const [winningKeys, setWinningKeys] = useState<Set<string>>(new Set());
  const [markerNumber, setMarkerNumber] = useState<number | null>(null);
  const [luckyNumber, setLuckyNumber] = useState<number | null>(null);
  const [luckyMult, setLuckyMult] = useState<number>(36);

  const [wheelOpen, setWheelOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [ballAngle, setBallAngle] = useState(0);
  const [landedNumber, setLandedNumber] = useState<number | null>(null);

  const [showRoadmap, setShowRoadmap] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [adminOutcome, setAdminOutcome] = useState<RouletteForcedOutcome>('auto');
  const [adminNum, setAdminNum] = useState<string>('');
  const [adminSaving, setAdminSaving] = useState(false);

  const audioRef = useRef<ReturnType<typeof createRouletteAudio> | null>(null);
  const soundOnRef = useRef(soundOn);
  const mountedRef = useRef(true);
  soundOnRef.current = soundOn;

  useEffect(() => {
    mountedRef.current = true;
    audioRef.current = createRouletteAudio();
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
        history: RouletteHistoryEntry[];
      }>('/api/games/roulette/state');
      if (!mountedRef.current) return;
      setEnabled(res.enabled);
      setMinBet(res.minBet);
      setMaxBet(res.maxBet);
      setHistory(res.history || []);
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  const placeChip = (key: string) => {
    if (spinning || !enabled) return;
    setErrorMsg('');
    setWinningKeys(new Set());
    setMarkerNumber(null);
    const current = bets[key] || 0;
    const next = current + selectedChip;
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
    if (spinning || betStack.length === 0) return;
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
    if (spinning) return;
    setBets({});
    setBetStack([]);
    setErrorMsg('');
  };

  const handleDouble = () => {
    if (spinning || totalBet <= 0) return;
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
    if (spinning || Object.keys(lastBets).length === 0) return;
    const sum = Object.values(lastBets).reduce((a, b) => a + b, 0);
    if (sum > user.balance) {
      setErrorMsg('Balance repeat bet ke liye kam hai.');
      return;
    }
    setBets({ ...lastBets });
    setBetStack([]);
    if (soundOnRef.current) audioRef.current?.chip();
  };

  const handleSpin = async () => {
    if (spinning) return;
    if (!enabled) {
      setErrorMsg('European Roulette is temporarily disabled by Admin.');
      return;
    }
    if (totalBet <= 0) {
      setErrorMsg('Pehle table par kam az kam ek chip rakhein.');
      return;
    }
    if (totalBet > user.balance) {
      setErrorMsg('Balance kam hai! Deposit karein.');
      return;
    }

    setErrorMsg('');
    setWinningKeys(new Set());
    setMarkerNumber(null);
    setWinDisplay(0);
    setLandedNumber(null);
    setLastBets({ ...bets });
    setSpinning(true);
    setWheelOpen(true);

    let res: RouletteSpinResponse;
    try {
      res = await apiRequest<RouletteSpinResponse>('/api/games/roulette/spin', {
        method: 'POST',
        body: JSON.stringify({ bets }),
      });
    } catch (err) {
      setWheelOpen(false);
      setSpinning(false);
      setErrorMsg(err instanceof Error ? err.message : 'Spin failed.');
      return;
    }

    setLuckyNumber(res.luckyNumber);
    setLuckyMult(res.luckyMult);

    // Animate wheel & counter-spinning ball so pocket lands directly under ball
    const pocketIdx = WHEEL_ORDER.indexOf(res.number);
    const slice = 360 / 37;
    const pocketAngle = pocketIdx * slice; // wheel rotation so pocket is at top (0 deg) when wheel = -pocketAngle
    const nextWheel = wheelAngle + 1080 + ((360 - pocketAngle - (wheelAngle % 360)) % 360);
    const nextBall = ballAngle - 1440 - (ballAngle % 360);

    setWheelAngle(nextWheel);
    setBallAngle(nextBall);

    const tickTimer = window.setInterval(() => {
      if (soundOnRef.current) audioRef.current?.ballTick();
    }, 170);

    window.setTimeout(() => {
      window.clearInterval(tickTimer);
      if (!mountedRef.current) return;
      setLandedNumber(res.number);
      setSpinning(false);
      if (soundOnRef.current) audioRef.current?.landed();
      onBalanceUpdate(res.balance);
      setHistory(res.history);
      setWinDisplay(res.winAmount);
      setWinningKeys(new Set(res.winningKeys));
      setMarkerNumber(res.number);
      if (adminOutcome !== 'auto') setAdminOutcome('auto');
      if (adminNum !== '') setAdminNum('');

      if (res.winAmount > 0 && soundOnRef.current) audioRef.current?.win();

      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setWheelOpen(false);
        setBets({});
        setBetStack([]);
      }, 1700);
    }, 3650);
  };

  const handleAdminSet = async (outcome: RouletteForcedOutcome, numVal: number | null) => {
    if (user.role !== 'admin') return;
    setAdminSaving(true);
    try {
      await apiRequest('/api/admin/game-control/roulette', {
        method: 'POST',
        body: JSON.stringify({
          forceNextOutcome: outcome,
          forceNextNumber: numVal,
        }),
      });
      setAdminOutcome(outcome);
      setAdminNum(numVal !== null ? String(numVal) : '');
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
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 min-w-[24px] h-6 px-1 rounded-full border-2 text-[9px] font-mono font-black flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.65)] ${chipStyle(
          amt
        )}`}
      >
        {amt >= 1000 ? `${amt / 1000}K` : amt}
      </span>
    );
  };

  const rows = Array.from({ length: 12 }, (_, i) => [i * 3 + 1, i * 3 + 2, i * 3 + 3]);

  return (
    <div className="relative min-h-[calc(100vh-3rem)] w-full overflow-hidden bg-[#063626] text-white flex flex-col">
      <img
        src={rouletteBgImg}
        alt=""
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15"
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(22,120,82,0.55)_0%,rgba(4,42,28,0.9)_65%,rgba(2,20,14,0.98)_100%)]" />

      <div className="relative z-10 flex-1 flex flex-col max-w-xl w-full mx-auto px-2 sm:px-3 pt-2 pb-4 gap-2">
        {/* Top Bar: Home, Sound, Title, Recent History Strip, Roadmap */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className="h-8 pl-1.5 pr-2.5 rounded-full bg-black/50 border border-[#F5B942]/40 text-xs font-semibold text-[#FEF08A] inline-flex items-center gap-0.5 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Home
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label="Toggle sound"
              className="w-8 h-8 rounded-full bg-black/50 border border-[#F5B942]/35 text-[#F5B942] flex items-center justify-center cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          <div className="font-display font-black text-sm sm:text-base text-[#FEF08A] tracking-tight truncate">
            EUROPEAN ROULETTE
          </div>

          <button
            type="button"
            onClick={() => setShowRoadmap(true)}
            className="h-8 px-2.5 rounded-lg bg-[#0A2F22] border border-[#F5B942]/40 text-[11px] font-bold text-[#FDE047] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <History className="w-3.5 h-3.5" />
            Roadmap
          </button>
        </div>

        {/* History Numbers Strip + Min/Max */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 flex items-center gap-1 overflow-x-auto rounded-lg bg-black/55 border border-[#F5B942]/35 px-1.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {history.slice(0, 12).map((h, i) => (
              <div
                key={`${h.createdAt}-${i}`}
                className={`relative min-w-[24px] h-6 px-1 rounded text-[11px] font-mono font-black flex items-center justify-center shrink-0 ${
                  h.color === 'green'
                    ? 'bg-emerald-600 text-white'
                    : h.color === 'red'
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-[#17191C] text-white border border-white/15'
                } ${i === 0 ? 'ring-1 ring-[#FDE047]' : ''}`}
              >
                {h.number}
                {h.luckyMult && (
                  <span className="absolute -bottom-1 -right-1 px-0.5 rounded bg-amber-400 text-[7px] text-black font-black leading-none">
                    ×{h.luckyMult}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="shrink-0 rounded-lg bg-black/55 border border-[#F5B942]/35 px-2 py-0.5 text-[9px] leading-tight text-right font-mono">
            <div className="text-neutral-400">Min/Max</div>
            <div className="text-[#FDE047] font-bold">
              {minBet}–{maxBet >= 1000 ? `${maxBet / 1000}K` : maxBet}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg bg-rose-950/90 border border-rose-500/50 px-3 py-1.5 text-center text-xs font-semibold text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Vertical European Roulette Felt Table matching Video 1 */}
        <div className="rounded-xl border border-[#8CE2BA]/40 bg-[#07422D]/85 p-1.5 shadow-2xl">
          <div className="grid grid-cols-[44px_38px_1fr_1fr_1fr] gap-[2px]">
            {/* Row 0: empty corners + full-width Green 0 */}
            <div className="col-span-2" />
            <button
              type="button"
              onClick={() => placeChip('n:0')}
              className={`relative col-span-3 h-10 rounded-t-md bg-emerald-700 hover:bg-emerald-600 border border-[#B2F0D3]/50 font-display font-black text-base text-white cursor-pointer ${
                winningKeys.has('n:0') ? 'ring-2 ring-[#FDE047] brightness-125' : ''
              }`}
            >
              0
              {luckyNumber === 0 && (
                <span className="absolute top-0.5 right-1 text-[8px] font-mono text-[#FEF08A]">
                  ×{luckyMult}
                </span>
              )}
              {markerNumber === 0 && (
                <span className="absolute top-1 left-2 w-4 h-4 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#B45309] border border-white shadow" />
              )}
              {renderChip('n:0')}
            </button>

            {/* Left Outside Bets column (spans 12 rows split into 6 blocks of 2) */}
            <div className="row-span-12 grid grid-rows-6 gap-[2px]">
              {[
                { key: 'low', label: '1–18' },
                { key: 'even', label: 'EVEN' },
                { key: 'red', label: 'red' },
                { key: 'black', label: 'black' },
                { key: 'odd', label: 'ODD' },
                { key: 'high', label: '19–36' },
              ].map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => placeChip(b.key)}
                  className={`relative rounded-sm border border-[#B2F0D3]/45 bg-[#084D35] hover:bg-[#0D6244] flex items-center justify-center cursor-pointer ${
                    winningKeys.has(b.key) ? 'ring-2 ring-[#FDE047] bg-amber-500/35' : ''
                  }`}
                >
                  {b.key === 'red' ? (
                    <span className="w-5 h-5 rotate-45 bg-red-600 border border-white/70" />
                  ) : b.key === 'black' ? (
                    <span className="w-5 h-5 rotate-45 bg-neutral-950 border border-white/70" />
                  ) : (
                    <span className="font-display font-bold text-[10px] text-white [writing-mode:vertical-rl] tracking-wider">
                      {b.label}
                    </span>
                  )}
                  {renderChip(b.key)}
                </button>
              ))}
            </div>

            {/* Dozens column (spans 12 rows split into 3 blocks of 4) */}
            <div className="row-span-12 grid grid-rows-3 gap-[2px]">
              {[
                { key: 'dozen:1', label: '1st 12' },
                { key: 'dozen:2', label: '2nd 12' },
                { key: 'dozen:3', label: '3rd 12' },
              ].map((d) => (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => placeChip(d.key)}
                  className={`relative rounded-sm border border-[#B2F0D3]/45 bg-[#084D35] hover:bg-[#0D6244] flex items-center justify-center cursor-pointer ${
                    winningKeys.has(d.key) ? 'ring-2 ring-[#FDE047] bg-amber-500/35' : ''
                  }`}
                >
                  <span className="font-display font-bold text-[10px] text-white [writing-mode:vertical-rl] tracking-wider">
                    {d.label}
                  </span>
                  {renderChip(d.key)}
                </button>
              ))}
            </div>

            {/* Numbers 1–36 */}
            {rows.map((triple) => (
              <React.Fragment key={triple[0]}>
                {triple.map((num) => {
                  const isRed = RED_NUMBERS.has(num);
                  const k = `n:${num}`;
                  const won = winningKeys.has(k);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => placeChip(k)}
                      className={`relative h-8 sm:h-9 border border-[#B2F0D3]/35 font-display font-bold text-sm text-white flex items-center justify-center cursor-pointer transition-colors ${
                        isRed
                          ? 'bg-[#7F1D1D] hover:bg-[#991B1B]'
                          : 'bg-[#111517] hover:bg-[#1F2428]'
                      } ${won ? 'ring-2 ring-[#FDE047] brightness-150 z-10' : ''}`}
                    >
                      {num}
                      {luckyNumber === num && (
                        <span className="absolute top-0 right-0.5 text-[7px] font-mono font-black text-[#FDE047]">
                          ×{luckyMult}
                        </span>
                      )}
                      {markerNumber === num && (
                        <span className="pointer-events-none absolute w-4 h-4 rounded-full bg-gradient-to-b from-[#FEF9C3] via-[#F5B942] to-[#92400E] border border-white shadow-[0_2px_8px_rgba(0,0,0,0.9)] z-20" />
                      )}
                      {renderChip(k)}
                    </button>
                  );
                })}
              </React.Fragment>
            ))}

            {/* Bottom 2:1 Column Bets */}
            <div className="col-span-2" />
            {(['col:1', 'col:2', 'col:3'] as const).map((ck) => (
              <button
                key={ck}
                type="button"
                onClick={() => placeChip(ck)}
                className={`relative h-8 rounded-b-md border border-[#B2F0D3]/45 bg-[#084D35] hover:bg-[#0D6244] font-display font-bold text-xs text-white cursor-pointer ${
                  winningKeys.has(ck) ? 'ring-2 ring-[#FDE047] bg-amber-500/35' : ''
                }`}
              >
                2:1
                {renderChip(ck)}
              </button>
            ))}
          </div>
        </div>

        {/* Status Bar: Your Bet / WIN / Balance */}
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

        {/* Chip Selector Row */}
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
            disabled={spinning || Object.keys(lastBets).length === 0}
            onClick={handleRepeat}
            className="h-10 rounded-xl bg-[#0D3828] border border-white/15 disabled:opacity-40 text-[10px] font-bold text-neutral-100 flex flex-col items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Again
          </button>
          <button
            type="button"
            disabled={spinning || totalBet === 0}
            onClick={handleDouble}
            className="h-10 rounded-xl bg-[#0D3828] border border-white/15 disabled:opacity-40 text-xs font-black text-[#FEF08A] cursor-pointer"
          >
            ×2
          </button>
          <button
            type="button"
            disabled={spinning || totalBet === 0}
            onClick={handleSpin}
            className="h-10 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#15803D] border border-[#86EFAC] disabled:opacity-45 font-display font-black text-sm text-white shadow-[0_0_16px_rgba(34,197,94,0.45)] cursor-pointer"
          >
            {spinning ? '...' : 'SPIN'}
          </button>
          <button
            type="button"
            disabled={spinning || betStack.length === 0}
            onClick={handleUndo}
            className="h-10 rounded-xl bg-[#0D3828] border border-white/15 disabled:opacity-40 text-[10px] font-bold text-neutral-100 flex flex-col items-center justify-center cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            disabled={spinning || totalBet === 0}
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
                Admin Next Spin:
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'house_win', label: 'House Win' },
                    { id: 'red', label: 'Red' },
                    { id: 'black', label: 'Black' },
                    { id: 'green', label: '0 Green' },
                    { id: 'low', label: '1–18' },
                    { id: 'high', label: '19–36' },
                  ] as Array<{ id: RouletteForcedOutcome; label: string }>
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    disabled={adminSaving}
                    onClick={() => handleAdminSet(o.id, null)}
                    className={`h-6 px-2 rounded text-[10px] font-bold border cursor-pointer ${
                      adminOutcome === o.id && !adminNum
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
              <span className="text-neutral-300">Exact # (0–36):</span>
              <input
                type="number"
                min={0}
                max={36}
                value={adminNum}
                onChange={(e) => setAdminNum(e.target.value)}
                placeholder="Auto"
                className="w-16 h-6 px-2 rounded bg-black/60 border border-[#F5B942]/35 font-mono text-white"
              />
              <button
                type="button"
                disabled={adminSaving || adminNum === ''}
                onClick={() => handleAdminSet('auto', Math.max(0, Math.min(36, Math.floor(Number(adminNum)))))}
                className="h-6 px-2.5 rounded bg-[#F5B942] text-black text-[10px] font-bold cursor-pointer disabled:opacity-40"
              >
                Set #
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Spinning Roulette Wheel Modal Overlay */}
      <RouletteWheelOverlay
        open={wheelOpen}
        spinning={spinning}
        wheelAngle={wheelAngle}
        ballAngle={ballAngle}
        landedNumber={landedNumber}
      />

      {/* Roadmap Modal */}
      {showRoadmap && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0B2A1F] border border-[#F5B942]/45 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="font-display font-bold text-sm text-[#FEF08A]">Roulette Roadmap</h3>
              <button
                type="button"
                onClick={() => setShowRoadmap(false)}
                className="text-neutral-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {history.map((h, i) => (
                <div
                  key={`${h.createdAt}-${i}`}
                  className={`h-8 rounded font-mono font-black text-xs flex items-center justify-center ${
                    h.color === 'green'
                      ? 'bg-emerald-600 text-white'
                      : h.color === 'red'
                      ? 'bg-[#B91C1C] text-white'
                      : 'bg-[#111316] text-white border border-white/15'
                  }`}
                >
                  {h.number}
                </div>
              ))}
            </div>
            <div className="text-[11px] text-neutral-300 flex justify-between pt-1">
              <span>Red: {history.filter((h) => h.color === 'red').length}</span>
              <span>Black: {history.filter((h) => h.color === 'black').length}</span>
              <span>Green (0): {history.filter((h) => h.color === 'green').length}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
