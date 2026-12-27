import React, { useEffect, useState } from 'react';
import { apiRequest, formatPKR } from '../../lib/api';
import {
  ArcadeHeader,
  ArcadeHistoryItem,
  BetAmountBar,
  CardFace,
  HistoryStrip,
  playArcadeSfx,
  PlayingCard,
} from './arcadeUi';

// ============================================================
// 1. DRAGON TIGER
// ============================================================
export function DragonTigerGame({
  balance,
  onBalanceChange,
  onBack,
}: {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(25000);
  const [bet, setBet] = useState(100);
  const [pick, setPick] = useState<'dragon' | 'tiger' | 'tie' | 'suited_tie'>('dragon');
  const [dragonCard, setDragonCard] = useState<PlayingCard | null>(null);
  const [tigerCard, setTigerCard] = useState<PlayingCard | null>(null);
  const [winner, setWinner] = useState<string | null>(null);
  const [dealing, setDealing] = useState(false);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [notice, setNotice] = useState<{ kind: 'win' | 'lose' | 'err'; text: string } | null>(null);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/arcade/dragon_tiger/state'
    )
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
      })
      .catch(() => {});
  }, [onBalanceChange]);

  const handleDeal = async () => {
    setDealing(true);
    setNotice(null);
    setWinner(null);
    setDragonCard(null);
    setTigerCard(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{
        dragonCard: PlayingCard;
        tigerCard: PlayingCard;
        winner: string;
        multiplier: number;
        winAmount: number;
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/arcade/dragon_tiger/play', {
        method: 'POST',
        body: JSON.stringify({ bet, pick }),
      });

      await new Promise((r) => setTimeout(r, 320));
      setDragonCard(res.dragonCard);
      playArcadeSfx('flip');
      await new Promise((r) => setTimeout(r, 380));
      setTigerCard(res.tigerCard);
      setWinner(res.winner);
      onBalanceChange(res.balance);
      setHistory(res.history || []);

      if (res.winAmount > 0) {
        playArcadeSfx(res.multiplier >= 8 ? 'big_win' : 'win');
        setNotice({
          kind: 'win',
          text: `${res.winner.replace('_', ' ').toUpperCase()}! Won ${formatPKR(res.winAmount)} (${res.multiplier}×)`,
        });
      } else {
        playArcadeSfx('lose');
        setNotice({ kind: 'lose', text: `${res.winner.replace('_', ' ').toUpperCase()} wins this hand.` });
      }
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Deal failed.' });
    } finally {
      setDealing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader
        title="Dragon Tiger"
        subtitle="Royal Felt Showdown · Dragon 2× · Tie 8× · Suited Tie 50×"
        balance={balance}
        onBack={onBack}
        accentColor="#E5092F"
      />
      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        <div className="rounded-2xl bg-[radial-gradient(ellipse_at_center,#124634_0%,#0B261C_60%,#081410_100%)] border-2 border-[#C89B42]/45 p-5 sm:p-8 flex flex-col justify-between gap-6">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            <div className="flex flex-col items-center gap-2.5">
              <span className="font-display text-sm sm:text-base font-bold text-[#F5B942] tracking-wider">
                DRAGON
              </span>
              <CardFace card={dragonCard} faceDown={!dragonCard} highlight={winner === 'dragon'} />
            </div>

            <div className="font-display text-xl sm:text-2xl font-black text-white/35 px-2">
              VS
            </div>

            <div className="flex flex-col items-center gap-2.5">
              <span className="font-display text-sm sm:text-base font-bold text-[#FF5470] tracking-wider">
                TIGER
              </span>
              <CardFace card={tigerCard} faceDown={!tigerCard} highlight={winner === 'tiger'} />
            </div>
          </div>

          {notice && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-center ${
                notice.kind === 'win'
                  ? 'bg-[#28B800]/25 border border-[#6BFF4F]/45 text-[#B4FFA7]'
                  : notice.kind === 'lose'
                  ? 'bg-[#E5092F]/25 border border-[#FF5470]/45 text-rose-100'
                  : 'bg-amber-500/20 border border-amber-400/40 text-amber-100'
              }`}
            >
              {notice.text}
            </div>
          )}

          <HistoryStrip items={history} />
        </div>

        <div className="rounded-2xl bg-[#16181F] border border-white/10 p-4 space-y-4 h-fit">
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={dealing} onChange={setBet} />

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'dragon', label: 'Dragon', mult: '2×', color: 'border-[#F5B942] bg-[#F5B942]/15 text-[#F5B942]' },
                { id: 'tiger', label: 'Tiger', mult: '2×', color: 'border-[#E5092F] bg-[#E5092F]/15 text-[#FF6B84]' },
                { id: 'tie', label: 'Tie', mult: '8×', color: 'border-[#10B981] bg-[#10B981]/15 text-[#4ADE80]' },
                { id: 'suited_tie', label: 'Suited Tie', mult: '50×', color: 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-violet-300' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={dealing}
                onClick={() => setPick(opt.id)}
                className={`h-14 rounded-xl border-2 flex flex-col items-center justify-center cursor-pointer transition-all ${
                  pick === opt.id ? opt.color : 'border-white/10 bg-[#20232D] text-neutral-300 hover:border-white/25'
                }`}
              >
                <span className="text-xs font-bold">{opt.label}</span>
                <span className="font-mono text-[11px] opacity-85">{opt.mult}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={dealing || bet < minBet}
            onClick={handleDeal}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#E5092F] to-[#B00622] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer"
          >
            {dealing ? 'Dealing Cards...' : `Deal on ${pick.replace('_', ' ')} · ${formatPKR(bet)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 2. ANDAR BAHAR
// ============================================================
export function AndarBaharGame({
  balance,
  onBalanceChange,
  onBack,
}: {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(25000);
  const [bet, setBet] = useState(100);
  const [pick, setPick] = useState<'andar' | 'bahar'>('andar');
  const [joker, setJoker] = useState<PlayingCard | null>(null);
  const [andarCards, setAndarCards] = useState<PlayingCard[]>([]);
  const [baharCards, setBaharCards] = useState<PlayingCard[]>([]);
  const [dealing, setDealing] = useState(false);
  const [winner, setWinner] = useState<'andar' | 'bahar' | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [notice, setNotice] = useState<{ kind: 'win' | 'lose' | 'err'; text: string } | null>(null);

  useEffect(() => {
    apiRequest<{ minBet: number; maxBet: number; balance: number; history: ArcadeHistoryItem[] }>(
      '/api/games/arcade/andar_bahar/state'
    )
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
      })
      .catch(() => {});
  }, [onBalanceChange]);

  const handleDeal = async () => {
    setDealing(true);
    setNotice(null);
    setWinner(null);
    setAndarCards([]);
    setBaharCards([]);
    setJoker(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{
        joker: PlayingCard;
        dealt: Array<{ side: 'andar' | 'bahar'; card: PlayingCard; match: boolean }>;
        winner: 'andar' | 'bahar';
        multiplier: number;
        winAmount: number;
        balance: number;
        history: ArcadeHistoryItem[];
      }>('/api/games/arcade/andar_bahar/play', {
        method: 'POST',
        body: JSON.stringify({ bet, pick }),
      });

      setJoker(res.joker);
      for (const item of res.dealt) {
        await new Promise((r) => setTimeout(r, 240));
        playArcadeSfx('flip');
        if (item.side === 'andar') setAndarCards((prev) => [...prev, item.card]);
        else setBaharCards((prev) => [...prev, item.card]);
      }

      setWinner(res.winner);
      onBalanceChange(res.balance);
      setHistory(res.history || []);

      if (res.winAmount > 0) {
        playArcadeSfx('win');
        setNotice({ kind: 'win', text: `${res.winner.toUpperCase()} matched! Won ${formatPKR(res.winAmount)} (${res.multiplier}×)` });
      } else {
        playArcadeSfx('lose');
        setNotice({ kind: 'lose', text: `Matched on ${res.winner.toUpperCase()}. Try again!` });
      }
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Deal failed.' });
    } finally {
      setDealing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader
        title="Andar Bahar"
        subtitle="Classic Royal Card Deal · Andar 1.90× · Bahar 2.00×"
        balance={balance}
        onBack={onBack}
        accentColor="#10B981"
      />
      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        <div className="rounded-2xl bg-[radial-gradient(ellipse_at_center,#4B1126_0%,#250A14_65%,#14070C_100%)] border-2 border-[#D4A24C]/45 p-5 space-y-5">
          <div className="flex flex-col items-center gap-2">
            <span className="text-[11px] font-bold tracking-widest text-[#F5B942]">
              JOKER CARD
            </span>
            <CardFace card={joker} faceDown={!joker} highlight={Boolean(joker)} size="md" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className={`rounded-xl p-3 border ${winner === 'andar' ? 'border-[#6BFF4F] bg-[#28B800]/15' : 'border-white/10 bg-black/25'}`}>
              <div className="text-xs font-bold text-[#6BFF4F] mb-2">ANDAR (1.90×)</div>
              <div className="flex flex-wrap gap-1.5 min-h-[68px] items-center">
                {andarCards.map((c, idx) => (
                  <CardFace key={idx} card={c} size="sm" highlight={winner === 'andar' && idx === andarCards.length - 1} />
                ))}
                {andarCards.length === 0 && <span className="text-[11px] text-neutral-500">Waiting...</span>}
              </div>
            </div>

            <div className={`rounded-xl p-3 border ${winner === 'bahar' ? 'border-[#F5B942] bg-[#F5B942]/15' : 'border-white/10 bg-black/25'}`}>
              <div className="text-xs font-bold text-[#F5B942] mb-2">BAHAR (2.00×)</div>
              <div className="flex flex-wrap gap-1.5 min-h-[68px] items-center">
                {baharCards.map((c, idx) => (
                  <CardFace key={idx} card={c} size="sm" highlight={winner === 'bahar' && idx === baharCards.length - 1} />
                ))}
                {baharCards.length === 0 && <span className="text-[11px] text-neutral-500">Waiting...</span>}
              </div>
            </div>
          </div>

          {notice && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-center ${
                notice.kind === 'win'
                  ? 'bg-[#28B800]/25 border border-[#6BFF4F]/45 text-[#B4FFA7]'
                  : notice.kind === 'lose'
                  ? 'bg-[#E5092F]/25 border border-[#FF5470]/45 text-rose-100'
                  : 'bg-amber-500/20 border border-amber-400/40 text-amber-100'
              }`}
            >
              {notice.text}
            </div>
          )}
          <HistoryStrip items={history} />
        </div>

        <div className="rounded-2xl bg-[#16181F] border border-white/10 p-4 space-y-4 h-fit">
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={dealing} onChange={setBet} />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={dealing}
              onClick={() => setPick('andar')}
              className={`h-14 rounded-xl border-2 font-bold text-xs cursor-pointer ${
                pick === 'andar' ? 'border-[#6BFF4F] bg-[#28B800]/20 text-[#9DF78A]' : 'border-white/10 bg-[#20232D] text-neutral-300'
              }`}
            >
              ANDAR
              <div className="font-mono text-[11px] opacity-80">1.90×</div>
            </button>
            <button
              type="button"
              disabled={dealing}
              onClick={() => setPick('bahar')}
              className={`h-14 rounded-xl border-2 font-bold text-xs cursor-pointer ${
                pick === 'bahar' ? 'border-[#F5B942] bg-[#F5B942]/20 text-[#F5B942]' : 'border-white/10 bg-[#20232D] text-neutral-300'
              }`}
            >
              BAHAR
              <div className="font-mono text-[11px] opacity-80">2.00×</div>
            </button>
          </div>
          <button
            type="button"
            disabled={dealing || bet < minBet}
            onClick={handleDeal}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#1D9400] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer"
          >
            {dealing ? 'Dealing...' : `Bet ${pick.toUpperCase()} · ${formatPKR(bet)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 3. HI-LO CARDS
// ============================================================
interface HiLoSessionView {
  id: string;
  bet: number;
  currentCard: PlayingCard;
  history: PlayingCard[];
  streak: number;
  multiplier: number;
  potentialWin: number;
}

export function HiLoGame({
  balance,
  onBalanceChange,
  onBack,
}: {
  balance: number;
  onBalanceChange: (b: number) => void;
  onBack: () => void;
}) {
  const [minBet, setMinBet] = useState(20);
  const [maxBet, setMaxBet] = useState(25000);
  const [bet, setBet] = useState(100);
  const [session, setSession] = useState<HiLoSessionView | null>(null);
  const [lastCard, setLastCard] = useState<PlayingCard | null>(null);
  const [history, setHistory] = useState<ArcadeHistoryItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'win' | 'lose' | 'err'; text: string } | null>(null);

  useEffect(() => {
    apiRequest<{
      minBet: number;
      maxBet: number;
      balance: number;
      history: ArcadeHistoryItem[];
      session: HiLoSessionView | null;
    }>('/api/games/arcade/hilo/state')
      .then((res) => {
        setMinBet(res.minBet);
        setMaxBet(res.maxBet);
        onBalanceChange(res.balance);
        setHistory(res.history || []);
        if (res.session) {
          setSession(res.session);
          setLastCard(res.session.currentCard);
        }
      })
      .catch(() => {});
  }, [onBalanceChange]);

  const handleStart = async () => {
    setBusy(true);
    setNotice(null);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{ session: HiLoSessionView; balance: number }>(
        '/api/games/arcade/hilo/start',
        { method: 'POST', body: JSON.stringify({ bet }) }
      );
      setSession(res.session);
      setLastCard(res.session.currentCard);
      onBalanceChange(res.balance);
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Unable to start.' });
    } finally {
      setBusy(false);
    }
  };

  const handleGuess = async (guess: 'higher' | 'lower' | 'red' | 'black') => {
    if (!session || busy) return;
    setBusy(true);
    playArcadeSfx('flip');
    try {
      const res = await apiRequest<{
        crashed: boolean;
        nextCard: PlayingCard;
        session?: HiLoSessionView;
        balance: number;
        history?: ArcadeHistoryItem[];
      }>('/api/games/arcade/hilo/pick', { method: 'POST', body: JSON.stringify({ guess }) });

      setLastCard(res.nextCard);
      onBalanceChange(res.balance);
      if (res.crashed) {
        playArcadeSfx('lose');
        setSession(null);
        if (res.history) setHistory(res.history);
        setNotice({ kind: 'lose', text: `Drew ${res.nextCard.label}. Streak ended!` });
      } else if (res.session) {
        playArcadeSfx('win');
        setSession(res.session);
      }
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Guess failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCashout = async () => {
    if (!session || session.streak === 0 || busy) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ multiplier: number; winAmount: number; balance: number; history: ArcadeHistoryItem[] }>(
        '/api/games/arcade/hilo/cashout',
        { method: 'POST' }
      );
      playArcadeSfx(res.multiplier >= 3 ? 'big_win' : 'win');
      setSession(null);
      setHistory(res.history || []);
      onBalanceChange(res.balance);
      setNotice({ kind: 'win', text: `Cashed out ${formatPKR(res.winAmount)} (${res.multiplier.toFixed(2)}×)!` });
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Cashout failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E12] text-white flex flex-col">
      <ArcadeHeader
        title="Hi-Lo Cards"
        subtitle="Build Winning Streaks · Higher, Lower, Red or Black"
        balance={balance}
        onBack={onBack}
        accentColor="#3B82F6"
      />
      <div className="max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 flex-1">
        <div className="rounded-2xl bg-[radial-gradient(ellipse_at_center,#142544_0%,#0C1426_65%,#090D16_100%)] border border-sky-500/30 p-6 flex flex-col items-center justify-between gap-5">
          <div className="text-xs text-neutral-300">
            {session ? (
              <>
                Streak: <strong className="text-[#F5B942]">{session.streak}</strong> · Multiplier:{' '}
                <strong className="font-mono text-[#4ADE80]">{session.multiplier.toFixed(2)}×</strong>
              </>
            ) : (
              'Start a round to draw your first card.'
            )}
          </div>

          <CardFace card={session ? session.currentCard : lastCard} faceDown={!lastCard} highlight={Boolean(session)} />

          {session && session.history.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1">
              {session.history.map((c, idx) => (
                <CardFace key={idx} card={c} size="sm" />
              ))}
            </div>
          )}

          {notice && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-center w-full ${
                notice.kind === 'win'
                  ? 'bg-[#28B800]/20 border border-[#6BFF4F]/40 text-[#9DF78A]'
                  : notice.kind === 'lose'
                  ? 'bg-[#E5092F]/20 border border-[#FF5470]/40 text-rose-100'
                  : 'bg-amber-500/20 border border-amber-400/40 text-amber-100'
              }`}
            >
              {notice.text}
            </div>
          )}

          <div className="w-full">
            <HistoryStrip items={history} />
          </div>
        </div>

        <div className="rounded-2xl bg-[#16181F] border border-white/10 p-4 space-y-4 h-fit">
          <BetAmountBar bet={bet} minBet={minBet} maxBet={maxBet} balance={balance} disabled={Boolean(session)} onChange={setBet} />
          {session ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => handleGuess('higher')} className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer">
                  ↑ Higher / Same
                </button>
                <button type="button" disabled={busy} onClick={() => handleGuess('lower')} className="h-11 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer">
                  ↓ Lower / Same
                </button>
                <button type="button" disabled={busy} onClick={() => handleGuess('red')} className="h-10 rounded-xl bg-[#7F1D1D] hover:bg-[#991B1B] text-xs font-bold text-rose-100 cursor-pointer">
                  ♥♦ Red (1.9×)
                </button>
                <button type="button" disabled={busy} onClick={() => handleGuess('black')} className="h-10 rounded-xl bg-[#27272A] hover:bg-[#3F3F46] text-xs font-bold text-white cursor-pointer">
                  ♠♣ Black (1.9×)
                </button>
              </div>
              <button
                type="button"
                disabled={busy || session.streak === 0}
                onClick={handleCashout}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-[#28B800] to-[#1D9400] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer"
              >
                {session.streak === 0 ? 'Make First Guess' : `Cash Out ${formatPKR(session.potentialWin)} (${session.multiplier.toFixed(2)}×)`}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy || bet < minBet}
              onClick={handleStart}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] hover:brightness-110 disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer"
            >
              {busy ? 'Drawing...' : `Start Round · ${formatPKR(bet)}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
