import React from 'react';
import { ChevronLeft, Wallet } from 'lucide-react';
import { formatPKR } from '../../lib/api';

export interface ArcadeHistoryItem {
  id: string;
  gameId: string;
  userName: string;
  bet: number;
  multiplier: number;
  winAmount: number;
  won: boolean;
  summary: string;
  createdAt: string;
}

export interface PlayingCard {
  rank: number;
  label: string;
  suit: 'S' | 'H' | 'D' | 'C';
  color: 'red' | 'black';
}

// Lightweight Web Audio tone synth for crisp casino SFX (no external MP3 bloat).
let sharedAudioCtx: AudioContext | null = null;
export function playArcadeSfx(
  kind: 'click' | 'win' | 'big_win' | 'lose' | 'tick' | 'flip'
) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;

    const blip = (freq: number, dur: number, type: OscillatorType, gainAmt: number, delay = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(gainAmt, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur);
    };

    if (kind === 'click') blip(520, 0.06, 'triangle', 0.06);
    else if (kind === 'tick') blip(880, 0.03, 'square', 0.025);
    else if (kind === 'flip') {
      blip(420, 0.06, 'sine', 0.06);
      blip(680, 0.08, 'sine', 0.05, 0.05);
    } else if (kind === 'win') {
      blip(523, 0.12, 'triangle', 0.09);
      blip(659, 0.12, 'triangle', 0.09, 0.08);
      blip(784, 0.22, 'triangle', 0.1, 0.16);
    } else if (kind === 'big_win') {
      [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.22, 'triangle', 0.11, i * 0.08));
    } else if (kind === 'lose') {
      blip(220, 0.18, 'sawtooth', 0.07);
      blip(155, 0.24, 'sawtooth', 0.07, 0.1);
    }
  } catch {
    // Audio blocked by browser policy
  }
}

export function ArcadeHeader({
  title,
  subtitle,
  balance,
  onBack,
  accentColor = '#F5B942',
}: {
  title: string;
  subtitle: string;
  balance: number;
  onBack: () => void;
  accentColor?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#13141A] border-b border-white/10">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          className="h-9 px-3 rounded-xl bg-[#1E2028] hover:bg-[#282B36] border border-white/10 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer shrink-0"
        >
          <ChevronLeft className="w-4 h-4" />
          Back
        </button>
        <div className="min-w-0">
          <h1
            className="font-display text-base sm:text-lg font-bold text-white truncate"
            style={{ textShadow: `0 0 16px ${accentColor}40` }}
          >
            {title}
          </h1>
          <p className="text-[11px] text-neutral-400 truncate">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1C1E26] border border-[#28B800]/35 shrink-0">
        <Wallet className="w-3.5 h-3.5 text-[#4ADE80]" />
        <span className="font-mono text-xs sm:text-sm font-bold text-[#4ADE80] tabular-nums">
          {formatPKR(balance)}
        </span>
      </div>
    </div>
  );
}

const QUICK_AMOUNTS = [50, 100, 200, 500, 1000, 5000];

export function BetAmountBar({
  bet,
  minBet,
  maxBet,
  balance,
  disabled,
  onChange,
}: {
  bet: number;
  minBet: number;
  maxBet: number;
  balance: number;
  disabled?: boolean;
  onChange: (next: number) => void;
}) {
  const clampBet = (v: number) =>
    Math.round(Math.min(maxBet, Math.max(minBet, v)));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] text-neutral-400">
        <span>Bet Amount (PKR)</span>
        <span className="font-mono tabular-nums">
          Min {minBet} · Max {maxBet}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          min={minBet}
          max={maxBet}
          value={bet}
          disabled={disabled}
          onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value) || 0)))}
          className="h-11 flex-1 min-w-0 px-3.5 rounded-xl bg-[#0D0E12] border border-white/15 text-sm font-mono font-bold text-white tabular-nums focus:outline-none focus:border-[#F5B942] disabled:opacity-50"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(clampBet(bet / 2))}
          className="h-11 px-3 rounded-xl bg-[#23252E] hover:bg-[#2F3240] text-xs font-semibold text-neutral-200 cursor-pointer disabled:opacity-40"
        >
          1/2
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(clampBet(bet * 2))}
          className="h-11 px-3 rounded-xl bg-[#23252E] hover:bg-[#2F3240] text-xs font-semibold text-neutral-200 cursor-pointer disabled:opacity-40"
        >
          2×
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(clampBet(balance))}
          className="h-11 px-3 rounded-xl bg-[#23252E] hover:bg-[#2F3240] text-xs font-semibold text-[#F5B942] cursor-pointer disabled:opacity-40"
        >
          Max
        </button>
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {QUICK_AMOUNTS.map((amt) => (
          <button
            key={amt}
            type="button"
            disabled={disabled || amt < minBet || amt > maxBet}
            onClick={() => onChange(amt)}
            className={`h-8 rounded-lg text-[11px] font-mono font-semibold tabular-nums transition-colors cursor-pointer disabled:opacity-35 ${
              bet === amt
                ? 'bg-[#F5B942] text-black'
                : 'bg-[#1F212A] hover:bg-[#2A2D38] text-neutral-300 border border-white/5'
            }`}
          >
            {amt >= 1000 ? `${amt / 1000}K` : amt}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CardFace({
  card,
  faceDown = false,
  highlight = false,
  size = 'lg',
}: {
  card?: PlayingCard | null;
  faceDown?: boolean;
  highlight?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'sm'
      ? 'w-12 h-16 rounded-lg text-sm'
      : size === 'md'
      ? 'w-16 h-24 rounded-xl text-lg'
      : 'w-24 h-36 sm:w-28 sm:h-40 rounded-2xl text-2xl';

  if (faceDown || !card) {
    return (
      <div
        className={`${dims} shrink-0 border-2 border-[#D4A24C]/70 bg-gradient-to-br from-[#7A1228] via-[#4C0A19] to-[#2B060F] shadow-xl flex items-center justify-center relative overflow-hidden`}
      >
        <div className="absolute inset-1.5 rounded-lg border border-[#F5B942]/40 bg-[radial-gradient(circle_at_center,rgba(245,185,66,0.22),transparent_70%)]" />
        <span className="font-display text-xs font-bold tracking-widest text-[#F5B942]/90">
          AP
        </span>
      </div>
    );
  }

  const suitSymbol =
    card.suit === 'H' ? '♥' : card.suit === 'D' ? '♦' : card.suit === 'C' ? '♣' : '♠';
  const colorClass = card.color === 'red' ? 'text-[#D61C3A]' : 'text-[#16181F]';

  return (
    <div
      className={`${dims} shrink-0 bg-gradient-to-br from-[#FFFFFF] via-[#F7F6F1] to-[#EBE6D8] border-2 flex flex-col justify-between p-2 shadow-2xl select-none transition-transform duration-300 ${
        highlight
          ? 'border-[#F5B942] ring-2 ring-[#F5B942]/60 scale-105'
          : 'border-[#D8D3C6]'
      }`}
    >
      <div className={`font-display font-bold leading-none ${colorClass} flex items-center gap-0.5`}>
        <span className={size === 'sm' ? 'text-xs' : size === 'md' ? 'text-base' : 'text-xl'}>
          {card.label}
        </span>
        <span className={size === 'sm' ? 'text-xs' : size === 'md' ? 'text-sm' : 'text-base'}>
          {suitSymbol}
        </span>
      </div>
      <div className={`text-center font-bold leading-none ${colorClass} ${size === 'sm' ? 'text-xl' : size === 'md' ? 'text-3xl' : 'text-5xl'}`}>
        {suitSymbol}
      </div>
      <div className={`font-display font-bold leading-none rotate-180 self-end ${colorClass} flex items-center gap-0.5`}>
        <span className={size === 'sm' ? 'text-[10px]' : size === 'md' ? 'text-xs' : 'text-base'}>
          {card.label}
        </span>
        <span className={size === 'sm' ? 'text-[10px]' : size === 'md' ? 'text-xs' : 'text-sm'}>
          {suitSymbol}
        </span>
      </div>
    </div>
  );
}

export function HistoryStrip({ items }: { items: ArcadeHistoryItem[] }) {
  if (items.length === 0) {
    return (
      <div className="text-[11px] text-neutral-500 text-center py-2">
        No rounds played yet. Place a bet to start.
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
      {items.slice(0, 14).map((h) => (
        <span
          key={h.id}
          title={h.summary}
          className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold whitespace-nowrap shrink-0 tabular-nums border ${
            h.won
              ? 'bg-[#28B800]/15 border-[#28B800]/35 text-[#6BFF4F]'
              : 'bg-[#1D1F28] border-white/10 text-neutral-400'
          }`}
        >
          {h.multiplier > 0 ? `${h.multiplier.toFixed(2)}×` : '0×'}
        </span>
      ))}
    </div>
  );
}
