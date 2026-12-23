import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Info,
  RefreshCw,
  Shield,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import superAceBgImg from '../assets/images/super_ace_bg_1797990961260.jpg';
import { apiRequest } from '../lib/api';
import {
  MiniGameRoundLog,
  PublicUser,
  SuperAceCell,
  SuperAceForcedOutcome,
  SuperAceSpinResponse,
  SuperAceSymbol,
} from '../types';

interface SuperAceGameProps {
  user: PublicUser;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceUpdate: (newBalance: number) => void;
  onBackHome: () => void;
}

const COLS = 5;
const ROWS = 4;
const BET_PRESETS = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 15000];
const AUTO_SPIN_CHOICES = [10, 25, 50, 100];
const BASE_MULTS = [1, 2, 3, 5];
const FREE_MULTS = [2, 4, 6, 10];
const NORMAL_SYMBOLS: SuperAceSymbol[] = ['club', 'diamond', 'heart', 'spade', 'J', 'Q', 'K', 'A'];

function formatMoney(val: number): string {
  return val.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function makePreviewGrid(): SuperAceCell[][] {
  const sample: SuperAceSymbol[][] = [
    ['spade', 'K', 'J', 'A'],
    ['diamond', 'A', 'Q', 'heart'],
    ['A', 'wild', 'diamond', 'club'],
    ['club', 'Q', 'scatter', 'K'],
    ['heart', 'K', 'A', 'J'],
  ];
  return sample.map((col, c) =>
    col.map((sym, r) => ({
      id: `init-${c}-${r}`,
      symbol: sym,
      golden: (c === 1 && r === 1) || (c === 2 && r === 0) || (c === 3 && r === 3),
    }))
  );
}

function createSuperAceAudio() {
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
  const tone = (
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
    spinDeal: () => {
      tone(220, 0.08, 'triangle', 0.06, 410);
      setTimeout(() => tone(290, 0.07, 'triangle', 0.05, 520), 65);
    },
    comboHit: (step: number) => {
      const base = 440 + Math.min(step, 5) * 90;
      tone(base, 0.14, 'triangle', 0.08, base * 1.15);
      setTimeout(() => tone(base * 1.25, 0.18, 'triangle', 0.08), 75);
    },
    goldFlip: () => {
      tone(880, 0.16, 'sine', 0.07, 1320);
      setTimeout(() => tone(1174, 0.18, 'triangle', 0.06, 1568), 60);
    },
    scatterChime: () => {
      [587, 740, 880, 1174, 1480].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.25, 'triangle', 0.09, f * 1.02), idx * 95);
      });
    },
    bigWin: () => {
      [523, 659, 784, 1046, 1318, 1568].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.24, 'triangle', 0.095, f * 1.03), idx * 75);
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

function SuitGlyph({ suit, className }: { suit: 'club' | 'diamond' | 'heart' | 'spade'; className?: string }) {
  if (suit === 'spade') {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="currentColor">
        <path d="M32 6C22 18 10 26 10 37c0 7 5.5 12 12 12 4.2 0 7.4-2 9-4.5-.8 6-3 10.2-7 13.5h16c-4-3.3-6.2-7.5-7-13.5 1.6 2.5 4.8 4.5 9 4.5 6.5 0 12-5 12-12 0-11-12-19-22-31z" />
      </svg>
    );
  }
  if (suit === 'heart') {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="currentColor">
        <path d="M32 56S10 41.5 10 24.5C10 16.5 16.2 10 23.8 10c4.3 0 6.8 2 8.2 4.5C33.4 12 35.9 10 40.2 10 47.8 10 54 16.5 54 24.5 54 41.5 32 56 32 56z" />
      </svg>
    );
  }
  if (suit === 'diamond') {
    return (
      <svg viewBox="0 0 64 64" className={className} fill="currentColor">
        <path d="M32 6L54 32 32 58 10 32Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className={className} fill="currentColor">
      <circle cx="32" cy="19" r="11" />
      <circle cx="20" cy="34" r="11" />
      <circle cx="44" cy="34" r="11" />
      <path d="M32 33l-7 25h14l-7-25z" />
    </svg>
  );
}

function RoyalPortrait({ rank }: { rank: 'J' | 'Q' | 'K' }) {
  if (rank === 'K') {
    return (
      <svg viewBox="0 0 80 80" className="w-[74%] h-[74%] drop-shadow">
        <defs>
          <linearGradient id="saKingCrown" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>
        <path d="M18 68c0-13 9-20 22-20s22 7 22 20H18z" fill="#991B1B" />
        <path d="M34 48h12l-6 18-6-18z" fill="#FEF3C7" />
        <circle cx="40" cy="35" r="13" fill="#FCD9BD" />
        <path d="M27 36c0 10 6 15 13 15s13-5 13-15c-2 4-7 6-13 6s-11-2-13-6z" fill="#78350F" />
        <path d="M32 42c3-2 13-2 16 0" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <circle cx="35" cy="34" r="1.8" fill="#1F2937" />
        <circle cx="45" cy="34" r="1.8" fill="#1F2937" />
        <path d="M23 26L21 12l11 8 8-12 8 12 11-8-2 14H23z" fill="url(#saKingCrown)" stroke="#92400E" strokeWidth="1.5" />
        <circle cx="40" cy="20" r="2.5" fill="#DC2626" />
        <circle cx="29" cy="22" r="2" fill="#2563EB" />
        <circle cx="51" cy="22" r="2" fill="#2563EB" />
      </svg>
    );
  }
  if (rank === 'Q') {
    return (
      <svg viewBox="0 0 80 80" className="w-[74%] h-[74%] drop-shadow">
        <defs>
          <linearGradient id="saQueenRobe" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </linearGradient>
        </defs>
        <path d="M20 68c2-14 10-20 20-20s18 6 20 20H20z" fill="url(#saQueenRobe)" />
        <path d="M31 50h18l-9 10-9-10z" fill="#FEF08A" />
        <path d="M23 38c0-15 7-22 17-22s17 7 17 22v10H23V38z" fill="#451A03" />
        <circle cx="40" cy="36" r="12" fill="#FDE6D2" />
        <circle cx="35.5" cy="35" r="1.7" fill="#1F2937" />
        <circle cx="44.5" cy="35" r="1.7" fill="#1F2937" />
        <path d="M36 42c2 1.8 6 1.8 8 0" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M25 25c4-9 10-12 15-12s11 3 15 12H25z" fill="#991B1B" stroke="#F5B942" strokeWidth="1.8" />
        <path d="M27 25l4-7 9 4 9-4 4 7H27z" fill="#FACC15" />
        <circle cx="40" cy="19" r="2.3" fill="#0EA5E9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 80" className="w-[74%] h-[74%] drop-shadow">
      <path d="M19 68c1-13 9-20 21-20s20 7 21 20H19z" fill="#1D4ED8" />
      <path d="M32 48h16l-8 14-8-14z" fill="#FDE047" />
      <circle cx="40" cy="36" r="12.5" fill="#FCD9BD" />
      <path d="M26 32c3-4 10-6 14-6s11 2 14 6l-1-9H27l-1 9z" fill="#1E3A8A" />
      <path d="M22 25h36l-3-9c-8-4-22-4-30 0l-3 9z" fill="#1E40AF" stroke="#FACC15" strokeWidth="1.8" />
      <circle cx="35.5" cy="36" r="1.7" fill="#1F2937" />
      <circle cx="44.5" cy="36" r="1.7" fill="#1F2937" />
      <path d="M35.5 43c2.5 1.5 6.5 1.5 9 0" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M51 17l7-5-2 9" fill="#FACC15" />
    </svg>
  );
}

function CardTile({
  cell,
  isWinning,
  isEliminating,
  isFlipping,
  isDropIn,
  dropDelayMs,
}: {
  cell: SuperAceCell;
  isWinning: boolean;
  isEliminating: boolean;
  isFlipping: boolean;
  isDropIn: boolean;
  dropDelayMs: number;
}) {
  const { symbol, golden, flippedFromGold } = cell;

  const isScatter = symbol === 'scatter';
  const isWild = symbol === 'wild';
  const isSuperWild = symbol === 'super_wild';
  const isRed = symbol === 'heart' || symbol === 'diamond' || symbol === 'Q';

  const cardBaseClass = isScatter
    ? 'bg-gradient-to-b from-[#451A03]/95 via-[#78350F]/95 to-[#291002] border-[#FDE047]'
    : isSuperWild
    ? 'bg-gradient-to-b from-[#7F1D1D] via-[#B45309] to-[#451A03] border-[#FEF08A]'
    : isWild
    ? 'bg-gradient-to-b from-[#064E3B] via-[#0F766E] to-[#1E3A8A] border-[#7DD3FC]'
    : golden
    ? 'bg-gradient-to-br from-[#FFF4B8] via-[#F5C542] to-[#C2820A] border-[#FFF8DC]'
    : 'bg-gradient-to-b from-[#FFFFFF] via-[#F8F5EE] to-[#E9E2D4] border-[#D6CEBE]';

  return (
    <div
      style={{
        transitionDelay: isDropIn ? `${dropDelayMs}ms` : '0ms',
      }}
      className={`relative aspect-[3/3.6] rounded-lg sm:rounded-xl border-2 flex items-center justify-center overflow-hidden select-none transition-all duration-300 ${cardBaseClass} ${
        isWinning
          ? 'ring-2 sm:ring-4 ring-[#FDE047] shadow-[0_0_24px_rgba(250,204,21,0.95)] scale-[1.05] z-20'
          : flippedFromGold
          ? 'shadow-[0_0_16px_rgba(56,189,248,0.6)]'
          : 'shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_4px_10px_rgba(0,0,0,0.45)]'
      } ${isEliminating ? 'scale-50 opacity-0 rotate-6' : 'scale-100 opacity-100'} ${
        isFlipping ? 'scale-x-0' : 'scale-x-100'
      }`}
    >
      {/* Subtle metallic sheen on Golden cards */}
      {golden && !isWild && !isSuperWild && !isScatter && (
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.55)_0%,transparent_38%,transparent_65%,rgba(255,255,255,0.35)_100%)]" />
      )}

      {/* Card inner frame */}
      {!isScatter && !isWild && !isSuperWild && (
        <div
          className={`pointer-events-none absolute inset-[3px] rounded-[5px] sm:rounded-lg border ${
            golden ? 'border-[#92400E]/40' : 'border-black/10'
          }`}
        />
      )}

      {/* SCATTER Golden Coin */}
      {isScatter && (
        <div className="relative w-full h-full flex flex-col items-center justify-center p-1">
          <div className="relative w-[82%] aspect-square rounded-full bg-gradient-to-br from-[#FEF9C3] via-[#FACC15] to-[#B45309] border-2 border-[#FFFBEB] shadow-[0_0_20px_rgba(250,204,21,0.85)] flex items-center justify-center animate-pulse">
            <div className="w-[78%] h-[78%] rounded-full border border-[#92400E]/55 bg-gradient-to-b from-[#FDE047] to-[#D97706] flex items-center justify-center">
              <span className="font-display font-black text-xl sm:text-3xl text-[#78350F] drop-shadow-[0_1px_0_rgba(255,255,255,0.75)] leading-none">
                S
              </span>
            </div>
          </div>
          <span className="mt-0.5 px-1.5 py-[1px] rounded bg-[#991B1B] border border-[#FDE047] font-display font-black text-[8px] sm:text-[10px] tracking-wider text-[#FEF08A] leading-none shadow">
            SCATTER
          </span>
        </div>
      )}

      {/* WILD / SUPER WILD Jester Crown */}
      {(isWild || isSuperWild) && (
        <div className="relative w-full h-full flex flex-col items-center justify-center p-1">
          <svg viewBox="0 0 80 62" className="w-[82%] h-[68%] drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
            <path
              d="M12 48L6 16l18 14 16-22 16 22 18-14-6 32H12z"
              fill={isSuperWild ? '#FACC15' : '#38BDF8'}
              stroke={isSuperWild ? '#FEF9C3' : '#FDE047'}
              strokeWidth="2.5"
            />
            <path
              d="M24 48L18 22l14 12 8-14 8 14 14-12-6 26H24z"
              fill={isSuperWild ? '#DC2626' : '#10B981'}
            />
            <circle cx="6" cy="14" r="4.5" fill="#FDE047" />
            <circle cx="40" cy="7" r="5" fill="#FDE047" />
            <circle cx="74" cy="14" r="4.5" fill="#FDE047" />
            <rect x="12" y="45" width="56" height="9" rx="3" fill="#B45309" stroke="#FEF08A" strokeWidth="1.5" />
            <circle cx="40" cy="49.5" r="2.8" fill={isSuperWild ? '#FEF08A' : '#38BDF8'} />
          </svg>
          <span
            className={`px-1.5 py-[2px] rounded font-display font-black text-[9px] sm:text-[11px] tracking-wider leading-none border shadow ${
              isSuperWild
                ? 'bg-[#7F1D1D] border-[#FEF08A] text-[#FEF08A]'
                : 'bg-[#0F172A] border-[#38BDF8] text-[#7DD3FC]'
            }`}
          >
            {isSuperWild ? 'BIG WILD' : 'WILD'}
          </span>
        </div>
      )}

      {/* Playing Card Suits */}
      {(symbol === 'club' || symbol === 'diamond' || symbol === 'heart' || symbol === 'spade') && (
        <>
          <SuitGlyph
            suit={symbol}
            className={`w-[58%] h-[58%] drop-shadow-sm ${
              isRed ? 'text-[#DC2626]' : 'text-[#18181B]'
            }`}
          />
          <SuitGlyph
            suit={symbol}
            className={`absolute top-1 left-1 w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 ${
              isRed ? 'text-[#DC2626]' : 'text-[#18181B]'
            }`}
          />
          <SuitGlyph
            suit={symbol}
            className={`absolute bottom-1 right-1 w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rotate-180 ${
              isRed ? 'text-[#DC2626]' : 'text-[#18181B]'
            }`}
          />
        </>
      )}

      {/* ACE of Spades */}
      {symbol === 'A' && (
        <>
          <span className="absolute top-0.5 left-1.5 font-display font-black text-xs sm:text-base text-[#18181B] leading-none">
            A
          </span>
          <div className="relative flex items-center justify-center w-full h-full">
            <SuitGlyph suit="spade" className="w-[68%] h-[68%] text-[#18181B] drop-shadow" />
            <span className="absolute px-1 py-[1px] rounded bg-gradient-to-b from-[#FEF08A] to-[#D97706] border border-[#78350F] font-display font-black text-[8px] sm:text-[10px] tracking-widest text-[#18181B] leading-none shadow">
              ACE
            </span>
          </div>
          <span className="absolute bottom-0.5 right-1.5 font-display font-black text-xs sm:text-base text-[#18181B] leading-none rotate-180">
            A
          </span>
        </>
      )}

      {/* J / Q / K Royals */}
      {(symbol === 'J' || symbol === 'Q' || symbol === 'K') && (
        <>
          <span
            className={`absolute top-0.5 left-1.5 font-display font-black text-xs sm:text-base leading-none ${
              symbol === 'Q' ? 'text-[#DC2626]' : symbol === 'K' ? 'text-[#92400E]' : 'text-[#1E3A8A]'
            }`}
          >
            {symbol}
          </span>
          <RoyalPortrait rank={symbol} />
          <span
            className={`absolute bottom-0.5 right-1.5 font-display font-black text-xs sm:text-base leading-none rotate-180 ${
              symbol === 'Q' ? 'text-[#DC2626]' : symbol === 'K' ? 'text-[#92400E]' : 'text-[#1E3A8A]'
            }`}
          >
            {symbol}
          </span>
        </>
      )}

      {/* Win Golden Burst */}
      {isWinning && (
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(254,240,138,0.55)_0%,rgba(250,204,21,0.2)_60%,transparent_100%)]" />
      )}
    </div>
  );
}

export function SuperAceGame({
  user,
  soundOn,
  onToggleSound,
  onBalanceUpdate,
  onBackHome,
}: SuperAceGameProps) {
  const [grid, setGrid] = useState<SuperAceCell[][]>(() => makePreviewGrid());
  const [minBet, setMinBet] = useState(5);
  const [maxBet, setMaxBet] = useState(15000);
  const [buyBonusEnabled, setBuyBonusEnabled] = useState(true);
  const [buyBonusPriceMultiplier, setBuyBonusPriceMultiplier] = useState(50);
  const [enabled, setEnabled] = useState(true);

  const [bet, setBet] = useState(100);
  const [freeSpinsLeft, setFreeSpinsLeft] = useState(0);
  const [freeGameActive, setFreeGameActive] = useState(false);
  const [freeGameTotalWin, setFreeGameTotalWin] = useState(0);
  const [activeMultStep, setActiveMultStep] = useState(0); // 0..3

  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoSpinsLeft, setAutoSpinsLeft] = useState(0);
  const [showAutoMenu, setShowAutoMenu] = useState(false);
  const [showBetPicker, setShowBetPicker] = useState(false);
  const [customBetInput, setCustomBetInput] = useState('100');
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const [winDisplay, setWinDisplay] = useState(0);
  const [winningKeys, setWinningKeys] = useState<Set<string>>(new Set());
  const [eliminatingKeys, setEliminatingKeys] = useState<Set<string>>(new Set());
  const [flippingKeys, setFlippingKeys] = useState<Set<string>>(new Set());
  const [dropActive, setDropActive] = useState(false);
  const [comboOverlay, setComboOverlay] = useState<{ label: string; amount: number; mult: number } | null>(null);
  const [bigWinBanner, setBigWinBanner] = useState<{ label: string; amount: number } | null>(null);
  const [freeIntroModal, setFreeIntroModal] = useState<{ awarded: number } | null>(null);
  const [freeSummaryModal, setFreeSummaryModal] = useState<{ totalWin: number } | null>(null);

  const [history, setHistory] = useState<MiniGameRoundLog[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [adminForced, setAdminForced] = useState<SuperAceForcedOutcome>('auto');
  const [adminSaving, setAdminSaving] = useState(false);

  const audioRef = useRef<ReturnType<typeof createSuperAceAudio> | null>(null);
  const soundOnRef = useRef(soundOn);
  const mountedRef = useRef(true);
  const autoRef = useRef(0);
  const spinningRef = useRef(false);
  const freeSpinsRef = useRef(0);

  soundOnRef.current = soundOn;
  autoRef.current = autoSpinsLeft;
  spinningRef.current = spinning;
  freeSpinsRef.current = freeSpinsLeft;

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, ms);
    });

  useEffect(() => {
    mountedRef.current = true;
    audioRef.current = createSuperAceAudio();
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
        buyBonusEnabled: boolean;
        buyBonusPriceMultiplier: number;
        freeSpinsRemaining: number;
        freeSpinBet: number;
        freeGameTotalWin: number;
        recent: MiniGameRoundLog[];
      }>('/api/games/super-ace/state');
      if (!mountedRef.current) return;
      setEnabled(res.enabled);
      setMinBet(res.minBet);
      setMaxBet(res.maxBet);
      setBuyBonusEnabled(res.buyBonusEnabled);
      setBuyBonusPriceMultiplier(res.buyBonusPriceMultiplier);
      setFreeSpinsLeft(res.freeSpinsRemaining || 0);
      setFreeGameActive((res.freeSpinsRemaining || 0) > 0);
      setFreeGameTotalWin(res.freeGameTotalWin || 0);
      if ((res.freeSpinsRemaining || 0) > 0 && res.freeSpinBet >= res.minBet) {
        setBet(res.freeSpinBet);
      } else {
        setBet((cur) => Math.max(res.minBet, Math.min(res.maxBet, cur)));
      }
      setHistory(res.recent || []);
    } catch {
      // ignore initial state load error
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const handleAdminForce = async (outcome: SuperAceForcedOutcome) => {
    if (user.role !== 'admin') return;
    setAdminSaving(true);
    try {
      await apiRequest('/api/admin/game-control/super_ace', {
        method: 'POST',
        body: JSON.stringify({ forceNextOutcome: outcome }),
      });
      setAdminForced(outcome);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Admin update failed');
    } finally {
      setAdminSaving(false);
    }
  };

  const applyBet = (val: number) => {
    if (freeGameActive || spinning) return;
    const clamped = Math.max(minBet, Math.min(maxBet, Math.round(val)));
    setBet(clamped);
    setCustomBetInput(String(clamped));
  };

  const executeSpin = useCallback(
    async (buyBonus = false) => {
      if (spinningRef.current) return;
      if (!enabled) {
        setErrorMsg('Super Ace is temporarily disabled by Admin.');
        setAutoSpinsLeft(0);
        return;
      }

      const wasFreeSpin = !buyBonus && freeSpinsRef.current > 0;
      const chargeAmt = buyBonus ? bet * buyBonusPriceMultiplier : wasFreeSpin ? 0 : bet;
      if (chargeAmt > user.balance) {
        setErrorMsg(
          buyBonus
            ? `Balance kam hai! Buy Bonus ke liye Rs ${chargeAmt.toLocaleString('en-PK')} chahiye.`
            : 'Balance kam hai! Deposit karke play karein.'
        );
        setAutoSpinsLeft(0);
        return;
      }

      setErrorMsg('');
      setSpinning(true);
      spinningRef.current = true;
      setWinningKeys(new Set());
      setEliminatingKeys(new Set());
      setFlippingKeys(new Set());
      setComboOverlay(null);
      setBigWinBanner(null);
      setActiveMultStep(0);
      if (!wasFreeSpin) setWinDisplay(0);
      setShowBetPicker(false);
      setShowAutoMenu(false);
      setShowBuyModal(false);

      if (soundOnRef.current) audioRef.current?.spinDeal();

      // Quick card shuffle visual while awaiting server response
      const shuffleTimer = window.setInterval(() => {
        if (!mountedRef.current) return;
        setGrid((prev) =>
          prev.map((col, c) =>
            col.map((_, r) => ({
              id: `shf-${Date.now()}-${c}-${r}`,
              symbol: NORMAL_SYMBOLS[Math.floor(Math.random() * NORMAL_SYMBOLS.length)],
              golden: c >= 1 && c <= 3 && Math.random() < 0.22,
            }))
          )
        );
      }, turbo ? 55 : 85);

      let res: SuperAceSpinResponse;
      try {
        res = await apiRequest<SuperAceSpinResponse>('/api/games/super-ace/spin', {
          method: 'POST',
          body: JSON.stringify({ bet, buyBonus }),
        });
      } catch (err) {
        window.clearInterval(shuffleTimer);
        if (mountedRef.current) {
          setErrorMsg(err instanceof Error ? err.message : 'Spin failed.');
          setSpinning(false);
          spinningRef.current = false;
          setAutoSpinsLeft(0);
        }
        return;
      }

      await sleep(turbo ? 170 : 340);
      window.clearInterval(shuffleTimer);
      if (!mountedRef.current) return;

      // Drop in initial authoritative grid
      setDropActive(true);
      setGrid(res.initialGrid);
      await sleep(turbo ? 160 : 300);
      setDropActive(false);

      // Reset admin quick chip back to Auto if consumed
      if (!wasFreeSpin && !buyBonus && adminForced !== 'auto') {
        setAdminForced('auto');
      }

      let runningWin = wasFreeSpin ? freeGameTotalWin : 0;
      let spinAccum = 0;

      // Play cascading elimination steps sequentially just like the video
      for (const step of res.cascades) {
        if (!mountedRef.current) break;
        const winSet = new Set<string>();
        step.wins.forEach((w) => w.cells.forEach(([c, r]) => winSet.add(`${c}:${r}`)));

        setActiveMultStep(Math.min(3, step.stepIndex));
        setWinningKeys(winSet);
        spinAccum = Math.round((spinAccum + step.stepWin) * 100) / 100;
        runningWin = Math.round((runningWin + step.stepWin) * 100) / 100;
        setWinDisplay(wasFreeSpin ? runningWin : spinAccum);
        setComboOverlay({
          label: `COMBO ${step.stepIndex + 1}`,
          amount: step.stepWin,
          mult: step.multiplier,
        });

        if (soundOnRef.current) {
          audioRef.current?.comboHit(step.stepIndex);
        }
        await sleep(turbo ? 320 : 620);

        // Flip golden cards into Wild / Big Wild and eliminate normal matched cards
        const flipSet = new Set<string>(step.flippedToWild.map(([c, r]) => `${c}:${r}`));
        const elimSet = new Set<string>(step.eliminatedCells.map(([c, r]) => `${c}:${r}`));
        if (flipSet.size > 0 && soundOnRef.current) {
          audioRef.current?.goldFlip();
        }
        setWinningKeys(new Set());
        setEliminatingKeys(elimSet);
        setFlippingKeys(flipSet);
        await sleep(turbo ? 170 : 280);

        // Refill grid with post-cascade gravity drop
        setEliminatingKeys(new Set());
        setFlippingKeys(new Set());
        setDropActive(true);
        setGrid(step.afterGrid);
        await sleep(turbo ? 170 : 300);
        setDropActive(false);
        setComboOverlay(null);
      }

      if (!mountedRef.current) return;

      // Sync wallet & Free Spins state from server
      onBalanceUpdate(res.balance);
      setFreeSpinsLeft(res.freeSpinsRemaining);
      setFreeGameTotalWin(res.freeGameTotalWin);

      if (res.scattersTriggered && res.freeSpinsAwarded > 0) {
        setFreeGameActive(true);
        if (soundOnRef.current) audioRef.current?.scatterChime();
        setFreeIntroModal({ awarded: res.freeSpinsAwarded });
        setAutoSpinsLeft(0);
      } else if (wasFreeSpin && res.freeSpinsRemaining === 0) {
        setFreeGameActive(false);
        setFreeSummaryModal({ totalWin: res.freeGameTotalWin });
        if (soundOnRef.current && res.freeGameTotalWin > 0) audioRef.current?.bigWin();
      } else if (res.winTier === 'jackpot' || res.winTier === 'mega' || res.winTier === 'big') {
        const label =
          res.winTier === 'jackpot'
            ? 'JACKPOT WIN'
            : res.winTier === 'mega'
            ? 'MEGA WIN'
            : 'BIG WIN';
        setBigWinBanner({ label, amount: res.spinWin });
        if (soundOnRef.current) audioRef.current?.bigWin();
        await sleep(turbo ? 750 : 1500);
        if (mountedRef.current) setBigWinBanner(null);
      }

      const newEntry: MiniGameRoundLog = {
        id: res.spinId,
        gameId: 'super_ace',
        gameTitle: 'Super Ace',
        userId: user.id,
        userName: user.name,
        betAmount: res.charged,
        multiplier: res.bet > 0 && res.spinWin > 0 ? Math.round((res.spinWin / res.bet) * 100) / 100 : 0,
        winAmount: res.spinWin,
        outcome: res.spinWin > 0 ? 'win' : 'loss',
        detail: res.scattersTriggered
          ? `SCATTER +${res.freeSpinsAwarded} FREE`
          : res.cascades.length > 0
          ? `${res.cascades.length} combo`
          : 'No match',
        createdAt: res.createdAt,
      };
      setHistory((prev) => [newEntry, ...prev].slice(0, 12));

      setSpinning(false);
      spinningRef.current = false;

      // Chain next Auto Spin if enabled and not blocked by Free Game modal
      if (!res.scattersTriggered && !wasFreeSpin && autoRef.current > 0) {
        const nextAuto = autoRef.current - 1;
        setAutoSpinsLeft(nextAuto);
        if (nextAuto > 0) {
          window.setTimeout(() => {
            if (mountedRef.current && autoRef.current > 0 && !spinningRef.current) {
              executeSpin(false);
            }
          }, turbo ? 180 : 420);
        }
      }
    },
    [
      adminForced,
      bet,
      buyBonusPriceMultiplier,
      enabled,
      freeGameTotalWin,
      onBalanceUpdate,
      turbo,
      user.balance,
      user.id,
      user.name,
    ]
  );

  // Auto-play during active Free Spins only when player clicks the Free Spin button or starts Free Game
  const handleStartFreeGame = () => {
    setFreeIntroModal(null);
    if (!spinningRef.current && freeSpinsRef.current > 0) {
      executeSpin(false);
    }
  };

  const activeLadder = freeGameActive ? FREE_MULTS : BASE_MULTS;
  const buyBonusCost = bet * buyBonusPriceMultiplier;

  return (
    <div className="relative min-h-[calc(100vh-3rem)] w-full overflow-hidden bg-[#061812] text-white flex flex-col">
      {/* Luxury emerald/obsidian felt casino backdrop */}
      <img
        src={superAceBgImg}
        alt=""
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-55"
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(245,185,66,0.16)_0%,rgba(4,24,18,0.72)_60%,rgba(2,10,8,0.95)_100%)]" />

      <div className="relative z-10 flex-1 flex flex-col max-w-2xl w-full mx-auto px-2 sm:px-4 pt-2 pb-4 gap-2">
        {/* Top Bar: Home, Multiplier Ladder, Buy Bonus */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onBackHome}
              className="h-8 pl-1.5 pr-2.5 rounded-full bg-black/60 border border-[#F5B942]/40 hover:border-[#F5B942] text-xs font-semibold text-[#FEF08A] inline-flex items-center gap-0.5 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Home
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
              className="w-8 h-8 rounded-full bg-black/60 border border-[#F5B942]/35 text-[#F5B942] flex items-center justify-center cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          <div className="font-display italic font-black text-base sm:text-xl tracking-tight bg-gradient-to-b from-[#FFF9C4] via-[#F5B942] to-[#B45309] bg-clip-text text-transparent drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            SUPER ACE
          </div>

          <button
            type="button"
            disabled={!buyBonusEnabled || freeGameActive || spinning}
            onClick={() => setShowBuyModal(true)}
            className="h-8 px-2.5 sm:px-3 rounded-lg bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#B45309] disabled:opacity-45 border border-[#FFFBEB]/80 text-[#3B1D00] font-display font-black text-[10px] sm:text-xs leading-tight shadow-[0_2px_12px_rgba(245,158,11,0.5)] cursor-pointer whitespace-nowrap"
          >
            BUY BONUS
          </button>
        </div>

        {/* Elimination Multiplier Ladder (exact video style) */}
        <div
          className={`mx-auto w-full max-w-md rounded-xl border px-2 py-1.5 flex items-center justify-between gap-2 transition-colors ${
            freeGameActive
              ? 'bg-gradient-to-r from-[#581C06]/90 via-[#92400E]/90 to-[#581C06]/90 border-[#FDE047]'
              : 'bg-black/65 border-[#F5B942]/45'
          }`}
        >
          <span className="text-[10px] sm:text-[11px] font-bold text-[#FDE047] whitespace-nowrap pl-1">
            {freeGameActive ? `FREE (${freeSpinsLeft})` : 'COMBO MULT'}
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {activeLadder.map((m, idx) => {
              const isActive = idx === activeMultStep && (spinning || winDisplay > 0);
              return (
                <div
                  key={m}
                  className={`px-2 sm:px-3 py-0.5 rounded-md font-display font-black text-xs sm:text-sm tabular-nums transition-all ${
                    isActive
                      ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#291002] scale-110 shadow-[0_0_14px_rgba(253,224,71,0.8)]'
                      : 'bg-black/45 text-[#FDE68A]/75 border border-[#F5B942]/25'
                  }`}
                >
                  ×{m}
                </div>
              );
            })}
          </div>
        </div>

        {/* Error banner */}
        {errorMsg && (
          <div className="rounded-lg bg-rose-950/90 border border-rose-500/50 px-3 py-1.5 text-center text-xs font-semibold text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Main 5×4 Playing Card Cabinet */}
        <div className="relative rounded-2xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#112A20]/95 via-[#071812]/95 to-[#0D2119]/95 p-1.5 sm:p-2.5 shadow-[0_0_32px_rgba(0,0,0,0.75),inset_0_0_24px_rgba(245,185,66,0.12)]">
          {/* Corner ornaments */}
          <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
            {Array.from({ length: COLS }).map((_, colIdx) => (
              <div key={colIdx} className="flex flex-col gap-1 sm:gap-1.5">
                {Array.from({ length: ROWS }).map((__, rowIdx) => {
                  const cell = grid[colIdx]?.[rowIdx];
                  if (!cell) return null;
                  const key = `${colIdx}:${rowIdx}`;
                  return (
                    <CardTile
                      key={cell.id}
                      cell={cell}
                      isWinning={winningKeys.has(key)}
                      isEliminating={eliminatingKeys.has(key)}
                      isFlipping={flippingKeys.has(key)}
                      isDropIn={dropActive}
                      dropDelayMs={colIdx * 28}
                    />
                  );
                })}
              </div>
            ))}
          </div>

          {/* Floating COMBO Win Overlay */}
          {comboOverlay && (
            <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center">
              <div className="px-3 py-0.5 rounded-full bg-black/80 border border-[#FDE047] font-display font-black text-xs sm:text-sm tracking-wider text-[#FDE047] shadow-lg mb-1">
                {comboOverlay.label} · ×{comboOverlay.mult}
              </div>
              <div className="font-display font-black text-4xl sm:text-6xl tabular-nums text-[#FEF08A] drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)] [text-shadow:0_0_18px_rgba(245,158,11,0.9)]">
                {formatMoney(comboOverlay.amount)}
              </div>
            </div>
          )}

          {/* Big Win / Mega Win / Jackpot Overlay */}
          {bigWinBanner && (
            <div className="pointer-events-none absolute inset-0 z-30 rounded-2xl bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1">
              <div className="font-display font-black text-2xl sm:text-4xl tracking-wider bg-gradient-to-b from-[#FEF9C3] via-[#FACC15] to-[#D97706] bg-clip-text text-transparent drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
                {bigWinBanner.label}
              </div>
              <div className="font-mono font-black text-3xl sm:text-5xl text-white tabular-nums drop-shadow-[0_2px_16px_rgba(250,204,21,0.95)]">
                Rs {formatMoney(bigWinBanner.amount)}
              </div>
            </div>
          )}
        </div>

        {/* WIN Strip right underneath reels (matches video) */}
        <div className="mx-auto w-full max-w-sm rounded-full bg-black/75 border border-[#F5B942]/45 px-4 py-1 flex items-center justify-center gap-2 text-xs sm:text-sm">
          <span className="font-display font-bold tracking-wider text-[#FDE047]">
            {freeGameActive ? 'FREE WIN' : 'WIN'}
          </span>
          <span className="font-mono font-black text-white tabular-nums text-sm sm:text-base">
            {formatMoney(winDisplay)}
          </span>
        </div>

        {/* Bottom HUD Control Bar */}
        <div className="rounded-2xl bg-[#0D1110]/90 border border-[#F5B942]/35 px-2.5 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          {/* Left: Rules + Bet Selector */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInfo(true)}
              aria-label="Game rules and history"
              className="w-9 h-9 rounded-full bg-[#1C2321] border border-[#F5B942]/35 text-[#FDE047] flex items-center justify-center cursor-pointer shrink-0"
            >
              <Info className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={freeGameActive || spinning}
              onClick={() => setShowBetPicker((v) => !v)}
              className="h-11 px-3 rounded-xl bg-[#18211E] hover:bg-[#22302B] disabled:opacity-55 border border-[#F5B942]/45 text-left cursor-pointer"
            >
              <div className="text-[9px] text-neutral-400 leading-none">BET (PKR)</div>
              <div className="font-mono font-black text-sm text-[#FEF08A] tabular-nums mt-0.5 leading-none">
                Rs {bet.toLocaleString('en-PK')}
              </div>
            </button>
          </div>

          {/* Center: Iconic Golden Circular SPIN Button */}
          <button
            type="button"
            disabled={spinning}
            onClick={() => executeSpin(false)}
            className={`relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full border-[3px] flex flex-col items-center justify-center cursor-pointer transition-transform active:scale-95 shrink-0 ${
              freeGameActive
                ? 'bg-gradient-to-b from-[#FEF08A] via-[#F97316] to-[#B45309] border-white shadow-[0_0_24px_rgba(249,115,22,0.85)]'
                : 'bg-gradient-to-b from-[#FEF9C3] via-[#F5B942] to-[#B45309] border-[#FFFBEB] shadow-[0_0_24px_rgba(245,185,66,0.7)]'
            } ${spinning ? 'opacity-75 scale-95' : 'hover:scale-105'}`}
          >
            {freeGameActive ? (
              <>
                <span className="font-display font-black text-lg leading-none text-[#291002] tabular-nums">
                  {freeSpinsLeft}
                </span>
                <span className="font-display font-black text-[8px] tracking-wider text-[#291002]">
                  FREE
                </span>
              </>
            ) : (
              <RefreshCw
                className={`w-7 h-7 sm:w-8 sm:h-8 text-[#3B1D00] stroke-[2.8] ${
                  spinning ? 'animate-spin' : ''
                }`}
              />
            )}
          </button>

          {/* Right: Turbo + Auto Spin */}
          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => setTurbo((t) => !t)}
              aria-label="Toggle Turbo Spin"
              className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                turbo
                  ? 'bg-[#F59E0B] border-[#FEF08A] text-black shadow-[0_0_12px_rgba(245,158,11,0.6)]'
                  : 'bg-[#1C2321] border-[#F5B942]/35 text-[#FDE047]'
              }`}
            >
              <Zap className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              disabled={freeGameActive}
              onClick={() => {
                if (autoSpinsLeft > 0) setAutoSpinsLeft(0);
                else setShowAutoMenu((v) => !v);
              }}
              className={`h-9 min-w-[44px] px-2 rounded-full border text-[11px] font-black cursor-pointer shrink-0 ${
                autoSpinsLeft > 0
                  ? 'bg-rose-600 border-rose-300 text-white'
                  : 'bg-[#1C2321] border-[#F5B942]/35 text-[#FDE047]'
              }`}
            >
              {autoSpinsLeft > 0 ? autoSpinsLeft : 'AUTO'}
            </button>

            {showAutoMenu && (
              <div className="absolute bottom-11 right-0 z-40 rounded-xl bg-[#101815] border border-[#F5B942]/50 p-1.5 flex gap-1 shadow-xl">
                {AUTO_SPIN_CHOICES.map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => {
                      setAutoSpinsLeft(cnt);
                      setShowAutoMenu(false);
                      if (!spinningRef.current) executeSpin(false);
                    }}
                    className="h-8 px-2.5 rounded-lg bg-[#1E2C27] hover:bg-[#F5B942] hover:text-black font-mono text-xs font-bold text-white cursor-pointer"
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Balance Footer Line */}
        <div className="flex items-center justify-between px-2 text-[11px] text-neutral-300">
          <span>
            Balance:{' '}
            <strong className="font-mono text-[#FEF08A] tabular-nums">
              Rs {formatMoney(user.balance)}
            </strong>
          </span>
          <span className="text-neutral-400">
            Limits: Rs {minBet}–{maxBet.toLocaleString('en-PK')} · 1024 Ways
          </span>
        </div>

        {/* Inline Bet Picker Panel */}
        {showBetPicker && (
          <div className="rounded-xl bg-[#0E1814] border border-[#F5B942]/45 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#FDE047]">
              <span>Select Bet Amount (PKR)</span>
              <button
                type="button"
                onClick={() => setShowBetPicker(false)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
              {BET_PRESETS.filter((p) => p >= minBet && p <= maxBet).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    applyBet(preset);
                    setShowBetPicker(false);
                  }}
                  className={`h-8 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                    bet === preset
                      ? 'bg-[#F5B942] border-[#FEF08A] text-black'
                      : 'bg-[#17241F] border-[#2C3F38] text-neutral-200 hover:border-[#F5B942]'
                  }`}
                >
                  {preset >= 1000 ? `${preset / 1000}K` : preset}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={minBet}
                max={maxBet}
                value={customBetInput}
                onChange={(e) => setCustomBetInput(e.target.value)}
                className="flex-1 h-8 px-2.5 rounded-lg bg-black/60 border border-[#2C3F38] font-mono text-xs text-white"
                placeholder={`${minBet} - ${maxBet}`}
              />
              <button
                type="button"
                onClick={() => {
                  const n = Number(customBetInput);
                  if (Number.isFinite(n)) applyBet(n);
                  setShowBetPicker(false);
                }}
                className="h-8 px-3 rounded-lg bg-[#F5B942] text-black text-xs font-bold cursor-pointer"
              >
                Set
              </button>
            </div>
          </div>
        )}

        {/* ADMIN ONLY QUICK FORCE BAR (Strictly hidden from players) */}
        {user.role === 'admin' && (
          <div className="rounded-xl bg-[#1A1307]/95 border border-[#F5B942]/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#F5B942] inline-flex items-center gap-1">
              <Shield className="w-3.5 h-3.5" />
              Admin Next Spin:
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'win', label: 'Win' },
                  { id: 'golden_wild', label: 'Golden Wild' },
                  { id: 'big_combo', label: 'Big Combo' },
                  { id: 'free_spins', label: 'Free Spins' },
                  { id: 'loss', label: 'Loss' },
                ] as Array<{ id: SuperAceForcedOutcome; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={adminSaving}
                  onClick={() => handleAdminForce(opt.id)}
                  className={`h-7 px-2 rounded-md text-[10px] font-bold border cursor-pointer ${
                    adminForced === opt.id
                      ? 'bg-[#F5B942] border-[#FEF08A] text-black'
                      : 'bg-black/50 border-[#F5B942]/25 text-neutral-200 hover:border-[#F5B942]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Buy Bonus Confirmation Modal */}
      {showBuyModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#11221B] border-2 border-[#F5B942] p-5 text-center space-y-4 shadow-2xl">
            <div className="font-display font-black text-xl text-[#FEF08A]">
              BUY FREE GAME
            </div>
            <p className="text-xs text-neutral-200 leading-relaxed">
              Guarantee <strong>3 Scatters</strong> and start <strong>10 Free Spins</strong> immediately with{' '}
              <strong>×2 · ×4 · ×6 · ×10</strong> Elimination Multipliers!
            </p>
            <div className="rounded-xl bg-black/50 border border-[#F5B942]/40 py-2.5 font-mono text-lg font-black text-[#FDE047] tabular-nums">
              Rs {formatMoney(buyBonusCost)}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowBuyModal(false)}
                className="h-10 rounded-xl bg-white/10 text-xs font-bold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeSpin(true)}
                className="h-10 rounded-xl bg-gradient-to-r from-[#FDE047] to-[#D97706] text-[#291002] font-display font-black text-sm cursor-pointer"
              >
                Buy Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONGRATS! FREE GAME Intro Overlay (exact video style) */}
      {freeIntroModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#FEF08A] bg-gradient-to-b from-[#0F5132] via-[#14532D] to-[#78350F] p-6 text-center space-y-3 shadow-[0_0_50px_rgba(250,204,21,0.5)]">
            <div className="font-display font-black text-2xl sm:text-3xl text-[#FEF08A] drop-shadow">
              CONGRATS!
            </div>
            <div className="font-display font-black text-lg text-white tracking-wider">
              FREE GAME
            </div>
            <div className="font-display font-black text-5xl text-[#FDE047] drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] tabular-nums">
              {freeIntroModal.awarded} SPINS
            </div>
            <div className="pt-1">
              <div className="text-[11px] font-bold text-[#FEF08A] mb-1">
                ELIMINATION MULTIPLIER
              </div>
              <div className="flex items-center justify-center gap-2 font-display font-black text-lg text-white">
                <span>×2</span>
                <span>×4</span>
                <span>×6</span>
                <span className="text-[#FDE047]">×10</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleStartFreeGame}
              className="mt-2 w-full h-11 rounded-xl bg-gradient-to-r from-[#FEF08A] via-[#F5B942] to-[#D97706] text-[#291002] font-display font-black text-base cursor-pointer shadow-lg"
            >
              Start Free Spins
            </button>
          </div>
        </div>
      )}

      {/* Free Game Summary Overlay */}
      {freeSummaryModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl border-2 border-[#FEF08A] bg-gradient-to-b from-[#14532D] to-[#0A1F16] p-6 text-center space-y-4 shadow-2xl">
            <div className="font-display font-black text-2xl text-[#FEF08A]">
              FREE GAME COMPLETE
            </div>
            <div className="font-mono font-black text-3xl text-white tabular-nums">
              Rs {formatMoney(freeSummaryModal.totalWin)}
            </div>
            <button
              type="button"
              onClick={() => setFreeSummaryModal(null)}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-[#FEF08A] to-[#D97706] text-[#291002] font-display font-black text-sm cursor-pointer"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Rules & Recent History Modal */}
      {showInfo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-2xl bg-[#101C17] border border-[#F5B942]/45 p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="font-display font-bold text-base text-[#FEF08A]">
                Super Ace Rules &amp; History
              </h3>
              <button
                type="button"
                onClick={() => setShowInfo(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-neutral-200 leading-relaxed">
              <p>
                <strong className="text-[#FDE047]">1,024 Ways:</strong> Match 3, 4, or 5 identical cards
                from left to right on adjacent columns to trigger cascading eliminations.
              </p>
              <p>
                <strong className="text-[#FDE047]">Golden Cards → WILD:</strong> Golden cards on columns
                2–4 flip into <strong>WILD</strong> (or rare <strong>BIG WILD</strong> that clones onto
                adjacent positions!) when they win.
              </p>
              <p>
                <strong className="text-[#FDE047]">Combo Multiplier:</strong> Normal spins climb{' '}
                <strong>×1 → ×2 → ×3 → ×5</strong>. Land <strong>3 Scatters</strong> for{' '}
                <strong>10 Free Spins</strong> with <strong>×2 → ×4 → ×6 → ×10</strong> multipliers!
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#FDE047]">Recent Spins</div>
              {history.length === 0 ? (
                <p className="text-xs text-neutral-400">No spins yet.</p>
              ) : (
                <div className="divide-y divide-white/10 text-xs">
                  {history.map((h) => (
                    <div key={h.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="text-neutral-300 truncate">{h.detail}</span>
                      <span
                        className={`font-mono font-bold tabular-nums shrink-0 ${
                          h.winAmount > 0 ? 'text-[#4ADE80]' : 'text-neutral-500'
                        }`}
                      >
                        {h.winAmount > 0 ? `+Rs ${formatMoney(h.winAmount)}` : 'Loss'}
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
