import React from 'react';
import baccaratCoverImg from '../../assets/images/baccarat_cover_1798078595827.jpg';
import blackjackCoverImg from '../../assets/images/blackjack_cover_1798078597687.jpg';
import sicBoCoverImg from '../../assets/images/sic_bo_cover_1798078598837.jpg';
import teenPattiCoverImg from '../../assets/images/teen_patti_cover_1798078598028.jpg';
import olympusSlotsCoverImg from '../../assets/images/olympus_slots_cover_1798078598386.jpg';
import goalStrikeCoverImg from '../../assets/images/goal_strike_cover_1798078599793.jpg';
import type { TrendingGameId } from '../../types';

export const TRENDING_IMAGE_COVERS: Partial<Record<TrendingGameId, string>> = {
  baccarat: baccaratCoverImg,
  blackjack: blackjackCoverImg,
  sic_bo: sicBoCoverImg,
  teen_patti: teenPattiCoverImg,
  olympus_slots: olympusSlotsCoverImg,
  goal_strike: goalStrikeCoverImg,
};

export const TRENDING_GAME_ID_LIST: TrendingGameId[] = [
  'olympus_slots',
  'baccarat',
  'blackjack',
  'sic_bo',
  'teen_patti',
  'goal_strike',
  'color_prediction',
  'balloon_pop',
  'fortune_54',
  'keno',
  'royal_poker',
  'scratch_card',
  'vault_heist',
  'red_dog',
];

export const TRENDING_SUBTITLES: Record<TrendingGameId, string> = {
  olympus_slots: 'ZEUS · UP TO 500×',
  baccarat: 'VIP TABLE · 11×',
  blackjack: 'LIVE 21 · 2.5×',
  sic_bo: '3 DICE · UP TO 150×',
  teen_patti: '3 CARD · UP TO 40×',
  goal_strike: 'PENALTY · 30.7×',
  color_prediction: 'TRADE · UP TO 9×',
  balloon_pop: 'PUMP · UP TO 100×',
  fortune_54: 'SHOW · UP TO 41×',
  keno: '40 BALLS · 250×',
  royal_poker: 'POKER · UP TO 250×',
  scratch_card: 'SCRATCH · 50×',
  vault_heist: 'SAFE · UP TO 80×',
  red_dog: 'SPREAD · UP TO 12×',
};

export function TrendingVectorCover({ gameId }: { gameId: TrendingGameId }) {
  if (gameId === 'color_prediction') {
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#3B0764_0%,#111827_58%,#06080F_100%)] flex flex-col items-center justify-center gap-4 overflow-hidden">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#22C55E] to-[#15803D] border-2 border-emerald-200/80 shadow-[0_0_24px_rgba(34,197,94,0.65)] flex items-center justify-center font-display font-black text-white text-lg">
            5
          </div>
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#A855F7] to-[#6B21A8] border-2 border-purple-200/80 shadow-[0_0_28px_rgba(168,85,247,0.75)] flex items-center justify-center font-display font-black text-white text-2xl -translate-y-2">
            0
          </div>
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#EF4444] to-[#991B1B] border-2 border-rose-200/80 shadow-[0_0_24px_rgba(239,68,68,0.65)] flex items-center justify-center font-display font-black text-white text-lg">
            8
          </div>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] font-bold tracking-widest text-neutral-300">
          <span className="text-emerald-400">GREEN</span>
          <span>·</span>
          <span className="text-purple-400">VIOLET</span>
          <span>·</span>
          <span className="text-rose-400">RED</span>
        </div>
      </div>
    );
  }

  if (gameId === 'balloon_pop') {
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#92400E_0%,#291205_60%,#0B0603_100%)] flex flex-col items-center justify-center overflow-hidden">
        <svg viewBox="0 0 180 220" className="w-32 h-40">
          <defs>
            <radialGradient id="balGrad" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </radialGradient>
          </defs>
          <path d="M90 156 Q 82 178 96 196 Q 88 208 92 218" fill="none" stroke="#FDE68A" strokeWidth="2.5" opacity="0.7" />
          <polygon points="84,148 96,148 90,158" fill="#B45309" />
          <ellipse cx="90" cy="88" rx="56" ry="62" fill="url(#balGrad)" />
          <ellipse cx="70" cy="64" rx="14" ry="22" fill="#FFFFFF" opacity="0.32" transform="rotate(-22 70 64)" />
          <text x="90" y="97" textAnchor="middle" fill="#451A03" fontSize="24" fontWeight="900" fontFamily="monospace">
            12.5×
          </text>
        </svg>
      </div>
    );
  }

  if (gameId === 'fortune_54') {
    const colors = ['#F59E0B', '#2563EB', '#DC2626', '#10B981', '#8B5CF6', '#FACC15'];
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#422006_0%,#1C0F06_60%,#090604_100%)] flex items-center justify-center overflow-hidden">
        <div className="relative w-36 h-36 rounded-full border-4 border-[#F5B942] shadow-[0_0_38px_rgba(245,185,66,0.55)] overflow-hidden">
          <svg viewBox="0 0 120 120" className="w-full h-full">
            {Array.from({ length: 18 }).map((_, i) => {
              const a1 = (i * 20 * Math.PI) / 180;
              const a2 = ((i + 1) * 20 * Math.PI) / 180;
              const x1 = 60 + 58 * Math.cos(a1);
              const y1 = 60 + 58 * Math.sin(a1);
              const x2 = 60 + 58 * Math.cos(a2);
              const y2 = 60 + 58 * Math.sin(a2);
              return (
                <path
                  key={i}
                  d={`M60,60 L${x1},${y1} A58,58 0 0,1 ${x2},${y2} Z`}
                  fill={colors[i % colors.length]}
                  stroke="#0F172A"
                  strokeWidth="1"
                />
              );
            })}
            <circle cx="60" cy="60" r="18" fill="#111827" stroke="#F5B942" strokeWidth="3" />
            <text x="60" y="65" textAnchor="middle" fill="#FDE047" fontSize="13" fontWeight="900" fontFamily="monospace">
              40×
            </text>
          </svg>
        </div>
        <div className="absolute top-6 w-0 h-0 border-l-[9px] border-l-transparent border-r-[9px] border-r-transparent border-t-[16px] border-t-white drop-shadow" />
      </div>
    );
  }

  if (gameId === 'keno') {
    const balls = [7, 14, 21, 33, 38, 12];
    const styles = [
      'from-blue-400 to-blue-800',
      'from-amber-300 to-amber-700',
      'from-emerald-400 to-emerald-800',
      'from-rose-400 to-rose-800',
      'from-purple-400 to-purple-800',
      'from-cyan-300 to-blue-700',
    ];
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#1D4ED8_0%,#0F172A_60%,#050914_100%)] flex items-center justify-center overflow-hidden">
        <div className="grid grid-cols-3 gap-2.5">
          {balls.map((n, i) => (
            <div
              key={n}
              className={`w-11 h-11 rounded-full bg-gradient-to-br ${styles[i]} border border-white/40 shadow-lg flex items-center justify-center font-mono font-black text-white text-base`}
            >
              {n}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (gameId === 'royal_poker') {
    const hand = [
      { l: '10', s: '♠', c: 'text-[#111827]' },
      { l: 'J', s: '♠', c: 'text-[#111827]' },
      { l: 'Q', s: '♠', c: 'text-[#111827]' },
      { l: 'K', s: '♠', c: 'text-[#111827]' },
      { l: 'A', s: '♠', c: 'text-[#DC2626]' },
    ];
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#1E293B_0%,#0B1120_65%,#04060C_100%)] flex items-center justify-center overflow-hidden">
        <div className="relative flex items-center justify-center -space-x-6">
          {hand.map((c, idx) => (
            <div
              key={c.l}
              className="w-12 h-20 rounded-lg bg-white border-2 border-[#D4A24C] shadow-xl flex flex-col justify-between p-1"
              style={{ transform: `rotate(${(idx - 2) * 8}deg) translateY(${Math.abs(idx - 2) * 4}px)` }}
            >
              <span className={`font-display text-xs font-black leading-none ${c.c}`}>{c.l}</span>
              <span className={`text-lg text-center leading-none ${c.c}`}>{c.s}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (gameId === 'scratch_card') {
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#713F12_0%,#291A06_65%,#0B0803_100%)] flex items-center justify-center overflow-hidden">
        <div className="w-36 h-24 rounded-xl bg-gradient-to-br from-[#FDE047] via-[#D97706] to-[#78350F] border-2 border-[#FEF08A] shadow-[0_0_32px_rgba(251,191,36,0.5)] p-2.5 flex flex-col justify-between -rotate-6">
          <div className="h-3 rounded bg-white/30 w-16" />
          <div className="grid grid-cols-3 gap-1.5">
            <div className="h-8 rounded bg-white/85 flex items-center justify-center text-sm font-black text-amber-600">◆</div>
            <div className="h-8 rounded bg-gradient-to-br from-slate-300 to-slate-500 flex items-center justify-center text-[9px] font-bold text-slate-800">
              SCRATCH
            </div>
            <div className="h-8 rounded bg-white/85 flex items-center justify-center text-sm font-black text-amber-600">◆</div>
          </div>
          <div className="text-[10px] font-mono font-black text-[#451A03] text-right">50× GOLD</div>
        </div>
      </div>
    );
  }

  if (gameId === 'vault_heist') {
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#065F46_0%,#0F172A_62%,#050911_100%)] flex items-center justify-center overflow-hidden">
        <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-[#475569] to-[#1E293B] border-4 border-[#10B981] shadow-[0_0_32px_rgba(16,185,129,0.45)] flex items-center justify-center relative">
          <div className="w-16 h-16 rounded-full border-4 border-[#F5B942] bg-[#0F172A] flex items-center justify-center">
            <div className="w-8 h-1.5 rounded-full bg-[#FDE047] rotate-45" />
            <div className="w-8 h-1.5 rounded-full bg-[#FDE047] -rotate-45 absolute" />
          </div>
        </div>
      </div>
    );
  }

  // red_dog
  return (
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#7F1D1D_0%,#1F0B0E_60%,#0A0405_100%)] flex items-center justify-center overflow-hidden">
      <div className="flex items-center gap-2">
        <div className="w-14 h-20 rounded-lg bg-white border-2 border-[#D4A24C] shadow-xl flex flex-col justify-between p-1.5 text-[#111827]">
          <span className="font-display text-xs font-black">4♣</span>
          <span className="text-xl text-center">♣</span>
        </div>
        <div className="w-14 h-20 rounded-lg bg-gradient-to-br from-[#F59E0B] to-[#991B1B] border-2 border-[#FEF08A] shadow-2xl flex items-center justify-center font-display font-black text-white text-xl -translate-y-2">
          ?
        </div>
        <div className="w-14 h-20 rounded-lg bg-white border-2 border-[#D4A24C] shadow-xl flex flex-col justify-between p-1.5 text-[#DC2626]">
          <span className="font-display text-xs font-black">K♥</span>
          <span className="text-xl text-center">♥</span>
        </div>
      </div>
    </div>
  );
}
