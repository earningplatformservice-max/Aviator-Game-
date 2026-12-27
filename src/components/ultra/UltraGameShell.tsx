import React, { useState } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { formatPKR } from '../../lib/api';
import type { UltraGameId } from '../../types';
import { isUltraAudioMuted, setUltraAudioMuted, ultraSfx } from './ultraAudio';
import { ULTRA_CLIENT_CATALOG } from './ultraCatalog';
import { ULTRA_IMAGE_COVERS } from './UltraCovers';

export interface UltraHistoryItem {
  id: string;
  bet: number;
  multiplier: number;
  winAmount: number;
  won: boolean;
  summary: string;
  createdAt: string;
}

interface UltraGameShellProps {
  gameId: UltraGameId;
  balance: number;
  history: UltraHistoryItem[];
  onBack: () => void;
  children: React.ReactNode;
}

export function UltraGameShell({
  gameId,
  balance,
  history,
  onBack,
  children,
}: UltraGameShellProps) {
  const meta = ULTRA_CLIENT_CATALOG[gameId];
  const heroCover = ULTRA_IMAGE_COVERS[gameId];
  const [muted, setMuted] = useState(isUltraAudioMuted());

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setUltraAudioMuted(next);
    if (!next) ultraSfx.click();
  };

  return (
    <div
      className="min-h-[calc(100vh-3rem)] text-white pb-16 relative overflow-x-hidden"
      style={{
        background: `radial-gradient(ellipse at 50% 0%, ${meta.bgFrom} 0%, #0D0E12 58%, #08090C 100%)`,
      }}
    >
      {/* Top Studio Header */}
      <div className="sticky top-12 z-20 bg-[#0B0C10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 h-12 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Lobby
            </button>
            <div className="min-w-0">
              <div className="font-display text-sm sm:text-base font-bold leading-none truncate">
                {meta.title}
              </div>
              <div className="text-[10px] text-neutral-400 truncate mt-0.5">
                {meta.provider} · {meta.subtitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="h-8 px-3 rounded-lg bg-[#16181F] border border-white/10 flex items-center gap-1.5 font-mono text-xs font-bold text-[#F5B942] tabular-nums">
              {formatPKR(balance)}
            </div>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center text-neutral-200 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Playfield */}
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pt-4 space-y-4">
        {heroCover && (
          <div className="relative h-24 sm:h-28 rounded-2xl overflow-hidden border border-white/15 shadow-2xl">
            <img
              src={heroCover}
              alt={meta.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-black/25 flex items-center justify-between px-4 sm:px-6">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-black text-white drop-shadow">
                  {meta.title}
                </h1>
                <p className="text-xs text-neutral-200 mt-0.5">{meta.tagline}</p>
              </div>
              <div
                className="hidden sm:block font-mono text-sm font-black px-3 py-1.5 rounded-lg border"
                style={{ borderColor: `${meta.accent}88`, color: meta.accent, backgroundColor: 'rgba(0,0,0,0.55)' }}
              >
                {meta.subtitle}
              </div>
            </div>
          </div>
        )}

        {children}

        {/* Recent Rounds History */}
        {history.length > 0 && (
          <div className="rounded-2xl bg-[#12141A]/90 border border-white/10 p-3.5 sm:p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-neutral-300">
              <span>Recent Rounds</span>
              <span className="font-mono text-neutral-500">{history.length} logged</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {history.slice(0, 12).map((h) => (
                <div
                  key={h.id}
                  title={h.summary}
                  className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-bold tabular-nums border ${
                    h.won
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-neutral-400'
                  }`}
                >
                  {h.won ? `${h.multiplier.toFixed(2)}×` : '0.00×'}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface BetChipBarProps {
  bet: number;
  minBet: number;
  maxBet: number;
  disabled?: boolean;
  onChange: (next: number) => void;
}

const PRESET_BETS = [20, 50, 100, 250, 500, 1000, 2500];

export function BetChipBar({ bet, minBet, maxBet, disabled, onChange }: BetChipBarProps) {
  const clamp = (v: number) => Math.max(minBet, Math.min(maxBet, Math.round(v)));
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center bg-[#090B0F] border border-white/15 rounded-xl px-3 h-10">
          <span className="text-[11px] text-neutral-400 mr-2 font-semibold">Rs</span>
          <input
            type="number"
            min={minBet}
            max={maxBet}
            disabled={disabled}
            value={bet}
            onChange={(e) => onChange(clamp(Number(e.target.value) || minBet))}
            className="w-full bg-transparent font-mono text-sm font-bold text-white focus:outline-none tabular-nums"
          />
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => { ultraSfx.click(); onChange(clamp(bet / 2)); }}
          className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 font-mono text-xs font-bold cursor-pointer disabled:opacity-40"
        >
          ½
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => { ultraSfx.click(); onChange(clamp(bet * 2)); }}
          className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 font-mono text-xs font-bold cursor-pointer disabled:opacity-40"
        >
          2×
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PRESET_BETS.filter((v) => v >= minBet && v <= maxBet).map((val) => (
          <button
            key={val}
            type="button"
            disabled={disabled}
            onClick={() => { ultraSfx.click(); onChange(val); }}
            className={`h-7 px-2.5 rounded-lg font-mono text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
              bet === val
                ? 'bg-[#F5B942] border-[#FDE68A] text-[#111214]'
                : 'bg-[#171A22] border-white/10 text-neutral-300 hover:border-white/30'
            }`}
          >
            {val >= 1000 ? `${val / 1000}K` : val}
          </button>
        ))}
      </div>
    </div>
  );
}
