import React from 'react';
import minesCoverImg from '../../assets/images/mines_cover_1798076956888.jpg';
import plinkoCoverImg from '../../assets/images/plinko_cover_1798076956700.jpg';
import dragonTigerCoverImg from '../../assets/images/dragon_tiger_cover_1798076957929.jpg';
import andarBaharCoverImg from '../../assets/images/andar_bahar_cover_1798076957303.jpg';
import towerCoverImg from '../../assets/images/tower_cover_1798076957643.jpg';
import luckyWheelCoverImg from '../../assets/images/lucky_wheel_cover_1798076959296.jpg';
import type { ArcadeGameId } from '../../types';

export const ARCADE_IMAGE_COVERS: Partial<Record<ArcadeGameId, string>> = {
  mines: minesCoverImg,
  plinko: plinkoCoverImg,
  dragon_tiger: dragonTigerCoverImg,
  andar_bahar: andarBaharCoverImg,
  tower: towerCoverImg,
  lucky_wheel: luckyWheelCoverImg,
};

// High-craft custom illustrated covers for the 4 games without raster assets
// (keeps production build ultra-compact while looking rich & authentic).
export function ArcadeVectorCover({ gameId }: { gameId: ArcadeGameId }) {
  if (gameId === 'hilo') {
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#1E3A8A_0%,#0F172A_62%,#070B14_100%)] flex items-center justify-center overflow-hidden">
        <div className="relative flex items-center justify-center">
          <div className="w-20 h-28 rounded-xl bg-white border-2 border-[#D4A24C] shadow-2xl -rotate-12 -translate-x-4 flex flex-col justify-between p-2 text-[#DC2626]">
            <span className="font-display font-black text-base leading-none">A♥</span>
            <span className="text-3xl text-center leading-none">♥</span>
            <span className="font-display font-black text-sm leading-none self-end rotate-180">A♥</span>
          </div>
          <div className="w-20 h-28 rounded-xl bg-white border-2 border-[#F5B942] shadow-2xl rotate-12 translate-x-4 -ml-10 flex flex-col justify-between p-2 text-[#111827]">
            <span className="font-display font-black text-base leading-none">K♠</span>
            <span className="text-3xl text-center leading-none">♠</span>
            <span className="font-display font-black text-sm leading-none self-end rotate-180">K♠</span>
          </div>
        </div>
        <div className="absolute top-6 inset-x-0 flex justify-center gap-4 font-display text-lg font-black">
          <span className="text-[#4ADE80]">▲ HI</span>
          <span className="text-[#FF5470]">▼ LO</span>
        </div>
      </div>
    );
  }

  if (gameId === 'limbo') {
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#4C1D95_0%,#1E1B4B_55%,#090814_100%)] flex flex-col items-center justify-center overflow-hidden">
        <svg viewBox="0 0 180 180" className="w-36 h-36 opacity-90">
          <defs>
            <linearGradient id="limboArc" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="60%" stopColor="#EC4899" />
              <stop offset="100%" stopColor="#F5B942" />
            </linearGradient>
          </defs>
          <path d="M 20 140 Q 80 120 155 25" fill="none" stroke="url(#limboArc)" strokeWidth="8" strokeLinecap="round" />
          <circle cx="155" cy="25" r="9" fill="#FDE047" />
        </svg>
        <div className="font-mono text-4xl font-black text-white tracking-tight -mt-12 drop-shadow-[0_0_20px_rgba(167,139,250,0.85)]">
          100×
        </div>
      </div>
    );
  }

  if (gameId === 'dice') {
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#065F46_0%,#064E3B_50%,#051A14_100%)] flex items-center justify-center overflow-hidden">
        <div className="relative flex items-center gap-2">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-white to-neutral-200 border-2 border-[#F5B942] shadow-2xl -rotate-12 grid grid-cols-3 grid-rows-3 p-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
            <span />
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
            <span />
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] justify-self-center self-center" />
            <span />
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
            <span />
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
          </div>
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-white to-neutral-200 border-2 border-emerald-300 shadow-2xl rotate-12 translate-y-4 grid grid-cols-3 grid-rows-3 p-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
            <span />
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
            <span />
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
            <span />
            <span className="w-2.5 h-2.5 rounded-full bg-[#111827] justify-self-center self-center" />
          </div>
        </div>
      </div>
    );
  }

  // coin_flip
  return (
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#78350F_0%,#2E1605_60%,#110803_100%)] flex items-center justify-center overflow-hidden">
      <div className="w-28 h-28 rounded-full border-4 border-[#FEF08A] bg-gradient-to-br from-[#FDE047] via-[#F59E0B] to-[#92400E] shadow-[0_0_40px_rgba(245,185,66,0.65)] flex flex-col items-center justify-center">
        <span className="font-display text-2xl font-black text-[#451A03]">PKR</span>
        <span className="text-[10px] font-bold tracking-widest text-[#451A03]/80">FLIP 2×</span>
      </div>
    </div>
  );
}
