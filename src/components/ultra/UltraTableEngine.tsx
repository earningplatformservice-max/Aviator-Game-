import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { apiRequest, formatPKR } from '../../lib/api';
import type { UltraGameId } from '../../types';
import { ultraSfx } from './ultraAudio';
import { ULTRA_CLIENT_CATALOG } from './ultraCatalog';
import { BetChipBar, UltraGameShell, UltraHistoryItem } from './UltraGameShell';

interface PlayingCardData {
  rank: number;
  label: string;
  suit: 'S' | 'H' | 'D' | 'C';
  color: 'red' | 'black';
}

const SUIT_GLYPH: Record<'S' | 'H' | 'D' | 'C', string> = { S: '♠', H: '♥', D: '♦', C: '♣' };

function LinenCard({ card, hidden }: { card?: PlayingCardData; hidden?: boolean }) {
  if (hidden || !card) {
    return (
      <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl bg-gradient-to-br from-[#7F1D1D] via-[#450A0A] to-[#1F0707] border-2 border-[#D4A24C] shadow-2xl flex items-center justify-center">
        <div className="w-11 h-16 sm:w-14 sm:h-20 rounded-md border border-[#F5B942]/45 bg-[radial-gradient(circle,rgba(245,185,66,0.22),transparent)]" />
      </div>
    );
  }
  const red = card.color === 'red';
  return (
    <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl bg-gradient-to-br from-white via-[#F9FAFB] to-[#E5E7EB] border-2 border-[#D4A24C] shadow-[0_14px_26px_rgba(0,0,0,0.65)] p-1.5 sm:p-2 flex flex-col justify-between select-none">
      <div className={`font-display text-sm sm:text-base font-black leading-none ${red ? 'text-[#DC2626]' : 'text-[#0F172A]'}`}>
        {card.label}
        <span className="ml-0.5 text-xs">{SUIT_GLYPH[card.suit]}</span>
      </div>
      <div className={`text-3xl sm:text-4xl text-center leading-none ${red ? 'text-[#DC2626]' : 'text-[#0F172A]'}`}>
        {SUIT_GLYPH[card.suit]}
      </div>
      <div className={`font-display text-xs font-black leading-none self-end rotate-180 ${red ? 'text-[#DC2626]' : 'text-[#0F172A]'}`}>
        {card.label}
      </div>
    </div>
  );
}

interface UltraTableEngineProps {
  gameId: UltraGameId;
  onBack: () => void;
  onBalanceChange: (b: number) => void;
}

export function UltraTableEngine({ gameId, onBack, onBalanceChange }: UltraTableEngineProps) {
  const meta = ULTRA_CLIENT_CATALOG[gameId];
  const isFanTan = gameId === 'fan_tan_live';
  const isWar = gameId === 'casino_war';
  const isHiLo = gameId === 'poker_hi_lo_pro';

  const [balance, setBalance] = useState(0);
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [choice, setChoice] = useState(isFanTan ? '1' : isHiLo ? 'high' : 'main');
  const [dealing, setDealing] = useState(false);
  const [playerCards, setPlayerCards] = useState<PlayingCardData[]>([]);
  const [dealerCards, setDealerCards] = useState<PlayingCardData[]>([]);
  const [playerLabel, setPlayerLabel] = useState('');
  const [dealerLabel, setDealerLabel] = useState('');
  const [beadInfo, setBeadInfo] = useState<{ totalBeads: number; resultNumber: number } | null>(null);
  const [resultMsg, setResultMsg] = useState('');
  const [wonLast, setWonLast] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<UltraHistoryItem[]>([]);

  useEffect(() => {
    void apiRequest<{
      balance: number;
      config: { minBet: number; maxBet: number };
      history: UltraHistoryItem[];
    }>(`/api/ultra/${gameId}/state`).then((res) => {
      setBalance(res.balance);
      onBalanceChange(res.balance);
      setMinBet(res.config.minBet);
      setMaxBet(res.config.maxBet);
      setBet((b) => Math.max(res.config.minBet, Math.min(res.config.maxBet, b)));
      setHistory(res.history || []);
    }).catch(() => {});
  }, [gameId, onBalanceChange]);

  const handleDeal = async (overrideChoice?: string) => {
    if (dealing) return;
    setError('');
    setDealing(true);
    setWonLast(null);
    ultraSfx.cardFlip();
    try {
      const res = await apiRequest<{
        won: boolean;
        winAmount: number;
        multiplier: number;
        balance: number;
        summary: string;
        payload: {
          playerCards?: PlayingCardData[];
          dealerCards?: PlayingCardData[];
          playerLabel?: string;
          dealerLabel?: string;
          totalBeads?: number;
          resultNumber?: number;
        };
        entry: UltraHistoryItem;
      }>(`/api/ultra/${gameId}/play`, {
        method: 'POST',
        body: JSON.stringify({ bet, choice: overrideChoice ?? choice }),
      });

      await new Promise((r) => window.setTimeout(r, 420));
      setBalance(res.balance);
      onBalanceChange(res.balance);
      setHistory((prev) => [res.entry, ...prev].slice(0, 20));
      setWonLast(res.won);
      if (isFanTan) {
        setBeadInfo({
          totalBeads: res.payload.totalBeads || 36,
          resultNumber: res.payload.resultNumber || 1,
        });
      } else {
        setPlayerCards(res.payload.playerCards || []);
        setDealerCards(res.payload.dealerCards || []);
        setPlayerLabel(res.payload.playerLabel || '');
        setDealerLabel(res.payload.dealerLabel || '');
      }
      setResultMsg(
        res.won
          ? `YOU WON +${formatPKR(res.winAmount)} (${res.multiplier.toFixed(2)}×) · ${res.summary}`
          : res.summary
      );
      if (res.won) ultraSfx.win();
      else ultraSfx.loss();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Deal failed.');
    } finally {
      setDealing(false);
    }
  };

  return (
    <UltraGameShell gameId={gameId} balance={balance} history={history} onBack={onBack}>
      <div className="rounded-2xl border-[6px] border-[#4A2B16] shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Luxury Felt Surface */}
        <div
          className="p-5 sm:p-8 min-h-[300px] flex flex-col items-center justify-center gap-6 relative"
          style={{
            background: `radial-gradient(ellipse at center, ${meta.bgFrom} 0%, ${meta.bgTo} 100%)`,
          }}
        >
          <div className="absolute inset-4 rounded-2xl border border-[#F5B942]/25 pointer-events-none" />

          {isFanTan ? (
            <div className="text-center space-y-5 z-10">
              <div className="flex flex-wrap justify-center gap-2 max-w-sm mx-auto">
                {Array.from({ length: beadInfo ? Math.min(28, beadInfo.totalBeads) : 20 }).map((_, i) => (
                  <span
                    key={i}
                    className={`w-4 h-4 rounded-full border border-white/60 shadow-inner ${
                      i >= 24 ? 'bg-[#F5B942]' : 'bg-gradient-to-br from-white to-stone-300'
                    }`}
                  />
                ))}
              </div>
              <div className="font-mono text-4xl font-black text-[#FDE047] tabular-nums">
                {beadInfo ? `FAN ${beadInfo.resultNumber}` : 'PICK 1–4'}
              </div>
              <div className="grid grid-cols-4 gap-2 max-w-xs mx-auto">
                {['1', '2', '3', '4'].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => { ultraSfx.click(); setChoice(num); }}
                    className={`h-11 rounded-xl font-display font-black text-base border-2 cursor-pointer ${
                      choice === num
                        ? 'bg-[#F5B942] border-[#FEF08A] text-[#111214]'
                        : 'bg-black/40 border-white/25 text-white'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="w-full max-w-xl space-y-6 z-10">
              {/* Dealer Row */}
              <div className="text-center space-y-2">
                <div className="text-[11px] font-mono tracking-widest text-[#F5B942]">
                  {isHiLo ? 'BASE CARD' : 'DEALER'} {dealerLabel ? `· ${dealerLabel}` : ''}
                </div>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {dealerCards.length > 0
                    ? dealerCards.map((c, i) => <LinenCard key={i} card={c} />)
                    : [0, 1, 2].slice(0, isWar || isHiLo ? 1 : 3).map((k) => <LinenCard key={k} hidden />)}
                </div>
              </div>

              {/* Divider Result Banner */}
              <div className="text-center">
                <div
                  className={`inline-block px-4 py-1.5 rounded-lg text-xs font-bold border ${
                    wonLast === true
                      ? 'bg-emerald-500/20 border-emerald-300/60 text-emerald-200'
                      : wonLast === false
                      ? 'bg-rose-500/20 border-rose-300/60 text-rose-200'
                      : 'bg-black/40 border-white/15 text-neutral-200'
                  }`}
                >
                  {resultMsg || 'Place your bet & tap DEAL'}
                </div>
              </div>

              {/* Player Row */}
              <div className="text-center space-y-2">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {playerCards.length > 0
                    ? playerCards.map((c, i) => <LinenCard key={i} card={c} />)
                    : [0, 1, 2].slice(0, isWar || isHiLo ? 1 : 3).map((k) => <LinenCard key={k} hidden />)}
                </div>
                <div className="text-[11px] font-mono tracking-widest text-white">
                  {isHiLo ? 'DRAWN CARD' : 'PLAYER'} {playerLabel ? `· ${playerLabel}` : ''}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Control Bar */}
        <div className="p-4 sm:p-5 bg-[#12141B] border-t border-white/10 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-end">
          <BetChipBar bet={bet} minBet={minBet} maxBet={maxBet} disabled={dealing} onChange={setBet} />
          <div className="flex items-center gap-2 flex-wrap">
            {isWar && (
              <button
                type="button"
                onClick={() => { ultraSfx.click(); setChoice((c) => (c === 'tie' ? 'main' : 'tie')); }}
                className={`h-12 px-4 rounded-xl border text-xs font-bold cursor-pointer ${
                  choice === 'tie'
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-white/5 border-white/15 text-neutral-300'
                }`}
              >
                Tie 10× {choice === 'tie' ? 'ON' : 'OFF'}
              </button>
            )}
            {isHiLo ? (
              <>
                <button
                  type="button"
                  disabled={dealing}
                  onClick={() => void handleDeal('high')}
                  className="h-12 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-black text-sm cursor-pointer disabled:opacity-50"
                >
                  HIGHER ▲
                </button>
                <button
                  type="button"
                  disabled={dealing}
                  onClick={() => void handleDeal('low')}
                  className="h-12 px-6 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-black text-sm cursor-pointer disabled:opacity-50"
                >
                  LOWER ▼
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={dealing}
                onClick={() => void handleDeal()}
                className="h-12 px-8 rounded-xl bg-gradient-to-r from-[#F5B942] to-[#D97706] hover:brightness-110 text-[#111214] font-display font-black text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4 fill-current" />
                {dealing ? 'Dealing...' : isFanTan ? 'REVEAL' : 'DEAL'}
              </button>
            )}
          </div>
        </div>
        {error && <div className="px-4 pb-3 bg-[#12141B] text-xs text-rose-400">{error}</div>}
      </div>
    </UltraGameShell>
  );
}
