import React, { useEffect, useState } from 'react';
import { apiRequest, formatPKR } from '../../lib/api';
import {
  ArcadeHeader,
  BetAmountBar,
  CardFace,
  HistoryStrip,
  playArcadeSfx,
  type ArcadeHistoryItem,
  type PlayingCard,
} from '../arcade/arcadeUi';

interface GameProps {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}

// ============================================================
// 1. VIP BACCARAT (Punto Banco)
// ============================================================
export function BaccaratGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [side, setSide] = useState<'player' | 'banker' | 'tie' | 'player_pair' | 'banker_pair'>('player');
  const [dealing, setDealing] = useState(false);
  const [playerCards, setPlayerCards] = useState<PlayingCard[]>([]);
  const [bankerCards, setBankerCards] = useState<PlayingCard[]>([]);
  const [scores, setScores] = useState<{ p: number; b: number; winner: string } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/trending/baccarat/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const handleDeal = async () => {
    setDealing(true);
    setError(null);
    setStatus(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{
        result: {
          player: PlayingCard[];
          banker: PlayingCard[];
          pTotal: number;
          bTotal: number;
          winner: string;
          won: boolean;
          push: boolean;
          winAmount: number;
          multiplier: number;
        };
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/trending/baccarat/play', {
        method: 'POST',
        body: JSON.stringify({ amount: bet, side }),
      });
      await new Promise((r) => window.setTimeout(r, 420));
      setPlayerCards(res.result.player);
      setBankerCards(res.result.banker);
      setScores({ p: res.result.pTotal, b: res.result.bTotal, winner: res.result.winner });
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      if (res.result.won) {
        playArcadeSfx(res.result.multiplier >= 8 ? 'big_win' : 'win');
        setStatus(`Won ${formatPKR(res.result.winAmount)} (${res.result.multiplier}×)`);
      } else if (res.result.push) {
        playArcadeSfx('click');
        setStatus('Tie Push — Stake Refunded');
      } else {
        playArcadeSfx('lose');
        setStatus(`${res.result.winner.toUpperCase()} Wins (${res.result.pTotal} vs ${res.result.bTotal})`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Deal failed.');
    } finally {
      setDealing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="VIP Baccarat" subtitle="Punto Banco · Natural 8/9 · Pair 11×" balance={balance} onBack={onBack} accentColor="#10B981" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_top,#0F5132_0%,#06301D_65%,#041A10_100%)] border-2 border-[#D4A24C]/60 p-5 sm:p-6 shadow-2xl space-y-5">
          <div className="grid grid-cols-2 gap-4 items-start">
            <div className="text-center space-y-2.5">
              <div className="flex items-center justify-center gap-2 text-xs font-bold tracking-wider text-sky-300">
                <span>PLAYER</span>
                {scores && <span className="font-mono text-base text-white">{scores.p}</span>}
              </div>
              <div className="flex justify-center gap-2 min-h-[96px] items-center">
                {playerCards.length > 0
                  ? playerCards.map((c, i) => <CardFace key={i} card={c} size="md" />)
                  : <CardFace faceDown size="md" />}
              </div>
            </div>
            <div className="text-center space-y-2.5">
              <div className="flex items-center justify-center gap-2 text-xs font-bold tracking-wider text-rose-300">
                <span>BANKER</span>
                {scores && <span className="font-mono text-base text-white">{scores.b}</span>}
              </div>
              <div className="flex justify-center gap-2 min-h-[96px] items-center">
                {bankerCards.length > 0
                  ? bankerCards.map((c, i) => <CardFace key={i} card={c} size="md" />)
                  : <CardFace faceDown size="md" />}
              </div>
            </div>
          </div>

          {status && (
            <div className="text-center font-display text-sm sm:text-base font-bold text-[#FDE047]">
              {status}
            </div>
          )}

          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {([
              { id: 'player', label: 'Player', odds: '2.00×', cls: 'from-sky-600 to-blue-800 border-sky-400' },
              { id: 'tie', label: 'Tie', odds: '8.00×', cls: 'from-emerald-600 to-emerald-900 border-emerald-400' },
              { id: 'banker', label: 'Banker', odds: '1.95×', cls: 'from-rose-600 to-red-900 border-rose-400' },
              { id: 'player_pair', label: 'P. Pair', odds: '11.0×', cls: 'from-slate-700 to-slate-900 border-sky-400/60' },
              { id: 'banker_pair', label: 'B. Pair', odds: '11.0×', cls: 'from-slate-700 to-slate-900 border-rose-400/60' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSide(opt.id)}
                className={`py-2.5 px-2 rounded-xl bg-gradient-to-b ${opt.cls} border text-center cursor-pointer transition-transform ${
                  side === opt.id ? 'ring-2 ring-[#FDE047] scale-[1.03]' : 'opacity-75 hover:opacity-100'
                }`}
              >
                <div className="text-xs font-bold text-white">{opt.label}</div>
                <div className="font-mono text-[11px] text-[#FDE047]">{opt.odds}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400 font-semibold">{error}</div>}
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={dealing} onChange={setBet} />
          <button
            type="button"
            disabled={dealing}
            onClick={handleDeal}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#16A34A] hover:brightness-110 font-display text-sm font-black text-black cursor-pointer disabled:opacity-50"
          >
            {dealing ? 'Dealing Cards...' : `Deal Hand (${formatPKR(bet)})`}
          </button>
        </div>

        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 2. BLACKJACK 21
// ============================================================
export function BlackjackGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [active, setActive] = useState<{
    bet: number;
    doubled: boolean;
    player: PlayingCard[];
    playerTotal: number;
    dealerUp: PlayingCard;
  } | null>(null);
  const [finalState, setFinalState] = useState<{
    player: PlayingCard[];
    dealer: PlayingCard[];
    playerTotal: number;
    dealerTotal: number;
    outcome: string;
    winAmount: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{
      minBet: number;
      maxBet: number;
      balance: number;
      history: ArcadeHistoryItem[];
      activeSession: typeof active;
    }>('/api/games/trending/blackjack/state').then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      if (s.activeSession) setActive(s.activeSession);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const startHand = async () => {
    setBusy(true);
    setError(null);
    setFinalState(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{
        finished: boolean;
        session?: typeof active;
        result?: typeof finalState;
        balance: number;
        history?: ArcadeHistoryItem[];
      }>('/api/games/trending/blackjack/start', {
        method: 'POST',
        body: JSON.stringify({ amount: bet }),
      });
      onBalanceChange(res.balance);
      if (res.finished && res.result) {
        setActive(null);
        setFinalState(res.result);
        setHistory(res.history || []);
        playArcadeSfx(res.result.winAmount > 0 ? 'big_win' : 'lose');
      } else if (res.session) {
        setActive(res.session);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Start failed.');
    } finally {
      setBusy(false);
    }
  };

  const act = async (action: 'hit' | 'stand' | 'double') => {
    setBusy(true);
    setError(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{
        finished: boolean;
        session?: typeof active;
        result?: typeof finalState;
        balance: number;
        history?: ArcadeHistoryItem[];
      }>('/api/games/trending/blackjack/action', {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      onBalanceChange(res.balance);
      if (res.finished && res.result) {
        setActive(null);
        setFinalState(res.result);
        setHistory(res.history || []);
        playArcadeSfx(res.result.outcome === 'win' ? 'win' : res.result.outcome === 'push' ? 'click' : 'lose');
      } else if (res.session) {
        setActive(res.session);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const dealerCards = finalState ? finalState.dealer : active ? [active.dealerUp] : [];
  const playerCards = finalState ? finalState.player : active ? active.player : [];

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Blackjack 21" subtitle="Classic VIP · Blackjack Pays 2.5× · Dealer Stands on 17" balance={balance} onBack={onBack} accentColor="#F5B942" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_center,#115E38_0%,#062E1B_72%,#03140C_100%)] border-2 border-[#D4A24C]/70 p-6 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="text-xs font-bold tracking-wider text-neutral-300">
              DEALER {finalState ? `· ${finalState.dealerTotal}` : ''}
            </div>
            <div className="flex justify-center gap-2 min-h-[96px] items-center">
              {dealerCards.length > 0 ? (
                <>
                  {dealerCards.map((c, i) => <CardFace key={i} card={c} size="md" />)}
                  {!finalState && <CardFace faceDown size="md" />}
                </>
              ) : (
                <CardFace faceDown size="md" />
              )}
            </div>
          </div>

          {finalState && (
            <div className="text-center font-display text-lg font-black text-[#FDE047]">
              {finalState.outcome === 'blackjack'
                ? `BLACKJACK! Won ${formatPKR(finalState.winAmount)}`
                : finalState.outcome === 'win'
                ? `You Win ${formatPKR(finalState.winAmount)}`
                : finalState.outcome === 'push'
                ? 'Push — Stake Returned'
                : finalState.outcome === 'bust'
                ? 'Bust! Over 21'
                : 'Dealer Wins'}
            </div>
          )}

          <div className="text-center space-y-2">
            <div className="text-xs font-bold tracking-wider text-[#FDE047]">
              YOUR HAND {active ? `· ${active.playerTotal}` : finalState ? `· ${finalState.playerTotal}` : ''}
            </div>
            <div className="flex justify-center gap-2 min-h-[96px] items-center flex-wrap">
              {playerCards.length > 0
                ? playerCards.map((c, i) => <CardFace key={i} card={c} size="md" />)
                : <CardFace faceDown size="md" />}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400 font-semibold">{error}</div>}
          {active ? (
            <div className="grid grid-cols-3 gap-2.5">
              <button type="button" disabled={busy} onClick={() => act('hit')} className="h-12 rounded-xl bg-[#28B800] hover:brightness-110 font-display text-sm font-black text-black cursor-pointer">
                Hit
              </button>
              <button type="button" disabled={busy} onClick={() => act('stand')} className="h-12 rounded-xl bg-[#F5B942] hover:brightness-110 font-display text-sm font-black text-black cursor-pointer">
                Stand
              </button>
              <button type="button" disabled={busy || active.player.length !== 2} onClick={() => act('double')} className="h-12 rounded-xl bg-sky-500 hover:brightness-110 font-display text-sm font-black text-white cursor-pointer disabled:opacity-40">
                Double 2×
              </button>
            </div>
          ) : (
            <>
              <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
              <button type="button" disabled={busy} onClick={startHand} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F5B942] to-[#D97706] hover:brightness-110 font-display text-sm font-black text-black cursor-pointer">
                {busy ? 'Dealing...' : `Deal Blackjack (${formatPKR(bet)})`}
              </button>
            </>
          )}
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 3. TEEN PATTI (3-Card Showdown)
// ============================================================
export function TeenPattiGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [side, setSide] = useState<'player' | 'dealer' | 'pair_plus'>('player');
  const [dealing, setDealing] = useState(false);
  const [result, setResult] = useState<{
    player: PlayingCard[];
    dealer: PlayingCard[];
    playerHand: string;
    dealerHand: string;
    winner: string;
    won: boolean;
    multiplier: number;
    winAmount: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/trending/teen_patti/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const handlePlay = async () => {
    setDealing(true);
    setError(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{ result: NonNullable<typeof result>; balance: number; history: ArcadeHistoryItem[] }>(
        '/api/games/trending/teen_patti/play',
        { method: 'POST', body: JSON.stringify({ amount: bet, side }) }
      );
      await new Promise((r) => window.setTimeout(r, 380));
      setResult(res.result);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      playArcadeSfx(res.result.won ? (res.result.multiplier >= 6 ? 'big_win' : 'win') : 'lose');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Deal failed.');
    } finally {
      setDealing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Teen Patti" subtitle="Royal 3-Card · Trail 10× · Pair Plus up to 40×" balance={balance} onBack={onBack} accentColor="#DC2626" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_top,#7F1D1D_0%,#3B0A0A_68%,#140404_100%)] border-2 border-[#F5B942]/65 p-5 sm:p-6 shadow-2xl space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="text-center space-y-2">
              <div className="text-xs font-bold text-[#FDE047]">PLAYER {result ? `· ${result.playerHand}` : ''}</div>
              <div className="flex justify-center gap-2">
                {result ? result.player.map((c, i) => <CardFace key={i} card={c} size="md" />) : [0, 1, 2].map((i) => <CardFace key={i} faceDown size="md" />)}
              </div>
            </div>
            <div className="text-center space-y-2">
              <div className="text-xs font-bold text-rose-300">DEALER {result ? `· ${result.dealerHand}` : ''}</div>
              <div className="flex justify-center gap-2">
                {result ? result.dealer.map((c, i) => <CardFace key={i} card={c} size="md" />) : [0, 1, 2].map((i) => <CardFace key={i} faceDown size="md" />)}
              </div>
            </div>
          </div>

          {result && (
            <div className="text-center font-display text-base font-black text-[#FDE047]">
              {result.won ? `Won ${formatPKR(result.winAmount)} (${result.multiplier}×)` : `${result.winner.toUpperCase()} Wins`}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'player', label: 'Player', odds: '2×–10×' },
              { id: 'pair_plus', label: 'Pair Plus', odds: 'Up to 40×' },
              { id: 'dealer', label: 'Dealer', odds: '2.00×' },
            ] as const).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSide(o.id)}
                className={`py-2.5 rounded-xl border text-center cursor-pointer ${
                  side === o.id ? 'bg-[#F5B942] text-black border-[#FEF08A]' : 'bg-black/35 text-white border-white/15'
                }`}
              >
                <div className="text-xs font-bold">{o.label}</div>
                <div className="font-mono text-[10px] opacity-80">{o.odds}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={dealing} onChange={setBet} />
          <button type="button" disabled={dealing} onClick={handlePlay} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#DC2626] to-[#991B1B] font-display text-sm font-black text-white cursor-pointer">
            {dealing ? 'Dealing...' : `Show Cards (${formatPKR(bet)})`}
          </button>
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 4. ROYAL VIDEO POKER (Jacks or Better)
// ============================================================
export function RoyalPokerGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [hand, setHand] = useState<PlayingCard[]>([]);
  const [held, setHeld] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [outcome, setOutcome] = useState<{ handName: string; multiplier: number; winAmount: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[]; activeSession: { bet: number; hand: PlayingCard[] } | null }>(
      '/api/games/trending/royal_poker/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      if (s.activeSession) {
        setHand(s.activeSession.hand);
        setBet(s.activeSession.bet);
        setPlaying(true);
      }
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const deal = async () => {
    setBusy(true);
    setError(null);
    setOutcome(null);
    setHeld([]);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{ session: { hand: PlayingCard[] }; balance: number }>(
        '/api/games/trending/royal_poker/start',
        { method: 'POST', body: JSON.stringify({ amount: bet }) }
      );
      setHand(res.session.hand);
      setPlaying(true);
      onBalanceChange(res.balance);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Deal failed.');
    } finally {
      setBusy(false);
    }
  };

  const draw = async () => {
    setBusy(true);
    setError(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{ result: { hand: PlayingCard[]; handName: string; won: boolean; multiplier: number; winAmount: number }; balance: number; history: ArcadeHistoryItem[] }>(
        '/api/games/trending/royal_poker/action',
        { method: 'POST', body: JSON.stringify({ held }) }
      );
      setHand(res.result.hand);
      setPlaying(false);
      setHeld([]);
      setOutcome(res.result);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      playArcadeSfx(res.result.won ? (res.result.multiplier >= 9 ? 'big_win' : 'win') : 'lose');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Draw failed.');
    } finally {
      setBusy(false);
    }
  };

  const toggleHold = (idx: number) => {
    if (!playing) return;
    playArcadeSfx('click');
    setHeld((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Royal Poker" subtitle="Jacks or Better · Royal Flush 250×" balance={balance} onBack={onBack} accentColor="#F5B942" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_top,#1E293B_0%,#0B1120_75%)] border-2 border-[#D4A24C]/60 p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-[10px] font-mono text-center text-neutral-300">
            {[
              ['Royal Flush', '250×'],
              ['Str. Flush', '50×'],
              ['4 of Kind', '25×'],
              ['Full House', '9×'],
              ['Flush / Str', '6×/4×'],
            ].map(([name, pay]) => (
              <div key={name} className="py-1.5 rounded-lg bg-black/35 border border-white/10">
                <div className="text-neutral-400">{name}</div>
                <div className="text-[#FDE047] font-bold">{pay}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-5 gap-2 sm:gap-3 pt-2">
            {(hand.length > 0 ? hand : [null, null, null, null, null]).map((c, idx) => {
              const isHeld = held.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleHold(idx)}
                  className={`flex flex-col items-center gap-1.5 cursor-pointer transition-transform ${isHeld ? '-translate-y-2' : ''}`}
                >
                  {c ? <CardFace card={c} size="sm" /> : <CardFace faceDown size="sm" />}
                  <span className={`text-[10px] font-bold tracking-wider ${isHeld ? 'text-[#FDE047]' : 'text-neutral-500'}`}>
                    {isHeld ? 'HOLD' : playing ? 'TAP' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {outcome && (
            <div className="text-center font-display text-base font-black text-[#FDE047]">
              {outcome.handName} {outcome.winAmount > 0 ? `· Won ${formatPKR(outcome.winAmount)}` : ''}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          {playing ? (
            <button type="button" disabled={busy} onClick={draw} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#16A34A] font-display text-sm font-black text-black cursor-pointer">
              {busy ? 'Drawing...' : `Draw Cards (${held.length} Held)`}
            </button>
          ) : (
            <>
              <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
              <button type="button" disabled={busy} onClick={deal} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F5B942] to-[#D97706] font-display text-sm font-black text-black cursor-pointer">
                Deal 5 Cards ({formatPKR(bet)})
              </button>
            </>
          )}
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}

// ============================================================
// 5. RED DOG (Card Spread)
// ============================================================
export function RedDogGame({ balance, onBalanceChange, onBack }: GameProps) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(50000);
  const [bet, setBet] = useState(100);
  const [session, setSession] = useState<{
    bet: number;
    card1: PlayingCard;
    card2: PlayingCard;
    spread: number;
    payoutMult: number;
  } | null>(null);
  const [result, setResult] = useState<{
    card1: PlayingCard;
    card2: PlayingCard;
    card3?: PlayingCard;
    won?: boolean;
    outcome?: string;
    multiplier: number;
    winAmount: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[]; activeSession: typeof session }>(
      '/api/games/trending/red_dog/state'
    ).then((s) => {
      setMinBet(s.minBet);
      setMaxBet(s.maxBet);
      setHistory(s.history || []);
      if (s.activeSession) setSession(s.activeSession);
      onBalanceChange(s.balance);
    }).catch(() => {});
  }, [onBalanceChange]);

  const start = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{ finished: boolean; session?: typeof session; result?: typeof result; balance: number; history?: ArcadeHistoryItem[] }>(
        '/api/games/trending/red_dog/start',
        { method: 'POST', body: JSON.stringify({ amount: bet }) }
      );
      onBalanceChange(res.balance);
      if (res.finished && res.result) {
        setResult(res.result);
        setHistory(res.history || []);
        playArcadeSfx(res.result.multiplier > 1 ? 'big_win' : 'click');
      } else if (res.session) {
        setSession(res.session);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Start failed.');
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (raise: boolean) => {
    setBusy(true);
    setError(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{ result: NonNullable<typeof result>; balance: number; history: ArcadeHistoryItem[] }>(
        '/api/games/trending/red_dog/action',
        { method: 'POST', body: JSON.stringify({ raise }) }
      );
      setSession(null);
      setResult(res.result);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      playArcadeSfx(res.result.won ? 'win' : 'lose');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  };

  const c1 = session?.card1 || result?.card1;
  const c2 = session?.card2 || result?.card2;
  const c3 = result?.card3;

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader title="Red Dog" subtitle="Hit Between the Cards · Up to 12× on Trips" balance={balance} onBack={onBack} accentColor="#EF4444" />
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_center,#7F1D1D_0%,#2A0909_70%,#100303_100%)] border-2 border-[#D4A24C]/60 p-6 flex flex-col items-center gap-5">
          <div className="flex items-center justify-center gap-4">
            {c1 ? <CardFace card={c1} size="lg" /> : <CardFace faceDown size="lg" />}
            {c3 ? <CardFace card={c3} size="lg" /> : <CardFace faceDown size="lg" />}
            {c2 ? <CardFace card={c2} size="lg" /> : <CardFace faceDown size="lg" />}
          </div>
          {session && (
            <div className="text-center text-sm font-bold text-[#FDE047]">
              Spread: {session.spread} cards · Payout {session.payoutMult}×
            </div>
          )}
          {result && (
            <div className="text-center font-display text-base font-black text-[#FDE047]">
              {result.won
                ? `In Between! Won ${formatPKR(result.winAmount)} (${result.multiplier}×)`
                : result.outcome === 'push'
                ? 'Push — Stake Returned'
                : 'Missed the Spread'}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#16171E] border border-white/10 p-4 space-y-3">
          {error && <div className="text-xs text-rose-400">{error}</div>}
          {session ? (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" disabled={busy} onClick={() => resolve(false)} className="h-12 rounded-xl bg-[#26272B] hover:bg-[#32343A] font-display text-sm font-black text-white cursor-pointer">
                Call (Reveal)
              </button>
              <button type="button" disabled={busy} onClick={() => resolve(true)} className="h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#16A34A] font-display text-sm font-black text-black cursor-pointer">
                Raise 2× ({formatPKR(session.bet * 2)})
              </button>
            </div>
          ) : (
            <>
              <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={busy} onChange={setBet} />
              <button type="button" disabled={busy} onClick={start} className="w-full h-12 rounded-xl bg-gradient-to-r from-[#EF4444] to-[#B91C1C] font-display text-sm font-black text-white cursor-pointer">
                Deal Red Dog ({formatPKR(bet)})
              </button>
            </>
          )}
        </div>
        <HistoryStrip items={history} />
      </div>
    </div>
  );
}
